import { updateMediaMetadata } from '../database';
import MusicInfo from 'expo-music-info-2';
import * as FileSystem from 'expo-file-system/legacy';
export async function loadMetadataSlowly(
  items: {
    id: number;
    uri: string;
    title: string | null;
    artist: string | null;
    cover_uri?: string | undefined;
  }[],
  delay = 1200, // 1.2s entre cada leitura (evita lag)
  onItemUpdated?: (
    id: number,
    metadata: { title?: string; artist?: string }
  ) => void
) {
  for (const item of items) {
    if (item.artist && item.cover_uri) continue;

    try {
      const info = await (MusicInfo as any).getMusicInfoAsync(item.uri, {
        title: true,
        artist: true,
        picture: true, // <-- Pega capa se disponível
      });

      let cover_uri = null;
      let cover_mime = null;

      if (info?.picture?.pictureData) {

        try {
          // --- INÍCIO DA CORREÇÃO DE FORMATO ---
          const pictureDataString = info.picture.pictureData;

          // 1. Extrai o Mime Type (ex: "image/png") de dentro da string Base64
          const match = pictureDataString.match(/^data:(image\/\w+);base64,/);

          if (match && match[1]) {
            // Encontrou! (ex: "image/png" ou "image/jpeg")
            cover_mime = match[1];
          } else {
            // Não encontrou o prefixo. Assume jpeg como fallback.
            cover_mime = 'image/jpeg';
          }

          const extension = cover_mime.split('/')[1] || 'jpg';
          console.log(`🖼️ Picture detectada. Format extraído: ${cover_mime}`);
          // --- FIM DA CORREÇÃO DE FORMATO ---


          // 2. Define o cacheDir seguro
          const cacheDir =
            (FileSystem as any).cacheDirectory ||
            (FileSystem as any).documentDirectory ||
            '/data/data/com.meuleitordemedia/files/';
          if (!cacheDir) {
            throw new Error('Cache directory não está disponível.');
          }

          const fileName = `cover_${item.id}.${extension}`; // Usa a extensão correta
          const filePath = cacheDir + fileName;

          // 3. Limpa o prefixo (funciona mesmo se o 'match' falhou)
          const base64Data = pictureDataString.replace(
            /^data:image\/\w+;base64,/,
            ''
          );

          // 4. Salva o arquivo
          await FileSystem.writeAsStringAsync(filePath, base64Data, {
            encoding: 'base64',
          });

          console.log('Capa salva em:', filePath);

          // 5. Verifica se foi salvo
          const fileInfo = await FileSystem.getInfoAsync(filePath);
          console.log('📂 Capa salva?', fileInfo.exists, fileInfo.uri);

          if (fileInfo.exists) {
            cover_uri = fileInfo.uri;
          } else {
            console.warn('⚠️ Capa não encontrada após salvar.');
          }
        } catch (err) {
          console.warn('❌ Erro ao salvar capa local:', err);
        }
      } else {
        // Nenhuma 'pictureData' foi encontrada pela biblioteca
        console.log('⚠️ Nenhuma picture.pictureData encontrada em', item.uri);
      }
      const metadata = {
        title: info?.title || item.title || 'Desconhecido',
        artist: info?.artist || '',
        cover_uri: cover_uri || undefined,
        cover_mime: cover_mime,
      };
      await updateMediaMetadata(item.id, metadata);

      if (onItemUpdated) onItemUpdated(item.id, metadata);

    } catch (e) {
      console.warn('Erro ao ler metadados para', item.uri, e);
    }

    // Espera um pouco antes de ir ao próximo (evita travar o UI)
    await new Promise((res) => setTimeout(res, delay));
  }
}
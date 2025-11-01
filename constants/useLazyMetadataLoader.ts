import { updateMediaMetadata } from '../database';
import MusicInfo from 'expo-music-info-2';

export async function loadMetadataSlowly(
  items: { id: number; uri: string; title: string | null; artist: string | null }[],
  delay = 1200, // 1.2s entre cada leitura (evita lag)
  onItemUpdated?: (id: number, metadata: { title?: string; artist?: string }) => void
) {
  for (const item of items) {
    if (item.artist) continue; // já tem metadados

    try {
      const info = await (MusicInfo as any).getMusicInfoAsync(item.uri, {
        title: true,
        artist: true,
      });

      const metadata = {
        title: info?.title || item.title || 'Desconhecido',
        artist: info?.artist || '',
      };
      await updateMediaMetadata(item.id, metadata);

      if (onItemUpdated) onItemUpdated(item.id, metadata);

    } catch (e) {
      console.warn('Erro ao ler metadados para', item.uri, e);
    }

    // Espera um pouco antes de ir ao próximo (evita travar o UI)
    await new Promise(res => setTimeout(res, delay));
  }
}

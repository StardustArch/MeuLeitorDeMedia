import { View, StyleSheet } from 'react-native';
// --- MUDANÇA 1: Importar da 'expo-video' ---
import { useVideoPlayer, VideoView } from 'expo-video';
// ------------------------------------------
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useContext } from 'react';
import { useKeepAwake } from 'expo-keep-awake';

// (Assumindo que os seus ficheiros estão na raiz do projeto)
// 2. CORRIGIR O CAMINHO (de 'app/player-video.tsx' para a raiz)
import { recordPlay } from '../database'; 
import { PlayerContext } from '../components/Playercontext';

export default function VideoPlayerScreen() {
  // Mantém o ecrã ligado enquanto o vídeo toca
  useKeepAwake();
  
  const router = useRouter();
  const { uri, id } = useLocalSearchParams();
  const context = useContext(PlayerContext); // <-- Obter o contexto

  // --- MUDANÇA 3: Usar o novo Hook 'useVideoPlayer' ---
  // Isto substitui o 'useRef' e o 'playAsync'
  const player = useVideoPlayer(uri as string, player => {
    player.play(); // Toca automaticamente
  });
  // ------------------------------------------------

  useEffect(() => {
    // 1. Pausar a música (se estiver a tocar)
    if (context?.isPlaying) {
      context.togglePlayPause();
    }

    // 2. --- CORREÇÃO: Respeitar o "Lock" ---
    //    Só registamos a reprodução se o 'PlayerContext'
    //    NÃO estiver a sincronizar a lista de músicas.
    if (id && context && !context.isSyncing) { 
      const numericId = parseInt(id as string, 10);
      if (!isNaN(numericId)) {
        console.log("Registrando a reprodução do vídeo...");
        recordPlay(numericId); // Só regista se NÃO estiver a sincronizar
      }
    } else if (id && context && context.isSyncing) {
      // Se estiver a sincronizar, ignoramos o 'recordPlay' para evitar o crash
      console.warn("Sincronização em curso. Reprodução de vídeo não registada para evitar 'lock'.");
    }
    // --- FIM DA CORREÇÃO ---
    
  }, [id, context]); // Adicionar 'context' às dependências

  return (
    <View style={styles.container}>
      {/* --- MUDANÇA 4: Usar o 'VideoView' --- */}
      <VideoView
        player={player}
        style={styles.video}
        contentFit="contain" // (O novo 'resizeMode')
        // (Corrigido o aviso de 'deprecated'. 'nativeControls' é o ideal)
        nativeControls={true} 
        onFullscreenExit={() => {
          // Quando sai do ecrã inteiro, volta para trás
          router.back();
        }}
      />
      {/* -------------------------------------- */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
  },
  video: {
    width: '100%',
    height: '100%',
  },
});


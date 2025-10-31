import { View, StyleSheet } from 'react-native';
// --- AQUI ESTÁ A CORREÇÃO ---
// Vamos importar o 'Video' da 'expo-av', que já está instalada
import { Video } from 'expo-av'; 
// -----------------------------
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useContext } from 'react';
import { useKeepAwake } from 'expo-keep-awake';

// (Assumindo que os seus ficheiros estão na raiz do projeto)
import { recordPlay } from './database'; 
import { PlayerContext } from '../components/Playercontext';

export default function VideoPlayerScreen() {
  // Mantém o ecrã ligado enquanto o vídeo toca
  useKeepAwake();
  
  const router = useRouter();
  const { uri, id } = useLocalSearchParams();
  // O tipo 'Video' agora está correto
  const videoRef = useRef<Video>(null);

  const context = useContext(PlayerContext);
  
  useEffect(() => {
    // 1. Pausar a música (se estiver a tocar)
    if (context?.isPlaying) {
      context.togglePlayPause();
    }

    // 2. Gravar no DB que este vídeo foi visto
    if (id) {
      const numericId = parseInt(id as string, 10);
      if (!isNaN(numericId)) {
        recordPlay(numericId);
      }
    }

    // 3. Tocar o vídeo automaticamente
    // --- CORREÇÃO AQUI ---
    // O método da 'expo-av' é 'playAsync()'
    videoRef.current?.playAsync();
    // ---------------------
    
  }, [id]);

  return (
    <View style={styles.container}>
      <Video
        ref={videoRef}
        style={styles.video}
        source={{ uri: uri as string }}
        useNativeControls // Mostra os controlos nativos
        resizeMode="contain"
        onFullscreenUpdate={async (event: any) => { // 'any' para evitar erros de tipo
          // 0 = Saiu do Fullscreen
          if (event.fullscreenUpdate === 0) { 
            router.back(); // Volta para a lista de vídeos
          }
        }}
      />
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


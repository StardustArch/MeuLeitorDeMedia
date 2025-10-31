import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import React, { useContext, useState, useEffect, useRef } from 'react';
// 1. IMPORTS ATUALIZADOS
import { View, StyleSheet, FlatList, TouchableOpacity, ScrollView } from 'react-native';
import { Image } from 'expo-image'; 
import Slider from '@react-native-community/slider'; 
import { Ionicons } from '@expo/vector-icons'; 

import { PlayerContext } from '../../../components/Playercontext';
// 2. Corrigindo o caminho (assumindo que 'database' está na raiz, 3 níveis acima)
import { getMediaById } from '../../database'; 

// 3. ATUALIZAR O TIPO 'MediaItem' (ADICIONANDO 'coverMimeType')
type MediaItem = {
  id: number;
  uri: string;
  title: string | null;
  duration: number;
  play_count: number;
  artist?: string;
  album?: string;
  cover?: string; // (Base64)
  coverMimeType?: string; // (image/png etc.)
};

const placeholderCover = require('@/assets/images/icon.png'); 

const formatTime = (millis: number) => {
  if (isNaN(millis) || millis < 0) return '0:00';
  const totalSeconds = millis / 1000;
  const seconds = Math.floor(totalSeconds % 60);
  const minutes = Math.floor(totalSeconds / 60);
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
};

export default function PlayerScreen() {
  const context = useContext(PlayerContext);
  const [queueDetails, setQueueDetails] = useState<MediaItem[]>([]);
  
  // 4. A fila agora começa "fechada" por defeito
  const [isQueueVisible, setIsQueueVisible] = useState(false); 
  
  const flatListRef = useRef<FlatList<MediaItem>>(null);

  if (!context) {
    // ... (verificação de erro) ...
    return (
      <ThemedView style={styles.container}>
        <ThemedText type="subtitle" style={{color: 'red'}}>
          Erro Fatal: PlayerContext não foi encontrado.
        </ThemedText>
      </ThemedView>
    );
  }

  const { 
    currentSong, 
    isPlaying, 
    togglePlayPause,
    playNext,
    playPrevious,
    isShuffle,
    toggleShuffle,
    repeatMode,
    cycleRepeatMode,
    playQueue,
    currentIndex,
    playSongFromQueue,
    playbackStatus,
    seekToPosition
  } = context;

  // useEffect para buscar detalhes (Sem alteração, mas ciente de que
  // 'getMediaById' retorna o tipo simples, então a lista não terá capas)
  useEffect(() => {
    if (playQueue.length > 0) {
      const fetchQueueDetails = async () => {
        const promises = playQueue.map(id => getMediaById(id));
        const details = await Promise.all(promises);
        setQueueDetails(details.filter(item => item !== null) as MediaItem[]);
      };
      fetchQueueDetails();
    } else {
      setQueueDetails([]);
    }
  }, [playQueue]);

  // useEffect para auto-scroll (Sem alteração)
  useEffect(() => {
    if (isQueueVisible && flatListRef.current && currentIndex >= 0 && queueDetails.length > currentIndex) {
      flatListRef.current.scrollToIndex({
        index: currentIndex,
        animated: true,
        viewPosition: 0.5,
      });
    }
  }, [currentIndex, queueDetails, isQueueVisible]);

  // ecrã 'vazio' (Sem alteração)
  if (!currentSong) {
    return (
      <ThemedView style={styles.container}>
        <ThemedText type="title">Player</ThemedText>
        <ThemedText>Nenhuma música selecionada.</ThemedText>
      </ThemedView>
    );
  }
  
  // 5. RENDERIZAÇÃO ATUALIZADA (Layout "Bottom Sheet")
  return (
    <ThemedView style={styles.container}>
      
      {/* O Player agora fica numa ScrollView para caber em ecrãs pequenos */}
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <View style={styles.nowPlayingArea}>
          
          <Image
            style={styles.playerCoverImage}
            // 6. CORREÇÃO DA IMAGEM (Usando 'coverMimeType')
            source={currentSong.cover ? { 
              uri: `data:${currentSong.coverMimeType || 'image/jpeg'};base64,${currentSong.cover}` 
            } : placeholderCover} 
            placeholder={placeholderCover}
            transition={300}
          />
          
          <View style={styles.trackInfo}>
            <ThemedText style={styles.title} numberOfLines={2}>
              {currentSong.title || 'Título Desconhecido'}
            </ThemedText>
            <ThemedText style={styles.playerArtist} numberOfLines={1}>
              {currentSong.artist || 'Artista Desconhecido'}
            </ThemedText>
          </View>

          {/* Barra de Progresso (Sem alteração) */}
          <View style={styles.progressContainer}>
            <Slider
              style={styles.slider}
              value={playbackStatus?.positionMillis || 0}
              maximumValue={playbackStatus?.durationMillis || 1}
              minimumValue={0}
              onSlidingComplete={(value) => seekToPosition(value)}
              minimumTrackTintColor="#FFFFFF"
              maximumTrackTintColor="#555555"
              thumbTintColor="#FFFFFF"
            />
            <View style={styles.timeContainer}>
              <ThemedText style={styles.timeText}>
                {formatTime(playbackStatus?.positionMillis || 0)}
              </ThemedText>
              <ThemedText style={styles.timeText}>
                {formatTime(playbackStatus?.durationMillis || 0)}
              </ThemedText>
            </View>
          </View>

          {/* Botões de Controlo (Sem alteração) */}
          <View style={styles.controlsRow}>
            <TouchableOpacity onPress={toggleShuffle} style={styles.controlButton}>
              <Ionicons 
                name="shuffle" 
                size={24} 
                color={isShuffle ? "#34D399" : "#FFF"} 
              />
            </TouchableOpacity>
            
            <TouchableOpacity onPress={playPrevious} style={styles.controlButton}>
              <Ionicons name="play-skip-back" size={32} color="white" />
            </TouchableOpacity>

            <TouchableOpacity onPress={togglePlayPause} style={styles.playButton}>
              <Ionicons 
                name={isPlaying ? "pause" : "play"} 
                size={40} 
                color="black" 
              />
            </TouchableOpacity>

            <TouchableOpacity onPress={() => playNext()} style={styles.controlButton}>
              <Ionicons name="play-skip-forward" size={32} color="white" />
            </TouchableOpacity>
            
            <TouchableOpacity onPress={cycleRepeatMode} style={styles.controlButton}>
              <Ionicons 
                name={repeatMode === 'one' ? "repeat-outline" : "repeat"} 
                size={24} 
                color={repeatMode !== 'off' ? "#34D399" : "#FFF"} 
              />
              {repeatMode === 'one' && <ThemedText style={styles.repeatOneText}>1</ThemedText>}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* --- MUDANÇA 7: O "Bottom Sheet" da Fila --- */}
      {/* Este View agora fica "preso" no fundo */}
      <View 
        style={[
          styles.queueSheetContainer,
          // Aplica o estilo 'expandido' se 'isQueueVisible' for true
          isQueueVisible && styles.queueSheetExpanded
        ]}
      >
        {/* O botão "A Seguir:" */}
        <TouchableOpacity 
          style={styles.queueTitleContainer}
          onPress={() => setIsQueueVisible(!isQueueVisible)}
        >
          <ThemedText type="subtitle" style={styles.queueTitle}>
            A Seguir:
          </ThemedText>
          <ThemedText style={styles.queueToggleIcon}>
            {/* A seta agora aponta para cima/baixo */}
            {isQueueVisible ? '▼' : '▲'} 
          </ThemedText>
        </TouchableOpacity>
        
        {/* A lista (só mostrada se visível) */}
        {isQueueVisible && (
          <FlatList
            ref={flatListRef}
            data={queueDetails}
            keyExtractor={(item) => item.id.toString()}
            
            renderItem={({ item, index }) => {
              const isPlayingThis = (index === currentIndex);
              return (
                <TouchableOpacity onPress={() => playSongFromQueue(item, index)}>
                  <View style={[
                      styles.queueItem, 
                      isPlayingThis && styles.queueItemActive
                  ]}>
                    <ThemedText 
                      style={isPlayingThis ? styles.queueTextActive : {}}
                      numberOfLines={1}
                    >
                      {/* Nota: 'item.title' aqui vem do DB (simples)
                          'currentSong.title' (em cima) vem do MusicInfo (completo) */}
                      {item.title || 'Título Desconhecido'}
                    </ThemedText>
                  </View>
                </TouchableOpacity>
              );
            }}
            
            getItemLayout={(data, index) => (
              { length: 51, offset: 51 * index, index }
            )}
          />
        )}
      </View> 
      {/* --- Fim do "Bottom Sheet" --- */}

    </ThemedView>
  );
}

// 8. ESTILOS ATUALIZADOS
const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative', // Para o 'absolute' da fila funcionar
  },
  scrollContainer: {
    // Adiciona espaço no fundo para a fila colapsada (70px)
    paddingBottom: 80,
  },
  nowPlayingArea: {
    paddingTop: 20, 
    paddingBottom: 20,
    alignItems: 'center',
    gap: 20,
    // Removida a borda, pois o painel da fila agora tem uma
  },
  playerCoverImage: {
    width: 250, 
    height: 250, 
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  trackInfo: {
    alignItems: 'center',
    gap: 5,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
    paddingHorizontal: 20
  },
  playerArtist: {
    fontSize: 18,
    opacity: 0.8,
  },
  progressContainer: {
    width: '90%',
    marginTop: 10,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  timeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  timeText: {
    fontSize: 12,
    opacity: 0.8,
  },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 20,
    marginTop: 10,
  },
  controlButton: {
    padding: 10,
    position: 'relative',
  },
  playButton: {
    backgroundColor: '#FFFFFF',
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  repeatOneText: {
    position: 'absolute',
    fontSize: 10,
    fontWeight: 'bold',
    color: '#34D399',
    right: 0,
    top: 5,
  },
  
  // --- ESTILOS DO "BOTTOM SHEET" ---
  queueSheetContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    
    // Estilo Colapsado (Altura do título + padding)
    height: 70, 
    backgroundColor: '#1C1C1E', // (Cor escura, ajuste se usar tema claro)
    borderTopLeftRadius: 20, // Bordas arredondadas
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderTopColor: '#333',
    overflow: 'hidden', // Para a FlatList não "vazar"
  },
  queueSheetExpanded: {
    // Estilo Expandido
    height: '60%', // Ocupa 60% do ecrã
  },
  queueTitleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20, // Aumentar padding
    paddingVertical: 15,
    height: 70, // Altura fixa para o botão
  },
  queueTitle: {
    fontSize: 18,
  },
  queueToggleIcon: {
    fontSize: 18,
  },
  queueItem: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#222'
  },
  queueItemActive: {
    backgroundColor: 'rgba(0, 150, 255, 0.2)'
  },
  queueTextActive: {
    fontWeight: 'bold',
  },
  // (Estilos 'queueTitleCollapsed' removidos, já não são necessários)
});


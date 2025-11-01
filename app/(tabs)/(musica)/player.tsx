  import { ThemedText } from '@/components/themed-text';
  import { ThemedView } from '@/components/themed-view';
  import React, { useContext, useState, useEffect, useRef } from 'react';
  import { View, StyleSheet, FlatList, TouchableOpacity, ScrollView } from 'react-native';
  import { Image } from 'expo-image'; 
  import Slider from '@react-native-community/slider'; 
  import { Ionicons } from '@expo/vector-icons'; 

  // --- Importar o tema ---
  import { useColorScheme } from '@/hooks/use-color-scheme';
  import { Colors } from '@/constants/theme';
  // ---------------------------------

  import { PlayerContext } from '../../../components/Playercontext';
  // (Assumindo que 'database' está na raiz)
  import { getMediaById } from '../../../database'; 

  // --- MUDANÇA 1: Corrigir o 'type' para corresponder ao Contexto ---
  type MediaItem = {
    id: number;
    uri: string;
    title: string | null;
    duration: number;
    play_count: number;
    artist: string | null; // <-- O único campo de metadados
    // (Campos de capa removidos, pois não estão no Contexto)
    cover?: string;
    coverMimeType?: string;
  };
  // -----------------------------------------------------------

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
    const [isQueueVisible, setIsQueueVisible] = useState(false); 
    const flatListRef = useRef<FlatList<MediaItem>>(null);

    // --- Obter as cores do tema ---
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];
    
    // --- MUDANÇA 2: Definir cores de forma clara ---
    // A cor 'ativa' (azul) será a mesma nos dois modos
    const buttonActiveColor = Colors.light.tint; // <-- O azul '#0a7ea4'
    const mutedColor = colors.text === '#000' ? '#555555' : '#888888';
    const iconColor = colors.text; // A cor principal (preto ou branco)
    const backgroundColor = colors.background;
    const borderColor = colors.border;
    // ----------------------------------------

  if (!context) {

      return (

        <ThemedView style={styles.container}>

          <ThemedText type="subtitle" style={{color: 'red'}}>

            Erro Fatal: PlayerContext não foi encontrado.

          </ThemedText>

          <ThemedText>Verifique o import e o app/_layout.tsx</ThemedText>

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

    // ... (useEffect para buscar detalhes - sem alteração) ...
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

    // ... (useEffect para auto-scroll - sem alteração) ...
    useEffect(() => {
      if (isQueueVisible && flatListRef.current && currentIndex >= 0 && queueDetails.length > currentIndex) {
        flatListRef.current.scrollToIndex({
          index: currentIndex,
          animated: true,
          viewPosition: 0.5,
        });
      }
    }, [currentIndex, queueDetails, isQueueVisible]);


    if (!currentSong) {
      return (
        <ThemedView style={styles.container}>
          <ThemedText type="title">Player</ThemedText>
          <ThemedText>Nenhuma música selecionada.</ThemedText>
        </ThemedView>
      );
    }
    
    const getRepeatModeText = () => {
      if (repeatMode === 'one') return 'Repetir: Uma';
      if (repeatMode === 'all') return 'Repetir: Todas';
      return 'Repetir: Não';
    };
    
    return (
      <ThemedView style={styles.container}>
        
        <ScrollView contentContainerStyle={styles.scrollContainer}>
          <View style={styles.nowPlayingArea}>
            
            {/* --- MUDANÇA 3: A 'Image' está corrigida --- */}
            <Image
              style={styles.playerCoverImage}
              source={placeholderCover} 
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

            {/* Barra de Progresso */}
            <View style={styles.progressContainer}>
              <Slider
                style={styles.slider}
                value={playbackStatus?.positionMillis || 0}
                maximumValue={playbackStatus?.durationMillis || 1}
                minimumValue={0}
                onSlidingComplete={(value) => seekToPosition(value)}
                minimumTrackTintColor={iconColor}
                maximumTrackTintColor={mutedColor}
                thumbTintColor={iconColor}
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

            {/* --- MUDANÇA 4: Cores dos botões e 'playNext(false)' --- */}
            <View style={styles.controlsRow}>
              <TouchableOpacity onPress={toggleShuffle} style={styles.controlButton}>
                <Ionicons 
                  name="shuffle" 
                  size={24} 
                  color={isShuffle ? buttonActiveColor : iconColor} // <-- CORRIGIDO
                />
              </TouchableOpacity>
              
              <TouchableOpacity onPress={playPrevious} style={styles.controlButton}>
                <Ionicons name="play-skip-back" size={32} color={iconColor} />
              </TouchableOpacity>

              <TouchableOpacity 
                onPress={togglePlayPause} 
                style={[
                  styles.playButton, 
                  { backgroundColor: iconColor }
                ]}
              >
                <Ionicons 
                  name={isPlaying ? "pause" : "play"} 
                  size={40} 
                  color={backgroundColor}
                />
              </TouchableOpacity>

              <TouchableOpacity onPress={() => playNext()} style={styles.controlButton}>
                <Ionicons name="play-skip-forward" size={32} color={iconColor} />
              </TouchableOpacity>
              
              <TouchableOpacity onPress={cycleRepeatMode} style={styles.controlButton}>
                <Ionicons 
                  name={repeatMode === 'one' ? "repeat-outline" : "repeat"} 
                  size={24} 
                  color={repeatMode !== 'off' ? buttonActiveColor : iconColor} // <-- CORRIGIDO
                />
                {repeatMode === 'one' && 
                  <ThemedText style={[styles.repeatOneText, { color: buttonActiveColor }]}>
                    1
                  </ThemedText>
                }
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>

        {/* O "Bottom Sheet" da Fila */}
        <View 
          style={[
            styles.queueSheetContainer,
            { 
              backgroundColor: colors.card, 
              borderTopColor: borderColor 
            },
            isQueueVisible && styles.queueSheetExpanded
          ]}
        >
          <TouchableOpacity 
            style={styles.queueTitleContainer}
            onPress={() => setIsQueueVisible(!isQueueVisible)}
          >
            <ThemedText type="subtitle" style={styles.queueTitle}>
              A Seguir:
            </ThemedText>
            <ThemedText style={styles.queueToggleIcon}>
              {isQueueVisible ? '▼' : '▲'} 
            </ThemedText>
          </TouchableOpacity>
          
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
                        { borderBottomColor: borderColor }, 
                        isPlayingThis && [styles.queueItemActive, { backgroundColor: `${buttonActiveColor}30` }] // <-- Cor 'ativa'
                    ]}>
                      <ThemedText 
                        style={isPlayingThis ? [styles.queueTextActive, { color: buttonActiveColor }] : {}} // <-- Cor 'ativa'
                        numberOfLines={1}
                      >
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

      </ThemedView>
    );
  }

  // 6. ESTILOS ATUALIZADOS
  const styles = StyleSheet.create({
    container: {
      flex: 1,
      position: 'relative',
    },
    scrollContainer: {
      paddingBottom: 80,
    },
    nowPlayingArea: {
      paddingTop: 10, 
      paddingBottom: 10,
      alignItems: 'center',
      gap: 5,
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
      right: 0,
      top: 5,
    },
    
    // --- ESTILOS DO "BOTTOM SHEET" ---
    queueSheetContainer: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      height: 70, 
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderTopWidth: 1,
      overflow: 'hidden',
    },
    queueSheetExpanded: {
      height: '60%', 
    },
    queueTitleContainer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 15,
      height: 70,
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
    },
    queueItemActive: {
      // (A cor de fundo é definida dinamicamente)
    },
    queueTextActive: {
      fontWeight: 'bold',
      // (A cor é definida dinamicamente)
    },
  });


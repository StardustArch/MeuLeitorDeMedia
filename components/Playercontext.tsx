import React, { createContext, useState, ReactNode, useEffect, useRef } from 'react';
// 1. IMPORTAR 'PlaybackStatus'
import { Audio, AVPlaybackStatus } from 'expo-av'; 
import { recordPlay, getMediaById } from '../app/database'; 
import AsyncStorage from '@react-native-async-storage/async-storage';
import MusicInfo from 'expo-music-info-2';

// 2. TIPO 'MediaItem' (com 'coverMimeType' - a sua correção)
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

type RepeatMode = 'off' | 'one' | 'all';

// 3. TIPO 'PlaybackStatus' (para a barra de progresso)
// (Definimos um tipo simplificado do que 'expo-av' nos dá)
type PlayerStatus = {
  isLoaded: boolean;
  positionMillis: number;
  durationMillis: number;
};

// 4. ATUALIZAR O 'PlayerContextType'
type PlayerContextType = {
  currentSong: MediaItem | null;
  isPlaying: boolean;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  playFromQueue: (song: MediaItem, queueSource: number[]) => void;
  togglePlayPause: () => void;
  playNext: () => void;
  playPrevious: () => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  playQueue: number[];
  currentIndex: number;
  isSyncing: boolean;
  setIsSyncing: (syncing: boolean) => void;
  playSongFromQueue: (song: MediaItem, index: number) => void;

  // --- NOVAS FUNÇÕES PARA O PROGRESSO ---
  playbackStatus: PlayerStatus | null;
  seekToPosition: (millis: number) => void;
  // ------------------------------------
};

export const PlayerContext = createContext<PlayerContextType | undefined>(undefined);

// Valor inicial para o estado do progresso
const initialPlaybackStatus: PlayerStatus = {
  isLoaded: false,
  positionMillis: 0,
  durationMillis: 1, // 1 para evitar divisão por zero
};

export const PlayerProvider = ({ children }: { children: ReactNode }) => {
  // ... (seus states: sound, currentSong, etc.) ...
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [currentSong, setCurrentSong] = useState<MediaItem | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playQueue, setPlayQueue] = useState<number[]>([]);
  const [originalQueue, setOriginalQueue] = useState<number[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [isSyncing, setIsSyncing] = useState(false);
  const [didJustFinish, setDidJustFinish] = useState(false);
  
  // --- NOVO STATE PARA O PROGRESSO ---
  const [playbackStatus, setPlaybackStatus] = useState<PlayerStatus | null>(initialPlaybackStatus);

  const soundRef = useRef<Audio.Sound | null>(null);

  // ... (useEffect de Audio.setAudioModeAsync - sem alterações) ...
  useEffect(() => { /* ... */ }, []);
  // ... (useEffect para carregar definições - sem alterações) ...
  useEffect(() => { /* ... */ }, []);
  // ... (useEffect para 'didJustFinish' - sem alterações) ...
  useEffect(() => {
    if (didJustFinish) {
      setDidJustFinish(false); 
      if (repeatMode === 'one') {
        soundRef.current?.replayAsync();
      } else {
        playNext(true);
      }
    }
  }, [didJustFinish]);

  /**
   * 5. 'loadAndPlaySong' ATUALIZADO (com MusicInfo e Progresso)
   */
  const loadAndPlaySong = async (song: MediaItem) => {
    if (soundRef.current) {
      await soundRef.current.unloadAsync();
    }
    
    // Resetar o progresso
    setPlaybackStatus(initialPlaybackStatus);
    
    if (!isSyncing) {
      await recordPlay(song.id);
    } else {
      console.log('SYNC EM CURSO: "recordPlay" ignorado.');
    }
    
    let songToPlay = { ...song };

    try {
      const info = await MusicInfo.getMusicInfoAsync(song.uri, {
        title: true,
        artist: true
      });
      if (info) {
        songToPlay.title = info.title || song.title;
        songToPlay.artist = info.artist;
      }
    } catch (e) {
      console.warn("Falha ao ler metadados com 'expo-music-info-2'", e);
    }
    
    try {
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: songToPlay.uri },
        // 5a. Pedir atualizações de progresso a cada 1 segundo
        { shouldPlay: true, progressUpdateIntervalMillis: 1000 } 
      );
      
      // 5b. ATUALIZAR O 'setOnPlaybackStatusUpdate'
      newSound.setOnPlaybackStatusUpdate((status: AVPlaybackStatus) => {
        if (!status.isLoaded) return;
        
        // Atualiza o estado da barra de progresso
        setPlaybackStatus({
          isLoaded: true,
          positionMillis: status.positionMillis,
          durationMillis: status.durationMillis || 1,
        });

        // Lógica de "Acabou de Tocar" (igual a antes)
        if (status.didJustFinish) {
          setDidJustFinish(true);
        }
      });
      
      soundRef.current = newSound;
      setSound(newSound);
      setCurrentSong(songToPlay);
      setIsPlaying(true);

    } catch (error) {
      console.error('Erro ao carregar o som:', error);
      setIsPlaying(false);
    }
  };

  // --- NOVA FUNÇÃO DE "SEEK" ---
  const seekToPosition = async (millis: number) => {
    await soundRef.current?.setPositionAsync(millis);
  };
  // -----------------------------

  // ... (O resto do seu PlayerContext.tsx está PERFEITO) ...
  // ... (playFromQueue, playSongFromQueue, playNext, playPrevious, etc.)
  const playFromQueue = async (song: MediaItem, queueSource: number[]) => {
    const original = [...queueSource]; 
    const newIndex_sorted = original.findIndex(id => id === song.id);
    if (isShuffle) {
      const queueToShuffle = [...original];
      const currentSongId = song.id;
      const indexToRemove = queueToShuffle.findIndex(id => id === currentSongId);
      if (indexToRemove > -1) {
        queueToShuffle.splice(indexToRemove, 1);
      }
      const shuffledRest = shuffleArray(queueToShuffle);
      const newQueue = [currentSongId, ...shuffledRest];
      setPlayQueue(newQueue);
      setCurrentIndex(0);
      setOriginalQueue(original);
    } else {
      setPlayQueue(original);
      setCurrentIndex(newIndex_sorted);
      setOriginalQueue(original);
    }
    await loadAndPlaySong(song);
  };
  const playSongFromQueue = async (song: MediaItem, index: number) => {
    setCurrentIndex(index);
    await loadAndPlaySong(song); 
  };
  const playNext = async (didJustFinish = false) => {
    if (playQueue.length === 0) return;
    let nextIndex = currentIndex + 1;
    if (nextIndex >= playQueue.length) {
      if (repeatMode === 'all') {
        nextIndex = 0;
      } else {
        if (didJustFinish) {
          setCurrentSong(null);
          setIsPlaying(false);
          soundRef.current?.unloadAsync();
          return;
        }
        nextIndex = 0;
      }
    }
    const nextSongId = playQueue[nextIndex];
    const nextSong = await getMediaById(nextSongId); 
    if (nextSong) {
      setCurrentIndex(nextIndex);
      await loadAndPlaySong(nextSong as MediaItem);
    }
  };
  const playPrevious = async () => {
    if (playQueue.length === 0) return;
    let prevIndex = currentIndex - 1;
    if (prevIndex < 0) {
      prevIndex = playQueue.length - 1;
    }
    const prevSongId = playQueue[prevIndex];
    const prevSong = await getMediaById(prevSongId);
    if (prevSong) {
      setCurrentIndex(prevIndex);
      await loadAndPlaySong(prevSong as MediaItem);
    }
  };
  const toggleShuffle = () => {
    const newShuffleState = !isShuffle;
    AsyncStorage.setItem('isShuffle', newShuffleState.toString());
    setIsShuffle(newShuffleState);
    if (!currentSong) return; 
    if (newShuffleState) {
      const queueToShuffle = [...originalQueue];
      const currentSongId = currentSong.id;
      const indexToRemove = queueToShuffle.findIndex(id => id === currentSongId);
      if (indexToRemove > -1) {
        queueToShuffle.splice(indexToRemove, 1);
      }
      const shuffledRest = shuffleArray(queueToShuffle);
      const newQueue = [currentSongId, ...shuffledRest];
      setPlayQueue(newQueue);
      setCurrentIndex(0);
    } else {
      const newIndex = originalQueue.findIndex(id => id === currentSong.id);
      setPlayQueue(originalQueue);
      setCurrentIndex(newIndex);
    }
  };
  const cycleRepeatMode = () => {
    let newRepeatMode: RepeatMode = 'all';
    if (repeatMode === 'off') newRepeatMode = 'all';
    else if (repeatMode === 'all') newRepeatMode = 'one';
    else if (repeatMode === 'one') newRepeatMode = 'off';
    AsyncStorage.setItem('repeatMode', newRepeatMode);
    setRepeatMode(newRepeatMode);
  };
  const togglePlayPause = async () => {
    if (!soundRef.current) return;
    if (isPlaying) {
      await soundRef.current.pauseAsync();
      setIsPlaying(false);
    } else {
      await soundRef.current.playAsync();
      setIsPlaying(true);
    }
  };
  
  // --- MUDANÇA FINAL: Adicionar ao 'value' ---
  const value = {
    currentSong,
    isPlaying,
    isShuffle,
    repeatMode,
    playFromQueue,
    togglePlayPause,
    playNext,
    playPrevious,
    toggleShuffle,
    cycleRepeatMode,
    playQueue,
    currentIndex,
    isSyncing,
    setIsSyncing,
    playSongFromQueue,
    
    playbackStatus, // <-- ADICIONADO
    seekToPosition, // <-- ADICIONADO
  };

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
};

function shuffleArray<T>(array: T[]): T[] {
  let currentIndex = array.length, randomIndex;
  while (currentIndex !== 0) {
    randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex--;
    [array[currentIndex], array[randomIndex]] = [
      array[randomIndex], array[currentIndex]];
  }
  return array;
}


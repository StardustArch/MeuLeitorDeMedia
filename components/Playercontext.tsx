import React, { createContext, useState, ReactNode, useEffect, useRef } from 'react';
import { Audio, AVPlaybackStatus } from 'expo-av';
// 1. IMPORT CORRETO (baseado no seu ficheiro)
import { recordPlay, getMediaById, updateMediaMetadata } from '../app/database'; 
import AsyncStorage from '@react-native-async-storage/async-storage';
import MusicInfo from 'expo-music-info-2';

// 2. TIPO 'MediaItem' (com 'artist' - como no seu database.js)
type MediaItem = {
  id: number;
  uri: string;
  title: string | null;
  duration: number;
  play_count: number;
  artist: string | null; // <-- O único campo de metadados
};

type RepeatMode = 'off' | 'one' | 'all';

type PlayerStatus = {
  isLoaded: boolean;
  positionMillis: number;
  durationMillis: number;
};

// 3. ATUALIZAR O 'PlayerContextType' (para corresponder ao seu DB)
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
  playbackStatus: PlayerStatus | null;
  seekToPosition: (millis: number) => void;
};

export const PlayerContext = createContext<PlayerContextType | undefined>(undefined);

const initialPlaybackStatus: PlayerStatus = {
  isLoaded: false,
  positionMillis: 0,
  durationMillis: 1, 
};

export const PlayerProvider = ({ children }: { children: ReactNode }) => {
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
  const [playbackStatus, setPlaybackStatus] = useState<PlayerStatus | null>(initialPlaybackStatus);
  const soundRef = useRef<Audio.Sound | null>(null);

  // ... (useEffect de Audio.setAudioModeAsync) ...
  useEffect(() => { /* ... */ }, []);
  // ... (useEffect para carregar definições) ...
  useEffect(() => { /* ... */ }, []);
  // ... (useEffect para 'didJustFinish') ...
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
   * 5. 'loadAndPlaySong' ATUALIZADO (com Lógica de Cache CORRIGIDA)
   */
  const loadAndPlaySong = async (song: MediaItem) => {
    if (soundRef.current) {
      await soundRef.current.unloadAsync();
    }
    
    setPlaybackStatus(initialPlaybackStatus);
    
    if (!isSyncing) {
      await recordPlay(song.id);
    } else {
      console.log('SYNC EM CURSO: "recordPlay" ignorado.');
    }
    
    let songToPlay = { ...song };

    // --- A LÓGICA DE CACHE (CORRIGIDA) ---
    // Se 'artist' for 'null', significa que NUNCA verificámos
    if (songToPlay.artist === null) {
      console.log(`Metadados não encontrados no cache do DB. Buscando para: ${song.uri}`);
      try {
        const info = await (MusicInfo as any).getMusicInfoAsync(song.uri, {
          title: true,
          artist: true
        });
        
        // Prepara o 'metadata' para salvar
        const metadataToSave: { title: string, artist: string } = {
          // Se 'info.title' existir, usa-o. Se não, mantém o título antigo (nome do ficheiro)
          title: info?.title || songToPlay.title,
          // Se 'info.artist' existir, usa-o. Se não, guarda "" (vazio)
          artist: info?.artist || "" 
        };
        
        console.log("Metadados para salvar:", metadataToSave);

        // 1. Atualiza a nossa variável local
        songToPlay = { ...songToPlay, ...metadataToSave };
        
        // 2. SALVA NO DB PARA A PRÓXIMA VEZ
        await updateMediaMetadata(song.id, metadataToSave);

      } catch (e) {
        console.warn("Falha ao ler metadados com 'expo-music-info-2'", e);
        // Mesmo se falhar, guardamos como "verificado" para não tentar de novo
        await updateMediaMetadata(song.id, { 
          title: songToPlay.title || undefined, // Manter o título original
          artist: "" 
        });
        songToPlay.artist = "";
      }
    } else {
      // 'artist' é "" (falhou antes) ou "Nome do Artista" (sucesso antes)
      // Em ambos os casos, carregamos do cache.
      console.log(`Metadados carregados do cache do DB para: ${song.title}`);
    }
    // --- FIM DA LÓGICA DE CACHE ---
    
    try {
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: songToPlay.uri },
        { shouldPlay: true, progressUpdateIntervalMillis: 1000 } 
      );
      
      newSound.setOnPlaybackStatusUpdate((status: AVPlaybackStatus) => {
        if (!status.isLoaded) return;
        setPlaybackStatus({
          isLoaded: true,
          positionMillis: status.positionMillis,
          durationMillis: status.durationMillis || 1,
        });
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

  const seekToPosition = async (millis: number) => {
    await soundRef.current?.setPositionAsync(millis);
  };

  // ... (O resto do seu PlayerContext.tsx está PERFEITO) ...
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
    // O 'song' que passamos aqui é o SIMPLES (do DB)
    // O 'loadAndPlaySong' vai enriquecê-lo
    await loadAndPlaySong(song); 
  };
  const playSongFromQueue = async (song: MediaItem, index: number) => {
    setCurrentIndex(index);
    // 'song' aqui é o item SIMPLES da lista 'queueDetails'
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
    // 'nextSong' é o item COMPLETO (com 'artist') do DB
    const nextSong = (await getMediaById(nextSongId)); 
    if (nextSong) {
      setCurrentIndex(nextIndex);
      await loadAndPlaySong(nextSong);
    }
  };
  const playPrevious = async () => {
    if (playQueue.length === 0) return;
    let prevIndex = currentIndex - 1;
    if (prevIndex < 0) {
      prevIndex = playQueue.length - 1;
    }
    const prevSongId = playQueue[prevIndex];
    // 'prevSong' é o item COMPLETO (com 'artist') do DB
    const prevSong = (await getMediaById(prevSongId));
    if (prevSong) {
      setCurrentIndex(prevIndex);
      await loadAndPlaySong(prevSong);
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
    playbackStatus,
    seekToPosition,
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


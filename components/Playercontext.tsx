import React, { createContext, useState, ReactNode, useEffect, useRef } from 'react';
// --- MUDANÇA 1: Mudar os imports para a nova API 'expo-audio' ---
import { 
  useAudioPlayer, 
  useAudioPlayerStatus, 
  AudioPlayer, 
  AudioStatus, 
  setAudioModeAsync 
} from 'expo-audio';
// -----------------------------------------------------------

import { recordPlay, getMediaById, updateMediaMetadata } from '../database'; 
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
  cover_uri?: string | undefined;
  cover_mime?: string | undefined;
};

type RepeatMode = 'off' | 'one' | 'all';

// 3. TIPO 'PlaybackStatus' (para a barra de progresso)
// (Este tipo personalizado continua a ser útil para a nossa UI)
type PlayerStatus = {
  isLoaded: boolean;
  positionMillis: number;
  durationMillis: number;
};

// 4. ATUALIZAR O 'PlayerContextType' (para corresponder ao seu DB)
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
  // --- MUDANÇA 5: Usar os novos Hooks 'expo-audio' ---
  const player = useAudioPlayer(null);
  const status: AudioStatus = useAudioPlayerStatus(player);
  // ----------------------------------------------------

  // States que ainda controlamos
  const [currentSong, setCurrentSong] = useState<MediaItem | null>(null);
  const [playQueue, setPlayQueue] = useState<number[]>([]);
  const [originalQueue, setOriginalQueue] = useState<number[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [isSyncing, setIsSyncing] = useState(false);
  
  // MUDANÇA 6: 'useEffect' para o modo de Áudio
  useEffect(() => {
    setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionModeAndroid: 'duckOthers', 
    });
  }, []);

  // ... (useEffect para carregar definições - sem alterações) ...
  useEffect(() => { 
    const loadSettings = async () => {
      try {
        const storedRepeat = await AsyncStorage.getItem('repeatMode');
        const storedShuffle = await AsyncStorage.getItem('isShuffle');
        if (storedRepeat) setRepeatMode(storedRepeat as RepeatMode);
        if (storedShuffle) setIsShuffle(storedShuffle === 'true');
        console.log('Definições carregadas:', {storedRepeat, storedShuffle});
      } catch (e) {
        console.error('Falha ao carregar definições', e);
      }
    };
    loadSettings();
   }, []);
   
  // MUDANÇA 7: 'useEffect' para "Auto-Next"
  useEffect(() => {
    // Usamos 'status.isLoaded' para garantir que o player não está "morto"
    if (status.isLoaded && status.didJustFinish) {
      console.log('Música acabou, a decidir o que fazer (com hook)...');
      if (repeatMode === 'one') {
        console.log('A repetir a mesma música');
        player.seekTo(0);
        player.play();
      } else {
        console.log('A chamar playNext()');
        playNext(true);
      }
    }
  }, [status.isLoaded, status.didJustFinish]); // Ouve ambas as propriedades

  /**
   * MUDANÇA 8: 'loadAndPlaySong' RE-ORDENADO para ser INSTANTÂNEO
   */
  const loadAndPlaySong = async (song: MediaItem) => {
    
    // --- PASSO 1: TOCA A MÚSICA IMEDIATAMENTE ---
    // (O 'replace' pára a música antiga e carrega a nova)
    try {
      player.replace({ uri: song.uri });
      player.play();
      // A UI vai mostrar o 'title' antigo (nome do ficheiro) por um segundo
      setCurrentSong(song); 
    } catch (error) {
      console.error('Erro ao carregar o som:', error);
      return; // Se falhar, não continua
    }
    // ---------------------------------------------
    
    // --- PASSO 2: FAZER O TRABALHO LENTO EM SEGUNDO PLANO ---

    
    let songToPlay = { ...song };

    // --- LÓGICA DE CACHE (Correta, mas agora corre em 2º plano) ---
    if (songToPlay.artist === null) {
      console.log(`Buscando metadados (2º plano) para: ${song.uri}`);
      try {
        const info = await (MusicInfo as any).getMusicInfoAsync(song.uri, {
          title: true,
          artist: true
        });
        
        const metadataToSave: { title: string, artist: string } = {
          title: info?.title || songToPlay.title,
          artist: info?.artist || "" 
        };
        console.log(metadataToSave)
        songToPlay = { ...songToPlay, ...metadataToSave };
        await updateMediaMetadata(song.id, metadataToSave);
           if (metadataToSave) {
        setCurrentSong(songToPlay);
    }
      } catch (e) {
        console.warn("Falha ao ler metadados com 'expo-music-info-2'", e);
        await updateMediaMetadata(song.id, { 
          title: songToPlay.title || undefined,
          artist: "" 
        });
        songToPlay.artist = "";
      }
    } else {
      console.log(`Metadados carregados do cache do DB para: ${song.title}`);
    }
    // --- FIM DA LÓGICA DE CACHE ---
    
    // --- PASSO 3: ATUALIZAR A UI (com metadados) ---
    // (Se a música atual ainda for a mesma, atualiza a UI com o artista)
    // if (player.source?.uri === songToPlay.uri) {
    //     setCurrentSong(songToPlay);
    // }
  };

  // 🔥 Atualiza o play_count assim que a música começa MESMO a tocar
const lastRecordedId = useRef<number | null>(null);

useEffect(() => {
  if (status.playing && currentSong) {
    if (lastRecordedId.current !== currentSong.id) {
      console.log(`🎧 Música começou: ${currentSong.title} (ID: ${currentSong.id})`);
      recordPlay(currentSong.id)
        .then(() => {
          console.log(`✅ Play registado manualmente para ID: ${currentSong.id}`);
          lastRecordedId.current = currentSong.id;
        })
        .catch(err => console.error('Erro ao registar play manual:', err));
    }
  }
  // Quando parar de tocar, reseta para poder registar novamente
  if (!status.playing) {
    lastRecordedId.current = null;
  }
}, [status.playing, currentSong]);


  // MUDANÇA 9: 'seekToPosition' (usa segundos)
  const seekToPosition = (millis: number) => {
    const seconds = millis / 1000;
    player.seekTo(seconds);
  };
  // -----------------------------

  // ... (playFromQueue - sem alterações, agora será rápido) ...
  const playFromQueue = async (song: MediaItem, queueSource: number[]) => {
    // --- MUDANÇA 10: PÁRA A MÚSICA IMEDIATAMENTE ---
    player.pause(); 
    // ------------------------------------------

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
  
  // ... (playSongFromQueue - sem alterações, agora será rápido) ...
  const playSongFromQueue = async (song: MediaItem, index: number) => {
    // --- MUDANÇA 10: PÁRA A MÚSICA IMEDIATAMENTE ---
    player.pause();
    // ------------------------------------------
    
    setCurrentIndex(index);
    await loadAndPlaySong(song); 
  };
  
  // ... (playNext - sem alterações, agora será rápido) ...
  const playNext = async (didJustFinish = false) => {
    if (playQueue.length === 0) return;
    
    // --- MUDANÇA 10: PÁRA A MÚSICA IMEDIATAMENTE (se for clique manual) ---
    if (!didJustFinish) {
      player.pause();
    }
    // -----------------------------------------------------------------

    let nextIndex = currentIndex + 1;
    if (nextIndex >= playQueue.length) {
      if (repeatMode === 'all') {
        nextIndex = 0;
      } else {
        if (didJustFinish) {
          setCurrentSong(null);
          player.replace(null); // Limpa o player
          return;
        }
        nextIndex = 0;
      }
    }
    const nextSongId = playQueue[nextIndex];
    const nextSong = (await getMediaById(nextSongId)); 
    if (nextSong) {
      setCurrentIndex(nextIndex);
      await loadAndPlaySong(nextSong);
    }
  };
  
  // ... (playPrevious - sem alterações, agora será rápido) ...
  const playPrevious = async () => {
    if (playQueue.length === 0) return;

    // --- MUDANÇA 10: PÁRA A MÚSICA IMEDIATAMENTE ---
    player.pause();
    // ------------------------------------------

    let prevIndex = currentIndex - 1;
    if (prevIndex < 0) {
      prevIndex = playQueue.length - 1;
    }
    const prevSongId = playQueue[prevIndex];
    const prevSong = (await getMediaById(prevSongId));
    if (prevSong) {
      setCurrentIndex(prevIndex);
      await loadAndPlaySong(prevSong);
    }
  };
  
  // ... (toggleShuffle - sem alterações, ainda funciona) ...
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
  
  // ... (cycleRepeatMode - sem alterações, ainda funciona) ...
  const cycleRepeatMode = () => {
    let newRepeatMode: RepeatMode = 'all';
    if (repeatMode === 'off') newRepeatMode = 'all';
    else if (repeatMode === 'all') newRepeatMode = 'one';
    else if (repeatMode === 'one') newRepeatMode = 'off';
    AsyncStorage.setItem('repeatMode', newRepeatMode);
    setRepeatMode(newRepeatMode);
  };

  // MUDANÇA 11: 'togglePlayPause' (sem 'async', sem 'await')
  const togglePlayPause = () => {
    if (status.playing) {
      player.pause();
    } else {
      player.play();
    }
  };

  // MUDANÇA 12: O 'value' final
  const simplePlaybackStatus: PlayerStatus = {
    isLoaded: status.isLoaded,
    positionMillis: (status.currentTime || 0) * 1000,
    durationMillis: (status.duration || 1) * 1000,
  };
  
  const value = {
    currentSong,
    isPlaying: status.playing, // <-- Usar o estado do hook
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
    playbackStatus: simplePlaybackStatus, // <-- Passar o estado traduzido
    seekToPosition,
  };

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
};

// ... (Função shuffleArray - sem alterações) ...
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


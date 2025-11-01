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
  // Criamos um player que não carrega nenhuma fonte (null) no início
  const player = useAudioPlayer(null);
  // O 'useAudioPlayerStatus' dá-nos o estado em tempo real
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
  
  // (Os states [sound], [isPlaying] e [playbackStatus] foram removidos
  //  porque os hooks 'useAudioPlayer' e 'useAudioPlayerStatus' tratam disso)

  // O 'soundRef' já não é necessário
  // const soundRef = useRef<Audio.Sound | null>(null);
  
  // (O 'didJustFinish' é agora tratado por um 'useEffect' que 'ouve' o 'status')

  // MUDANÇA 6: 'useEffect' para o modo de Áudio
  useEffect(() => {
    // Usamos o 'setAudioModeAsync' importado
    setAudioModeAsync({
      allowsRecording: false, // (Da nova documentação)
      playsInSilentMode: true,
      shouldPlayInBackground: true, // <-- PERMITE SEGUNDO PLANO
      interruptionModeAndroid: 'duckOthers', 
    });
    // (Já não precisamos de cleanup, o hook 'useAudioPlayer' trata disso)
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
   
  // MUDANÇA 7: 'useEffect' para "Auto-Next" (o antigo 'didJustFinish')
  //    Este 'useEffect' ouve o 'status' do hook 'useAudioPlayerStatus'
  useEffect(() => {
    if (status.didJustFinish) {
      console.log('Música acabou, a decidir o que fazer (com hook)...');
      if (repeatMode === 'one') {
        console.log('A repetir a mesma música');
        player.seekTo(0); // A nova API usa segundos
        player.play();
      } else {
        console.log('A chamar playNext()');
        playNext(true);
      }
    }
  }, [status.didJustFinish]); // Ouve a propriedade 'didJustFinish'

  /**
   * MUDANÇA 8: 'loadAndPlaySong' refatorado para 'expo-audio'
   */
  const loadAndPlaySong = async (song: MediaItem) => {
    // (Já não precisamos de 'unloadAsync', o 'player.replace' trata disso)
    
    if (!isSyncing) {
      await recordPlay(song.id);
    } else {
      console.log('SYNC EM CURSO: "recordPlay" ignorado.');
    }
    
    let songToPlay = { ...song };

    // --- LÓGICA DE CACHE (A sua lógica corrigida, sem alterações) ---
    if (songToPlay.artist === null) {
      console.log(`Metadados não encontrados no cache do DB. Buscando para: ${song.uri}`);
      try {
        const info = await (MusicInfo as any).getMusicInfoAsync(song.uri, {
          title: true,
          artist: true
        });
        
        const metadataToSave: { title: string, artist: string } = {
          title: info?.title || songToPlay.title,
          artist: info?.artist || "" 
        };
        
        songToPlay = { ...songToPlay, ...metadataToSave };
        await updateMediaMetadata(song.id, metadataToSave);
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
    
    try {
      // Usamos 'player.replace' em vez de 'createAsync'
      player.replace({ uri: songToPlay.uri });
      player.play();
      
      setCurrentSong(songToPlay);
      // (Não precisamos de 'setIsPlaying', o 'status.playing' trata disso)

    } catch (error) {
      console.error('Erro ao carregar o som:', error);
    }
  };

  // MUDANÇA 9: 'seekToPosition' (usa segundos)
  const seekToPosition = (millis: number) => {
    const seconds = millis / 1000;
    player.seekTo(seconds);
  };
  // -----------------------------

  // ... (playFromQueue - sem alterações, ainda funciona) ...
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
  
  // ... (playSongFromQueue - sem alterações, ainda funciona) ...
  const playSongFromQueue = async (song: MediaItem, index: number) => {
    setCurrentIndex(index);
    await loadAndPlaySong(song); 
  };
  
  // ... (playNext - sem alterações, ainda funciona) ...
  const playNext = async (didJustFinish = false) => {
    if (playQueue.length === 0) return;
    let nextIndex = currentIndex + 1;
    if (nextIndex >= playQueue.length) {
      if (repeatMode === 'all') {
        nextIndex = 0;
      } else {
        if (didJustFinish) {
          setCurrentSong(null);
          // (Não precisamos de 'setIsPlaying' ou 'unloadAsync')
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
  
  // ... (playPrevious - sem alterações, ainda funciona) ...
  const playPrevious = async () => {
    if (playQueue.length === 0) return;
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

  // MUDANÇA 10: 'togglePlayPause' (sem 'async', sem 'await')
  const togglePlayPause = () => {
    if (status.playing) {
      player.pause();
    } else {
      player.play();
    }
  };

  // MUDANÇA 11: O 'value' final
  // (Traduzir o 'status' do hook para o nosso 'PlayerStatus' que a UI espera)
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


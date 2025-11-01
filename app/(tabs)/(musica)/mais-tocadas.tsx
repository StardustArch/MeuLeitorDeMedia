import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import React, { useState, useContext, useCallback, useEffect } from 'react'; // <-- Adicionado useEffect
import { 
    FlatList, 
    View, 
    StyleSheet, 
    ActivityIndicator,
    TouchableOpacity
} from 'react-native';
import { Image } from 'expo-image'; 

import { useFocusEffect } from 'expo-router';
import { useNavigation } from '@react-navigation/native';

// (Assumindo que 'database' está em 'app/')
import { getMostPlayedMusic, getMostPlayedMusicIds } from '../../../database';
import { PlayerContext } from '../../../components/Playercontext';

// 2. TIPO 'MediaItem' ATUALIZADO (para corresponder ao PlayerContext)
type MediaItem = {
  id: number;
  uri: string;
  title: string | null;
  duration: number;
  play_count: number;
  artist: string | null; // <-- Único campo de metadados
};

const placeholderCover = require('@/assets/images/icon.png'); 

export default function MaisTocadasScreen() {
  const [mostPlayed, setMostPlayed] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true); // <-- Mantém-se
  
  // --- MUDANÇA 1: Adicionar o 'lock' de carregamento inicial ---
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  // --------------------------------------------------------

  const context = useContext(PlayerContext);
  const navigation = useNavigation();

  if (!context) {
    // ... (Verificação de segurança)
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText type="subtitle" style={{color: 'red'}}>
          Erro Fatal: PlayerContext não foi encontrado.
        </ThemedText>
      </ThemedView>
    );
  }

  const { playFromQueue } = context;

  // --- MUDANÇA 2: 'useEffect' (só corre 1 vez) ---
  // Este hook agora faz o carregamento "pesado" inicial.
  useEffect(() => {
    const runInitialLoad = async () => {
      setIsLoading(true); // <-- Mostra "Loading..." SÓ na primeira vez
      const data = await getMostPlayedMusic();
      setMostPlayed(data as MediaItem[]);
      setIsLoading(false);
      setInitialLoadDone(true); // <-- Marca como "feito"
    };
    
    runInitialLoad();
  }, []); // <-- O '[]' vazio garante que isto só corre 1 vez

  // --- MUDANÇA 3: 'useFocusEffect' (agora é "silencioso") ---
useFocusEffect(
    useCallback(() => {
      if (!initialLoadDone) return;
      
      // Atrasar a busca para permitir que a animação da tab termine
      const timer = setTimeout(() => {
        console.log("Foco em Mais Tocadas, refresh silencioso (atrasado)...");
        
        getMostPlayedMusic().then(data => {
          setMostPlayed(data as MediaItem[]);
        });
      }, 0); // 0ms é suficiente

      // Limpar o timer se o utilizador sair do ecrã rapidamente
      return () => clearTimeout(timer);

    }, [initialLoadDone]) 
  );
  // ---------------------------------------------------------

  // A função 'loadMostPlayed' foi incorporada nos hooks acima
  
  const handlePlay = async (item: MediaItem) => {
    const mostPlayedIds = await getMostPlayedMusicIds();
    playFromQueue(item, mostPlayedIds);
    // @ts-ignore
    navigation.navigate('player');
  };

  // --- Renderização ---

  if (isLoading) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ActivityIndicator size="large" />
      </ThemedView>
    );
  }

  if (mostPlayed.length === 0) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText type="title">Músicas Mais Tocadas</ThemedText>
        <ThemedText>Nenhuma música foi tocada ainda.</ThemedText>
      </ThemedView>
    );
  }

  // (renderItem - sem alterações)
  return (
    <FlatList
      data={mostPlayed}
      keyExtractor={(item) => item.id.toString()}
      renderItem={({ item, index }) => ( 
        <TouchableOpacity onPress={() => handlePlay(item)}>
          <View style={styles.listItem}>
            <ThemedText style={styles.rankText}>{index + 1}</ThemedText>
            
            <Image
              style={styles.coverImage}
              source={placeholderCover}
              transition={300}
            />
            
            <View style={styles.textContainer}>
              <ThemedText style={styles.title} numberOfLines={1}>
                {item.title || 'Título Desconhecido'}
              </ThemedText>
              <ThemedText style={styles.artist} numberOfLines={1}>
                {item.artist || 'Artista Desconhecido'}
              </ThemedText>
            </View>

            <View style={styles.playCountContainer}>
              <ThemedText style={styles.playCount}>{item.play_count}</ThemedText>
              <ThemedText style={styles.playCountLabel}>plays</ThemedText>
            </View>
          </View>
        </TouchableOpacity>
      )}
    />
  );
}

// (Estilos - sem alterações)
const styles = StyleSheet.create({
    centerContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      gap: 10
    },
    listItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 15,
      paddingVertical: 15, 
      borderBottomWidth: 1,
      borderBottomColor: '#333'
    },
    rankText: {
      fontSize: 16,
      fontWeight: 'bold',
      marginRight: 15,
      minWidth: 20,
      textAlign: 'center',
    },
    coverImage: {
      width: 50,
      height: 50,
      borderRadius: 4,
      marginRight: 15,
    },
    textContainer: {
      flex: 1,
    },
    title: {
      fontWeight: 'bold',
      fontSize: 16
    },
    artist: {
      fontSize: 14,
      opacity: 0.8,
    },
    playCountContainer: {
      alignItems: 'flex-end',
      marginLeft: 10,
    },
    playCount: {
      fontSize: 16,
      fontWeight: 'bold',
    },
    playCountLabel: {
      fontSize: 10,
      opacity: 0.7,
    }
});


import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import React, { useState, useEffect, useContext, useCallback } from 'react';
import { 
    FlatList, 
    Button, 
    StyleSheet, 
    ActivityIndicator,
    TouchableOpacity,
    Dimensions,
    View
} from 'react-native';
import { Image } from 'expo-image'; 
// --- MUDANÇA 1: Importar o 'useRouter' ---
import { useFocusEffect, useRouter } from 'expo-router'; 
import * as MediaLibrary from 'expo-media-library';

// (Assumindo que 'database' e 'Playercontext' estão na raiz)
import { syncMediaItems, getVideosPaginated } from '../../../database'; 
import { PlayerContext } from '../../../components/Playercontext';

// (O tipo MediaItem simples, que vem da BD)
type MediaItem = {
  id: number;
  uri: string;
  title: string | null;
  duration: number;
  play_count: number;
};

const PAGE_SIZE = 21; // Múltiplo de 3 para a grelha
const NUM_COLUMNS = 3;
// Calcular o tamanho de cada item da grelha
const { width } = Dimensions.get('window');
const ITEM_SIZE = (width / NUM_COLUMNS) - 10; // (Tamanho - margem)

const placeholderCover = require('@/assets/images/icon.png'); 

export default function GaleriaVideosScreen() {
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [videoFiles, setVideoFiles] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);
  
  // --- MUDANÇA 2: Inicializar o 'router' ---
  const router = useRouter();
  const context = useContext(PlayerContext);
  if (!context) return null; // (Verificação de erro)
  
  const { setIsSyncing } = context;

  // ... (useFocusEffect - sem alterações) ...
  useFocusEffect(
    useCallback(() => {
      // Esta função 'loadScreenData' agora faz o que o 'handleInitialLoad' fazia
      const loadScreenData = async () => {
        setIsLoading(true); // Começa sempre a carregar quando ganha foco
        setVideoFiles([]); 
        setOffset(0);
        setHasMore(true);

        const { status } = await MediaLibrary.requestPermissionsAsync();
        if (status !== 'granted') {
          setPermissionGranted(false);
          setIsLoading(false);
          return;
        }
        setPermissionGranted(true);
        
        // 1. CARREGAR VÍDEOS (Leitura)
        const initialFiles: string | any[] | ((prevState: MediaItem[]) => MediaItem[])[] = await getVideosPaginated(PAGE_SIZE, 0);
        setVideoFiles(initialFiles);
        setOffset(PAGE_SIZE);
        if (initialFiles.length < PAGE_SIZE) setHasMore(false);
        else setHasMore(true);
        setIsLoading(false); 

        // 2. SINCRONIZAR EM SEGUNDO PLANO (Escrita)
        // (Não precisamos de 'await' aqui, deixamos correr em 2º plano)
        syncInBackground();
      };
      
      loadScreenData();
    }, []) // O 'useCallback' com '[]' garante que a *função* não é recriada
  );

  // ... (syncInBackground - sem alterações) ...
  const syncInBackground = async () => {
    console.log("A iniciar sincronização em segundo plano...");
    try {
        setIsSyncing(true);
        const assets = await MediaLibrary.getAssetsAsync({
            mediaType: 'video',
            first: 1000,
        });
        
        await syncMediaItems(assets.assets);
        console.log("Sincronização em segundo plano concluída.");
        setIsSyncing(false); 

    } catch (e) {
      console.error("Erro na sincronização de vídeos:", e);
      setIsSyncing(false);
    }
  };

  // ... (loadMoreVideos - sem alterações) ...
  const loadMoreVideos = async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    
    console.log(`A carregar mais vídeos... (offset: ${offset})`);
    const newFiles = await getVideosPaginated(PAGE_SIZE, offset) as MediaItem[];
    if (newFiles.length > 0) {
        setVideoFiles(prevFiles => [...prevFiles, ...newFiles]);
        setOffset(prevOffset => prevOffset + newFiles.length);
    }
    if (newFiles.length < PAGE_SIZE) {
        setHasMore(false);
    }
    setIsLoadingMore(false);
  };

  // --- MUDANÇA 3: Atualizar o 'handlePlayVideo' ---
  const handlePlayVideo = (item: MediaItem) => {
    console.log("A navegar para o player de vídeo:", item.uri);
    // Navega para o ecrã 'player-video' e passa os parâmetros
    router.push({ 
      pathname: '/player-video', 
      params: { uri: item.uri, id: item.id } 
    });
  };
  // ------------------------------------------------

  // --- Funções de Renderização (Restauradas) ---
  if (isLoading) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ActivityIndicator size="large" />
        <ThemedText>A carregar vídeos...</ThemedText>
      </ThemedView>
    );
  }
  if (permissionGranted === false) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText type="subtitle">Permissão Negada</ThemedText>
        <Button title="Tentar Novamente" onPress={() => useFocusEffect(useCallback(() => { /* ... */ }, []))} />
      </ThemedView>
    );
  }
  if (!isLoading && videoFiles.length === 0) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText type="subtitle">Nenhum vídeo encontrado</ThemedText>
      </ThemedView>
    );
  }
  const renderFooter = () => { 
    if (!isLoadingMore) return null;
    return <ActivityIndicator style={{ paddingVertical: 20 }} />;
  };
  // -------------------------------------------------

  return (
   <FlatList
      data={videoFiles}
      keyExtractor={(item) => item.id.toString()}
      numColumns={NUM_COLUMNS}
      contentContainerStyle={styles.gridContainer}
      renderItem={({ item }) => (
        <TouchableOpacity 
            style={styles.gridItem} 
            onPress={() => handlePlayVideo(item)}
        >
          <Image
            style={styles.thumbnail}
            source={{ uri: item.uri }}
            placeholder={placeholderCover}
            transition={300}
          />
          <View style={styles.durationBadge}>
            <ThemedText style={styles.durationText}>
              {(item.duration / 60).toFixed(2)}
            </ThemedText>
          </View>
        </TouchableOpacity>
      )}
      onEndReached={loadMoreVideos} 
      onEndReachedThreshold={0.5} 
      ListFooterComponent={renderFooter} 
    />
  );
}

// 6. ESTILOS PARA A GRELHA
const styles = StyleSheet.create({
    centerContainer: { 
      flex: 1, 
      justifyContent: 'center', 
      alignItems: 'center', 
      gap: 10 
    },
    gridContainer: {
        padding: 5,
    },
    gridItem: {
        width: ITEM_SIZE,
        height: ITEM_SIZE * 1.5,
        margin: 5,
        position: 'relative',
    },
    thumbnail: {
        width: '100%',
        height: '100%',
        borderRadius: 4,
    },
    durationBadge: {
        position: 'absolute',
        bottom: 5,
        right: 5,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        paddingHorizontal: 5,
        paddingVertical: 2,
        borderRadius: 3,
    },
    durationText: {
        color: 'white',
        fontSize: 10,
        fontWeight: 'bold',
    }
});


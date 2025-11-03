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
import { useFocusEffect, useRouter } from 'expo-router';
import * as MediaLibrary from 'expo-media-library';

import { syncMediaItems, getVideosPaginated } from '../../../database';
import { PlayerContext } from '../../../components/Playercontext';

type MediaItem = {
  id: number;
  uri: string;
  title: string | null;
  duration: number;
  play_count: number;
};

// --- MUDANÇA 1: Adeus Paginação ---
const VIDEO_LIMIT = 20; // Vamos buscar os 20 vídeos de uma vez
const NUM_COLUMNS = 3;
const { width } = Dimensions.get('window');
const ITEM_SIZE = (width / NUM_COLUMNS) - 10;

const placeholderCover = require('@/assets/images/icon.png');

export default function GaleriaVideosScreen() {
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [videoFiles, setVideoFiles] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // --- MUDANÇA 2: Remover states de paginação ---
  // [isLoadingMore, setIsLoadingMore]
  // [hasMore, setHasMore]
  // [offset, setOffset]
  // ...Foram removidos.
  
  const [initialLoadDone, setInitialLoadDone] = useState(false);

  const router = useRouter();
  const context = useContext(PlayerContext);
  if (!context) return null;
  
  const { setIsSyncing } = context;

  // --- MUDANÇA 3: 'useEffect' (Carrega TODOS 20) ---
  useEffect(() => {
    const handleInitialLoad = async () => {
      setIsLoading(true);
      setVideoFiles([]);

      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== 'granted') {
        setPermissionGranted(false);
        setIsLoading(false);
        return;
      }
      setPermissionGranted(true);
      
      // 1. CARREGAR VÍDEOS (Leitura)
      console.log(`A carregar ${VIDEO_LIMIT} vídeos...`);
      const initialFiles = await getVideosPaginated(VIDEO_LIMIT, 0) as MediaItem[];
      setVideoFiles(initialFiles);
      
      setIsLoading(false);
      setInitialLoadDone(true); 

      // 2. SINCRONIZAR EM SEGUNDO PLANO
      syncInBackground();
    };
    
    handleInitialLoad();
  }, []);

  // --- MUDANÇA 4: 'useFocusEffect' (Atualiza TODOS 20) ---
  useFocusEffect(
    useCallback(() => {
      if (!initialLoadDone) return;

      console.log(`Foco na Galeria, refresh silencioso (${VIDEO_LIMIT})...`);
      
      // Apenas busca os 20 vídeos de novo para atualizar
      getVideosPaginated(VIDEO_LIMIT, 0).then(files => {
          setVideoFiles(files as MediaItem[]);
      });
      
    }, [initialLoadDone]) // (offset foi removido das dependências)
  );
  
  // (syncInBackground - Já está correto com 'first: 20')
  const syncInBackground = async () => {
    console.log("A iniciar sincronização em segundo plano (limite de 20)...");
    try {
        setIsSyncing(true);
        const assets = await MediaLibrary.getAssetsAsync({
            mediaType: 'video',
            first: 20, // Combina com o VIDEO_LIMIT
        });
        
        await syncMediaItems(assets.assets);
        console.log("Sincronização em segundo plano concluída.");
        setIsSyncing(false); 

    } catch (e) {
      console.error("Erro na sincronização de vídeos:", e);
      setIsSyncing(false);
    }
  };

  // --- MUDANÇA 5: Remover 'loadMoreVideos' e 'renderFooter' ---
  // const loadMoreVideos = async () => { ... } // DELETADA
  // const renderFooter = () => { ... } // DELETADA

  // (handlePlayVideo - sem alterações)
  const handlePlayVideo = (item: MediaItem) => {
    console.log("A navegar para o player de vídeo:", item.uri);
    router.push({ 
      pathname: '/player-video', 
      params: { uri: item.uri, id: item.id } 
    });
  };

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
        <Button title="Tentar Novamente" onPress={() => {}} /> 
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
      // --- MUDANÇA 6: Paginação Removida da FlatList ---
      // onEndReached={loadMoreVideos} 
      // onEndReachedThreshold={0.5} 
      // ListFooterComponent={renderFooter}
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
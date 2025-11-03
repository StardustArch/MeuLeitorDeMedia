import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import React, { useState, useEffect, useContext, useCallback } from 'react';
import {
  FlatList,
  View,
  Button,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity
} from 'react-native';
import { Image } from 'expo-image';


import * as MediaLibrary from 'expo-media-library';
import { useNavigation } from '@react-navigation/native';
import { useFocusEffect } from 'expo-router';

// Usando os caminhos que você confirmou que são corretos
import { syncMediaItems, getMusicPaginated, getAllMusicIds } from '../../../database';
import { PlayerContext } from '../../../components/Playercontext';
import { loadMetadataSlowly } from '@/constants/useLazyMetadataLoader';

type MediaItem = {
  id: number;
  uri: string;
  title: string | null;
  duration: number;
  play_count: number;
  artist: string | null;
  cover_uri?: string | undefined;
  cover_mime?: string | undefined;
};

const PAGE_SIZE = 20;

export default function ListaScreen() {
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [musicFiles, setMusicFiles] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);

  // --- MUDANÇA 1: Adicionar o 'lock' de carregamento inicial ---
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  // --------------------------------------------------------

  const navigation = useNavigation();
  const context = useContext(PlayerContext);

  if (!context) {
    // ... (Verificação de segurança)
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText type="subtitle" style={{ color: 'red' }}>
          Erro Fatal: PlayerContext não foi encontrado.
        </ThemedText>
      </ThemedView>
    );
  }
  const placeholderCover = require('@/assets/images/icon.png');

  const { playFromQueue, setIsSyncing } = context;

  // --- MUDANÇA 2: 'useEffect' (só corre 1 vez) ---
  // Este hook agora faz o carregamento "pesado" inicial.
  useEffect(() => {
    const handleInitialLoad = async () => {
      setIsLoading(true);
      setMusicFiles([]);
      setOffset(0);
      setHasMore(true);

      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== 'granted') {
        setPermissionGranted(false);
        setIsLoading(false);
        return;
      }
      setPermissionGranted(true);

      // 1. CARREGAR MÚSICAS PRIMEIRO (LEITURA RÁPIDA)
      console.log("A carregar músicas existentes do banco de dados...");
      const initialFiles = await getMusicPaginated(PAGE_SIZE, 0) as MediaItem[]; // <-- Tipo corrigido
      setMusicFiles(initialFiles);
      setOffset(PAGE_SIZE);

      if (initialFiles.length < PAGE_SIZE) {
        setHasMore(false);
      } else {
        setHasMore(true);
      }
      setIsLoading(false); // <-- UI ESTÁ PRONTA
      setInitialLoadDone(true); // <-- Marca como "feito"

      // 2. SINCRONIZAR EM SEGUNDO PLANO (ESCRITA LENTA)
      syncInBackground();
    };

    handleInitialLoad();
  }, []); // <-- O '[]' vazio garante que isto só corre 1 vez

  useEffect(() => {
    if (musicFiles.length > 0) {
      console.log('Iniciando carregamento lento de metadados...');
      loadMetadataSlowly(musicFiles, 1200, (id, metadata) => {
        setMusicFiles(prev =>
          prev.map(item => item.id === id ? { ...item, ...metadata } : item)
        );
      });
    }
  }, [musicFiles.length]);


  // --- MUDANÇA 3: 'useFocusEffect' (agora é "silencioso") ---
// --- MUDANÇA 3: 'useFocusEffect' (Corrigido) ---
  useFocusEffect(
    useCallback(() => {
      if (!initialLoadDone) return;

      // Se o offset for 0 (primeira carga), busca PAGE_SIZE.
      // Senão, busca *tudo* desde o início (0) até o offset atual (ex: 20, 30...).
      const itemsToFetch = offset === 0 ? PAGE_SIZE : offset;

      const timer = setTimeout(() => {
        console.log(`Foco na ListaScreen, refresh silencioso de ${itemsToFetch} items...`);

        // Busca *todos* os items já carregados (do 0 até o offset atual)
        getMusicPaginated(itemsToFetch, 0).then(files => {
          const music = files as MediaItem[];
          
          setMusicFiles(music); // Define a lista com os 20, 30, etc.
          
          // Define o offset para o valor correto
          setOffset(music.length); 
          
          // Atualiza o 'hasMore'
          setHasMore(music.length === itemsToFetch);
        });
      }, 0); 

      return () => clearTimeout(timer);

    }, [initialLoadDone, offset]) // <-- ADICIONA 'offset' AQUI
  );

  // (syncInBackground - sem alterações)
  const syncInBackground = async () => {
    console.log("A iniciar sincronização em segundo plano...");
    try {
      setIsSyncing(true);
      const assets = await MediaLibrary.getAssetsAsync({
        mediaType: 'audio',
        first: 20,
      });
      await syncMediaItems(assets.assets);
      console.log("Sincronização em segundo plano concluída.");
      setIsSyncing(false);
    } catch (e) {
      console.error("Erro na sincronização em segundo plano:", e);
      setIsSyncing(false);
    }
  };

  // 'loadMoreMusic' (sem alterações)
  const loadMoreMusic = async () => {
    if (isLoadingMore || !hasMore) return;

    setIsLoadingMore(true);
    console.log(`A carregar mais... (offset: ${offset})`);
    const newFiles = await getMusicPaginated(PAGE_SIZE, offset) as MediaItem[];

    if (newFiles.length > 0) {
      // Previne duplicados
      setMusicFiles(prevFiles => {
        const existingIds = new Set(prevFiles.map(f => f.id));
        const newUniqueFiles = newFiles.filter(f => !existingIds.has(f.id));
        return [...prevFiles, ...newUniqueFiles];
      });
      setOffset(prevOffset => prevOffset + newFiles.length);
    }

    if (newFiles.length < PAGE_SIZE) {
      setHasMore(false);
    }

    setIsLoadingMore(false);
  };

  // 'handlePlay' (Correto, usa playFromQueue)
  const handlePlay = async (item: MediaItem) => {
    const allSongIds = await getAllMusicIds();
    playFromQueue(item, allSongIds);
    // @ts-ignore
    navigation.navigate('player');
  };

  // --- Funções de Renderização ---

  if (isLoading) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ActivityIndicator size="large" />
        <ThemedText>A carregar músicas...</ThemedText>
      </ThemedView>
    );
  }

  if (permissionGranted === false) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText type="subtitle">Permissão Negada</ThemedText>
        <Button title="Tentar Novamente" onPress={() => { }} />
      </ThemedView>
    );
  }

  if (musicFiles.length === 0) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText type="subtitle">Nenhuma música encontrada</ThemedText>
        <Button title="Procurar Novamente" onPress={() => { }} />
      </ThemedView>
    );
  }

  const renderFooter = () => {
    if (!isLoadingMore) return null;
    return <ActivityIndicator style={{ paddingVertical: 20 }} />;
  };

  return (
    <FlatList
      data={musicFiles}
      keyExtractor={(item) => item.id.toString()}
      renderItem={({ item }) => (
        <TouchableOpacity onPress={() => handlePlay(item)}>
          <View style={styles.listItem}>
            {/* 1. Lógica da Imagem */}
            {item.cover_uri ? (
              <Image
                source={{ uri: item.cover_uri }}
                style={{ width: 40, height: 40, borderRadius: 4, marginRight: 10 }}
              />
            ) : (
              <Image
                source={placeholderCover}
                style={{ width: 40, height: 40, borderRadius: 4, marginRight: 10 }}
              />
            )}
            {/* * GARANTA QUE NÃO HÁ NADA (ESPAÇOS, TEXTO, COMENTÁRIOS) AQUI
              * entre o '}' acima e o '<View' abaixo.
            */}
            {/* 2. View dos Textos */}
            <View style={{ flex: 1 }}>
              <ThemedText style={styles.title} numberOfLines={1}>
                {item.title || 'Título Desconhecido'}
              </ThemedText>
              <ThemedText style={styles.subtitle} numberOfLines={1}>
                {item.artist || `${(item.duration / 60).toFixed(2)} min`}
              </ThemedText>
            </View>

          </View>
        </TouchableOpacity>
      )}
      onEndReached={loadMoreMusic}
      onEndReachedThreshold={0.5}
      ListFooterComponent={renderFooter}
    />
  );
}

// Estilos (Adicionado 'subtitle')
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
    paddingVertical: 15, // Aumentar o padding
    borderBottomWidth: 1,
    borderBottomColor: '#333'
  },
  title: {
    fontWeight: 'bold',
    fontSize: 16
  },
  subtitle: {
    fontSize: 14,
    opacity: 0.8,
  }
});

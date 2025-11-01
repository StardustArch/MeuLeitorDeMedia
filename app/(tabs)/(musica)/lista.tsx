// Em app/(tabs)/(musica)/lista.tsx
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

import * as MediaLibrary from 'expo-media-library';
import { useNavigation } from '@react-navigation/native';
import { useFocusEffect } from 'expo-router';

// Usando os caminhos que você confirmou que são corretos
import { syncMediaItems, getMusicPaginated, getAllMusicIds } from '../../../app/database';
import { PlayerContext } from '../../../components/Playercontext';

type MediaItem = {
  id: number;
  uri: string;
  title: string | null;
  duration: number;
  play_count: number;
  artist: string | null;
};

const PAGE_SIZE = 20;

export default function ListaScreen() {
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [musicFiles, setMusicFiles] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);

  const navigation = useNavigation();
  const context = useContext(PlayerContext);

  if (!context) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText type="subtitle" style={{ color: 'red' }}>
          Erro Fatal: PlayerContext não foi encontrado.
        </ThemedText>
        <ThemedText>Verifique o import e o app/_layout.tsx</ThemedText>
      </ThemedView>
    );
  }

  const { playFromQueue, setIsSyncing } = context;

  useEffect(() => {
    handleInitialLoad();
  }, []);

  // O useFocusEffect (só de LEITURA) é seguro e bom de ter
  useFocusEffect(
    useCallback(() => {
      console.log("Foco na ListaScreen, a recarregar a primeira página...");
      getMusicPaginated(PAGE_SIZE, 0).then(files => {
        const music = files as MediaItem[];
        setMusicFiles(music);
        setOffset(PAGE_SIZE);
        setHasMore(music.length >= PAGE_SIZE);
      });

    }, [])
  );

  // A versão "RÁPIDA" do Load, agora com o "LOCK"
  const handleInitialLoad = async () => {
    setIsLoading(true);
    setMusicFiles([]);
    setOffset(0);
    setHasMore(true); // <-- Isto está correto aqui

    const { status } = await MediaLibrary.requestPermissionsAsync();
    if (status !== 'granted') {
      setPermissionGranted(false);
      setIsLoading(false);
      return;
    }
    setPermissionGranted(true);

    // 1. CARREGAR MÚSICAS PRIMEIRO (LEITURA RÁPIDA)
    console.log("A carregar músicas existentes do banco de dados...");
    const initialFiles: string | any[] | ((prevState: MediaItem[]) => MediaItem[])[] = await getMusicPaginated(PAGE_SIZE, 0);
    setMusicFiles(initialFiles);
    setOffset(PAGE_SIZE);

    // --- CORREÇÃO 2 ---
    if (initialFiles.length < PAGE_SIZE) {
      setHasMore(false);
    } else {
      setHasMore(true); // <-- FALTAVA ISTO (para garantir)
    }
    setIsLoading(false); // <-- UI ESTÁ PRONTA

    // 2. SINCRONIZAR EM SEGUNDO PLANO (ESCRITA LENTA)
    console.log("A iniciar sincronização em segundo plano...");
    try {
      setIsSyncing(true);
      const assets = await MediaLibrary.getAssetsAsync({
        mediaType: 'audio',
        first: 5000,
      });
      await syncMediaItems(assets.assets);
      console.log("Sincronização em segundo plano concluída.");
      setIsSyncing(false);

      // Refrescar a primeira página
      const refreshedFiles: string | any[] | ((prevState: MediaItem[]) => MediaItem[])[] = await getMusicPaginated(PAGE_SIZE, 0);
      setMusicFiles(refreshedFiles);
      setOffset(PAGE_SIZE);

      // --- CORREÇÃO 3 ---
      if (refreshedFiles.length < PAGE_SIZE) {
        setHasMore(false);
      } else {
        setHasMore(true); // <-- FALTAVA ISTO
      }

    } catch (e) {
      console.error("Erro na sincronização em segundo plano:", e);
      setIsSyncing(false);
    }
  };

  // 'loadMoreMusic' (Esta função estava correta, não precisa de 'setHasMore(true)')
  const loadMoreMusic = async () => {
    if (isLoadingMore || !hasMore) return;

    setIsLoadingMore(true);
    console.log(`A carregar mais... (offset: ${offset})`);
    const newFiles = await getMusicPaginated(PAGE_SIZE, offset) as MediaItem[];

    if (newFiles.length > 0) {
      setMusicFiles(prevFiles => [...prevFiles, ...newFiles]);
      setOffset(prevOffset => prevOffset + newFiles.length);
    }
    // A lógica aqui está correta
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
        <Button title="Tentar Novamente" onPress={() => handleInitialLoad()} />
      </ThemedView>
    );
  }

  if (musicFiles.length === 0) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText type="subtitle">Nenhuma música encontrada</ThemedText>
        <Button title="Procurar Novamente" onPress={() => handleInitialLoad()} />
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
            <ThemedText style={styles.title}>{item.title || 'Título Desconhecido'}</ThemedText>
            <ThemedText>{(item.duration / 60).toFixed(2)} min</ThemedText>
          </View>
        </TouchableOpacity>
      )}
      onEndReached={loadMoreMusic}
      onEndReachedThreshold={0.5}
      ListFooterComponent={renderFooter}
    />
  );
}

// Estilos (sem alteração)
const styles = StyleSheet.create({
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10
  },
  listItem: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333'
  },
  title: {
    fontWeight: 'bold',
    fontSize: 16
  }
});
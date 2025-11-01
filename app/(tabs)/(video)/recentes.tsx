import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
// 1. Imports atualizados
import React, { useState, useCallback, useEffect } from 'react';
import { FlatList, StyleSheet, TouchableOpacity, View, ActivityIndicator } from 'react-native';
// 2. Importar o 'useRouter' para podermos tocar o vídeo
import { useFocusEffect, useRouter } from 'expo-router';
import { Image } from 'expo-image';
// (Assumindo que 'database' está na raiz)
import { getRecentVideos } from '../../../database'; 

// (O tipo MediaItem simples, que vem da BD)
type MediaItem = {
  id: number;
  uri: string;
  title: string | null;
  duration: number;
  play_count: number;
};

const placeholderCover = require('@/assets/images/icon.png'); 

export default function RecentesVideosScreen() {
  const [recentVideos, setRecentVideos] = useState<MediaItem[]>([]);
  
  // --- MUDANÇA 3: Adicionar 'isLoading' e o 'lock' ---
  const [isLoading, setIsLoading] = useState(true);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  
  // 4. Inicializar o 'router'
  const router = useRouter();
  
  // --- MUDANÇA 5: 'useEffect' (só corre 1 vez) ---
  // Este hook faz o carregamento "pesado" inicial.
  useEffect(() => {
    const loadInitialRecent = async () => {
      setIsLoading(true); // <-- Mostra "Loading..." SÓ na primeira vez
      const data: any = await getRecentVideos(20);
      setRecentVideos(data);
      setIsLoading(false);
      setInitialLoadDone(true); // <-- Marca como "feito"
    };
    loadInitialRecent();
  }, []); // <-- O '[]' vazio garante que isto só corre 1 vez

  // --- MUDANÇA 6: 'useFocusEffect' (agora é "silencioso") ---
  useFocusEffect(
    useCallback(() => {
      // Não corre na primeira vez (o 'useEffect' já tratou disso)
      if (!initialLoadDone) return;
      
      console.log("Foco em Vídeos Recentes, refresh silencioso...");
      
      // NÃO faz setIsLoading(true)
      // Apenas busca os dados para atualizar a lista
      getRecentVideos(20).then(data => {
        setRecentVideos(data as MediaItem[]);
      });

    }, [initialLoadDone]) // Depende do 'initialLoadDone'
  );
  // ---------------------------------------------------------

  // A função 'loadRecent' foi incorporada nos hooks acima
  
  // --- MUDANÇA 7: Adicionar o 'handlePlayVideo' ---
  const handlePlayVideo = (item: MediaItem) => {
    console.log("A navegar para o player de vídeo:", item.uri);
    router.push({ 
      pathname: '/player-video', 
      params: { uri: item.uri, id: item.id } 
    });
  };
  // ---------------------------------------------

  // --- MUDANÇA 8: Adicionar o 'return' de 'isLoading' ---
  if (isLoading) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ActivityIndicator size="large" />
      </ThemedView>
    );
  }
  // ----------------------------------------------------

  if (recentVideos.length === 0) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText>Nenhum vídeo foi visto recentemente.</ThemedText>
      </ThemedView>
    );
  }

  return (
    <FlatList
      data={recentVideos}
      keyExtractor={(item) => item.id.toString()}
      renderItem={({ item }) => (
        // (Usando o estilo de lista, não grelha, para 'Recentes')
        <TouchableOpacity onPress={() => handlePlayVideo(item)}>
          <View style={styles.listItem}>
            <Image
              style={styles.coverImage}
              source={{ uri: item.uri }}
              placeholder={placeholderCover}
              transition={300}
            />
            <View style={styles.textContainer}>
              <ThemedText style={styles.title} numberOfLines={1}>
                {item.title || 'Título Desconhecido'}
              </ThemedText>
              <ThemedText style={styles.artist} numberOfLines={1}>
                Duração: {(item.duration / 60).toFixed(2)} min
              </ThemedText>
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
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: '#333'
    },
    coverImage: {
      width: 80, // Um pouco maior para vídeos
      height: 50,
      borderRadius: 4,
      marginRight: 15,
      backgroundColor: '#222' // Fundo para a imagem
    },
    textContainer: {
      flex: 1,
    },
    title: {
      fontWeight: 'bold',
      fontSize: 16,
    },
    artist: {
      fontSize: 14,
      opacity: 0.8,
    }
});


// Em app/(tabs)/(videos)/recentes.tsx
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import React, { useState, useCallback } from 'react';
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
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

  useFocusEffect(
    useCallback(() => {
      loadRecent();
    }, [])
  );

  const loadRecent = async () => {
    // A nossa função 'getRecentVideos' já existe e funciona!
    const data: any = await getRecentVideos(20); // Limite de 20
    setRecentVideos(data);
  };

  const handlePlayVideo = (item: MediaItem) => {
    console.log("Tocar vídeo:", item.uri);
    // PRÓXIMO PASSO: Navegar para o ecrã do player de vídeo
    // router.push({ pathname: '/video-player', params: { uri: item.uri, id: item.id } });
  };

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

// (Usando os estilos do 'lista.tsx' das músicas)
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
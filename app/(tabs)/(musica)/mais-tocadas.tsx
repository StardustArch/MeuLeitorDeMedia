import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import React, { useState, useContext, useCallback } from 'react';
import { 
    FlatList, 
    View, 
    StyleSheet, 
    ActivityIndicator,
    TouchableOpacity
} from 'react-native';
// 1. IMPORTAR O 'Image'
import { Image } from 'expo-image'; 
import { useFocusEffect } from 'expo-router';
import { useNavigation } from '@react-navigation/native';

// Usando os caminhos que você confirmou
import { getMostPlayedMusic, getMostPlayedMusicIds } from '../../../app/database';
import { PlayerContext } from '../../../components/Playercontext';

// 2. TIPO 'MediaItem' ATUALIZADO
// (Para incluir os metadados que o 'getMostPlayedMusic' busca)
type MediaItem = {
  id: number;
  uri: string;
  title: string | null;
  duration: number;
  play_count: number;
  artist?: string;
  album?: string;
  cover?: string; // (Base64)
  coverMimeType?: string; // (image/png etc.)
};

// 3. IMPORTAR O PLACEHOLDER
const placeholderCover = require('@/assets/images/icon.png'); 

export default function MaisTocadasScreen() {
  const [mostPlayed, setMostPlayed] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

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

  useFocusEffect(
    useCallback(() => {
      loadMostPlayed();
    }, [])
  );

  const loadMostPlayed = async () => {
    setIsLoading(true);
    // 4. CORRIGIDO O TIPO (getMostPlayedMusic retorna MediaItem[])
    const data = await getMostPlayedMusic(); 
    setMostPlayed(data as MediaItem[]); // Garantir que o tipo está correto
    setIsLoading(false);
  };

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

  // 5. ATUALIZAR O 'renderItem' PARA O NOVO ESTILO
  return (
    <FlatList
      data={mostPlayed}
      keyExtractor={(item) => item.id.toString()}
      renderItem={({ item, index }) => ( // <-- Adicionado 'index'
        <TouchableOpacity onPress={() => handlePlay(item)}>
          <View style={styles.listItem}>
            {/* O "Rank" (Posição) */}
            <ThemedText style={styles.rankText}>{index + 1}</ThemedText>
            
            {/* A Capa */}
            <Image
              style={styles.coverImage}
              // Nota: 'item.coverUri' foi o que definimos no DB
              // Se o seu 'getMostPlayedMusic' não busca o 'cover' (Base64)
              // isto pode não funcionar. O ideal era o 'PlayerContext'
              // enriquecer esta imagem também, mas por agora usamos o 'coverUri'
              // que guardámos na Sincronização.
              // (Revertendo para 'placeholder' por agora, já que
              // decidimos não guardar 'cover' na BD para o Expo Go)
              source={placeholderCover}
              transition={300}
            />

            {/* Título e Artista */}
            <View style={styles.textContainer}>
              <ThemedText style={styles.title} numberOfLines={1}>
                {item.title || 'Título Desconhecido'}
              </ThemedText>
              <ThemedText style={styles.artist} numberOfLines={1}>
                {item.artist || 'Artista Desconhecido'}
              </ThemedText>
            </View>

            {/* Contagem de Reproduções */}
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

// 6. ESTILOS ATUALIZADOS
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
    rankText: {
      fontSize: 16,
      fontWeight: 'bold',
      marginRight: 15,
      minWidth: 20, // Garante alinhamento
      textAlign: 'center',
    },
    coverImage: {
      width: 50,
      height: 50,
      borderRadius: 4,
      marginRight: 15,
    },
    textContainer: {
      flex: 1, // Ocupa o espaço do meio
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
      alignItems: 'flex-end', // Alinha à direita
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

// Em app/_layout.tsx
import React, { useEffect, useState } from 'react';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { View, Text, StyleSheet } from 'react-native'; // Precisamos disto para o ecrã de loading

import { useColorScheme } from '@/hooks/use-color-scheme';
import { initDatabase } from './database'; // Importamos a nossa função
import { PlayerProvider } from '@/components/Playercontext';

// As suas configurações
export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  // --- A NOSSA NOVA LÓGICA DE DB ---
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<Error | null>(null);

  useEffect(() => {
    // Inicializa o banco de dados
    initDatabase()
      .then(() => {
        setDbReady(true);
      })
      .catch((err) => {
        setDbError(err); // Apanha qualquer erro da inicialização
      });
  }, []); // O array vazio [] garante que isto só corre uma vez

  // Se o DB falhar, mostra um ecrã de erro
  if (dbError) {
    return (
      <View style={styles.container}>
        <Text style={{ color: 'red' }}>Erro fatal ao iniciar o banco de dados.</Text>
        <Text>{dbError.message}</Text>
      </View>
    );
  }

  // Se o DB ainda está a carregar, mostra o ecrã de loading
  if (!dbReady) {
    return (
      <View style={styles.container}>
        <Text>A carregar o banco de dados...</Text>
      </View>
    );
  }
  // --- FIM DA LÓGICA DE DB ---

  // Se o dbReady for true, renderiza o seu layout normal da app
  return (
    <PlayerProvider>
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="player-video" options={{ headerShown: false }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
    </PlayerProvider>
  );
}

// Estilos para os nossos ecrãs de loading/erro
const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  }
});
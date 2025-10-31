// Em app/(tabs)/(videos)/_layout.tsx
import React from 'react';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

// 1. Importar os nossos ecrãs
import GaleriaVideosScreen from './galeria'; // O 'explore.tsx' que renomeámos
import RecentesVideosScreen from './recentes';

const Tab = createMaterialTopTabNavigator();

// Este é o Layout para as tabs internas de Vídeo
export default function VideoTabLayout() {
  const { top } = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const activeColor = Colors[colorScheme ?? 'light'].tint;

  return (
    <Tab.Navigator
    screenOptions={{
      tabBarActiveTintColor: activeColor,
      tabBarLabelStyle: { fontWeight: 'bold' },
      tabBarIndicatorStyle: { backgroundColor: activeColor },
      swipeEnabled:false
    }}
      style={{ paddingTop: top }} 
    >
      <Tab.Screen
        name="index"
        component={GaleriaVideosScreen}
        options={{ title: 'Galeria' }}
      />
      <Tab.Screen
        name="recentes"
        component={RecentesVideosScreen}
        options={{ title: 'Recentes' }}
      />
    </Tab.Navigator>
  );
}
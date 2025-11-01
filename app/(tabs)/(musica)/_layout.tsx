import React from 'react';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

// 1. Importar os nossos ecrãs manualmente
import ListaScreen from './lista';
import MaisTocadasScreen from './mais-tocadas';
import PlayerScreen from './player';
import { IconSymbol } from '@/components/ui/icon-symbol';

// Criamos a instância do navegador
const Tab = createMaterialTopTabNavigator();

// Este é o Layout para as tabs internas de Música
export default function MusicaTabLayout() {
  const { top } = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const activeColor = Colors[colorScheme ?? 'light'].tint;

  return (
    <Tab.Navigator      
      screenOptions={{
        tabBarActiveTintColor: activeColor,
        tabBarLabelStyle: { fontWeight: 'bold' },
        tabBarIndicatorStyle: { backgroundColor: activeColor },
        
        // 'swipeEnabled: false' (como você já tinha)
        swipeEnabled: false, 
      }}
      style={{ paddingTop: top }} 
    >
      {/* 2. Usar a prop 'component' para ligar o ecrã */}
      <Tab.Screen
        name="lista"
        component={ListaScreen}
        options={{
          title: 'Minha Lista',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={24} name="list.bullet" color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="mais-tocadas"
        component={MaisTocadasScreen}
        options={{
          title: 'Mais Tocadas',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={24} name="chart.bar.fill" color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="player"
        component={PlayerScreen}
        options={{
          title: 'A Tocar',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={24} name="play.circle.fill" color={color} />
          ),
        }}
      />

    </Tab.Navigator>
  );
}

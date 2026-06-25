import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '../src/theme/theme.ts';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'BioMotion' }} />
        <Stack.Screen name="camera" options={{ title: 'Capture', headerShown: false }} />
        <Stack.Screen name="trim" options={{ title: 'Trim clip' }} />
        <Stack.Screen name="subject" options={{ title: 'Subject details' }} />
        <Stack.Screen name="analyze" options={{ title: 'Analysing', headerBackVisible: false }} />
        <Stack.Screen name="results" options={{ title: 'Results' }} />
      </Stack>
    </>
  );
}

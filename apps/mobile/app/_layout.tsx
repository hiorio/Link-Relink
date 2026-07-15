import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { AppBootstrap } from '@/components/app-bootstrap';

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <AppBootstrap>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerBackTitle: '뒤로' }}>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="link/new" options={{ title: '링크 저장' }} />
          <Stack.Screen name="share" options={{ title: '', presentation: 'modal' }} />
        </Stack>
      </AppBootstrap>
    </QueryClientProvider>
  );
}

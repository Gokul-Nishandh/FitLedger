import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const query = new QueryClient();
export default function Layout() {
  return <SafeAreaProvider><QueryClientProvider client={query}><Stack screenOptions={{ headerShown: false, title: 'FitLedger' }} /></QueryClientProvider></SafeAreaProvider>;
}

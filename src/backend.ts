import 'react-native-url-polyfill/auto';
import { AppState, Platform } from 'react-native';
import { createClient, processLock } from '@supabase/supabase-js';
import * as WebBrowser from 'expo-web-browser';
import { secureSession } from './session-storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const backend = url && key && !(__DEV__ && process.env.EXPO_PUBLIC_LOCAL_REVIEW === '1') ? createClient(url, key, {
  auth: {
    storage: Platform.OS === 'web' ? undefined : secureSession,
    autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, flowType: 'pkce', lock: processLock,
  },
}) : null;

if (Platform.OS !== 'web' && backend) {
  const refresh = (state: string) => {
    if (state === 'active') void backend.auth.startAutoRefresh();
    else void backend.auth.stopAutoRefresh();
  };
  refresh(AppState.currentState);
  AppState.addEventListener('change', refresh);
}
if (Platform.OS === 'web' && typeof window !== 'undefined') WebBrowser.maybeCompleteAuthSession();

export function callbackUrl(recovery = false) {
  const base = Platform.OS === 'web' ? window.location.origin + '/auth/callback' : 'repfuel://auth/callback';
  return recovery ? base + '?recovery=1' : base;
}
export async function exchange(url: string) {
  const params = new URL(url).searchParams;
  const error = params.get('error_description') || params.get('error');
  if (error) throw new Error(error);
  const code = params.get('code');
  if (!backend || !code) throw new Error('The sign-in link is incomplete or expired.');
  const result = await backend.auth.exchangeCodeForSession(code);
  if (result.error) throw result.error;
  return params.get('recovery') === '1';
}

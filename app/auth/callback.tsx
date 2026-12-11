import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { exchange, callbackUrl } from '../../src/backend';
import { Button, Copy, Screen, Title } from '../../src/ui';
import { message } from '../../src/store';

let pending: { url: string; result: Promise<boolean> } | undefined;
function signInError(reason: unknown) {
  if (typeof reason === 'object' && reason && 'code' in reason) {
    if (['flow_state_not_found', 'flow_state_expired', 'otp_expired', 'bad_code_verifier'].includes(String(reason.code))) {
      return 'This link has expired or was opened on a different device. Start again in the same browser or app.';
    }
  }
  return message(reason);
}
export default function AuthCallback() {
  const params = useLocalSearchParams<{ code?: string; recovery?: string; error_description?: string; error?: string }>();
  const router = useRouter();
  const [error, setError] = useState('');
  const { code, recovery, error_description: description, error: providerError } = params;
  useEffect(() => {
    const url = new URL(callbackUrl(recovery === '1'));
    if (code) url.searchParams.set('code', code);
    if (description) url.searchParams.set('error_description', description);
    if (providerError) url.searchParams.set('error', providerError);
    if (pending?.url !== url.href) pending = { url: url.href, result: exchange(url.href) };
    let mounted = true;
    pending.result.then((reset) => {
      if (mounted) router.replace(reset ? { pathname: '/', params: { reset: '1' } } : '/');
    }).catch((reason) => { if (mounted) setError(signInError(reason)); });
    return () => { mounted = false; };
  }, [code, recovery, description, providerError, router]);
  return <Screen><Title>{error ? 'Sign-in link failed' : 'Finishing sign-in'}</Title>{!!error && <><Copy>{error}</Copy><Button label="Back to FitLedger" onPress={() => router.replace('/')} /></>}</Screen>;
}

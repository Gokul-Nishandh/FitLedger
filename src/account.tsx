import { ExtraSettings } from './extra-settings';
import { shareReport } from './share-report';
import { useState } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import * as WebBrowser from 'expo-web-browser';
import { z } from 'zod';
import { backend, callbackUrl } from './backend';
import { dayKey, defaults, estimateEnergy, goals, profileSchema, splits, type Profile } from './model';
import { message, useLedger } from './store';
import { Poster } from './poster';
import { Button, Choices, Copy, Disclosure, Field, Heading, IconButton, Notice, Panel, Row, Screen, Spread, Title, useColors } from './ui';

type AuthMode = 'Sign in' | 'Register' | 'Forgot password' | 'Resend verification';
export function Auth({ reset = false }: { reset?: boolean }) {
  const [mode, setMode] = useState<AuthMode>('Sign in');
  const [visible, setVisible] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const colors = useColors();
  const wide = useWindowDimensions().width >= 780;
  const setTheme = useLedger((state) => state.setTheme);
  const { control, handleSubmit } = useForm({ defaultValues: { email: '', password: '' } });
  const hasPassword = reset || mode === 'Sign in' || mode === 'Register';
  const primaryMode = mode === 'Sign in' || mode === 'Register';
  const selectMode = (value: AuthMode) => { setMode(value); setStatus(''); setError(''); };

  async function run(action: () => Promise<void>) {
    setBusy(true); setError(''); setStatus('');
    try { await action(); } catch (reason) { setError(message(reason)); } finally { setBusy(false); }
  }
  const submit = handleSubmit(({ email, password }) => run(async () => {
    if (!backend) return;
    email = email.trim().toLowerCase();
    if (!reset && !z.email().safeParse(email).success) throw new Error('Enter a valid email address.');
    if (hasPassword && password.length < (mode === 'Register' || reset ? 8 : 1)) throw new Error('Check your password. New passwords need at least 8 characters.');
    const auth = backend.auth;
    const result = reset ? await auth.updateUser({ password })
      : mode === 'Register' ? await auth.signUp({ email, password, options: { emailRedirectTo: callbackUrl() } })
      : mode === 'Forgot password' ? await auth.resetPasswordForEmail(email, { redirectTo: callbackUrl(true) })
      : mode === 'Resend verification' ? await auth.resend({ email, type: 'signup', options: { emailRedirectTo: callbackUrl() } })
      : await auth.signInWithPassword({ email, password });
    if (result.error) throw result.error;
    if (reset) router.replace('/');
    else if (mode !== 'Sign in') setStatus('Check your inbox for the next step.');
  }));
  return <Screen motion><View style={{ flexDirection: wide && !reset ? 'row' : 'column', width: '100%', alignItems: 'stretch', gap: 22 }}>
    {!reset && wide && <View style={{ flex: 1, justifyContent: 'center' }}>
      <Poster image="strength" title="Make the work count." detail="Your workouts, outdoor sessions and progress." compact={!wide} />
    </View>}
    <View style={{ width: wide && !reset ? '46%' : '100%', maxWidth: 510, alignSelf: 'center', gap: 16 }}>
    <Spread><Title>{reset ? 'Set a new password' : primaryMode ? 'FitLedger' : mode === 'Forgot password' ? 'Reset your password' : 'Verify your email'}</Title>
      <IconButton label={colors.isDark ? 'Switch to light mode' : 'Switch to dark mode'} icon={colors.isDark ? 'sunny-outline' : 'moon-outline'} onPress={() => setTheme(colors.isDark ? 'Light' : 'Dark')} />
    </Spread>
    {!reset && primaryMode && <Copy>Your training, all in one place.</Copy>}
    {!reset && primaryMode && <Choices items={['Sign in', 'Register']} value={mode} onChange={selectMode} />}
    {!reset && primaryMode && <Button label="Continue with Google" icon="logo-google" kind="secondary" disabled={busy} onPress={() => void run(async () => {
        if (!backend) return;
        const redirectTo = callbackUrl();
        const { data, error: oauthError } = await backend.auth.signInWithOAuth({
          provider: 'google', options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' },
        });
        if (oauthError) throw oauthError;
        if (Platform.OS !== 'web' && data.url) {
          const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
          if (result.type === 'success') {
            const url = new URL(result.url);
            router.replace({ pathname: '/auth/callback', params: Object.fromEntries(url.searchParams) });
          } else setStatus('Google sign-in was cancelled.');
        }
    })} />}
    <Panel>
      {!reset && <Row><Controller control={control} name="email" render={({ field }) => <Field label="Email" value={field.value} onChangeText={field.onChange} autoCapitalize="none" keyboardType="email-address" autoComplete="email" spellCheck={false} />} /></Row>}
      {hasPassword && <Row><Controller control={control} name="password" render={({ field }) => <Field label="Password" value={field.value} onChangeText={field.onChange} secureTextEntry={!visible} autoComplete={reset || mode === 'Register' ? 'new-password' : 'current-password'} autoCapitalize="none" maxLength={128} />} /><Button label={visible ? 'Hide password' : 'Show password'} kind="secondary" onPress={() => setVisible(!visible)} /></Row>}
      <Notice text={error} />{!!status && <Text accessibilityLiveRegion="polite" style={{ color: colors.text, fontSize: 14 }}>{status}</Text>}
      <Button label={busy ? 'Working…' : reset ? 'Update password' : mode === 'Forgot password' ? 'Send reset link' : mode === 'Resend verification' ? 'Resend email' : mode} onPress={submit} disabled={busy} />
    </Panel>
    {!reset && <Row>{(primaryMode ? ['Forgot password', 'Resend verification'] as const : ['Sign in'] as const).map((item) =>
      <Pressable key={item} accessibilityRole="button" onPress={() => selectMode(item)} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 }}>
        <Text style={{ color: colors.accent, fontWeight: '700' }}>{item === 'Sign in' && !primaryMode ? 'Back to sign in' : item}</Text>
      </Pressable>)}</Row>}
  </View></View></Screen>;
}

export function ProfileForm({ initial, onSave, onBack }: { initial?: Profile | null; onSave: (profile: Profile) => void; onBack?: () => void }) {
  const [profile, setProfile] = useState(initial ?? defaults);
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [numeric, setNumeric] = useState<Partial<Record<keyof Profile, string>>>({});
  const update = <K extends keyof Profile>(key: K, value: Profile[K]) => setProfile((old) => ({ ...old, [key]: value }));
  const number = (key: keyof Profile, label: string) => (
    <Field key={key} label={label} keyboardType="decimal-pad" maxLength={8}
      value={numeric[key] ?? (profile[key] ? String(profile[key]) : '')}
      onChangeText={(value) => { setNumeric((old) => ({ ...old, [key]: value })); setProfile((old) => ({ ...old, [key]: Number(value) })); }} />
  );
  const energy = profileSchema.safeParse(profile).success ? estimateEnergy(profile) : null;
  const save = () => {
    const checked = profileSchema.safeParse(profile);
    if (!checked.success) {
      const issue = checked.error.issues[0];
      setError(issue.path.join(' ') + ' · ' + issue.message);
      const key = issue.path[0];
      setStep(['name', 'age', 'height', 'weight', 'targetWeight'].includes(String(key)) ? 0 : ['calories', 'protein', 'carbs', 'fat'].includes(String(key)) ? 2 : 1);
      return;
    }
    onSave(checked.data);
  };
  return <Screen>
    <Title>{['Your starting point', 'Your training goals', 'Your nutrition targets'][step]}</Title>
    <Copy>Step {step + 1} of 3</Copy>
    <Panel>
      {step === 0 && <>
        <Row><Field label="Full name" value={profile.name} onChangeText={(value) => update('name', value)} maxLength={80} />{number('age', 'Age (18+)')}</Row>
        <Row>{number('height', 'Height (cm)')}{number('weight', 'Starting weight (kg)')}{number('targetWeight', 'Target weight (kg)')}</Row>
        <Heading>Display units</Heading><Choices items={['Metric', 'Imperial'] as const} value={profile.units} onChange={(value) => update('units', value)} />
      </>}
      {step === 1 && <>
        <Heading>Fitness goal</Heading><Choices items={goals} value={profile.goal} onChange={(value) => update('goal', value)} />
        <Heading>Training experience</Heading><Choices items={['Beginner', 'Intermediate', 'Advanced']} value={profile.experience} onChange={(value) => update('experience', value)} />
        <Heading>Activity level</Heading><Choices items={['Sedentary', 'Light', 'Moderate', 'Active', 'Very active']} value={['Sedentary', 'Light', 'Moderate', 'Active', 'Very active'][[1.2, 1.375, 1.55, 1.725, 1.9].indexOf(profile.activity)]} onChange={(value) => update('activity', [1.2, 1.375, 1.55, 1.725, 1.9][['Sedentary', 'Light', 'Moderate', 'Active', 'Very active'].indexOf(value)])} />
        <Heading>Preferred split</Heading><Choices items={splits} value={profile.split} onChange={(value) => update('split', value)} />
        <Row><Field label="Dietary preferences" value={profile.diet} onChangeText={(value) => update('diet', value)} maxLength={160} /></Row>
        <Row>{number('frequency', 'Workouts per week')}{number('steps', 'Daily steps')}{number('water', 'Daily water (mL)')}</Row>
      </>}
      {step === 2 && <>
        <Heading>Mifflin–St Jeor equation</Heading><Copy>Choose an equation coefficient to estimate resting and daily energy needs.</Copy>
        <Choices items={['Female', 'Male', 'Skip'] as const} value={profile.equation} onChange={(value) => update('equation', value)} />
        {energy && <Copy>BMR estimate {energy.bmr} kcal · TDEE estimate {energy.tdee} kcal</Copy>}
        <Copy>Use 0 or leave an entry blank to leave its target unset.</Copy>
        <Row>{number('calories', 'Calories (kcal)')}{number('protein', 'Protein (g)')}{number('carbs', 'Carbs (g)')}{number('fat', 'Fat (g)')}</Row>
      </>}
      <Notice text={error} />
      <Row>{(step > 0 || onBack) && <Button label="Back" kind="secondary" onPress={() => step > 0 ? setStep(step - 1) : onBack?.()} />}
        <Button label={step < 2 ? 'Continue' : 'Save profile'} onPress={() => step < 2 ? setStep(step + 1) : save()} />
      </Row>
    </Panel>
  </Screen>;
}

export function Settings({ guest, onProfile, onSignOut }: { guest: boolean; onProfile: () => void; onSignOut: (deleted?:boolean) => Promise<void> }) {
  const { theme, setTheme, data, conflict, restoreCloud, keepLocal } = useLedger();
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [exported, setExported] = useState(false);
  const [replace, setReplace] = useState<'cloud'|'local'|null>(null);
  const [danger,setDanger] = useState(false);
  return <>
    <Title>Settings</Title>
    <Panel><Heading>Appearance</Heading><Choices items={['Dark', 'Light', 'System'] as const} value={theme} onChange={setTheme} /></Panel>
    <Panel><Heading>Profile</Heading><Copy>{data.profile?.name ?? 'Local preview'} · {data.profile?.units ?? 'Metric'}</Copy><Row><Button label="Edit profile" onPress={onProfile} /></Row></Panel>
    <ExtraSettings />
    <Panel><Heading>{guest ? 'Local preview' : 'Account'}</Heading>
      <Copy>{guest ? 'Entries are stored on this device or browser.' : 'Entries sync to your FitLedger account.'}</Copy>
      <Row><Button label="Download data export" icon="download-outline" kind="secondary" onPress={() => {
        void shareReport('fitledger-data-'+dayKey()+'.json',data).catch((reason) => setError(message(reason)));
      }} /><Button label={exported ? 'Hide export' : 'Show data export'} kind="secondary" onPress={() => setExported(!exported)} />
        {!guest && <Button label="Sign out" kind="secondary" onPress={() => { setError(""); void onSignOut().catch((reason) => setError(message(reason))); }} />}</Row>
      {exported && <Row><Field label="Export JSON" multiline editable={false} value={JSON.stringify(data, null, 2)} /></Row>}
      {conflict && <>
        <Copy>Another device changed the same entries. Download a copy before resolving the conflict.</Copy>
        {replace ? <Row><Button label={replace === 'cloud' ? 'Confirm replacing local entries' : 'Confirm keeping local changes'} kind="danger" onPress={() => {
          if (replace === 'cloud') void restoreCloud(); else void keepLocal();
          setReplace(null);
        }} /><Button label="Cancel" kind="secondary" onPress={() => setReplace(null)} /></Row> :
          <Row><Button label="Restore cloud ledger" kind="secondary" onPress={() => setReplace('cloud')} />
            <Button label="Keep local changes" kind="secondary" onPress={() => setReplace('local')} /></Row>}
      </>}
      {!guest && <Disclosure label="Delete account" expanded={danger} onPress={() => { setDanger(!danger); setConfirm(''); }} />}
      {danger && !guest && <><Copy>Type DELETE to permanently remove your account and fitness records.</Copy><Row><Field label="Account deletion confirmation" value={confirm} onChangeText={setConfirm} autoCapitalize="characters" /></Row>
        <Button label="Delete account" kind="danger" disabled={confirm !== 'DELETE' || busy} onPress={() => {
          setBusy(true); setError('');
          void backend?.functions.invoke('delete-account', { body: { confirm } }).then(({ error: failure }) => {
            if (failure) throw failure; return onSignOut(true);
          }).catch((reason) => setError(message(reason))).finally(() => setBusy(false));
        }} /></>}<Notice text={error} />
    </Panel>
  </>;
}

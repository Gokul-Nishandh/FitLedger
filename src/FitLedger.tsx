import { useEffect, useState, type ComponentProps } from 'react';
import { BackHandler, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { type Session } from '@supabase/supabase-js';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { useFonts } from 'expo-font';
import { backend } from './backend';
import { Auth, ProfileForm, Settings } from './account';
import { CardioScreen, Daily, Progress } from './activity';
import { dayKey, daysAgo, decimal, fromKg, records, weightUnit, weekdays } from './model';
import { message, useLedger } from './store';
import { Busy, Button, Columns, Copy, Heading, Icon, IconButton, Label, Meter, Notice, Panel, Row, Screen, Spread, Title, tactile, useColors } from './ui';
import { History, Library, WorkoutEditor, Workouts, libraryOf, startWorkout } from './workouts';

const tabs = [
  ['Home', 'home-outline'], ['Workout', 'barbell-outline'], ['Scan', 'scan-outline'],
  ['Nutrition', 'restaurant-outline'], ['Progress', 'stats-chart-outline'],
] as const;
type Tab = typeof tabs[number][0];
type Page = Tab | 'Active' | 'Library' | 'History' | 'Cardio' | 'Daily' | 'Water' | 'Settings' | 'Profile' | 'Weight';
const parent = (page: Page): Page => ['Active', 'Library', 'History'].includes(page) ? 'Workout' : page === 'Profile' ? 'Settings' : page === 'Weight' ? 'Progress' : 'Home';
export default function FitLedger() {
  const { reset } = useLocalSearchParams<{ reset?: string }>();
  const [session, setSession] = useState<Session | null | undefined>(backend ? undefined : null);
  const [page, setPage] = useState<Page>('Home');
  const [authError, setAuthError] = useState('');
  const [fontReady, fontError] = useFonts({ FitDisplay: BarlowCondensed_700Bold });
  const { data, change, load, sync, ready, error, setTheme, scope } = useLedger();
  const c = useColors();
  const guest = !backend;
  const uid = session?.user.id;
  const sessionKnown = session !== undefined;
  useEffect(() => {
    if (!backend) return;
    const { data: subscription } = backend.auth.onAuthStateChange((_event, value) => setSession(value));
    return () => subscription.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (sessionKnown) void load(guest ? 'guest' : uid ?? null);
  }, [guest, load, uid, sessionKnown]);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (page === 'Home') return false;
      setPage(parent(page));
      return true;
    });
    return () => subscription.remove();
  }, [page]);
  if ((!fontReady && !fontError) || session === undefined) return <Screen><Busy /></Screen>;
  if (reset === '1' && session) return <Auth reset />;
  if (!guest && !session) return <Auth />;
  if (!ready || scope !== (guest ? 'guest' : uid)) return <Screen><Busy /></Screen>;
  if ((!guest && !data.profile && page === 'Home' && !error) || page === 'Profile') return <ProfileForm initial={data.profile}
    onBack={guest || data.profile ? () => setPage('Settings') : undefined}
    onSave={(profile) => { change((old) => ({ ...old, profile })); setPage('Home'); }} />;
  const selectedTab = page === 'Weight' ? 'Progress' : page === 'Active' || page === 'Library' || page === 'History' ? 'Workout' : tabs.some(([tab]) => tab === page) ? page : 'Home';
  return <Screen key={page} refresh={sync}
    header={<Spread><Row>{!tabs.some(([tab]) => tab === page) && <IconButton label="Go back" icon="arrow-back" onPress={() => setPage(parent(page))} />}
      <View style={{ backgroundColor: c.lime, borderRadius: 9, width: 34, height: 34, justifyContent: 'center', alignItems: 'center' }}><Icon name="pulse" color={c.ink} size={23} /></View>
      <Text style={{ color: c.text, fontFamily: fontReady ? 'FitDisplay' : undefined, fontSize: 25, fontWeight: fontReady ? undefined : '800' }}>FitLedger</Text>
    </Row><Row><IconButton label={c.isDark ? 'Switch to light mode' : 'Switch to dark mode'} icon={c.isDark ? 'sunny-outline' : 'moon-outline'} onPress={() => setTheme(c.isDark ? 'Light' : 'Dark')} />
      <IconButton label="Settings" icon="settings-outline" onPress={() => setPage('Settings')} /></Row></Spread>}
    footer={<View accessibilityRole="tablist" style={{ flexDirection: 'row', width: '100%' }}>{tabs.map(([tab, icon]) => {
      const active = tab === selectedTab;
      return <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => { tactile(); setPage(tab); }}
        style={({ pressed }) => ({ minHeight: 54, flex: 1, minWidth: 0, paddingVertical: 4, gap: 3, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}>
        <View style={{ backgroundColor: active ? c.raised : 'transparent', width: 43, height: 27, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} color={active ? c.accent : c.muted} /></View>
        <Text style={{ color: active ? c.accent : c.muted, fontSize: 11, fontWeight: active ? '800' : '600' }}>{tab}</Text>
      </Pressable>;
    })}</View>}>
    <Notice text={error || authError} />
    {!!error && !guest && <Row><Button label="Retry sync" kind="secondary" onPress={() => void sync()} /><Button label="Account settings" kind="secondary" onPress={() => setPage('Settings')} /></Row>}
    {page === 'Home' && <Dashboard navigate={setPage} guest={guest} />}
    {page === 'Workout' && <Workouts navigate={setPage} />}
    {page === 'Active' && <WorkoutEditor onClose={() => setPage('Workout')} />}
    {page === 'History' && <History />}
    {page === 'Library' && <Library />}
    {page === 'Cardio' && <CardioScreen />}
    {(page === 'Daily' || page === 'Water') && <Daily waterOnly={page === 'Water'} />}
    {(page === 'Progress' || page === 'Weight') && <Progress logInitially={page === 'Weight'} />}
    {(page === 'Scan' || page === 'Nutrition') && <><Title>{page}</Title><Panel><Icon name={page === 'Scan' ? 'scan-outline' : 'restaurant-outline'} color={c.accent} size={30} /><Heading>Coming in Phase 2</Heading>
      <Copy>{page === 'Scan' ? 'Meal recognition and food scanning will appear here.' : 'Meal logging and daily nutrition totals will appear here.'}</Copy></Panel></>}
    {page === 'Settings' && <Settings guest={guest} onProfile={() => setPage('Profile')} onSignOut={() => {
      void backend?.auth.signOut({ scope: 'local' }).then(({ error: failure }) => {
        if (failure) throw failure;
        setPage('Home');
      }).catch((reason) => setAuthError(message(reason)));
    }} />}
  </Screen>;
}
function Dashboard({ navigate, guest }: { navigate: (page: Page) => void; guest: boolean }) {
  const { data, change } = useLedger();
  const c = useColors();
  const wide = useWindowDimensions().width >= 780;
  const now = new Date(), today = dayKey(now);
  const profile = data.profile;
  const todayWorkouts = data.workouts.filter((workout) => workout.day === today);
  const planned = data.templates.filter((template) => template.days.includes(now.getDay()));
  const next = planned.find((template) => !todayWorkouts.some((workout) => workout.templateId === template.id));
  const workouts = Array.from({ length: 7 }, (_, index) => daysAgo(6 - index));
  const steps = data.steps[today] ?? 0;
  const water = data.water.filter((entry) => entry.day === today).reduce((sum, entry) => sum + entry.ml, 0);
  const cardio = data.cardio.filter((item) => item.day === today);
  const weights = data.measurements.filter((entry) => entry.weight > 0).sort((a, b) => b.day.localeCompare(a.day));
  const currentWeight = weights[0]?.weight ?? profile?.weight;
  const prs = records(data.workouts).slice(-3).reverse();
  const library = libraryOf(data);
  const quick: [string, ComponentProps<typeof Icon>['name'], Page][] = [
    ['Log cardio', 'flash-outline', 'Cardio'], ['Log weight', 'scale-outline', 'Weight'],
    ['Log steps', 'walk-outline', 'Daily'], ['Log water', 'water-outline', 'Water'],
  ];
  const openWorkout = () => { startWorkout(next); navigate('Active'); };
  return <>
    <Spread><View style={{ minWidth: 0, flex: 1, gap: 5 }}>
      <Title>{profile ? 'Hi, ' + profile.name.split(' ')[0] : 'Today'}</Title>
      <Copy>{new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(now)}</Copy>
    </View>{guest && <Button label={profile ? 'Local preview' : 'Set up profile'} kind="secondary" onPress={() => navigate(profile ? 'Settings' : 'Profile')} />}</Spread>
    <View style={{ backgroundColor: c.lime, borderRadius: 16, padding: wide ? 28 : 20, gap: 15, flexDirection: wide ? 'row' : 'column', justifyContent: 'space-between' }}>
      <View style={{ gap: 6, flexShrink: 1 }}>
        <Text style={{ color: c.ink, fontSize: 14, fontWeight: '700' }}>{data.active ? 'Workout in progress' : next ? 'Scheduled for today' : todayWorkouts.length ? 'Training complete today' : 'Training'}</Text>
        <Text accessibilityRole="header" style={{ color: c.ink, fontFamily: 'FitDisplay', fontSize: 47, lineHeight: 49 }}>{data.active?.name ?? next?.name ?? (todayWorkouts.length ? todayWorkouts.at(-1)?.name : 'Start a workout')}</Text>
        <Text style={{ color: c.ink, fontSize: 14 }}>{next ? next.exercises.length + ' exercises in your plan' : todayWorkouts.length ? todayWorkouts.length + ' completed today' : 'Start an empty session or plan a workout.'}</Text>
      </View>
      <View style={{ alignSelf: wide ? 'center' : 'flex-start' }}><Pressable accessibilityRole="button" onPress={() => { tactile(); openWorkout(); }}
        style={({ pressed }) => ({ borderRadius: 10, paddingHorizontal: 17, minHeight: 48, flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: c.ink, opacity: pressed ? 0.8 : 1 })}>
        <Icon name="play" size={16} color={c.lime} /><Text style={{ color: c.lime, fontWeight: '800' }}>{data.active ? 'Resume workout' : next ? 'Start planned workout' : 'Start workout'}</Text>
      </Pressable></View>
    </View>
    <Row>{quick.map(([label, icon, target]) => <Button key={target} kind="secondary" label={label} icon={icon} onPress={() => navigate(target)} />)}</Row>
    <Columns><Panel fill><Spread><Heading>Training this week</Heading><Copy>{workouts.filter((day) => data.workouts.some((item) => item.day === day)).length} of 7 days</Copy></Spread>
      <View style={{ flexDirection: 'row', gap: 5 }}>{workouts.map((day) => {
        const done = data.workouts.some((item) => item.day === day);
        const label = weekdays[new Date(day + 'T12:00:00').getDay()];
        return <View key={day} accessible accessibilityLabel={label + (done ? ', trained' : ', no session')} style={{ flex: 1, alignItems: 'center', gap: 7 }}>
          <View style={{ minHeight: 34, width: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: done ? c.lime : c.raised, borderRadius: 6 }}><Icon name={done ? 'checkmark' : 'remove'} size={15} color={done ? c.ink : c.muted} /></View><Copy>{label}</Copy>
        </View>;
      })}</View><Row><Button label="Workout history" kind="secondary" onPress={() => navigate('History')} /></Row>
    </Panel><Panel fill><Heading>Daily activity</Heading>
      <Spread><Copy strong>Steps</Copy><Copy>{steps.toLocaleString()} / {(profile?.steps ?? 8000).toLocaleString()}</Copy></Spread><Meter value={steps / (profile?.steps ?? 8000)} />
      <Spread><Copy strong>Water</Copy><Copy>{water.toLocaleString()} / {(profile?.water ?? 2000).toLocaleString()} mL</Copy></Spread><Meter value={water / (profile?.water ?? 2000)} />
      <Row><Button label="+250 mL" icon="water-outline" kind="secondary" onPress={() => change((old) => ({ ...old, water: [...old.water, { day: today, id: globalThis.crypto?.randomUUID?.() ?? String(Date.now()), ml: 250 }] }))} /></Row>
    </Panel></Columns>
    <Columns><Panel fill><Heading>Body and cardio</Heading>
      <Spread><Copy>Current weight</Copy><Copy strong>{currentWeight ? decimal(fromKg(currentWeight, profile)) + ' ' + weightUnit(profile) : '—'}</Copy></Spread>
      {!!weights[1] && <Copy>{decimal(fromKg(weights[0].weight - weights[1].weight, profile))} {weightUnit(profile)} since the previous entry</Copy>}
      <Spread><Copy>Cardio today</Copy><Copy strong>{cardio.length ? cardio.reduce((total, item) => total + item.minutes, 0) + ' min' : 'No sessions'}</Copy></Spread>
    </Panel><Panel fill><Heading>Nutrition targets</Heading>
      <Spread><Copy>Calories</Copy><Copy strong>{profile?.calories ? profile.calories.toLocaleString() + ' kcal' : '—'}</Copy></Spread>
      <Copy>Consumed and remaining calories appear in Phase 2.</Copy>
      <Row>{([['Protein', 'protein'], ['Carbs', 'carbs'], ['Fat', 'fat']] as const).map(([name, key]) => <View key={key} style={{ flex: 1 }}><Label>{name}</Label><Copy strong>{profile?.[key] ? profile[key] + ' g' : '—'}</Copy></View>)}</Row>
    </Panel></Columns>
    <Panel><Heading>Recent personal records</Heading>{prs.length ? prs.map((entry) => <Spread key={entry.setId}><Copy>{library.find((item) => item.id === entry.exerciseId)?.name} · {entry.day}</Copy><Copy strong>{decimal(fromKg(entry.estimate, profile))} {weightUnit(profile)} est. 1RM</Copy></Spread>) : <Copy>Log a completed weighted set to see your first record here.</Copy>}</Panel>
  </>;
}

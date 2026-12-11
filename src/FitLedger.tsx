import { cancelReminders } from './reminders';
import { Coach } from './coach-screen';
import { QuickWorkout } from './workout-assist';
import FormAnalysis from './form-analysis';
import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react';
import { AppState, BackHandler, Image, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { type Session } from '@supabase/supabase-js';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { useFonts } from 'expo-font';
import { backend } from './backend';
import { Auth, ProfileForm, Settings } from './account';
import { CardioScreen, Daily, Progress } from './activity';
import { Outdoor } from './outdoor';
import { MealScanner } from './meal-scanner';
import { NutritionScreen } from './nutrition-screen';
import { DailyNutrition } from './nutrition-analytics';
import { Poster, posterImages } from './poster';
import { clearTrackingCache, useDeviceTracking, useTracking } from './use-tracking';
import { activitySteps } from './fitness-insights';
import { TrainingFigures, trainingTotals } from './training-overview';
import { dayKey, daysAgo, decimal, fromKg, records, weightUnit, weekdays } from './model';
import { useLedger } from './store';
import { Busy, Button, Columns, Copy, Heading, Icon, IconButton, Meter, Notice, Panel, Row, Screen, Spread, Title, tactile, useColors } from './ui';
import { History, Library, WorkoutEditor, Workouts, libraryOf, startWorkout, type CameraSetTarget } from './workouts';

const tabs = [
  ['Home', 'home-outline'], ['Workout', 'barbell-outline'], ['Scan', 'scan-outline'],
  ['Nutrition', 'restaurant-outline'], ['Progress', 'stats-chart-outline'],
] as const;
type Tab = typeof tabs[number][0];
type Page = Tab | 'Track' | 'Active' | 'Library' | 'History' | 'Cardio' | 'Daily' | 'Water' | 'Settings' | 'Profile' | 'Weight' | 'Coach' | 'Form';
const parent = (page: Page): Page => ['Active', 'Library', 'History'].includes(page) ? 'Workout' : page === 'Profile' ? 'Settings' : page === 'Form' ? 'Workout' : page === 'Weight' ? 'Progress' : page === 'Scan' ? 'Nutrition' : 'Home';
export default function FitLedger() {
  const { width: viewportWidth } = useWindowDimensions();
  const { reset } = useLocalSearchParams<{ reset?: string }>();
  const [session, setSession] = useState<Session | null | undefined>(backend ? undefined : null);
  const [page, goToPage] = useState<Page>('Home');
  const [cameraSet, setCameraSet] = useState<CameraSetTarget | null>(null);
  const cameraPending = useRef(false);
  const onCameraDraft = useCallback((value: boolean) => { cameraPending.current = value; }, []);
  const setPage = useCallback((next: Page) => {
    if (Platform.OS === 'web' && cameraPending.current && next !== 'Form' &&
        !window.confirm('Leave the form camera and discard the unsaved recording?')) return;
    goToPage(next);
  },[]);
  const closeCamera = useCallback(() => goToPage(cameraSet ? 'Active' : 'Workout'),[cameraSet]);
  function useCameraReps(reps:number) {
    if (!cameraSet || !Number.isInteger(reps) || reps < 1 || reps > 1000) return;
    useLedger.getState().change((old) => {
      const active = old.active;
      if (active?.id !== cameraSet.workoutId) return old;
      const row = active.exercises.find((item) => item.id === cameraSet.rowId);
      const set = row?.sets.find((item) => item.id === cameraSet.setId);
      if (!row || !set || set.done) return old;
      const runningSet = active.runningSet?.id === set.id ? { ...active.runningSet, counted:true } : active.runningSet;
      return { ...old, active:{ ...active, runningSet,
        exercises:active.exercises.map((item) => item === row ? { ...row,
          sets:row.sets.map((item) => item === set ? { ...set, reps:String(reps) } : item),
        } : item),
      } };
    });
    closeCamera();
  }
  const [diaryDay,setDiaryDay] = useState<string>();
  const [diaryMeal,setDiaryMeal] = useState<string>();
  const [quick,setQuick] = useState(false);

  const [fontReady, fontError] = useFonts({ FitDisplay: BarlowCondensed_700Bold });
  const { data, change, load, sync, ready, error, storageError, setTheme, scope, clearCache } = useLedger();
  const c = useColors();
  const guest = !backend;
  const uid = session?.user.id;
  const sessionKnown = session !== undefined;
  const trackingScope = ready && scope === (guest ? 'guest' : uid) ? scope : null;
  useDeviceTracking(trackingScope);
  const recording = useTracking((state) => state.scope === trackingScope && !!state.draft?.started);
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
      if (page === 'Home' || (page === 'Form' && Platform.OS !== 'web')) return false;
      setPage(page === 'Form' && cameraSet ? 'Active' : parent(page));
      return true;
    });
    return () => subscription.remove();
  }, [page, setPage, cameraSet]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change',(state) => { if (state === 'active') void sync(); });
    const online = () => { void sync(); };
    if (typeof window !== 'undefined') window.addEventListener?.('online',online);
    return () => { subscription.remove(); if (typeof window !== 'undefined') window.removeEventListener?.('online',online); };
  },[sync]);
  if ((!fontReady && !fontError) || session === undefined) return <Screen><Busy /></Screen>;
  if (reset === '1' && session) return <Auth reset />;
  if (!guest && !session) return <Auth />;
  if (!ready || scope !== (guest ? 'guest' : uid)) return <Screen><Busy /></Screen>;
  if ((!guest && !data.profile && page === 'Home' && !error) || page === 'Profile') return <ProfileForm initial={data.profile}
    onBack={guest || data.profile ? () => setPage('Settings') : undefined}
    onSave={(profile) => { change((old) => ({ ...old, profile })); setPage('Home'); }} />;
  if (page === 'Form' && Platform.OS !== 'web') return <FormAnalysis onClose={closeCamera}
    initialExercise={cameraSet?.exercise} onUseReps={cameraSet ? useCameraReps : undefined} />;
  const selectedTab = page === 'Weight' ? 'Progress' : page === 'Active' || page === 'Library' || page === 'History' ? 'Workout' : tabs.some(([tab]) => tab === page) ? page : 'Home';
  return <Screen key={page} refresh={sync} motion={page !== 'Home'}
    header={<Spread><View style={{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:6}}>
      {!tabs.some(([tab]) => tab === page) && <IconButton label="Go back" icon="arrow-back" onPress={() => setPage(page === 'Form' && cameraSet ? 'Active' : parent(page))} />}
      {viewportWidth >= (tabs.some(([tab]) => tab === page) ? 350 : 420) &&
        <Image source={require('../assets/fitledger-stride.png')} accessible={false}
          style={{ width:36,height:36,borderRadius:10 }} />}
      <Text accessibilityLabel="FitLedger" numberOfLines={1} style={{ flexShrink:1, color: c.text,
        fontFamily: fontReady ? 'FitDisplay' : undefined, fontSize: viewportWidth < 365 ? 23 : 28,
        fontWeight: fontReady ? undefined : '800' }}>FitLedger</Text>
    </View><View style={{flexDirection:'row',gap:viewportWidth < 420 ? 5 : 8}}>
      <IconButton label={c.isDark ? 'Switch to light mode' : 'Switch to dark mode'} icon={c.isDark ? 'sunny-outline' : 'moon-outline'} onPress={() => setTheme(c.isDark ? 'Light' : 'Dark')} />
      <IconButton label="Coach" icon="chatbubble-ellipses-outline" onPress={() => setPage('Coach')} />
      <IconButton label="Settings" icon="settings-outline" onPress={() => setPage('Settings')} />
    </View></Spread>}
    footer={<View accessibilityRole="tablist" style={{ flexDirection: 'row', width: '100%' }}>{tabs.map(([tab, icon]) => {
      const active = tab === selectedTab;
      return <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => { tactile(); if (tab === 'Nutrition') { setDiaryDay(undefined); setDiaryMeal(undefined); } setPage(tab); }}
        style={({ pressed }) => ({ minHeight: 54, flex: 1, minWidth: 0, paddingVertical: 4, gap: 3, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}>
        <View style={{ backgroundColor: active || tab === 'Scan' ? c.primary : 'transparent', width: 47, height: 29, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} color={active || tab === 'Scan' ? c.ink : tab === 'Home' && recording ? c.warm : c.muted} /></View>
        <Text style={{ color: active ? c.accent : c.muted, fontSize: 11, fontWeight: active ? '800' : '600' }}>{tab}</Text>
      </Pressable>;
    })}</View>}>
    <Notice text={storageError || error} />
    {!!error && !guest && <Row><Button label="Retry sync" kind="secondary" onPress={() => void sync()} /><Button label="Account settings" kind="secondary" onPress={() => setPage('Settings')} /></Row>}
    {page === 'Home' && <Dashboard navigate={setPage} guest={guest} />}
    {page === 'Workout' && <><Workouts navigate={setPage} /><Row><Button label="Quick workout log" kind="secondary" icon="mic-outline" onPress={() => setQuick(true)} /><Button label="Form camera" kind="secondary" icon="videocam-outline" onPress={() => { setCameraSet(null);setPage('Form'); }} /></Row></>}
    {page === 'Coach' && <Coach onSettings={() => setPage('Settings')} />}
    {page === 'Form' && <FormAnalysis onUnsavedChange={onCameraDraft}
      initialExercise={cameraSet?.exercise} onUseReps={cameraSet ? useCameraReps : undefined} />}
    {quick && <QuickWorkout onClose={() => setQuick(false)} onActive={() => { setQuick(false);setPage('Active'); }} />}
    {page === 'Active' && <WorkoutEditor onClose={() => { setCameraSet(null);setPage('Workout'); }}
      focusedRow={data.active?.id === cameraSet?.workoutId ? cameraSet?.rowId : undefined}
      onFormCamera={(target) => { setCameraSet(target);setPage('Form'); }} />}
    {page === 'History' && <History />}
    {page === 'Library' && <Library />}
    {page === 'Track' && <Outdoor onManual={() => setPage('Cardio')} onDaily={() => setPage('Daily')} />}
    {page === 'Cardio' && <CardioScreen />}
    {(page === 'Daily' || page === 'Water') && <Daily waterOnly={page === 'Water'} />}
    {(page === 'Progress' || page === 'Weight') && <Progress logInitially={page === 'Weight'} />}
    {page === 'Scan' && <MealScanner onDiary={(day,meal) => { setDiaryDay(day);setDiaryMeal(meal);setPage('Nutrition'); }} />}
    {page === 'Nutrition' && <NutritionScreen initialDay={diaryDay} initialMeal={diaryMeal} onScan={() => setPage('Scan')} onProfile={() => setPage('Profile')} />}
    {page === 'Settings' && <Settings guest={guest} onProfile={() => setPage('Profile')} onSignOut={async (deleted = false) => {
      if (!backend || !uid) return;
      if (!deleted && (useLedger.getState().dirty || useLedger.getState().storageError)) throw new Error('Sync your pending changes before signing out.');
      if (!deleted && useTracking.getState().scope === uid && useTracking.getState().draft) throw new Error('Save or discard the current outdoor session before signing out.');
      const result = await backend.auth.signOut({ scope:'local' });
      if (result.error && !deleted) throw result.error;
      await Promise.all([clearCache(uid),clearTrackingCache(uid)]);
      await cancelReminders().catch(() => {});
      setPage('Home');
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
  const phoneSteps = useTracking((state) => state.steps[today] ?? 0);
  const tracking = useTracking((state) => state.draft);
  const steps = Math.max(activitySteps(data,today) ?? 0, phoneSteps);
  const water = data.water.filter((entry) => entry.day === today).reduce((sum, entry) => sum + entry.ml, 0);
  const cardio = data.cardio.filter((item) => item.day === today);
  const weights = data.measurements.filter((entry) => entry.weight > 0).sort((a, b) => b.day.localeCompare(a.day));
  const currentWeight = weights[0]?.weight ?? profile?.weight;
  const prs = records(data.workouts).slice(-3).reverse();
  const library = libraryOf(data);
  const training = trainingTotals(data.active?.day === today ? [...todayWorkouts, data.active] : todayWorkouts, library);
  const quick: [string, ComponentProps<typeof Icon>['name'], Page][] = [
    ['Log cardio', 'flash-outline', 'Cardio'], ['Log weight', 'scale-outline', 'Weight'],
    ['Log steps', 'walk-outline', 'Daily'], ['Log water', 'water-outline', 'Water'],
  ];
  const openWorkout = () => { startWorkout(next); navigate('Active'); };
  return <>
    <Spread><View style={{ minWidth: 0, flex: 1, gap: 4 }}>
      <Title display>{profile ? 'Hi, ' + profile.name.split(' ')[0] : 'Today'}</Title>
      <Copy>{new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(now)}</Copy>
    </View>{guest && <Button label={profile ? 'Local preview' : 'Set up profile'} kind="secondary" onPress={() => navigate(profile ? 'Settings' : 'Profile')} />}</Spread>
    <Poster image="strength" title={data.active?.name ?? next?.name ?? 'Make today count.'}
      detail={data.active ? 'Continue your current session.' : next ? next.exercises.length + ' exercises scheduled' : todayWorkouts.length ? todayWorkouts.length + ' completed today' : 'Track your sets, reps, and rest as you train.'}
      icon="play" action={data.active ? 'Resume workout' : next ? 'Start planned workout' : 'Start workout'} onPress={openWorkout} />
    <Panel>
      <Spread><Heading>Training today</Heading><Button label="Workout dashboard" kind="secondary" onPress={() => navigate('Workout')} /></Spread>
      <TrainingFigures items={[{label:'Exercises logged',value:training.exercises},{label:'Sets completed',value:training.sets},{label:'Total reps',value:training.reps}]} />
    </Panel>
    <View style={{ flexDirection: wide ? 'row' : 'column', gap: 12, alignItems: wide ? 'center' : 'stretch', paddingBottom: 5 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={tracking ? 'Open GPS session' : 'Track outdoors'} onPress={() => { tactile(); navigate('Track'); }}
        style={({ pressed }) => ({ flex: wide ? 1 : undefined, minWidth: 0, flexDirection: 'row', alignItems: 'center', paddingVertical: 9, gap: 12, borderBottomWidth: 1, borderBottomColor: c.line, opacity: pressed ? 0.7 : 1 })}>
        <Image source={posterImages.outdoors} accessible={false} style={{ width: 84, height: 60, borderTopRightRadius: 13, borderBottomLeftRadius: 13 }} resizeMode="cover" />
        <View style={{ flex: 1, gap: 3 }}><Heading>{tracking?.mode ?? 'Track outdoors'}</Heading>
          <Copy>{tracking ? tracking.started ? 'Recording your route' : 'GPS session paused' : 'GPS for running, cycling, and walking'}</Copy></View>
        <Icon name="arrow-forward-outline" color={c.accent} />
      </Pressable>
      <View style={{ flex: wide ? 1 : undefined, flexDirection: 'row', gap: 7, flexWrap: 'wrap' }}>
        {quick.map(([label, icon, target]) => <Pressable accessibilityRole="button" key={target} onPress={() => { tactile(); navigate(target); }}
          style={({ pressed }) => ({ minWidth: wide ? 100 : 72, minHeight: 52, flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 5, borderRadius: 14, gap: 5, backgroundColor: pressed ? c.raised : 'transparent' })}>
          <Icon name={icon} size={20} color={c.accent} /><Text style={{ color: c.text, fontSize: 12, fontWeight: '700', textAlign: 'center' }}>{label}</Text>
        </Pressable>)}
      </View>
    </View>
    <Columns><Panel fill><Spread><Heading>Training this week</Heading><Copy>{workouts.filter((day) => data.workouts.some((item) => item.day === day)).length} of 7 days</Copy></Spread>
      <View style={{ flexDirection: 'row', gap: 5 }}>{workouts.map((day) => {
        const done = data.workouts.some((item) => item.day === day);
        const label = weekdays[new Date(day + 'T12:00:00').getDay()];
        return <View key={day} accessible accessibilityLabel={label + (done ? ', trained' : ', no session')} style={{ flex: 1, alignItems: 'center', gap: 7 }}>
          <View style={{ minHeight: 38, width: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: done ? c.primary : c.raised, borderRadius: 12 }}><Icon name={done ? 'checkmark' : 'remove'} size={15} color={done ? c.ink : c.muted} /></View><Copy>{label}</Copy>
        </View>;
      })}</View><Row><Button label="Workout history" kind="secondary" onPress={() => navigate('History')} /></Row>
    </Panel><Panel fill><Heading>Daily activity</Heading>
      <Spread><Copy strong>Steps</Copy><Copy>{steps.toLocaleString()} / {(profile?.steps ?? 8000).toLocaleString()}</Copy></Spread><Meter value={steps / (profile?.steps ?? 8000)} />
      <Row><Button label="+500 steps" icon="add" kind="secondary" onPress={() => change((old) => ({
        ...old,steps:{...old.steps,[today]:Math.min(200000,Math.max(activitySteps(old,today) ?? 0,phoneSteps)+500)},
      }))} /></Row>
      <Spread><Copy strong>Water</Copy><Copy>{water.toLocaleString()} / {(profile?.water ?? 2000).toLocaleString()} mL</Copy></Spread><Meter value={water / (profile?.water ?? 2000)} />
      <Row><Button label="+250 mL" icon="water-outline" kind="secondary" onPress={() => change((old) => ({ ...old, water: [...old.water, { day: today, id: globalThis.crypto?.randomUUID?.() ?? String(Date.now()), ml: 250 }] }))} /></Row>
    </Panel></Columns>
    <Columns><Panel fill><Heading>Body and cardio</Heading>
      <Spread><Copy>Current weight</Copy><Copy strong>{currentWeight ? decimal(fromKg(currentWeight, profile)) + ' ' + weightUnit(profile) : '—'}</Copy></Spread>
      {!!weights[1] && <Copy>{decimal(fromKg(weights[0].weight - weights[1].weight, profile))} {weightUnit(profile)} since the previous entry</Copy>}
      <Spread><Copy>Cardio today</Copy><Copy strong>{cardio.length ? cardio.reduce((total, item) => total + item.minutes, 0) + ' min' : 'No sessions'}</Copy></Spread>
    </Panel><Panel fill><Heading>Nutrition today</Heading>
      <DailyNutrition entries={data.nutrition.entries.filter((entry) => entry.day === today)} profile={profile} nutrition={data.nutrition} compact />
      <Row><Button label="Open food diary" icon="restaurant-outline" kind="secondary" onPress={() => navigate('Nutrition')} /></Row>
    </Panel></Columns>
    <Panel><Heading>Recent personal records</Heading>{prs.length ? prs.map((entry) => <Spread key={entry.setId}><Copy>{library.find((item) => item.id === entry.exerciseId)?.name} · {entry.day}</Copy><Copy strong>{decimal(fromKg(entry.estimate, profile))} {weightUnit(profile)} est. 1RM</Copy></Spread>) : <Copy>Log a completed weighted set to see your first record here.</Copy>}</Panel>
  </>;
}

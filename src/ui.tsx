import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, TextInput, View, ScrollView, RefreshControl, useColorScheme, useWindowDimensions, Platform, KeyboardAvoidingView, Modal, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import Svg, { Polyline, Line, Circle } from 'react-native-svg';
import { useLedger } from './store';

const dark = { bg: '#141510', surface: '#1d1f16', raised: '#292c20', line: '#474a36', text: '#fafbf4', muted: '#c0c3ac', primary: '#eaff35', ink: '#191c08', accent: '#eaff35', warm: '#eaff35', danger: '#ffb7ae' };
const light = { bg: '#fbfcf7', surface: '#ffffff', raised: '#eff1e6', line: '#d9ddcb', text: '#1c2010', muted: '#555d44', primary: '#eaff35', ink: '#191c08', accent: '#536000', warm: '#536000', danger: '#902626' };
export function useColors() {
  const theme = useLedger((store) => store.theme);
  const system = useColorScheme();
  const isDark = theme === 'Dark' || (theme === 'System' && system !== 'light');
  return { ...(isDark ? dark : light), isDark };
}
type IconName = ComponentProps<typeof Ionicons>['name'];
export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const c = useColors();
  return <Ionicons name={name} size={size} color={color ?? c.text} aria-hidden accessibilityElementsHidden importantForAccessibility="no" />;
}
export function tactile() {
  if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => {});
}
export function Button({ label, onPress, icon, kind = 'primary', disabled = false }: {
  label: string; onPress: () => void; icon?: IconName; kind?: 'primary' | 'secondary' | 'danger'; disabled?: boolean;
}) {
  const c = useColors();
  const color = kind === 'primary' ? c.ink : kind === 'danger' ? c.danger : c.text;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={() => { tactile(); onPress(); }}
    style={({ pressed }) => [styles.button, { backgroundColor: kind === 'primary' ? c.primary : c.raised, opacity: disabled ? 0.45 : pressed ? 0.72 : 1 }]}>
    {icon && <Icon name={icon} color={color} size={17} />}<Text style={{ color, fontSize: 14, fontWeight: '700' }}>{label}</Text>
  </Pressable>;
}
export function IconButton({ label, icon, onPress }: { label: string; icon: IconName; onPress: () => void }) {
  const c = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tactile(); onPress(); }}
    style={({ pressed }) => [styles.iconButton, { backgroundColor: c.raised, opacity: pressed ? 0.65 : 1 }]}><Icon name={icon} /></Pressable>;
}
export const Row = ({ children }: { children: ReactNode }) => <View style={styles.row}>{children}</View>;
export const Spread = ({ children }: { children: ReactNode }) => <View style={styles.spread}>{children}</View>;
export function Columns({ children }: { children: ReactNode }) {
  const wide = useWindowDimensions().width >= 780;
  return <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14 }}>{children}</View>;
}
export function Panel({ children, fill = false, tone = 'open' }: { children: ReactNode; fill?: boolean; tone?: 'open' | 'solid' }) {
  const c = useColors();
  return <View style={[styles.panel, tone === 'solid' ? { backgroundColor: c.surface, borderRadius: 20, padding: 18 } : { borderTopWidth: 1, borderTopColor: c.line, paddingVertical: 13 }, fill && { flex: 1, minWidth: 0 }]}>{children}</View>;
}
export function Title({ children, display = false }: { children: ReactNode; display?: boolean }) {
  const c = useColors();
  return <Text accessibilityRole="header" aria-level={1} style={{ color: c.text, fontSize: display ? 64 : 48, lineHeight: display ? 63 : 51, letterSpacing: -1.3, fontFamily: 'FitDisplay', flexShrink: 1 }}>{children}</Text>;
}
export function Heading({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text accessibilityRole="header" aria-level={2} style={{ color: c.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.45, flexShrink: 1 }}>{children}</Text>;
}
export function Copy({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  const c = useColors();
  return <Text style={{ color: strong ? c.text : c.muted, fontSize: 14, lineHeight: 21, fontWeight: strong ? '700' : '400', flexShrink: 1 }}>{children}</Text>;
}
export function Label({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text style={{ color: c.muted, fontSize: 12, fontWeight: '700' }}>{children}</Text>;
}
export function Value({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text style={{ color: c.text, fontSize: 30, letterSpacing: -1, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{children}</Text>;
}
export function Field({ label, ...props }: ComponentProps<typeof TextInput> & { label: string }) {
  const c = useColors();
  return <View style={{ gap: 6, minWidth: 80, flexGrow: 1, flexBasis: 135 }}>
    <Copy strong>{label}</Copy><TextInput accessibilityLabel={label} autoComplete="off" placeholderTextColor={c.muted} {...props}
      style={[styles.input, { color: c.text, borderColor: c.line, backgroundColor: c.bg }, props.multiline && { minHeight: 85, textAlignVertical: 'top' }]} />
  </View>;
}
export function Choices<T extends string>({ items, value, onChange }: { items: readonly T[]; value: T | ''; onChange: (value: T) => void }) {
  const c = useColors();
  return <Row>{items.map((item) => <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: item === value }}
    onPress={() => onChange(item)} style={({ pressed }) => [styles.chip, { borderColor: item === value ? c.accent : c.line, backgroundColor: item === value ? c.primary : c.surface, opacity: pressed ? 0.73 : 1 }]}>
    <Text style={{ color: item === value ? c.ink : c.text, fontWeight: '600', fontSize: 13 }}>{item}</Text>
  </Pressable>)}</Row>;
}
export function Disclosure({ label, detail, expanded, onPress }: { label: string; detail?: string; expanded: boolean; onPress: () => void }) {
  const c = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={detail} accessibilityState={{ expanded }} aria-expanded={expanded}
    onPress={() => { tactile(); onPress(); }} style={({ pressed }) => ({
      minHeight: 56, paddingVertical: 10, paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: c.line,
      backgroundColor: expanded || pressed ? c.raised : c.bg, flexDirection: 'row', alignItems: 'center', gap: 12,
    })}>
    <View style={{ flex: 1, minWidth: 0 }}><Copy strong>{label}</Copy>{detail && <Copy>{detail}</Copy>}</View>
    <Icon name={expanded ? 'chevron-up' : 'chevron-down'} color={c.muted} size={17} />
  </Pressable>;
}
export function Dropdown<T extends string>({ label, items, value, onChange }: { label: string; items: readonly T[]; value: T | ''; onChange: (value: T) => void }) {
  const [open, setOpen] = useState(false);
  return <View><Disclosure label={label} detail={value || 'Choose an option'} expanded={open} onPress={() => setOpen(!open)} />
    {open && <Choices items={items} value={value} onChange={(item) => { onChange(item); setOpen(false); }} />}
  </View>;
}
export function Meter({ value }: { value: number }) {
  const c = useColors();
  const percent = Math.max(0, Math.min(100, Math.round(value * 100)));
  const reduced = useReducedMotion();
  const width = useRef(new Animated.Value(percent)).current;
  useEffect(() => {
    if (reduced !== false) { width.setValue(percent); return; }
    const transition = Animated.timing(width, { toValue: percent, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    transition.start();
    return () => transition.stop();
  }, [percent, reduced, width]);
  return <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }} style={{ height: 5, backgroundColor: c.line, borderRadius: 5 }}>
    <Animated.View style={{ width: width.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }), height: '100%', borderRadius: 5, backgroundColor: c.accent }} />
  </View>;
}
export function Trend({ values, label }: { values: number[]; label: string }) {
  const c = useColors();
  if (!values.length) return <Copy>No entries in this period.</Copy>;
  const low = Math.min(...values), high = Math.max(...values);
  const points = values.map((value, index) => [
    8 + (values.length === 1 ? 132 : index * 264 / (values.length - 1)),
    96 - (high === low ? 42 : (value - low) * 84 / (high - low)),
  ]);
  return <View accessibilityRole="image" accessibilityLabel={label + '. Values: ' + values.map((value) => value.toFixed(1)).join(', ')}>
    <Svg width="100%" height={106} viewBox="0 0 280 106" preserveAspectRatio="none">
      {[12, 54, 96].map((y) => <Line key={y} x1={0} x2={280} y1={y} y2={y} stroke={c.line} strokeDasharray="3 4" />)}
      <Polyline points={points.map((point) => point.join(',')).join(' ')} fill="none" stroke={c.accent} strokeWidth={3} />
      <Circle cx={points.at(-1)?.[0]} cy={points.at(-1)?.[1]} r={4} fill={c.accent} />
    </Svg>
  </View>;
}
export function Notice({ text }: { text: string }) {
  const c = useColors();
  return text ? <Text accessibilityLiveRegion="polite" style={{ color: c.danger, lineHeight: 21 }}>{text}</Text> : null;
}
export function useReducedMotion() {
  const preferReduced = useLedger((state) => state.data.coaching.reduceMotion);
  const [reduced, setReduced] = useState<boolean | null>(null);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
      const update = () => setReduced(preference.matches);
      update();
      preference.addEventListener('change', update);
      return () => preference.removeEventListener('change', update);
    }
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => listener.remove();
  }, []);
  return preferReduced || reduced;
}
export function Sheet({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const reduced = useReducedMotion();
  return <Modal visible animationType={reduced === false ? 'fade' : 'none'} onRequestClose={onClose}><Screen motion header={<Spread><Heading>{title}</Heading><IconButton icon="close" label="Close" onPress={onClose} /></Spread>}>{children}</Screen></Modal>;
}
export function Busy() {
  const c = useColors();
  return <><View style={{ height: 82, borderRadius: 16, backgroundColor: c.surface }} /><ActivityIndicator color={c.accent} accessibilityLabel="Loading FitLedger" /></>;
}
const ScrollToStart = createContext<() => void>(() => {});
export const useScrollToStart = () => useContext(ScrollToStart);
export function Screen({ children, header, footer, refresh, motion = false }: { children: ReactNode; header?: ReactNode; footer?: ReactNode; refresh?: () => Promise<void>; motion?: boolean }) {
  const c = useColors();
  const [refreshing, setRefreshing] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const scrollToStart = useCallback(() => scroll.current?.scrollTo({ y: 0, animated: false }), []);
  const reduced = useReducedMotion();
  const entrance = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (Platform.OS === 'web') document.documentElement.style.colorScheme = c.isDark ? 'dark' : 'light';
  }, [c.isDark]);
  useEffect(() => {
    if (!motion || reduced !== false) return;
    const transition = Animated.timing(entrance, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    transition.start();
    return () => transition.stop();
  }, [entrance, motion, reduced]);
  const move = motion && reduced === false;
  return <SafeAreaView style={{ backgroundColor: c.bg, flex: 1 }}>
    <StatusBar style={c.isDark ? 'light' : 'dark'} />
    {header && <View style={[styles.chrome, { borderBottomWidth: 1, borderColor: c.line }]}><View style={styles.frame}>{header}</View></View>}
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}
        refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={async () => {
          setRefreshing(true); try { await refresh(); } finally { setRefreshing(false); }
        }} /> : undefined}>
        <Animated.View style={[styles.frame, move && { opacity: entrance.interpolate({ inputRange: [0, 1], outputRange: [0.78, 1] }), transform: [
          { translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [7, 0] }) },
        ] }]}><ScrollToStart.Provider value={scrollToStart}>{children}</ScrollToStart.Provider></Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
    {footer && <View style={[styles.chrome, { borderTopWidth: 1, borderColor: c.line, backgroundColor: c.surface }]}><View style={styles.frame}>{footer}</View></View>}
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  frame: { width: '100%', maxWidth: 1080, alignSelf: 'center', gap: 17 },
  scroll: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 36 },
  chrome: { paddingHorizontal: 18, paddingVertical: 8 },
  panel: { gap: 12, minWidth: 0 },
  button: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
  input: { borderRadius: 12, borderWidth: 1, minHeight: 48, paddingHorizontal: 11, paddingVertical: 9, fontSize: 16 },
  chip: { minHeight: 48, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 10, borderWidth: 1, justifyContent: 'center' },
});

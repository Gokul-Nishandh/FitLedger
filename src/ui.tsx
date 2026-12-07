import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, TextInput, View, ScrollView, RefreshControl, useColorScheme, useWindowDimensions, Platform, KeyboardAvoidingView, Modal, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import Svg, { Polyline, Line, Circle } from 'react-native-svg';
import { useLedger } from './store';

const dark = { bg: '#111412', surface: '#1b201c', raised: '#242c25', line: '#343e35', text: '#f4f7ee', muted: '#a5b2a5', lime: '#c8f572', ink: '#172008', accent: '#c8f572', danger: '#ffaba3' };
const light = { bg: '#f2f5ee', surface: '#ffffff', raised: '#e9efe3', line: '#cbd6c8', text: '#192218', muted: '#536252', lime: '#c8f572', ink: '#172008', accent: '#38600f', danger: '#9c2a22' };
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
    style={({ pressed }) => [styles.button, { backgroundColor: kind === 'primary' ? c.lime : c.raised, opacity: disabled ? 0.45 : pressed ? 0.72 : 1 }]}>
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
export function Panel({ children, fill = false }: { children: ReactNode; fill?: boolean }) {
  const c = useColors();
  return <View style={[styles.panel, { borderColor: c.line, backgroundColor: c.surface }, fill && { flex: 1, minWidth: 0 }]}>{children}</View>;
}
export function Title({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text accessibilityRole="header" aria-level={1} style={{ color: c.text, fontSize: 38, letterSpacing: -1.4, fontFamily: 'FitDisplay' }}>{children}</Text>;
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
    onPress={() => onChange(item)} style={[styles.chip, { borderColor: item === value ? c.accent : c.line, backgroundColor: item === value ? c.lime : c.surface }]}>
    <Text style={{ color: item === value ? c.ink : c.text, fontWeight: '600', fontSize: 13 }}>{item}</Text>
  </Pressable>)}</Row>;
}
export function Meter({ value }: { value: number }) {
  const c = useColors();
  const percent = Math.max(0, Math.min(100, Math.round(value * 100)));
  return <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }} style={{ height: 7, backgroundColor: c.line, borderRadius: 5 }}>
    <View style={{ width: `${percent}%`, height: '100%', borderRadius: 5, backgroundColor: c.accent }} />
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
export function Sheet({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const [reduced, setReduced] = useState(true);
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
  return <Modal visible animationType={reduced ? 'none' : 'slide'} onRequestClose={onClose}><Screen header={<Spread><Heading>{title}</Heading><IconButton icon="close" label="Close" onPress={onClose} /></Spread>}>{children}</Screen></Modal>;
}
export function Busy() {
  const c = useColors();
  return <><View style={{ height: 82, borderRadius: 16, backgroundColor: c.surface }} /><ActivityIndicator color={c.accent} accessibilityLabel="Loading FitLedger" /></>;
}
export function Screen({ children, header, footer, refresh }: { children: ReactNode; header?: ReactNode; footer?: ReactNode; refresh?: () => Promise<void> }) {
  const c = useColors();
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') document.documentElement.style.colorScheme = c.isDark ? 'dark' : 'light';
  }, [c.isDark]);
  return <SafeAreaView style={{ backgroundColor: c.bg, flex: 1 }}>
    <StatusBar style={c.isDark ? 'light' : 'dark'} />
    {header && <View style={[styles.chrome, { borderBottomWidth: 1, borderColor: c.line }]}><View style={styles.frame}>{header}</View></View>}
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}
        refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={async () => {
          setRefreshing(true); try { await refresh(); } finally { setRefreshing(false); }
        }} /> : undefined}>
        <View style={styles.frame}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
    {footer && <View style={[styles.chrome, { borderTopWidth: 1, borderColor: c.line, backgroundColor: c.surface }]}><View style={styles.frame}>{footer}</View></View>}
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  frame: { width: '100%', maxWidth: 1056, alignSelf: 'center', gap: 15 },
  scroll: { paddingHorizontal: 18, paddingTop: 25, paddingBottom: 38 },
  chrome: { paddingHorizontal: 18, paddingVertical: 8 },
  panel: { gap: 12, borderWidth: 1, borderRadius: 16, padding: 16 },
  button: { minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  input: { borderRadius: 9, borderWidth: 1, minHeight: 48, paddingHorizontal: 10, paddingVertical: 9, fontSize: 15 },
  chip: { minHeight: 48, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 10, borderWidth: 1, justifyContent: 'center' },
});

import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { workoutStats, type Exercise, type Workout } from './model';
import { Copy, useColors, useReducedMotion } from './ui';

export function trainingTotals(sessions: Workout[], library: Exercise[]) {
  const totals = { exercises: 0, plannedExercises: 0, sets: 0, plannedSets: 0, reps: 0, volume: 0 };
  for (const workout of sessions) {
    const logged = workoutStats(workout, library);
    totals.plannedExercises += workout.exercises.length;
    totals.exercises += workout.exercises.filter((row) => row.sets.some((set) => set.done)).length;
    totals.plannedSets += workout.exercises.reduce((count, row) => count + row.sets.length, 0);
    totals.sets += logged.sets;
    totals.reps += logged.reps;
    totals.volume += logged.volume;
  }
  return totals;
}

export function TrainingFigures({ items, live = false }: { items: { label: string; value: string | number }[]; live?: boolean }) {
  const colors = useColors();
  return <View accessibilityLiveRegion={live ? 'polite' : 'none'} style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
    {items.map(({ label, value }) => <View key={label} style={{ flexGrow: 1, flexBasis: 74, paddingVertical: 9, borderTopWidth: 1, borderColor: colors.line, gap: 3 }}>
      <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Copy>{label}</Copy>
    </View>)}
  </View>;
}

export function WorkoutReveal({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const motion = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced !== false) return;
    const transition = Animated.timing(motion, { toValue: 1, duration: 170, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    transition.start();
    return () => transition.stop();
  }, [motion, reduced]);
  return <Animated.View style={[{ gap: 12 }, reduced === false && {
    opacity: motion.interpolate({ inputRange: [0, 1], outputRange: [0.78, 1] }),
    transform: [{ translateY: motion.interpolate({ inputRange: [0, 1], outputRange: [4, 0] }) }],
  }]}>{children}</Animated.View>;
}

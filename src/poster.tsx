import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon, tactile, useReducedMotion } from './ui';

export const posterImages = {
  strength: require('../assets/posters/strength.webp'),
  outdoors: require('../assets/posters/outdoors.webp'),
};

export function Poster({ image, title, detail, action, icon, onPress, compact = false }:{
  image: keyof typeof posterImages; title: string; detail?: string; action?: string;
  icon?: ComponentProps<typeof Icon>['name']; onPress?: () => void; compact?: boolean;
}) {
  const motion = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  const viewport = useWindowDimensions().width;
  const [width, setWidth] = useState(0);
  const wide = viewport >= 780 && width >= 690;
  useEffect(() => {
    if (reduced === null) return;
    if (reduced) { motion.setValue(1); return; }
    const reveal = Animated.timing(motion, { toValue: 1, duration: 590, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    reveal.start();
    return () => reveal.stop();
  }, [motion, reduced]);
  const move = reduced === false;
  return <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={[styles.poster, wide && !compact && styles.wide, compact && styles.compact]}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject, wide && { left: '34%' }, move && { transform: [{ scale: motion.interpolate({ inputRange:[0,1], outputRange:[1.08,1] }) }] }]}>
      <Image source={posterImages[image]} style={[StyleSheet.absoluteFillObject, { width: '100%', height: '100%' }]} resizeMode="cover" accessible={false} />
    </Animated.View>
    <Svg style={StyleSheet.absoluteFillObject} width="100%" height="100%" pointerEvents="none">
      <Defs><LinearGradient id={'scrim-' + image} x1="0%" y1="0%" x2="100%" y2="0%">
        <Stop offset="0%" stopColor="#fcfdf4" stopOpacity="0.99" />
        <Stop offset={wide ? '40%' : '36%'} stopColor="#fcfdf4" stopOpacity="0.9" />
        <Stop offset="68%" stopColor="#fcfdf4" stopOpacity="0.16" />
        <Stop offset="100%" stopColor="#fcfdf4" stopOpacity="0" />
      </LinearGradient></Defs>
      <Rect width="100%" height="100%" fill={`url(#scrim-${image})`} />
    </Svg>
    <Animated.View style={[styles.content, wide && styles.wideContent, move && { transform: [{ translateX: motion.interpolate({ inputRange:[0,1], outputRange:[-10,0] }) }] }]}>
      <Text accessibilityRole="header" aria-level={2} style={[styles.title, wide && !compact && styles.largeTitle, compact && styles.smallTitle]}>{title}</Text>
      {!!detail && <Text style={styles.detail}>{detail}</Text>}
      {onPress && action && <Pressable accessibilityRole="button" onPress={() => { tactile(); onPress(); }} style={({ pressed }) => [
        styles.action, { backgroundColor: pressed ? '#d6ea1d' : '#eaff35', transform: [{ scale: pressed && move ? 0.98 : 1 }] },
      ]}>
        {icon && <Icon name={icon} color="#191c08" size={18} />}
        <Text style={styles.actionText}>{action}</Text>
        <Icon name="arrow-forward-outline" color="#191c08" size={16} />
      </Pressable>}
    </Animated.View>
  </View>;
}
const styles = StyleSheet.create({
  poster: { minHeight: 290, backgroundColor: '#f8faed', borderTopRightRadius: 34, borderBottomLeftRadius: 34, overflow: 'hidden', justifyContent: 'center' },
  wide: { minHeight: 420 },
  compact: { minHeight: 216 },
  content: { gap: 11, paddingHorizontal: 17, paddingVertical: 25, alignItems: 'flex-start', width: '73%', maxWidth: 550 },
  wideContent: { paddingHorizontal: 32, width: '63%' },
  title: { color: '#1a200e', fontFamily: 'FitDisplay', fontSize: 56, lineHeight: 53, letterSpacing: -1.3 },
  largeTitle: { fontSize: 79, lineHeight: 75 },
  smallTitle: { fontSize: 47, lineHeight: 45 },
  detail: { color: '#333b21', fontSize: 15, lineHeight: 20, maxWidth: 228 },
  action: { borderRadius: 100, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 15, paddingVertical: 8 },
  actionText: { color: '#191c08', fontSize: 14, fontWeight: '800', flexShrink: 1 },
});

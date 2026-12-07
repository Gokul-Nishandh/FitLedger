import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { Copy, Label, Spread, useColors } from './ui';

export type Point = { label: string; value: number | null };
export function MetricsChart({ data, title, unit, target }: { data: Point[]; title: string; unit: string; target?: number }) {
  const colors = useColors();
  const [selected,setSelected] = useState<number | null>(null);
  const known = data.filter((point) => point.value != null);
  if (!known.length) return <Copy>No recorded values in this period.</Copy>;
  const values = [...known.map((point) => point.value!), ...(target == null ? [] : [target])];
  const min = Math.min(...values), max = Math.max(...values);
  const pad = Math.max((max-min)*0.12, max === min ? Math.max(max*0.04,0.25) : 0.05);
  const coordinate = (index: number, value: number) => [14 + (data.length === 1 ? 146 : index * 292 / (data.length-1)), 112 - (value-(min-pad)) * 100 / (max-min+pad*2)];
  let previous = false;
  const path = data.map((point,index) => {
    if (point.value == null) { previous = false; return ''; }
    const result = (previous ? 'L' : 'M') + coordinate(index,point.value).join(' ');
    previous = true;
    return result;
  }).join(' ');
  const lastIndex = data.findLastIndex((point) => point.value != null);
  const chosen = selected != null && data[selected]?.value != null ? selected : lastIndex;
  const point = data[chosen];
  const [cx,cy] = coordinate(chosen,point.value!);
  return <View style={{ gap:9 }}>
    <Spread><Label>{title}</Label><Copy strong>{point.label} · {Number(point.value!.toFixed(1)).toLocaleString()} {unit}</Copy></Spread>
    <View accessible accessibilityRole="image" accessibilityLabel={title + '. ' + known.map((item) => item.label + ': ' + item.value!.toFixed(1) + ' ' + unit).join(', ')} style={{ position:'relative' }}>
      <Svg width="100%" height={126} viewBox="0 0 320 126" preserveAspectRatio="none">
        <Defs><LinearGradient id="metricStroke"><Stop stopColor={colors.accent} stopOpacity={0.65} /><Stop offset="100%" stopColor={colors.accent} /></LinearGradient></Defs>
        {[12,45,79,112].map((y) => <Line key={y} x1={14} x2={306} y1={y} y2={y} stroke={colors.line} strokeDasharray="3 4" />)}
        {target != null && <Line x1={14} x2={306} y1={coordinate(0,target)[1]} y2={coordinate(0,target)[1]} stroke={colors.muted} strokeDasharray="6 3" />}
        <Path d={path} fill="none" stroke="url(#metricStroke)" strokeWidth={2.7} strokeLinejoin="round" />
        {known.length > 1 && data.map((item,index) => item.value == null ? null : <Circle key={index} cx={coordinate(index,item.value)[0]} cy={coordinate(index,item.value)[1]} r={2.2} fill={colors.accent} />)}
        <Circle cx={cx} cy={cy} r={5} fill={colors.primary} stroke={colors.accent} strokeWidth={2} />
      </Svg>
    </View>
    <View style={{ flexDirection:'row',justifyContent:'space-between',gap:6 }}>
      {[...new Set([0,Math.floor(data.length/2),data.length-1])].map((index) => <Pressable key={index} accessibilityRole="button" accessibilityLabel={'Show value near ' + data[index].label} style={{ minHeight:44, justifyContent:'center' }} onPress={() => {
        const closest = data.map((item,i) => ({ i,exists:item.value != null })).filter((item) => item.exists).sort((a,b) => Math.abs(index-a.i)-Math.abs(index-b.i))[0];
        setSelected(closest?.i ?? null);
      }}><Text style={{ color:colors.muted,fontSize:12 }}>{data[index].label}</Text></Pressable>)}
    </View>
  </View>;
}

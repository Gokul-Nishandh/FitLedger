import { useState } from 'react';
import { Text, View } from 'react-native';
import { daysAgo, estimateEnergy, type Profile } from './model';
import { macros, nutrientNames, nutritionSeries, tally, total, unitFor, type Entry, type Nutrition, type Nutrient } from './nutrition-model';
import { MetricsChart } from './metrics-chart';
import { useLedger } from './store';
import { Choices, Columns, Copy, Heading, Label, Meter, Panel, Row, Spread, Title, useColors, Value } from './ui';

export const targetFor = (key: Nutrient, profile: Profile | null, nutrition: Nutrition) => key === 'kcal' ? profile?.calories
  : key === 'fibre' ? nutrition.fibreTarget ?? undefined : key === 'sugar' || key === 'sodium' ? undefined : profile?.[key];
export function DailyNutrition({ entries, profile, nutrition, compact = false }: { entries: Entry[]; profile: Profile | null; nutrition: Nutrition; compact?: boolean }) {
  const colors = useColors();
  const { values, missing } = total(entries);
  const calorie = values.kcal;
  const target = profile?.calories || undefined;
  const difference = calorie == null || missing.kcal || !target ? undefined : Math.round(target - calorie);
  return <>
    <Spread><View><Label>Calories logged</Label><Value>{tally('kcal',calorie)} <Text style={{ fontSize:16, color:colors.muted }}>kcal</Text></Value></View>
      <View><Label>{difference !== undefined && difference < 0 ? 'Above target' : 'Remaining'}</Label><Value>{difference == null ? '—' : Math.abs(difference)}</Value></View></Spread>
    <Copy>{!entries.length ? 'No foods logged for this day.' : missing.kcal ? 'Calories are incomplete. Some entries have no energy value.' : target ? target.toLocaleString() + ' kcal target' : 'Set a calorie target for remaining calories.'}</Copy>
    {target && calorie != null ? <Meter value={calorie / target} /> : null}
    <View style={{ flexDirection:'row', gap:12 }}>{macros.map((key) => {
      const goal = targetFor(key,profile,nutrition);
      return <View key={key} style={{ flex:1, gap:6 }}><Label>{nutrientNames[key]}</Label>
        <Copy strong>{tally(key,values[key])}{goal ? ' / ' + goal : ''} g{missing[key] ? '*' : ''}</Copy>
        {!!goal && <Meter value={(values[key] ?? 0)/goal} />}</View>;
    })}</View>
    {!compact && <Row>{(['fibre','sugar','sodium'] as const).map((key) => <Copy key={key}>{nutrientNames[key]} {tally(key,values[key])} {unitFor(key)}{missing[key] && values[key] != null ? '*' : ''}</Copy>)}</Row>}
    {Object.keys(missing).length > 0 && <Copy>* Known subtotal when some foods have missing values.</Copy>}
  </>;
}
export function NutritionAnalytics({ nutrition }: { nutrition: Nutrition }) {
  const { data } = useLedger();
  const c = useColors();
  const [range,setRange] = useState('7 days');
  const [metric,setMetric] = useState<Nutrient>('kcal');
  const span = range === '7 days' ? 7 : range === '30 days' ? 30 : 90;
  const dates = Array.from({length:span},(_,index) => daysAgo(span-index-1));
  const series = nutritionSeries(nutrition.entries,dates);
  const entries = nutrition.entries.filter((entry) => entry.day >= dates[0] && entry.day <= dates[dates.length-1]);
  const t = total(entries);
  const recorded = series.filter((day) => day.count > 0);
  const complete = series.filter((day) => day.count && !day.missing[metric] && day.values[metric] != null);
  const calorieDays = series.filter((day) => day.count && !day.missing.kcal && day.values.kcal != null);
  const fibreDays = series.filter((day) => day.count && !day.missing.fibre && day.values.fibre != null);
  const mean = (days: typeof series, key: Nutrient) => days.length ? days.reduce((sum,day) => sum + (day.values[key] ?? 0),0)/days.length : undefined;
  const target = targetFor(metric,data.profile,nutrition);
  const calorieTarget = data.profile?.calories || undefined;
  const energy = data.profile ? estimateEnergy(data.profile) : null;
  const averageCalories = mean(calorieDays,'kcal');
  const goalDays = calorieTarget ? calorieDays.filter((day) => Math.abs(day.values.kcal!-calorieTarget) <= calorieTarget*0.1).length : 0;
  const grouped = Object.entries(entries.reduce<Record<string,Entry[]>>((group,item) => { (group[item.meal] ??= []).push(item); return group; },{}));
  const calorieBase = t.values.kcal ?? 0;
  const macroCalories = macros.map((key) => (t.values[key] ?? 0)*(key === 'fat' ? 9 : 4));
  const macroBase = macroCalories.reduce((a,b) => a+b,0);
  const frequencies = [...new Map(entries.map((item) => [item.food.id,item.food.name]))]
    .map(([id,name]) => ({ name, count:entries.filter((item) => item.food.id === id).length })).sort((a,b) => b.count-a.count).slice(0,5);
  const weight = data.measurements.filter((item) => item.weight > 0 && item.day >= dates[0] && item.day <= dates[dates.length-1]).sort((a,b) => a.day.localeCompare(b.day));
  return <>
    <Title>Nutrition trends</Title><Choices items={['7 days','30 days','90 days']} value={range} onChange={setRange} />
    <Columns><Panel fill><Heading>Daily intake</Heading>
      <Choices items={['kcal','protein','carbs','fat','fibre'] as const} value={metric} onChange={setMetric} />
      <MetricsChart title={nutrientNames[metric]} unit={unitFor(metric)} target={target || undefined}
        data={series.map((day) => ({ label:day.date.slice(5),value:day.missing[metric] ? null : day.values[metric] ?? null }))} />
      <Copy>{recorded.length} days logged · {complete.length} with complete {nutrientNames[metric].toLowerCase()} values</Copy>
      {recorded.length > complete.length && <Copy>Only days with logged foods and complete values are plotted.</Copy>}
    </Panel><Panel fill>
      <Heading>{span === 7 ? 'Weekly summary' : 'Period summary'}</Heading>
      <Spread><Copy>Average calories</Copy><Copy strong>{tally('kcal',averageCalories)} kcal</Copy></Spread>
      <Spread><Copy>Average fibre</Copy><Copy strong>{tally('fibre',mean(fibreDays,'fibre'))} g</Copy></Spread>
      <Spread><Copy>Within 10% of calorie goal</Copy><Copy strong>{calorieTarget && calorieDays.length ? goalDays + ' / ' + calorieDays.length + ' days' : '—'}</Copy></Spread>
      <Spread><Copy>Estimated intake − TDEE</Copy><Copy strong>{energy && averageCalories != null ? tally('kcal',averageCalories-energy.tdee) + ' kcal/day' : '—'}</Copy></Spread>
      <Copy>Estimated maintenance includes your activity setting. Workout calories are separate.</Copy>
    </Panel></Columns>
    <Columns><Panel fill><Heading>Macro distribution</Heading>
      {macroBase ? <>
        <View style={{ flexDirection:'row', borderRadius:7, overflow:'hidden', height:10 }}>
          {macroCalories.map((value,index) => value > 0 && <View key={index} style={{ flex:value, backgroundColor:[c.accent,c.muted,c.line][index] }} />)}
        </View>
        {macros.map((key,index) => <Spread key={key}><Copy>{nutrientNames[key]}</Copy><Copy strong>{Math.round(macroCalories[index]/macroBase*100)}%</Copy></Spread>)}
        <Copy>Share of known macro energy{Object.keys(t.missing).length ? ' from recorded values' : ''}.</Copy>
      </> : <Copy>Log foods with macros to see their distribution.</Copy>}
    </Panel><Panel fill><Heading>Calories by meal</Heading>
      {grouped.map(([meal,items]) => { const subtotal = total(items); return <View key={meal} style={{ gap:5 }}><Spread><Copy>{meal}</Copy><Copy strong>{tally('kcal',subtotal.values.kcal)} kcal{subtotal.missing.kcal ? '*' : ''}</Copy></Spread>
        <Meter value={calorieBase ? (subtotal.values.kcal ?? 0)/calorieBase : 0} /></View>; })}
      {!grouped.length && <Copy>Log a meal to see its contribution.</Copy>}
    </Panel></Columns>
    <Columns><Panel fill><Heading>Intake and body weight</Heading>
      <MetricsChart title="Calories" unit="kcal" data={series.map((day) => ({ label:day.date.slice(5),value:day.missing.kcal ? null : day.values.kcal ?? null }))} />
      <MetricsChart title="Scale readings" unit="kg" data={weight.map((item) => ({ label:item.day.slice(5),value:item.weight }))} />
    </Panel><Panel fill><Heading>Frequently logged foods</Heading>
      {frequencies.map((item) => <Spread key={item.name}><Copy>{item.name}</Copy><Copy strong>{item.count} logs</Copy></Spread>)}
      {!frequencies.length && <Copy>Frequent foods appear after you log meals.</Copy>}
    </Panel></Columns>
  </>;
}

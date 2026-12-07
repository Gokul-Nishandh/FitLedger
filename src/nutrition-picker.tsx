import { useState } from 'react';
import { View } from 'react-native';
import { catalog } from './food-catalog';
import { foodSearch, gramsFor, MAX_GRAMS, newId, nutrientNames, nutrients, nutritionFrom, positiveNumber, recipeFood, tally, unitFor, type Food, type Nutrition, type Nutrient } from './nutrition-model';
import { findOnline } from './nutrition-service';
import { message } from './store';
import { Button, Choices, Copy, Field, Heading, Notice, Panel, Row, Spread } from './ui';

export function allFoods(nutrition: Nutrition) {
  const recent = nutrition.entries.slice().reverse().map((entry) => entry.food);
  return [...new Map([...nutrition.foods, ...nutrition.recipes.map(recipeFood), ...catalog, ...recent]
    .reverse().map((food) => [food.id, food])).values()].reverse();
}

export function FoodEditor({ initial, onSave }: { initial?: Food; onSave: (food: Food) => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [label, setLabel] = useState(initial?.servings[0]?.label ?? '');
  const [size, setSize] = useState(initial?.servings[0] ? String(initial.servings[0].grams) : '');
  const [fields, setFields] = useState<Partial<Record<Nutrient,string>>>(Object.fromEntries(Object.entries(initial?.per100 ?? {}).map(([key,value]) => [key,String(value)])));
  const [error, setError] = useState('');
  function save() {
    const parsed = Object.fromEntries(Object.entries(fields).filter(([,value]) => value.trim()).map(([key,value]) => [key,positiveNumber(value,0,100000)]));
    const values = nutritionFrom(parsed);
    if (name.trim().length < 2 || Object.keys(values).length !== Object.keys(parsed).length || !Object.keys(values).length || (!!label.trim() !== !!size.trim()) || (size && !positiveNumber(size))) {
      setError('Enter a name, at least one valid nutrition value per 100 g, and the serving weight if you name a serving.'); return;
    }
    onSave({ id: initial?.id ?? newId(), name: name.trim(), per100: values, aliases: initial?.aliases ?? [],
      servings: label.trim() ? [{ label: label.trim() === 'ml' ? 'mL' : label.trim(), grams: positiveNumber(size)! }] : [],
      source: initial ? 'Your label correction · ' + initial.source : 'Your food label', version: new Date().toISOString(), sourceId: initial?.sourceId });
  }
  return <Panel>
    <Heading>{initial ? 'Correct nutrition label' : 'Create custom food'}</Heading>
    <Row><Field label="Food name" value={name} onChangeText={setName} maxLength={100} /></Row>
    <Copy>Enter amounts per 100 g. Leave unknown nutrients blank.</Copy>
    <Row>{nutrients.map((key) => <Field key={key} label={nutrientNames[key] + ' (' + unitFor(key) + ')'} value={fields[key] ?? ''} keyboardType="decimal-pad" maxLength={10} onChangeText={(value) => setFields((old) => ({ ...old,[key]:value }))} />)}</Row>
    <Row><Field label="Serving unit (optional)" placeholder="cup, piece or mL" value={label} onChangeText={setLabel} maxLength={30} />
      <Field label="Grams per unit (optional)" value={size} onChangeText={setSize} keyboardType="decimal-pad" maxLength={10} /></Row>
    <Notice text={error} /><Button label="Save food label" onPress={save} />
  </Panel>;
}

export function FoodPicker({ nutrition, onPick, onFavourite, initialFood, initialGrams, queryHint = '', onCreate }: {
  nutrition: Nutrition; onPick: (food: Food, grams: number) => void; onFavourite: (id: string) => void;
  initialFood?: Food; initialGrams?: number; queryHint?: string; onCreate: (food: Food) => void;
}) {
  const [query,setQuery] = useState(queryHint);
  const [filter,setFilter] = useState('Recent');
  const [selected,setSelected] = useState<Food | null>(initialFood ?? null);
  const [quantity,setQuantity] = useState(String(initialGrams ?? 100));
  const [unit,setUnit] = useState('g');
  const [create,setCreate] = useState(false);
  const [editing,setEditing] = useState(false);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [limit,setLimit] = useState(14);
  const [online,setOnline] = useState<Food[] | null>(null);
  const foods = allFoods(nutrition);
  const recent = [...new Map(nutrition.entries.slice().reverse().map((item) => [item.food.id,item.food])).values()];
  const found = online ?? (query.trim() ? foodSearch(foods,query) : filter === 'Favourites' ? foods.filter((food) => nutrition.favourites.includes(food.id)) : filter === 'Recent' && recent.length ? recent : foods);
  const value = positiveNumber(quantity);
  const grams = selected && value ? gramsFor(selected,value,unit) : NaN;
  const valid = grams > 0 && grams <= MAX_GRAMS;
  const select = (food: Food) => {
    setSelected(food); setUnit(food.servings[0]?.label ?? 'g'); setQuantity(food.servings.length ? '1' : '100'); setError('');
  };
  if (create || editing) return <>
    <FoodEditor initial={editing ? selected ?? undefined : undefined} onSave={(food) => { onCreate(food); select(food); setCreate(false); setEditing(false); }} />
    <Button label="Back to food picker" kind="secondary" onPress={() => { setCreate(false); setEditing(false); }} />
  </>;
  return selected ? <Panel>
    <Spread><Heading>{selected.name}</Heading><Button kind="secondary" label="Change food" onPress={() => setSelected(null)} /></Spread>
    <Copy>{selected.source}</Copy>
    <Choices items={['g', ...selected.servings.filter((serving) => serving.label !== 'g').map((item) => item.label)]} value={unit} onChange={(next) => {
      setUnit(next); setQuantity(next === 'g' ? String(Math.round(grams || 100)) : '1');
    }} />
    <Row><Field label="Quantity" value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" maxLength={10} />
      <Copy>{valid ? Math.round(grams) + ' g' : 'Enter a valid portion'}</Copy></Row>
    <Row>{(['kcal','protein','carbs','fat'] as const).map((key) => <Copy key={key} strong>{nutrientNames[key]} {valid && selected.per100[key] != null ? tally(key,selected.per100[key] * grams / 100) : '—'} {unitFor(key)}</Copy>)}</Row>
    <Row><Button label="Add portion" disabled={!valid} onPress={() => onPick(selected,grams)} />
      <Button kind="secondary" label={nutrition.favourites.includes(selected.id) ? 'Remove favourite' : 'Favourite food'} onPress={() => onFavourite(selected.id)} />
      <Button kind="secondary" label="Correct label" onPress={() => setEditing(true)} /></Row>
  </Panel> : <>
    <Row><Field label="Search foods" placeholder="Idli, oats, சாதம்…" value={query} maxLength={80} onChangeText={(text) => { setQuery(text); setOnline(null); setLimit(14); setError(''); }} /></Row>
    <Choices value={query.trim() ? '' : filter} items={['Recent','All foods','Favourites']} onChange={(next) => { setFilter(next); setQuery(''); setOnline(null); setLimit(14); }} />
    <Row><Button label="Create food" kind="secondary" icon="add" onPress={() => setCreate(true)} />
      {query.trim().length >= 3 && <Button label={busy ? 'Searching brands…' : 'Search branded foods'} kind="secondary" disabled={busy} onPress={() => {
        setBusy(true); setError('');
        void findOnline({ action:'search',query:query.trim() }).then(setOnline).catch((reason) => setError(message(reason))).finally(() => setBusy(false));
      }} />}</Row>
    <Notice text={error} />
    {!found.length && <Copy>No foods match. Try another name or enter a nutrition label.</Copy>}
    {found.slice(0,limit).map((food) => <Panel key={food.id}><Spread><View style={{ flex:1, minWidth:0 }}><Copy strong>{food.name}</Copy>
      <Copy>{food.per100.kcal == null ? 'Calories unknown' : tally('kcal',food.per100.kcal) + ' kcal per 100 g'} · {food.source.split(' · ')[0]}</Copy></View>
      <Button label={'Select ' + food.name} kind="secondary" onPress={() => select(food)} /></Spread></Panel>)}
    {found.length > limit && <Button label="Show more foods" kind="secondary" onPress={() => setLimit(limit + 14)} />}
  </>;
}

import { SuggestedMeals } from './coach-screen';
import { useState } from 'react';
import { View } from 'react-native';
import { dayKey, estimateEnergy, validDay } from './model';
import { copyItems, meals, newId, positiveNumber, recipeFood, snapshot, tally, total, type Entry, type Food, type Nutrition, type Recipe } from './nutrition-model';
import { DailyNutrition, NutritionAnalytics } from './nutrition-analytics';
import { FoodPicker } from './nutrition-picker';
import { useLedger } from './store';
import { Button, Choices, Copy, Disclosure, Dropdown, Field, Heading, Label, Notice, Panel, Row, Sheet, Spread, Title, useColors } from './ui';

type Update = (change: (nutrition: Nutrition) => Nutrition) => void;
type Picker = { meal: string; existing?: Entry };
export function useNutrition() {
  const data = useLedger((state) => state.data);
  const change = useLedger((state) => state.change);
  const update: Update = (fn) => change((old) => ({ ...old, nutrition: fn(old.nutrition) }));
  const createFood = (food: Food) => update((old) => ({ ...old, foods: [food, ...old.foods.filter((item) => item.id !== food.id)] }));
  const favourite = (id: string) => update((old) => ({
    ...old, favourites: old.favourites.includes(id) ? old.favourites.filter((item) => item !== id) : [...old.favourites,id],
  }));
  return { data, nutrition: data.nutrition, update, createFood, favourite };
}

export function NutritionScreen({ onScan, onProfile, initialDay, initialMeal }: { onScan: () => void; onProfile: () => void; initialDay?: string; initialMeal?: string }) {
  const { data, nutrition, update, createFood, favourite } = useNutrition();
  const [recipeToLog,setRecipeToLog] = useState<Food>();
  const [section,setSection] = useState('Diary');
  const [day,setDay] = useState(initialDay ?? dayKey());
  const [picker,setPicker] = useState<Picker | null>(null);
  const [move,setMove] = useState<Entry | null>(null);
  const [remove,setRemove] = useState<Entry | null>(null);
  const [category,setCategory] = useState('');
  const [manage,setManage] = useState(false);
  const [copyMeal,setCopyMeal] = useState<string | null>(null);
  const [copyDate,setCopyDate] = useState(dayKey());
  const [saveMeal,setSaveMeal] = useState<string | null>(null);
  const [mealName,setMealName] = useState('');
  const [notice,setNotice] = useState('');
  const [error,setError] = useState('');
  const [expanded,setExpanded] = useState<string | null>(initialMeal ?? null);
  const [entryOptions,setEntryOptions] = useState<string | null>(null);
  const colors = useColors();
  const entries = nutrition.entries.filter((item) => item.day === day);
  const categories = [...new Set([...meals,...nutrition.categories,...entries.map((item) => item.meal)])];
  const canLog = validDay(day) && day <= dayKey();
  const choose = (next: string) => { setDay(next); setError(''); setNotice(''); };
  const jump = (offset: number) => {
    if (!canLog) { choose(dayKey()); return; }
    const date = new Date(day + 'T12:00:00');
    date.setDate(date.getDate() + offset);
    choose(dayKey(date));
  };
  function saveEntry(food: Food, grams: number) {
    if (!canLog || !picker) return;
    const item = { ...picker.existing, ...snapshot(food,grams,picker.existing?.id), day, meal: picker.meal };
    update((old) => ({ ...old, entries: picker.existing ? old.entries.map((entry) => entry.id === item.id ? item : entry) : [...old.entries,item] }));
    setExpanded(picker.meal); setPicker(null); setNotice(picker.existing ? 'Portion updated.' : 'Added ' + food.name + '.');
  }
  return <>
    <Spread><Title>Nutrition</Title><Button label="Scan meal" icon="scan-outline" onPress={onScan} /></Spread>
    <Choices items={['Diary','Recipes','Trends','Targets']} value={section} onChange={(value) => { setSection(value); setNotice(''); setError(''); }} />
    {section === 'Recipes' && <Recipes nutrition={nutrition} update={update} onCreate={createFood} onFavourite={favourite} onLog={(food) => {
      if (!canLog) choose(dayKey());
      setSection('Diary');
      setPicker({ meal:'Lunch', existing: undefined }); setRecipeToLog(food);
    }} />}
    {section === 'Trends' && <NutritionAnalytics nutrition={nutrition} />}
    {section === 'Targets' && <Targets onProfile={onProfile} />}
    {section === 'Diary' && <>
      <Panel tone="solid">
        <Spread><Label>Food diary</Label><Button label="Today" kind="secondary" onPress={() => choose(dayKey())} /></Spread>
        <Row><Button label="Previous day" kind="secondary" onPress={() => jump(-1)} />
          <Field label="Diary date (YYYY-MM-DD)" value={day} onChangeText={choose} maxLength={10} />
          <Button label="Next day" kind="secondary" disabled={canLog && day === dayKey()} onPress={() => jump(1)} /></Row>
        {!canLog ? <Notice text="Enter today’s date or a previous date in YYYY-MM-DD format." /> : <DailyNutrition entries={entries} profile={data.profile} nutrition={nutrition} />}
      </Panel>
      {!!notice && <Copy strong>{notice}</Copy>}
      <Spread><Heading>Meals</Heading><Button label="Meal options" icon="ellipsis-horizontal" kind="secondary" onPress={() => { setManage(true); setError(''); }} /></Spread>
      <View>
      {categories.map((meal) => {
        const items = entries.filter((item) => item.meal === meal);
        const mealTotal = total(items);
        const detail = items.length ? items.length + (items.length === 1 ? ' item · ' : ' items · ') +
          tally('kcal',mealTotal.values.kcal) + ' kcal' + (mealTotal.missing.kcal ? ' · partial' : '') : 'Empty';
        return <View key={meal}>
          <Disclosure label={meal} detail={detail} expanded={expanded === meal} onPress={() => { setExpanded(expanded === meal ? null : meal); setEntryOptions(null); }} />
          {expanded === meal && <View style={{ paddingHorizontal: 12, paddingVertical: 10, gap: 8 }}>
          {items.map((item) => <View key={item.id} style={{ gap:8,paddingVertical:8,borderTopWidth:1,borderTopColor:colors.line }}>
            <Spread><View style={{ flex:1 }}><Copy strong>{item.food.name}</Copy><Copy>{tally('protein',item.grams)} g · {tally('kcal',item.food.per100.kcal == null ? undefined : item.food.per100.kcal * item.grams/100)} kcal</Copy></View>
              <Button label={'Edit ' + item.food.name} kind="secondary" onPress={() => { setEntryOptions(null); setPicker({ meal,existing:item }); }} /></Spread>
            <Disclosure label={'Options for ' + item.food.name} expanded={entryOptions === item.id} onPress={() => setEntryOptions(entryOptions === item.id ? null : item.id)} />
            {entryOptions === item.id && <Row><Button label={'Move ' + item.food.name} kind="secondary" onPress={() => setMove(item)} />
              <Button label={'Delete ' + item.food.name} kind="danger" onPress={() => setRemove(item)} /></Row>}
          </View>)}
          <Row><Button label={'Add to ' + meal} icon="add" disabled={!canLog} onPress={() => setPicker({ meal })} /></Row>
          {!!items.length && <Row><Button label={'Copy ' + meal} kind="secondary" onPress={() => { setCopyDate(dayKey()); setCopyMeal(meal); }} />
            <Button label={'Save ' + meal + ' as favourite'} kind="secondary" onPress={() => { setMealName(meal); setSaveMeal(meal); }} /></Row>}
          </View>}
        </View>;
      })}
      </View>
      {canLog && <SuggestedMeals day={day} categories={categories} onSaved={(meal) => { setExpanded(meal); setNotice("Added suggested food."); }} />}
      {!!nutrition.savedMeals.length && <Panel><Heading>Favourite meals</Heading>{nutrition.savedMeals.map((meal) => <Spread key={meal.id}>
        <Copy strong>{meal.name} · {meal.items.length} foods</Copy><Button label={'Log ' + meal.name} kind="secondary" disabled={!canLog} onPress={() => {
          update((old) => ({ ...old, entries:[...old.entries,...copyItems(meal.items,day, categories.includes(meal.name) ? meal.name : 'Additional snacks')] }));
          setNotice('Favourite meal added.');
        }} /></Spread>)}</Panel>}
    </>}
    {picker && <Sheet title={picker.existing ? 'Edit diary entry' : 'Add to ' + picker.meal} onClose={() => { setPicker(null); setRecipeToLog(undefined); }}>
      {recipeToLog && <Dropdown label="Meal" items={categories} value={picker.meal} onChange={(meal) => setPicker({ ...picker,meal })} />}
      <FoodPicker nutrition={nutrition} initialFood={picker.existing?.food ?? recipeToLog} initialGrams={picker.existing?.grams ?? recipeToLog?.servings[0]?.grams}
        onPick={(food,grams) => { saveEntry(food,grams); setRecipeToLog(undefined); }} onFavourite={favourite} onCreate={createFood} />
    </Sheet>}
    {move && <Sheet title={'Move ' + move.food.name} onClose={() => setMove(null)}>
      <Dropdown label="Move to meal" items={categories} value={move.meal} onChange={(meal) => {
        update((old) => ({ ...old, entries:old.entries.map((entry) => entry.id === move.id ? { ...entry,meal } : entry) }));
        setNotice('Moved to ' + meal + '.'); setExpanded(meal); setMove(null);
      }} />
    </Sheet>}
    {remove && <Sheet title="Remove this entry?" onClose={() => setRemove(null)}><Copy>{remove.food.name} will be removed from this day.</Copy>
      <Button label="Remove diary entry" kind="danger" onPress={() => { update((old) => ({ ...old,entries:old.entries.filter((item) => item.id !== remove.id) })); setRemove(null); }} />
    </Sheet>}
    {copyMeal !== null && <Sheet title={copyMeal ? 'Copy ' + copyMeal : 'Copy the full day'} onClose={() => setCopyMeal(null)}>
      <Copy>Copied entries are added to the selected date.</Copy><Row><Field label="Destination date (YYYY-MM-DD)" value={copyDate} maxLength={10} onChangeText={setCopyDate} /></Row>
      <Button label="Copy entries" disabled={!validDay(copyDate) || copyDate > dayKey()} onPress={() => {
        const batch = entries.filter((entry) => !copyMeal || entry.meal === copyMeal);
        update((old) => ({ ...old,entries:[...old.entries,...copyItems(batch,copyDate)] }));
        setCopyMeal(null); choose(copyDate); setNotice('Copied ' + batch.length + ' entries.');
      }} />
    </Sheet>}
    {saveMeal && <Sheet title="Save favourite meal" onClose={() => setSaveMeal(null)}>
      <Row><Field label="Meal name" value={mealName} maxLength={80} onChangeText={setMealName} /></Row>
      <Button label="Save favourite meal" disabled={!mealName.trim()} onPress={() => {
        const items = entries.filter((item) => item.meal === saveMeal).map((item) => snapshot(item.food,item.grams));
        update((old) => ({ ...old,savedMeals:[...old.savedMeals,{ id:newId(),name:mealName.trim(),items }] })); setSaveMeal(null);
      }} />
    </Sheet>}
    {manage && <Sheet title="Custom meal categories" onClose={() => setManage(false)}>
      <Button label="Copy this day" kind="secondary" disabled={!entries.length || !canLog} onPress={() => { setManage(false); setCopyDate(dayKey()); setCopyMeal(''); }} />
      <Copy>Add categories that match your schedule. Each can be used on any date.</Copy>
      <Row><Field label="New category" value={category} maxLength={40} onChangeText={setCategory} /></Row>
      <Notice text={error} /><Button label="Add category" disabled={!category.trim()} onPress={() => {
        if (categories.some((item) => item.toLowerCase() === category.trim().toLowerCase())) { setError('That category already exists.'); return; }
        update((old) => ({ ...old,categories:[...old.categories,category.trim()] })); setCategory(''); setError(''); setManage(false);
      }} />
    </Sheet>}
  </>;
}

function Recipes({ nutrition, update, onCreate, onFavourite, onLog }: { nutrition: Nutrition; update: Update; onCreate: (food:Food)=>void; onFavourite:(id:string)=>void; onLog:(food:Food)=>void }) {
  const [recipe,setRecipe] = useState<Recipe | null>(null);
  const [yieldText,setYieldText] = useState('');
  const [servingsText,setServingsText] = useState('1');
  const [ingredient,setIngredient] = useState(false);
  const [only,setOnly] = useState(false);
  const [removing,setRemoving] = useState<Recipe | null>(null);
  const [ingredientId,setIngredientId] = useState<string | null>(null);
  const open = (value: Recipe) => { setRecipe(value); setYieldText(value.cookedGrams ? String(value.cookedGrams) : ''); setServingsText(String(value.servings)); };
  const cooked = positiveNumber(yieldText);
  const servingCount = positiveNumber(servingsText,1,100);
  const scale = recipe && cooked && servingCount && Number.isInteger(servingCount) ? recipeFood({ ...recipe,cookedGrams:cooked,servings:servingCount }) : null;
  const sum = recipe ? total(recipe.ingredients) : null;
  const change = (next: Recipe) => update((old) => ({ ...old,recipes:[next,...old.recipes.filter((item) => item.id !== next.id)] }));
  return <>
    <Spread><Heading>Recipes</Heading><Button label="New recipe" onPress={() => open({ id:newId(),name:'',ingredients:[],cookedGrams:0,servings:1,favourite:false,updatedAt:new Date().toISOString() })} /></Spread>
    <Row><Button label={only ? 'Show all recipes' : 'Show favourite recipes'} kind="secondary" onPress={() => setOnly(!only)} /></Row>
    {!nutrition.recipes.length && <Copy>Build a recipe from ingredients and weigh the full cooked yield to estimate each serving.</Copy>}
    {nutrition.recipes.filter((item) => !only || item.favourite).map((item) => <Panel key={item.id}>
      <Heading>{item.name}</Heading><Copy>{item.ingredients.length} ingredients · {item.cookedGrams} g cooked · {item.servings} servings</Copy>
      <Row><Button label={'Log ' + item.name} onPress={() => onLog(recipeFood(item))} /><Button label={'Edit ' + item.name} kind="secondary" onPress={() => open(item)} />
        <Button label={'Duplicate ' + item.name} kind="secondary" onPress={() => open({ ...item,id:newId(),name:item.name + ' copy',ingredients:item.ingredients.map((entry) => snapshot(entry.food,entry.grams)) })} />
        <Button label={item.favourite ? 'Unfavourite recipe' : 'Favourite recipe'} kind="secondary" onPress={() => change({ ...item,favourite:!item.favourite })} />
        <Button label={'Delete ' + item.name} kind="danger" onPress={() => setRemoving(item)} /></Row>
    </Panel>)}
    {recipe && <Sheet title={ingredient ? 'Add ingredient' : 'Recipe editor'} onClose={() => { if (ingredient) setIngredient(false); else setRecipe(null); }}>
      {ingredient ? <FoodPicker nutrition={{ ...nutrition,recipes:[] }} onCreate={onCreate} onFavourite={onFavourite}
        initialFood={recipe.ingredients.find((item) => item.id === ingredientId)?.food}
        initialGrams={recipe.ingredients.find((item) => item.id === ingredientId)?.grams}
        onPick={(food,grams) => {
          const entry = snapshot(food,grams,ingredientId ?? undefined);
          setRecipe({ ...recipe,ingredients:ingredientId ? recipe.ingredients.map((item) => item.id === ingredientId ? entry : item) : [...recipe.ingredients,entry] });
          setIngredient(false);
        }} /> : <>
        <Row><Field label="Recipe name" value={recipe.name} maxLength={100} onChangeText={(name) => setRecipe({ ...recipe,name })} /></Row>
        <Row><Field label="Cooked yield (g)" value={yieldText} keyboardType="decimal-pad" maxLength={9} onChangeText={setYieldText} />
          <Field label="Number of servings" value={servingsText} keyboardType="number-pad" maxLength={3} onChangeText={setServingsText} /></Row>
        <Copy>Choose raw or cooked ingredient records to match how you weighed them. Include oil and additives in the ingredients.</Copy>
        {recipe.ingredients.map((item) => <Panel key={item.id}><Spread><Copy strong>{item.food.name} · {tally('protein',item.grams)} g</Copy>
          <Row><Button label={'Edit ' + item.food.name} kind="secondary" onPress={() => { setIngredientId(item.id); setIngredient(true); }} />
            <Button label={'Remove ' + item.food.name} kind="danger" onPress={() => setRecipe({ ...recipe,ingredients:recipe.ingredients.filter((part) => part.id !== item.id) })} /></Row></Spread></Panel>)}
        <Button label="Add ingredient" kind="secondary" onPress={() => { setIngredientId(null); setIngredient(true); }} />
        {!!recipe.ingredients.length && <Copy>Whole recipe: {tally('kcal',sum?.values.kcal)} kcal{sum?.missing.kcal ? ' (partial)' : ''} · {tally('protein',sum?.values.protein)} g protein{sum?.missing.protein ? ' (partial)' : ''} · {tally('carbs',sum?.values.carbs)} g carbs{sum?.missing.carbs ? ' (partial)' : ''} · {tally('fat',sum?.values.fat)} g fat{sum?.missing.fat ? ' (partial)' : ''}</Copy>}
        {scale && <><Copy>Per 100 g: {tally('kcal',scale.per100.kcal)} kcal · {tally('protein',scale.per100.protein)} g protein · {tally('carbs',scale.per100.carbs)} g carbs · {tally('fat',scale.per100.fat)} g fat</Copy>
          <Copy>Per serving: {tally('kcal',sum?.missing.kcal ? undefined : (sum?.values.kcal ?? 0)/servingCount!)} kcal · {tally('protein',sum?.missing.protein ? undefined : (sum?.values.protein ?? 0)/servingCount!)} g protein · {tally('carbs',sum?.missing.carbs ? undefined : (sum?.values.carbs ?? 0)/servingCount!)} g carbs · {tally('fat',sum?.missing.fat ? undefined : (sum?.values.fat ?? 0)/servingCount!)} g fat</Copy></>}
        <Button label="Save recipe" disabled={!scale || !recipe.name.trim() || !recipe.ingredients.length} onPress={() => {
          change({ ...recipe,name:recipe.name.trim(),cookedGrams:cooked!,servings:servingCount!,updatedAt:new Date().toISOString() }); setRecipe(null);
        }} />
      </>}
    </Sheet>}
    {removing && <Sheet title={'Delete ' + removing.name + '?'} onClose={() => setRemoving(null)}><Copy>Past diary entries will retain their original nutrition.</Copy>
      <Button label="Delete recipe" kind="danger" onPress={() => { update((old) => ({ ...old,recipes:old.recipes.filter((item) => item.id !== removing.id) })); setRemoving(null); }} />
    </Sheet>}
  </>;
}
function Targets({ onProfile }: { onProfile:()=>void }) {
  const { data,nutrition,update } = useNutrition();
  const [fibre,setFibre] = useState(nutrition.fibreTarget == null ? '' : String(nutrition.fibreTarget));
  const [feedback,setFeedback] = useState('');
  const energy = data.profile ? estimateEnergy(data.profile) : null;
  return <Panel><Heading>Daily targets</Heading>
    {(['calories','protein','carbs','fat','water'] as const).map((name) => <Spread key={name}><Copy>{name[0].toUpperCase() + name.slice(1)}</Copy><Copy strong>{data.profile?.[name] || '—'} {name === 'calories' ? 'kcal' : name === 'water' ? 'mL' : 'g'}</Copy></Spread>)}
    <Copy>{energy ? 'Estimated BMR ' + energy.bmr + ' kcal · TDEE ' + energy.tdee + ' kcal. Exercise calories are tracked separately.' : 'Set up your profile and energy-estimation preference to see BMR and TDEE.'}</Copy>
    <Button label={data.profile ? 'Edit profile targets' : 'Set up profile'} kind="secondary" onPress={onProfile} />
    <Row><Field label="Daily fibre target (g)" value={fibre} onChangeText={setFibre} keyboardType="decimal-pad" maxLength={6} />
      <Button label="Save fibre target" disabled={!!fibre.trim() && positiveNumber(fibre,0,250) === null} onPress={() => {
        update((old) => ({ ...old,fibreTarget:fibre.trim() ? positiveNumber(fibre,0,250) : null })); setFeedback('Fibre target saved.');
      }} /></Row>
    {!!feedback && <Copy>{feedback}</Copy>}
  </Panel>;
}

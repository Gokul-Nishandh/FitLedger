import { z } from 'zod';

export const nutrientNames = { kcal: 'Calories', protein: 'Protein', carbs: 'Carbs', fat: 'Fat', fibre: 'Fibre', sugar: 'Sugar', sodium: 'Sodium' } as const;
export type Nutrient = keyof typeof nutrientNames;
export const nutrients = Object.keys(nutrientNames) as Nutrient[];
export const macros = ['protein', 'carbs', 'fat'] as const;
export type Values = Partial<Record<Nutrient, number>>;
export const meals = ['Breakfast','Morning snack','Lunch','Evening snack','Dinner','Additional snacks'];
export type Serving = { label: string; grams: number };
export type Food = { id: string; name: string; aliases: string[]; per100: Values; servings: Serving[]; source: string; version: string; sourceId?: string };
export type Ingredient = { id: string; food: Food; grams: number };
export type Recipe = { id: string; name: string; ingredients: Ingredient[]; cookedGrams: number; servings: number; favourite: boolean; updatedAt: string };
export type Entry = Ingredient & { day: string; meal: string; scanId?: string; estimatedGrams?: number };
export type SavedMeal = { id: string; name: string; items: Ingredient[] };
export type Nutrition = { entries: Entry[]; foods: Food[]; recipes: Recipe[]; favourites: string[]; savedMeals: SavedMeal[]; categories: string[]; fibreTarget: number | null };
export const emptyNutrition: Nutrition = { entries: [], foods: [], recipes: [], favourites: [], savedMeals: [], categories: [], fibreTarget: null };
export const MAX_GRAMS = 25000;

const limits: Record<Nutrient, number> = { kcal: 900, protein: 100, carbs: 100, fat: 100, fibre: 100, sugar: 100, sodium: 100000 };
export function nutritionFrom(input: Record<string, unknown>): Values {
  return Object.fromEntries(nutrients.flatMap((key) => {
    const value = input[key];
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= limits[key] ? [[key,value]] : [];
  }));
}
export function positiveNumber(input: string, min = 0.1, max = MAX_GRAMS): number | null {
  if (!/^\d+(?:[.,]\d+)?$/.test(input.trim())) return null;
  const number = Number(input.trim().replace(',', '.'));
  return number >= min && number <= max ? number : null;
}
export const newId = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
export const unitFor = (key: Nutrient) => key === 'kcal' ? 'kcal' : key === 'sodium' ? 'mg' : 'g';
export const tally = (key: Nutrient, value?: number) => value == null ? '—' : Math.round(value * (key === 'kcal' || key === 'sodium' ? 1 : 10)) / (key === 'kcal' || key === 'sodium' ? 1 : 10);
export function gramsFor(food: Food, quantity: number, unit: string) {
  return quantity * (unit === 'g' ? 1 : food.servings.find((item) => item.label === unit)?.grams ?? NaN);
}
export function total(items: Ingredient[]) {
  const values: Values = {};
  const missing: Partial<Record<Nutrient, number>> = {};
  for (const key of nutrients) {
    for (const item of items) {
      const value = item.food.per100[key];
      if (value == null) missing[key] = (missing[key] ?? 0) + 1;
      else values[key] = (values[key] ?? 0) + value * item.grams / 100;
    }
  }
  return { values, missing };
}
export function recipeFood(recipe: Recipe): Food {
  const result = total(recipe.ingredients);
  const per100 = Object.fromEntries(nutrients.flatMap((key) => {
    const value = result.values[key];
    return value == null || result.missing[key] ? [] : [[key, value * 100 / recipe.cookedGrams]];
  }));
  return { id: recipe.id, name: recipe.name, aliases: [], per100,
    servings: [{ label: 'serving', grams: recipe.cookedGrams / recipe.servings }],
    source: 'Your recipe · measured cooked yield', version: recipe.updatedAt };
}
export function snapshot(food: Food, grams: number, existingId?: string): Ingredient {
  if (!Number.isFinite(grams) || grams <= 0 || grams > MAX_GRAMS) throw new Error('Enter a valid portion between 0 and 25,000 g.');
  return { id: existingId ?? newId(), food: { ...food, per100: { ...food.per100 }, servings: food.servings.map((serving) => ({ ...serving })) }, grams };
}
export function copyItems(items: Ingredient[], day: string, meal?: string): Entry[] {
  return items.map((item) => ({ ...snapshot(item.food, item.grams), day, meal: meal ?? ('meal' in item ? String(item.meal) : 'Additional snacks') }));
}

const words = (value: string) => value.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
function distance(a: string, b: string) {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (const [index, letter] of [...a].entries()) {
    const current = [index + 1];
    for (let j = 1; j <= b.length; j++) current[j] = Math.min(current[j-1]+1, previous[j]+1, previous[j-1]+(letter === b[j-1] ? 0 : 1));
    previous = current;
  }
  return previous[b.length];
}
function score(query: string, name: string) {
  if (name === query) return 100;
  if (name.startsWith(query)) return 80;
  if (name.includes(query)) return 65;
  const parts = query.split(' '), tokens = name.split(' ');
  if (parts.every((part) => tokens.some((token) => token.startsWith(part)))) return 55;
  if (query.length >= 4 && query.length < 36 && distance(query, name) <= (query.length >= 9 ? 2 : 1)) return 45;
  return 0;
}
export function foodSearch(foods: Food[], raw: string) {
  const query = words(raw);
  if (!query) return foods;
  return foods.map((food) => ({ food, score: Math.max(...[food.name, ...food.aliases].map((name) => score(query, words(name)))) }))
    .filter((candidate) => candidate.score > 0).sort((a,b) => b.score - a.score).map(({ food }) => food);
}
export function exactFood(foods: Food[], name: string) {
  const match = words(name);
  return foods.find((food) => [food.name, ...food.aliases].some((value) => words(value) === match));
}

const numberWords: Record<string, number> = { one:1, two:2, three:3, four:4, five:5, half:0.5, a:1, an:1, 'ஒரு':1, 'இரண்டு':2, 'மூன்று':3 };
export function parseMeal(text: string, foods: Food[]) {
  const pieces = text.slice(0, 500).split(/\s+(?:and|with|மற்றும்|உடன்)\s+|[,;\n]+/iu).filter((piece) => piece.trim()).slice(0, 16);
  return pieces.map((piece) => {
    const match = piece.trim().match(/^(\d+(?:\.\d+)?|one|two|three|four|five|half|an?|ஒரு|இரண்டு|மூன்று)\s*(?:(grams?|g|millilitres?|ml|cups?|pieces?|bowls?|ladles?|tbsp|tsp|scoops?|servings?)(?:\s+of)?\s+)?(.+)$/iu);
    const name = match?.[3] ?? piece.trim();
    const food = exactFood(foods, name) ?? exactFood(foods, name.replace(/s$/i, ''));
    const raw = match?.[2]?.toLowerCase().replace(/s$/, '');
    const unit = raw === 'gram' || raw === 'g' ? 'g' : raw === 'millilitre' || raw === 'ml' ? 'mL' : raw ?? food?.servings[0]?.label;
    const quantity = match ? (numberWords[match[1].toLowerCase()] ?? Number(match[1])) : 1;
    const grams = food && unit ? gramsFor(food, quantity, unit) : NaN;
    return { name, food, grams: Number.isFinite(grams) && grams > 0 && grams <= MAX_GRAMS ? grams : null };
  });
}
export function nutritionSeries(entries: Entry[], dates: string[]) {
  return dates.map((date) => {
    const items = entries.filter((entry) => entry.day === date);
    return { date, count: items.length, ...total(items) };
  });
}
const finiteGram = z.number().finite().positive().max(5000);
export const scanResultSchema = z.object({
  meal_description: z.string().trim().min(1).max(160),
  items: z.array(z.object({
    name: z.string().trim().min(1).max(100), estimated_grams: finiteGram, minimum_grams: finiteGram, maximum_grams: finiteGram,
    cooking_method: z.string().max(80), portion_uncertainty: z.enum(['low','medium','high']),
    possible_hidden_ingredients: z.array(z.string().max(60)).max(8),
  }).refine((item) => item.minimum_grams <= item.estimated_grams && item.estimated_grams <= item.maximum_grams)).max(16),
  requires_user_confirmation: z.literal(true),
});
export type ScanResult = z.infer<typeof scanResultSchema>;

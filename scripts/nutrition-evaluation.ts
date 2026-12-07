import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { exactFood, tally, total, type Food } from '../src/nutrition-model';
import { catalog } from '../src/food-catalog';

const item = z.object({ foodId: z.string().min(1), grams:z.number().positive() });
const fixture = z.object({
  dataset: z.enum(['synthetic','measured']),
  cases: z.array(z.object({
    id:z.string(), photo:z.string().nullable(), expected:z.array(item), predicted:z.array(item),
    latencyMs:z.number().nonnegative().nullable(), completed:z.boolean(), corrected:z.boolean().nullable(),
  })).min(1),
});
export type Fixture = z.infer<typeof fixture>;
const mean = (values: number[]) => values.length ? +(values.reduce((sum,value) => sum+value,0)/values.length).toFixed(2) : null;
export function evaluate(input: Fixture, foods: Food[] = catalog) {
  let truePositive=0, expectedCount=0, predictedCount=0;
  const gramErrors: number[] = [];
  const errors: Record<'kcal'|'protein'|'carbs'|'fat',number[]> = { kcal:[],protein:[],carbs:[],fat:[] };
  const convert = (entries: {foodId:string;grams:number}[]) => entries.map((entry,index) => {
    const food = foods.find((candidate) => candidate.id === entry.foodId) ?? exactFood(foods,entry.foodId);
    if (!food) throw new Error('Unknown evaluation food: '+entry.foodId);
    return {id:String(index),grams:entry.grams,food};
  });
  for (const example of input.cases) {
    const actual = convert(example.expected), prediction = example.completed ? convert(example.predicted) : [];
    expectedCount += actual.length; predictedCount += prediction.length;
    const remaining = [...actual];
    for (const entry of prediction) {
      const index = remaining.findIndex((existing) => existing.food.id === entry.food.id);
      if (index < 0) continue;
      truePositive++;
      gramErrors.push(Math.abs(remaining[index].grams-entry.grams)); remaining.splice(index,1);
    }
    if (!example.completed) continue;
    const a = total(actual), b = total(prediction);
    for (const key of Object.keys(errors) as (keyof typeof errors)[]) {
      if (a.missing[key] || b.missing[key]) continue;
      const error = Math.abs((a.values[key] ?? 0)-(b.values[key] ?? 0));
      errors[key].push(Number(tally(key,error)));
    }
  }
  const completed = input.cases.filter((example) => example.completed);
  const reviewed = completed.filter((example) => example.corrected !== null);
  return { dataset:input.dataset, sampleSize:input.cases.length, precision:predictedCount ? truePositive/predictedCount : null,
    recall:expectedCount ? truePositive/expectedCount : null, matchedPortionMaeGrams:mean(gramErrors),
    calorieMae:mean(errors.kcal), proteinMaeGrams:mean(errors.protein), carbMaeGrams:mean(errors.carbs), fatMaeGrams:mean(errors.fat),
    meanLatencyMs:mean(completed.flatMap((example) => example.latencyMs == null ? [] : [example.latencyMs])),
    completionRate:completed.length/input.cases.length, correctionRate:reviewed.length ? reviewed.filter((example) => example.corrected).length/reviewed.length : null,
  };
}
if (process.argv[1]?.replace(/\\/g,'/').endsWith('/nutrition-evaluation.ts')) {
  const path = process.argv[2] ?? 'tests/fixtures/indian-nutrition.synthetic.json';
  readFile(path,'utf8').then((value) => {
    console.log(JSON.stringify(evaluate(fixture.parse(JSON.parse(value))),null,2));
  }).catch((error) => { console.error(error.message);process.exitCode=1; });
}

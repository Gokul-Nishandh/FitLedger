import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalog } from '../src/food-catalog';
import { copyItems, exactFood, foodSearch, gramsFor, nutritionSeries, parseMeal, recipeFood, scanResultSchema, snapshot, total, type Entry } from '../src/nutrition-model';
import { lookupFoods, offFood } from '../supabase/functions/food-lookup/foods';
import { openAiProvider, validScan } from '../supabase/functions/nutrition-tools/provider';
import { evaluate } from '../scripts/nutrition-evaluation';

const rice = catalog.find((food) => food.id === 'rice')!;
const date = '2026-12-07';
const item = (grams: number): Entry => ({ ...snapshot(rice,grams,'item'),day:date,meal:'Lunch' });

test('portions scale deterministically and distinguish unknown nutrients from zeros', () => {
  assert.equal(gramsFor(rice,2,'cup'),316);
  assert.equal(gramsFor(rice,160,'g'),160);
  assert.ok(Number.isNaN(gramsFor(rice,1,'mL')));
  const outcome = total([item(200),{...snapshot({ ...rice,per100:{kcal:0} },100)}]);
  assert.equal(outcome.values.kcal,260);
  assert.equal(outcome.values.protein,5.38);
  assert.equal(outcome.missing.protein,1);
  assert.equal(outcome.missing.kcal,undefined);
});

test('recipes use measured yield and historical snapshots survive corrections', () => {
  const ingredients = [item(200)];
  const recipe = recipeFood({id:'recipe',name:'My rice',ingredients,cookedGrams:250,servings:2,favourite:false,updatedAt:'1'});
  assert.equal(recipe.per100.kcal,104);
  assert.equal(recipe.servings[0].grams,125);
  const old = snapshot(recipe,125);
  recipe.per100.kcal = 200;
  assert.equal(total([old]).values.kcal,130);
});

test('Tamil aliases, fuzzy search and typed meal parsing match real food records', () => {
  assert.equal(foodSearch(catalog,'idlix')[0].id,'idli');
  assert.equal(exactFood(catalog,'சாதம்')?.id,'rice');
  assert.deepEqual(parseMeal('Two idlis with sambar and one boiled egg',catalog).map((entry) => [entry.food?.id,entry.grams]),[['idli',120],['sambar',90],['egg',50]]);
  assert.deepEqual(parseMeal('200 grams of rice and 150 grams of chicken curry',catalog).map((entry) => entry.grams),[200,150]);
  assert.equal(parseMeal('Two scoops of unknown whey',catalog)[0].grams,null);
});

test('copy preserves serving snapshots, and the analytics leave missing days empty', () => {
  const copied = copyItems([item(160)],'2026-12-08','Dinner');
  assert.notEqual(copied[0].id,'item');
  assert.equal(copied[0].meal,'Dinner');
  assert.equal(copied[0].food.per100.kcal,rice.per100.kcal);
  assert.deepEqual(nutritionSeries([item(160)],[date,'2026-12-08']).map((day) => day.values.kcal),[208,undefined]);
});

test('both provider and client reject impossible AI portion ranges', async () => {
  const result = {meal_description:'Lunch',requires_user_confirmation:true,items:[{name:'Rice',estimated_grams:150,minimum_grams:200,maximum_grams:250,cooking_method:'Cooked',portion_uncertainty:'medium',possible_hidden_ingredients:[]}]};
  assert.equal(scanResultSchema.safeParse(result).success,false);
  assert.equal(validScan(result),false);
  const provider = openAiProvider({key:'stub',vision:'test-model',voice:'test-model'},async () => new Response(JSON.stringify({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(result)}]}]})));
  await assert.rejects(provider.scan(['sample'],{plateCm:null,portion:'Medium'}),/invalid meal estimate/);
  const failure = openAiProvider({key:'stub',vision:'test-model',voice:'test-model'},async () => new Response(null,{status:429}));
  await assert.rejects(failure.scan(['sample'],{plateCm:null,portion:'Medium'}),/temporarily busy/);
});

test('barcode lookup validates packaged data, sodium units and 100 mL labels', async () => {
  const payload = {code:'1234567890123',product_name:'Label example',nutriments:{'energy-kcal_100g':150,proteins_100g:7,sodium_100g:0.3,fat_100g:-1},serving_quantity:50,serving_quantity_unit:'g'};
  assert.deepEqual(offFood(payload)?.per100,{kcal:150,protein:7,sodium:300});
  assert.equal(offFood({...payload,nutrition_data_per:'100ml'}),null);
  assert.equal((await lookupFoods({action:'barcode',code:payload.code},undefined,async () => new Response(JSON.stringify({product:payload})))).length,1);
  assert.deepEqual(await lookupFoods({action:'barcode',code:payload.code},undefined,async () => new Response(null,{status:404})),[]);
  await assert.rejects(lookupFoods({action:'barcode',code:'broken'}),/8–14 digit barcode/);
});

test('synthetic evaluation measures matched portions, misses and correction rates', () => {
  const value = evaluate({dataset:'synthetic',cases:[{id:'portion',photo:null,expected:[{foodId:'rice',grams:200},{foodId:'egg',grams:50}],
    predicted:[{foodId:'rice',grams:180}],latencyMs:null,completed:true,corrected:true}]});
  assert.equal(value.precision,1);
  assert.equal(value.recall,0.5);
  assert.equal(value.matchedPortionMaeGrams,20);
  assert.equal(value.correctionRate,1);
});

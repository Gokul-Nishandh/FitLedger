export class FoodLookupError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const keys = ['kcal','protein','carbs','fat','fibre','sugar','sodium'] as const;
const limits = [900,100,100,100,100,100,100000];
type Values = Partial<Record<typeof keys[number],number>>;
type Serving = { label:string; grams:number };
const finite = (value:unknown) => typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
function validValues(values: unknown[]): Values {
  return Object.fromEntries(keys.flatMap((name,i) => {
    const value = finite(values[i]);
    return Number.isFinite(value) && value >= 0 && value <= limits[i] ? [[name,value]] : [];
  }));
}
export function offFood(raw: Record<string,unknown>) {
  const code = typeof raw.code === 'string' ? raw.code : '';
  const name = typeof raw.product_name === 'string' ? raw.product_name.trim().slice(0,100) : '';
  if (raw.nutrition_data_per === '100ml' || raw.nutrition_data_per === '100mL') return null;
  if (!/^\d{8,14}$/.test(code) || !name || !raw.nutriments || typeof raw.nutriments !== 'object') return null;
  const n = raw.nutriments as Record<string,unknown>;
  const per100 = validValues([n['energy-kcal_100g'] ?? (typeof n.energy_100g === 'number' ? n.energy_100g/4.184 : undefined),
    n.proteins_100g,n.carbohydrates_100g,n.fat_100g,n.fiber_100g,n.sugars_100g,finite(n.sodium_100g)*1000]);
  if (!Object.keys(per100).length) return null;
  const serving: Serving[] = [];
  const amount = finite(raw.serving_quantity);
  if (amount > 0 && amount <= 25000 && raw.serving_quantity_unit === 'g') serving.push({label:'serving',grams:amount});
  return { id:'off-'+code,name,aliases:typeof raw.brands === 'string' ? [raw.brands.slice(0,100)] : [],
    per100,servings:serving,source:'Open Food Facts · ODbL',sourceId:'https://world.openfoodfacts.org/product/'+code,
    version:typeof raw.last_modified_t === 'number' ? String(raw.last_modified_t) : new Date().toISOString().slice(0,10) };
}
const offFields = 'code,product_name,brands,nutriments,nutrition_data_per,serving_quantity,serving_quantity_unit,last_modified_t';
export async function lookupFoods(options: { action:string; code?:string; query?:string }, fdcKey?: string, request:typeof fetch = fetch) {
  const headers = { 'User-Agent':'FitLedger/2.0 (https://fitledger-ebon.vercel.app)', Accept:'application/json' };
  if (options.action === 'barcode') {
    const code = options.code ?? '';
    if (!/^\d{8,14}$/.test(code)) throw new FoodLookupError(400,'Enter an 8–14 digit barcode.');
    const reply = await request('https://world.openfoodfacts.org/api/v2/product/'+code+'.json?fields='+offFields,{headers,signal:AbortSignal.timeout(8000)});
    if (reply.status === 404) return [];
    if (!reply.ok) throw new FoodLookupError(503,'Barcode lookup is temporarily unavailable.');
    const product = (await reply.json()).product;
    const food = product ? offFood({ ...product,code }) : null;
    return food ? [food] : [];
  }
  const query = options.query?.trim().slice(0,80) ?? '';
  if (query.length < 3) throw new FoodLookupError(400,'Enter at least 3 letters to search.');
  if (fdcKey) {
    const url = new URL('https://api.nal.usda.gov/fdc/v1/foods/search');
    url.searchParams.set('api_key',fdcKey);
    url.searchParams.set('query',query); url.searchParams.set('pageSize','12'); url.searchParams.set('dataType','Branded');
    const reply = await request(url,{headers,signal:AbortSignal.timeout(8000)}).catch(()=>null);
    if (reply?.ok) {
      const { foods } = await reply.json();
      if (Array.isArray(foods)) return foods.flatMap((raw) => {
        if (!Number.isInteger(raw.fdcId) || typeof raw.description !== 'string' || !Array.isArray(raw.foodNutrients)) return [];
        const nutrients = new Map(raw.foodNutrients.map((entry: {nutrientId:number;value:number}) => [entry.nutrientId,entry.value]));
        const per100 = validValues([1008,1003,1005,1004,1079,2000,1093].map((key) => nutrients.get(key)));
        if (!Object.keys(per100).length) return [];
        return [{ id:'fdc-'+raw.fdcId,name:raw.description.trim().slice(0,100),aliases:[],per100,
          servings:raw.servingSizeUnit === 'g' && finite(raw.servingSize)>0 ? [{label:'serving',grams:finite(raw.servingSize)}] : [],
          source:'USDA FoodData Central · CC0',sourceId:'https://fdc.nal.usda.gov/food-details/'+raw.fdcId+'/nutrients',version:raw.publishedDate ?? 'USDA branded' }];
      });
    }
  }
  const url = new URL('https://world.openfoodfacts.org/cgi/search.pl');
  url.searchParams.set('search_terms',query);url.searchParams.set('json','1');url.searchParams.set('page_size','12');url.searchParams.set('fields',offFields);
  const reply = await request(url,{headers,signal:AbortSignal.timeout(9000)});
  if (!reply.ok) throw new FoodLookupError(503,'Branded search is temporarily unavailable. Use the local catalog or enter a label.');
  const product = (await reply.json()).products;
  return Array.isArray(product) ? product.map(offFood).filter(Boolean).slice(0,12) : [];
}

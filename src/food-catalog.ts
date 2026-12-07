import { recipeFood, type Food, type Nutrient, type Serving } from './nutrition-model';

const data = [
  ['rice','White rice, cooked','rice|white rice|sadham|சாதம்|வெள்ளை சாதம்',130,2.69,28.17,0.28,0.4,0.05,1,'cup:158|bowl:160|ladle:85'],
  ['raw-rice','White rice, dry','raw rice|uncooked rice|பச்சரிசி',365,7.13,80,0.66,1.3,0.12,5,'cup:185'],
  ['brown-rice','Brown rice, cooked','brown rice|பழுப்பு அரிசி',123,2.74,25.58,0.97,1.6,0.24,4,'cup:195|bowl:175'],
  ['lentils','Lentils, cooked','dal lentils|paruppu|பருப்பு',116,9.02,20.13,0.38,7.9,1.8,2,'cup:198|ladle:85'],
  ['chickpeas','Chickpeas, cooked','chana|kondakadalai|கொண்டைக்கடலை',164,8.86,27.42,2.59,7.6,4.8,7,'cup:164'],
  ['egg','Boiled egg','egg|boiled eggs|muttai|முட்டை|வேகவைத்த முட்டை',155,12.58,1.12,10.61,0,1.12,124,'piece:50'],
  ['chicken','Chicken breast, cooked','chicken|cooked chicken|kozhi|கோழி',165,31.02,0,3.57,0,0,74,'piece:100'],
  ['raw-chicken','Chicken breast, raw','raw chicken|uncooked chicken',120,22.5,0,2.62,0,0,45,'portion:100'],
  ['oats','Rolled oats, dry','oats|ஓட்ஸ்',379,13.15,67.7,6.52,10.1,0.99,6,'cup:81|tbsp:5'],
  ['banana','Banana','vazhaipazham|வாழைப்பழம்',89,1.09,22.84,0.33,2.6,12.23,1,'piece:118'],
  ['apple','Apple with skin','apple|ஆப்பிள்',52,0.26,13.81,0.17,2.4,10.39,1,'piece:182'],
  ['milk','Whole milk','milk|paal|பால்',61,3.15,4.8,3.25,0,5.05,43,'mL:1.03|cup:244'],
  ['curd','Plain whole-milk yoghurt','yogurt|yoghurt|curd|thayir|தயிர்',61,3.47,4.66,3.25,0,4.66,46,'tbsp:15|cup:245|bowl:150'],
  ['flour','Whole-wheat flour','atta|wheat flour|கோதுமை மாவு',340,13.21,71.97,2.5,10.7,0.41,2,'cup:120|tbsp:8'],
  ['white-flour','White all-purpose flour','maida|மைதா',364,10.33,76.31,0.98,2.7,0.27,2,'cup:125|tbsp:8'],
  ['semolina','Semolina, dry','rava|sooji|ரவா',360,12.68,72.83,1.05,3.9,0,1,'cup:167|tbsp:10'],
  ['potato','Potato, boiled','potato|urulaikilangu|உருளைக்கிழங்கு',87,1.87,20.13,0.1,1.8,0.91,4,'piece:136'],
  ['carrot','Carrot, raw','carrot|கேரட்',41,0.93,9.58,0.24,2.8,4.74,69,'piece:61'],
  ['tomato','Tomato, raw','tomato|thakkali|தக்காளி',18,0.88,3.89,0.2,1.2,2.63,5,'piece:123'],
  ['onion','Onion, raw','onion|vengayam|வெங்காயம்',40,1.1,9.34,0.1,1.7,4.24,4,'piece:110'],
  ['coconut','Fresh coconut meat','coconut|thengai|தேங்காய்',354,3.33,15.23,33.49,9,6.23,20,'tbsp:5'],
  ['peanut','Peanuts, roasted unsalted','peanut|verkadalai|வேர்க்கடலை',587,24.35,21.26,49.66,8.4,4.9,6,'tbsp:9'],
  ['oil','Cooking oil','vegetable oil|oil|எண்ணெய்',884,0,0,100,0,0,0,'mL:0.92|tbsp:13.6|tsp:4.5'],
  ['ghee','Clarified butter (ghee)','ghee|nei|நெய்',876,0.28,0,99.48,0,0,2,'tbsp:13|tsp:4.3'],
  ['sugar','Granulated sugar','sugar|சர்க்கரை',387,0,100,0,0,99.8,1,'tbsp:12.5|tsp:4.2'],
  ['tamarind','Tamarind pulp','puli|புளி',239,2.8,62.5,0.6,5.1,38.8,28,'tbsp:15'],
  ['lemon','Lemon juice','lemon juice|எலுமிச்சை சாறு',22,0.35,6.9,0.24,0.3,2.52,1,'tbsp:15|tsp:5'],
  ['paneer','Paneer, fresh whole milk','paneer|பனீர்',null,null,null,null,null,null,null,'piece:25'],
  ['whey','Whey protein powder','whey|protein powder|வே புரதம்',null,null,null,null,null,null,null,''],
] as const;
const keys: Nutrient[] = ['kcal','protein','carbs','fat','fibre','sugar','sodium'];

const parseServings = (value: string): Serving[] => value ? value.split('|').map((item) => {
  const [label, grams] = item.split(':'); return { label, grams: Number(grams) };
}) : [];
const base: Food[] = data.map(([id,name,aliases,kcal,protein,carbs,fat,fibre,sugar,sodium,servings]) => ({
  id, name, aliases: aliases.split('|'),
  per100: Object.fromEntries([kcal,protein,carbs,fat,fibre,sugar,sodium].flatMap((value,index) => value === null ? [] : [[keys[index],value]])),
  servings: parseServings(servings),
  source: kcal === null ? 'Use your product label or measured recipe' : 'USDA FoodData Central · generic composition',
  sourceId: kcal === null ? undefined : 'https://fdc.nal.usda.gov/',
  version: '2026-12-07',
}));

type Dish = [string, string, string, number, string, [string, number][]];
const dishes: Dish[] = [
  ['idli','Idli','idlis|idly|iddly|இட்லி',240,'piece:60',[['raw-rice',82],['lentils',85]]],
  ['dosa','Dosa','dosai|dhosai|தோசை',240,'piece:80',[['raw-rice',96],['lentils',80],['oil',12]]],
  ['masala-dosa','Masala dosa','masala dosai|மசாலா தோசை',450,'piece:150',[['raw-rice',122],['lentils',85],['potato',150],['onion',45],['oil',15]]],
  ['sambar','Sambar','sambhar|சாம்பார்',600,'ladle:90|bowl:180|cup:240',[['lentils',165],['carrot',95],['tomato',80],['onion',55],['tamarind',15],['oil',8]]],
  ['chutney','Coconut chutney','chutney|thengai chutney|தேங்காய் சட்னி',180,'tbsp:15',[['coconut',80],['lentils',30],['oil',5]]],
  ['pongal','Ven pongal','pongal|venpongal|வெண் பொங்கல்|பொங்கல்',480,'bowl:160|ladle:85',[['raw-rice',90],['lentils',125],['ghee',12]]],
  ['upma','Rava upma','upma|uppuma|உப்புமா',450,'bowl:150',[['semolina',130],['onion',55],['carrot',65],['oil',12]]],
  ['chicken-biryani','Chicken biryani','chicken biriyani|kozhi biryani|சிக்கன் பிரியாணி',720,'bowl:240|cup:195',[['rice',415],['chicken',175],['curd',55],['onion',72],['oil',23]]],
  ['veg-biryani','Vegetable biryani','veg biryani|veg biriyani|காய்கறி பிரியாணி',600,'bowl:200',[['rice',365],['potato',100],['carrot',70],['onion',60],['oil',18]]],
  ['chapati','Chapati','roti|chappathi|chapathi|சப்பாத்தி',160,'piece:40',[['flour',108],['oil',4]]],
  ['parotta','Parotta','paratha|malabar parotta|பரோட்டா',270,'piece:90',[['white-flour',185],['oil',25]]],
  ['chicken-curry','Chicken curry','kozhi kulambu|கோழி குழம்பு|சிக்கன் கறி',540,'bowl:180|ladle:95',[['chicken',250],['onion',100],['tomato',145],['coconut',24],['oil',19]]],
  ['egg-curry','Egg curry','muttai kulambu|முட்டை குழம்பு',450,'bowl:150',[['egg',150],['tomato',155],['onion',80],['oil',14]]],
  ['dal','Dal tadka','dal|dhal|paruppu curry|தால்',420,'ladle:90|bowl:155',[['lentils',300],['tomato',55],['oil',12]]],
  ['rasam','Rasam','rasam soup|ரசம்',520,'ladle:85|cup:240',[['tomato',100],['tamarind',14],['lentils',35],['oil',5]]],
  ['kootu','Vegetable kootu','kootu|kuttu|கூட்டு',480,'ladle:90|bowl:160',[['lentils',195],['carrot',120],['potato',95],['coconut',23],['oil',6]]],
  ['poriyal','Carrot poriyal','poriyal|பொரியல்',300,'ladle:85|bowl:155',[['carrot',260],['coconut',22],['oil',9]]],
  ['curd-rice','Curd rice','thayir sadham|தயிர் சாதம்',525,'bowl:175',[['rice',300],['curd',225]]],
  ['lemon-rice','Lemon rice','elumichai sadham|எலுமிச்சை சாதம்',480,'bowl:160',[['rice',415],['lemon',30],['peanut',26],['oil',11]]],
  ['tamarind-rice','Tamarind rice','puliyodarai|puli sadham|புளியோதரை|புளி சாதம்',475,'bowl:160',[['rice',410],['tamarind',24],['peanut',27],['oil',12]]],
  ['appalam','Appalam (plain reference)','papad|pappadum|அப்பளம்',100,'piece:10',[['white-flour',60],['lentils',55],['oil',10]]],
  ['kesari','Rava kesari','kesari bath|கேசரி',350,'piece:55|tbsp:18',[['semolina',100],['sugar',100],['ghee',28]]],
  ['halwa','Carrot halwa','gajar halwa|halva|அல்வா',420,'bowl:105|tbsp:18',[['carrot',280],['milk',230],['sugar',65],['ghee',19]]],
  ['protein-oats','Milk and oats bowl','protein oats|milk oats|புரத ஓட்ஸ்',380,'bowl:190',[['oats',65],['milk',280],['banana',70]]],
  ['sundal','Chickpea sundal','sundal|சுண்டல்',300,'bowl:150',[['chickpeas',270],['coconut',18],['oil',7]]],
  ['vada','Lentil vada','vadai|medu vada|வடை',210,'piece:52',[['lentils',210],['onion',40],['oil',27]]],
  ['samosa','Potato samosa','samosa|சமோசா',350,'piece:70',[['white-flour',105],['potato',210],['onion',55],['oil',34]]],
  ['ladoo','Besan-style ladoo','laddu|laddoo|லட்டு',260,'piece:35',[['chickpeas',150],['sugar',85],['ghee',50]]],
];
const byId = new Map(base.map((food) => [food.id, food]));
const regional = dishes.map(([id,name,aliases,cookedGrams,servings,ingredients]) => ({
  ...recipeFood({ id,name,cookedGrams,servings:1,updatedAt:'2026-12-07',favourite:false,
    ingredients: ingredients.map(([key,grams]) => ({ id:key,food:byId.get(key)!,grams })) }),
  aliases: aliases.split('|'), servings: parseServings(servings),
  source: 'Reference recipe · estimates vary by ingredients and oil', sourceId: 'https://fdc.nal.usda.gov/',
}));
export const catalog = [...base, ...regional];

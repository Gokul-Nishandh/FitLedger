import { activities, toKg, type Cardio, type Exercise, type Profile } from './model';

export type WorkoutDraft = { kind: 'strength'; exerciseId: string; weight: number; reps: number; set: number | null }
  | { kind: 'cardio'; activity: Cardio['activity']; minutes: number; speed: number; incline: number };
const words: Record<string,number> = { zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,
  thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90,
  first:1,second:2,third:3,fourth:4,fifth:5 };
function normalize(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\d .,-]+/gu,' ').replace(/\s+/g,' ').trim();
}
function numbered(text: string) {
  return normalize(text).replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -](one|two|three|four|five|six|seven|eight|nine)\b/g,
    (_, tens, ones) => String(words[tens]+words[ones])).replace(/\b[a-z]+\b/g,(word) => word in words ? String(words[word]) : word)
    .replace(/\b(\d+)(?:st|nd|rd|th)\b/g,'$1');
}
const numberPattern = '(\\d+(?:[.,]\\d+)?)';
function quantity(text: string, label: string, before = false) {
  const match = text.match(new RegExp(before ? '\\b'+label+'[ ,]*'+numberPattern : '\\b'+numberPattern+'\\s*'+label+'\\b'));
  return match ? Number(match[1].replace(',','.')) : null;
}
const exerciseAliases: Record<string,string[]> = {
  'bench press':['barbell bench press','flat barbell bench press','flat bench press'],
  squat:['barbell back squat','back squat'], squats:['barbell back squat','back squat'],
  'bicep curl':['dumbbell curl','dumbbell biceps curl'],
};
export function parseWorkout(text: string, library: Exercise[], profile: Profile | null): WorkoutDraft | null {
  if (!text.trim() || text.length > 500) return null;
  const clean = numbered(text);
  const minutes = quantity(clean,'(?:minutes?|mins?)');
  const speed = quantity(clean,'speed',true) ?? 0, incline = quantity(clean,'incline',true) ?? 0;
  if (minutes !== null) {
    const activity = [...activities].sort((a,b) => b.length-a.length).find((item) => clean.includes(item.toLowerCase())) ??
      (/\btreadmill\b/.test(clean) ? incline > 0 ? 'Incline treadmill walking' : 'Treadmill walking' : undefined);
    const kmh = /\bmph\b/.test(clean) ? speed*1.609344 : speed;
    return activity && minutes >= 1 && minutes <= 600 && kmh <= 100 && incline <= 45 ?
      { kind:'cardio',activity,minutes,speed:Number(kmh.toFixed(2)),incline } : null;
  }
  const matches = library.filter((item) => item.measure !== 'Time' &&
    (' '+clean.replace(/[,.-]/g,' ')+' ').includes(' '+normalize(item.name).replace(/[,.-]/g,' ')+' ')).sort((a,b) => b.name.length-a.name.length);
  const match = matches[0] ?? Object.entries(exerciseAliases).filter(([key]) => (' '+clean.replace(/[,.]/g,' ')+' ').includes(' '+key+' '))
    .flatMap(([,targets]) => targets.flatMap((name) => library.filter((item) => item.name.toLowerCase() === name)))[0];
  const kg = quantity(clean,'(?:kilograms?|kilos?|kgs?)'), lb = quantity(clean,'(?:pounds?|lbs?)');
  const reps = quantity(clean,'(?:reps?|repetitions?)') ?? quantity(clean,'reps?',true);
  const set = quantity(clean,'set',true) ?? quantity(clean,'set');
  const unlabeled = quantity(clean,'(?:x|for)') ?? quantity(clean,'weight',true);
  const weight = kg ?? (lb !== null ? lb / 2.20462262 : unlabeled !== null ? toKg(unlabeled,profile) : 0);
  if (!match || kg === null && lb === null && unlabeled === null && match.equipment !== 'Bodyweight' && !/\b(?:unloaded|bodyweight)\b/.test(clean) || (matches[1] && !matches[0].name.toLowerCase().includes(matches[1].name.toLowerCase())) ||
      !Number.isInteger(reps) || reps === null || reps < 1 || reps > 200 || weight < 0 || weight > 700 ||
      (set !== null && (!Number.isInteger(set) || set < 1 || set > 30))) return null;
  return {kind:'strength',exerciseId:match.id,weight:Number(weight.toFixed(2)),reps,set};
}

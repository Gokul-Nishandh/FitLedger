export const formExercises = ['Squat','Push-up','Bicep curl'] as const;
export type FormExercise = typeof formExercises[number];
type Point = {x:number;y:number;visibility?:number;presence?:number};
export type Rep = { seconds:number; range:number; low:number; high:number };
export type FormState = { phase:'calibrate'|'ready'|'bend'; angle:number|null; reps:Rep[]; start:number|null; seen:number|null; low:number; high:number };
export const emptyForm: FormState = {phase:'calibrate',angle:null,reps:[],start:null,seen:null,low:180,high:0};
const indices = {'Squat':[[23,25,27],[24,26,28]],'Push-up':[[11,13,15],[12,14,16]],'Bicep curl':[[11,13,15],[12,14,16]]};
const threshold = {'Squat':{open:154,closed:104},'Push-up':{open:151,closed:105},'Bicep curl':{open:145,closed:66}};
export function jointAngle(points:Point[], exercise:FormExercise, ratio:number) {
  const side = indices[exercise].map((group) => group.map((index) => points[index])).filter((group) => group.every((item) =>
    item && Number.isFinite(item.x) && Number.isFinite(item.y) && (item.visibility ?? 1) >= 0.65 && (item.presence ?? 1) >= 0.65))
    .sort((a,b) => b.reduce((sum,p) => sum+(p.visibility ?? 1),0)-a.reduce((sum,p) => sum+(p.visibility ?? 1),0))[0];
  if (!side) return null;
  const [a,b,c] = side;
  const ux = (a.x-b.x)*ratio, uy=a.y-b.y, vx=(c.x-b.x)*ratio, vy=c.y-b.y;
  const divisor = Math.hypot(ux,uy)*Math.hypot(vx,vy);
  if (divisor < 0.002) return null;
  return Math.acos(Math.max(-1,Math.min(1,(ux*vx+uy*vy)/divisor)))*180/Math.PI;
}
export function formFrame(state:FormState, measured:number|null, clock:number, exercise:FormExercise):FormState {
  if (measured === null) return state.seen !== null && clock-state.seen > 600 ?
    {...emptyForm,reps:state.reps} : {...state,angle:null};
  const current = state.angle === null ? measured : state.angle*0.55+measured*0.45;
  const {open,closed} = threshold[exercise];
  const next = {...state,angle:current,seen:clock};
  if (state.phase === 'calibrate') return current >= open ? {...next,phase:'ready',high:current,low:current} : next;
  if (state.phase === 'ready') {
    if (current >= open) return {...next,low:current,high:Math.max(current,state.high),start:null};
    const start = state.start ?? clock;
    if (current <= closed) return {...next,phase:'bend',start,low:current};
    return {...next,start,low:Math.min(current,state.low)};
  }
  if (current < open) return {...next,low:Math.min(current,state.low)};
  const seconds = state.start === null ? 0 : (clock-state.start)/1000;
  const range = Math.max(current,state.high)-state.low;
  const reps = seconds >= 0.6 && seconds <= 20 ? [...state.reps,{seconds,range,low:state.low,high:Math.max(current,state.high)}] : state.reps;
  return {...next,phase:'ready',reps,low:current,high:current,start:null};
}

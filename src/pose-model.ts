export const formExercises = ['Squat','Push-up','Bicep curl'] as const;
export type FormExercise = typeof formExercises[number];
type Point = {x:number;y:number;visibility?:number;presence?:number};
export type Rep = { seconds:number; range:number; low:number; high:number };
export type FormState = { phase:'calibrate'|'ready'|'bend'; angle:number|null; reps:Rep[]; start:number|null; seen:number|null; low:number; high:number; cue:'range'|'pace'|null };
export const emptyForm: FormState = {phase:'calibrate',angle:null,reps:[],start:null,seen:null,low:180,high:0,cue:null};
const indices = {'Squat':[[23,25,27],[24,26,28]],'Push-up':[[11,13,15],[12,14,16]],'Bicep curl':[[11,13,15],[12,14,16]]};
const threshold = {'Squat':{open:154,closed:104},'Push-up':{open:151,closed:105},'Bicep curl':{open:145,closed:66}};
function visibleSide(points:Point[], groups:number[][]) {
  return groups.map((group) => group.map((index) => points[index])).filter((group) => group.every((item) =>
    item && Number.isFinite(item.x) && Number.isFinite(item.y) && (item.visibility ?? 1) >= 0.65 && (item.presence ?? 1) >= 0.65))
    .sort((a,b) => b.reduce((sum,p) => sum+(p.visibility ?? 1),0)-a.reduce((sum,p) => sum+(p.visibility ?? 1),0))[0];
}
function angleAt(side:Point[], ratio:number) {
  const [a,b,c] = side;
  const ux = (a.x-b.x)*ratio, uy=a.y-b.y, vx=(c.x-b.x)*ratio, vy=c.y-b.y;
  const divisor = Math.hypot(ux,uy)*Math.hypot(vx,vy);
  if (divisor < 0.002) return null;
  return Math.acos(Math.max(-1,Math.min(1,(ux*vx+uy*vy)/divisor)))*180/Math.PI;
}
export function jointAngle(points:Point[], exercise:FormExercise, ratio:number) {
  const side = visibleSide(points, indices[exercise]);
  return side ? angleAt(side, ratio) : null;
}
export function pushupAlignment(points:Point[], ratio:number) {
  const side = visibleSide(points, [[11,23,27],[12,24,28]]);
  if (!side || Math.abs(side[0].x-side[2].x)*ratio < Math.abs(side[0].y-side[2].y)) return null;
  return angleAt(side, ratio);
}

const rangeCue = {
  Squat: 'Try sitting a little deeper if comfortable, then return to standing.',
  'Push-up': 'Try lowering your chest a little closer to the floor if comfortable.',
  'Bicep curl': 'Curl a little farther, then lower the weight with control.',
};
export function formFeedback(state:FormState, exercise:FormExercise, alignment:number|null) {
  if (state.angle === null) return 'Move back until the working joint is clear.';
  if (state.phase === 'calibrate') return 'Return to your starting position.';
  if (exercise === 'Push-up' && alignment !== null && alignment < 155) return 'Bring your shoulders, hips, and heels into one line.';
  if (state.cue === 'range') return rangeCue[exercise];
  if (state.cue === 'pace') return 'Move with control and pause briefly at the top.';
  return state.phase === 'bend' ? 'Return to the starting position to count the rep.' : 'Ready for your next rep.';
}
export function formFrame(state:FormState, measured:number|null, clock:number, exercise:FormExercise):FormState {
  if (measured === null) return state.seen !== null && clock-state.seen > 600 ?
    {...emptyForm,reps:state.reps} : {...state,angle:null};
  const current = state.angle === null ? measured : state.angle*0.55+measured*0.45;
  const {open,closed} = threshold[exercise];
  const next = {...state,angle:current,seen:clock};
  if (state.phase === 'calibrate') return current >= open ? {...next,phase:'ready',high:current,low:current} : next;
  if (state.phase === 'ready') {
    if (current >= open) {
      const partial = state.start !== null && state.low <= open-22 && clock-state.start >= 450;
      return {...next,low:current,high:Math.max(current,state.high),start:null,cue:partial ? 'range' : state.cue};
    }
    const start = state.start ?? clock;
    if (current <= closed) return {...next,phase:'bend',start,low:current,cue:null};
    return {...next,start,low:Math.min(current,state.low)};
  }
  if (current < open) return {...next,low:Math.min(current,state.low)};
  const seconds = state.start === null ? 0 : (clock-state.start)/1000;
  const range = Math.max(current,state.high)-state.low;
  const reps = seconds >= 0.6 && seconds <= 20 ? [...state.reps,{seconds,range,low:state.low,high:Math.max(current,state.high)}] : state.reps;
  return {...next,phase:'ready',reps,low:current,high:current,start:null,cue:seconds < 0.6 ? 'pace' : null};
}

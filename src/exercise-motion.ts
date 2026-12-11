import type { Movement } from './exercise-guides';

type Point = readonly [number, number];
// Each pose runs head, shoulder, hip, elbow, wrist, knee, ankle.
type Pose = readonly [Point, Point, Point, Point, Point, Point, Point];
type Demo = { poses: readonly Pose[]; prop?: 'bench' | 'incline' | 'decline' | 'lowBench' | 'seat' | 'rack' | 'dipBars' | 'step' | 'bike' | 'rower' | 'track'; front?: boolean; balanced?: boolean };

const upright: Pose = [[147,38],[148,60],[150,108],[152,86],[151,109],[155,142],[154,175]];
const overhead: Pose = [[147,38],[148,60],[150,108],[150,33],[150,11],[155,142],[154,175]];
const squat: Pose = [[128,67],[137,86],[173,128],[120,99],[106,84],[120,137],[154,175]];
const hinge: Pose = [[105,87],[127,92],[169,110],[132,117],[137,141],[151,146],[154,175]];
const lying: Pose = [[100,106],[123,114],[175,115],[139,100],[126,81],[212,130],[213,175]];
const sit: Pose = [[145,47],[146,69],[149,119],[153,93],[166,113],[191,126],[194,174]];
const plank: Pose = [[85,106],[105,118],[160,129],[104,145],[103,178],[204,150],[237,175]];
const lowPush: Pose = [[77,147],[102,157],[159,158],[124,149],[103,178],[204,164],[237,175]];
const floor: Pose = [[93,166],[116,174],[167,172],[129,150],[143,132],[192,137],[214,175]];
const rowSeat: Pose = [[137,52],[141,73],[146,122],[173,96],[219,105],[195,116],[226,151]];
const legBase: Pose = [[143,49],[146,71],[150,114],[159,96],[174,117],[199,120],[197,166]];
const hanging: Pose = [[148,65],[148,87],[148,133],[146,56],[148,22],[148,155],[148,180]];
const kneeling: Pose = [[146,53],[147,76],[149,126],[163,99],[176,79],[151,172],[192,174]];
const quadruped: Pose = [[92,115],[114,130],[176,126],[109,150],[106,178],[177,173],[219,174]];
const offset = (base: Pose, changes: Partial<Record<'head' | 'shoulder' | 'hip' | 'elbow' | 'hand' | 'knee' | 'foot', Point>>): Pose => [
  changes.head ?? base[0], changes.shoulder ?? base[1], changes.hip ?? base[2], changes.elbow ?? base[3],
  changes.hand ?? base[4], changes.knee ?? base[5], changes.foot ?? base[6],
];
const demo = (a: Pose, b: Pose, prop?: Demo['prop'], front = false): Demo => ({ poses: [a, b], prop, front });
const arms = (base: Pose, elbow: Point, hand: Point) => offset(base, { elbow, hand });

const motions: Record<Movement, Demo> = {
  press: demo(lying, arms(lying, [125,84], [129,56]), 'bench'),
  fly: demo(arms(lying, [152,113],[175,106]), arms(lying, [134,83],[132,61]), 'bench'),
  pushup: demo(plank, lowPush),
  dip: demo(offset(upright,{ head:[125,47], shoulder:[130,69], hip:[145,112], elbow:[142,89], hand:[144,113], knee:[160,140], foot:[181,152] }),
    offset(upright,{ head:[119,73], shoulder:[124,95], hip:[141,137], elbow:[150,96], hand:[144,113], knee:[166,155], foot:[185,167] }), 'dipBars'),
  row: demo(rowSeat, arms(rowSeat,[119,99],[153,105]), 'seat'),
  hingeRow: demo(arms(hinge,[133,118],[133,145]), arms(hinge,[156,93],[149,117])),
  pulldown: demo(arms(sit,[145,45],[145,20]), arms(sit,[158,91],[159,64]), 'seat'),
  pullup: demo(hanging, [[148,20],[148,43],[150,93],[174,55],[148,22],[147,131],[157,163]], 'rack'),
  pullover: demo(arms(upright,[181,46],[203,28]), arms(upright,[153,86],[153,112])),
  invertedRow: demo([[86,114],[107,120],[152,145],[109,93],[107,66],[193,160],[222,175]],
    [[85,66],[106,80],[151,119],[131,72],[107,66],[190,150],[222,175]], 'rack'),
  overhead: demo(arms(upright,[149,81],[149,54]), overhead),
  lateral: demo(arms(upright,[161,86],[162,112]), arms(upright,[175,63],[200,65]), undefined, true),
  frontRaise: demo(upright, arms(upright,[174,64],[201,66])),
  reverseFly: demo(arms(hinge,[135,117],[137,140]), arms(hinge,[147,78],[172,72])),
  facePull: demo(arms(upright,[178,66],[205,67]), arms(upright,[175,66],[160,51]), undefined, true),
  pike: demo([[104,103],[121,108],[166,68],[106,141],[102,177],[198,120],[231,176]],
    [[106,154],[124,140],[174,90],[128,155],[102,177],[203,127],[231,176]]),
  curl: demo(upright, arms(upright,[151,87],[168,65])),
  inclineCurl: demo(arms(offset(sit,{head:[112,52],shoulder:[124,71],hip:[151,119]}),[129,98],[130,124]),
    arms(offset(sit,{head:[112,52],shoulder:[124,71],hip:[151,119]}),[129,98],[150,77]), 'bench'),
  preacher: demo(arms(sit,[174,101],[197,114]), arms(sit,[174,101],[164,76]), 'seat'),
  pushdown: demo(arms(upright,[154,88],[176,70]), arms(upright,[154,88],[156,114])),
  extension: demo(arms(upright,[149,33],[123,51]), overhead),
  skull: demo(arms(lying,[130,83],[108,91]), arms(lying,[130,83],[130,56]), 'bench'),
  kickback: demo(arms(hinge,[153,91],[152,118]), arms(hinge,[153,91],[181,90])),
  squat: demo(arms(upright,[145,77],[139,60]), squat),
  split: { ...demo(arms(upright,[151,88],[151,112]), [[146,64],[146,85],[149,129],[149,107],[151,133],[110,137],[110,175]]), balanced: true },
  step: { ...demo(offset(upright,{ knee:[119,111], foot:[102,140] }), [[104,13],[105,36],[104,78],[109,60],[110,84],[107,111],[103,140]], 'step'), balanced: true },
  legPress: demo([[116,113],[137,128],[171,150],[149,153],[174,158],[171,106],[206,91]],
    [[116,113],[137,128],[171,150],[149,153],[174,158],[205,113],[235,85]], 'seat'),
  legExtend: demo(legBase, offset(legBase,{ foot:[244,121] }), 'seat'),
  hinge: demo(upright, hinge),
  legCurl: demo([[113,103],[137,110],[181,111],[126,124],[110,131],[216,112],[252,116]],
    [[113,103],[137,110],[181,111],[126,124],[110,131],[216,112],[220,78]], 'bench'),
  nordic: demo(arms(kneeling,[155,102],[178,103]),
    [[85,109],[107,125],[138,148],[104,149],[121,164],[151,172],[192,174]]),
  bridge: demo(floor, offset(floor,{ hip:[165,140], knee:[193,134] })),
  gluteKick: demo(quadruped, offset(quadruped,{ knee:[214,111], foot:[222,78] })),
  abduct: demo(arms(upright,[170,78],[174,102]), offset(arms(upright,[170,78],[174,102]),{ knee:[174,137],foot:[204,160] }), undefined, true),
  adduct: demo(offset(upright,{ knee:[174,137],foot:[204,160] }), upright, undefined, true),
  calf: demo(upright, offset(upright,{ head:[151,29],shoulder:[152,52],hip:[155,99],elbow:[158,78],hand:[158,101],knee:[159,134],foot:[162,167] })),
  seatedCalf: demo(sit, offset(sit,{ knee:[193,118],foot:[201,166] }), 'seat'),
  tibialis: demo(upright, offset(upright,{ foot:[157,170] })),
  crunch: demo(arms(kneeling,[172,89],[154,67]),
    [[174,103],[154,113],[148,135],[181,121],[172,98],[152,172],[193,175]]),
  pallof: demo(arms(upright,[170,84],[170,68]), arms(upright,[174,71],[201,71])),
  chop: demo(arms(upright,[178,56],[206,42]), arms(upright,[171,93],[189,124]), undefined, true),
  plank: demo(plank, offset(plank,{ hip:[160,127] })),
  sidePlank: demo([[91,107],[112,121],[158,149],[109,157],[134,175],[205,159],[238,176]],
    [[91,100],[112,114],[159,128],[109,157],[134,175],[205,151],[238,176]]),
  deadBug: demo(arms(offset(floor,{knee:[164,137], foot:[202,137]}),[117,151],[117,124]),
    arms(offset(floor,{knee:[201,153], foot:[238,166]}),[93,162],[67,155])),
  birdDog: demo(quadruped, arms(offset(quadruped,{ knee:[207,127], foot:[242,123] }),[86,124],[55,124])),
  legRaise: demo(hanging, offset(hanging,{ knee:[178,117],foot:[178,147] }), 'rack'),
  reverseCrunch: demo(offset(floor,{knee:[180,139],foot:[216,138]}), offset(floor,{ hip:[157,155],knee:[139,133],foot:[172,127] })),
  hollow: demo(offset(floor,{head:[92,157],shoulder:[116,165],knee:[198,157],foot:[233,160],elbow:[93,150],hand:[67,145]}),
    offset(floor,{head:[92,154],shoulder:[116,164],knee:[197,152],foot:[232,150],elbow:[93,148],hand:[67,143]})),
  bicycleCrunch: { ...demo(offset(floor,{head:[99,143],shoulder:[120,154], elbow:[137,138],hand:[112,141],knee:[156,135],foot:[177,155]}),
    offset(floor,{head:[92,150],shoulder:[114,162],elbow:[131,145],hand:[108,143],knee:[201,153],foot:[236,165]})), balanced: true },
  wrist: demo(arms(sit,[178,108],[207,116]), arms(sit,[178,108],[205,97]), 'seat'),
  hang: demo(hanging, offset(hanging,{ shoulder:[148,83],hip:[148,129],knee:[148,151],foot:[148,176] }), 'rack'),
  hold: demo(upright, offset(upright,{ hip:[151,107] })),
  deadlift: demo([[113,68],[130,84],[166,115],[136,116],[141,146],[141,139],[153,175]], upright),
  clean: { poses: [hinge, arms(upright,[149,80],[154,55]), arms(squat,[111,87],[130,69]), arms(upright,[122,69],[141,55])] },
  thruster: { poses: [squat, arms(upright,[151,80],[151,54]), overhead] },
  snatch: { poses: [hinge, arms(upright,[168,79],[175,54]), overhead] },
  renegade: demo(plank, arms(plank,[135,102],[134,131])),
  burpee: { poses: [upright, squat, plank, lowPush, plank, squat, overhead] },
  climber: { ...demo(plank, offset(plank,{knee:[133,150],foot:[161,173]})), balanced: true },
  jack: demo(upright, [[148,36],[148,60],[150,107],[169,46],[170,19],[169,141],[186,175]], undefined, true),
  walk: { ...demo(offset(upright,{elbow:[159,81],hand:[168,95],knee:[169,137],foot:[187,174]}),
    offset(upright,{elbow:[130,83],hand:[125,106],knee:[135,141],foot:[115,168]}), 'track'), balanced: true },
  run: { ...demo(offset(upright,{head:[160,39],shoulder:[157,61],elbow:[148,80],hand:[169,75],knee:[184,117],foot:[187,157]}),
    offset(upright,{head:[159,35],shoulder:[157,58],elbow:[173,73],hand:[193,65],knee:[119,137],foot:[91,122]}), 'track'), balanced: true },
  cycle: { ...demo(offset(sit,{head:[158,54],shoulder:[164,75],elbow:[183,93],hand:[204,94],knee:[193,119],foot:[190,158]}),
    offset(sit,{head:[158,54],shoulder:[164,75],elbow:[183,93],hand:[204,94],knee:[174,117],foot:[157,149]}), 'bike'), balanced: true },
  rower: { poses: [rowSeat, [[113,50],[122,72],[148,121],[113,98],[143,103],[191,134],[227,151]]], prop: 'rower' },
  elliptical: { ...demo(offset(upright,{elbow:[169,70],hand:[189,60],knee:[168,138],foot:[185,166]}),
    offset(upright,{elbow:[151,76],hand:[165,73],knee:[132,134],foot:[112,160]}), 'track'), balanced: true },
  stair: { ...demo(upright, offset(upright,{knee:[181,115],foot:[179,151]}), 'step'), balanced: true },
  backExtension: demo([[109,143],[128,137],[160,113],[139,117],[129,103],[189,140],[223,174]],
    [[115,71],[133,87],[160,113],[135,72],[120,81],[189,140],[223,174]], 'bench'),
  heelSlide: demo(offset(floor,{hip:[162,157],knee:[204,163],foot:[243,171]}), offset(floor,{hip:[158,141],knee:[189,127],foot:[207,171]})),
};

function setup(movement: Movement, name: string, variant?: string): Demo {
  const base = motions[movement];
  if (/^(chest press|incline machine press)$/i.test(name)) return demo(arms(sit,[154,91],[169,68]), arms(sit,[174,72],[202,name.startsWith('Incline') ? 54 : 72]), 'seat');
  if (movement === 'press' && variant) {
    const incline = variant === 'incline';
    const leaning = offset(lying,{ head:[101,incline ? 77 : 115],shoulder:[122,incline ? 95 : 119],hip:[174,119] });
    return demo(arms(leaning,[146,incline ? 109 : 108],[127,incline ? 72 : 86]),
      arms(leaning,[125,incline ? 66 : 90],[125,incline ? 40 : 63]), incline ? 'incline' : 'decline');
  }
  if (/cable crossover|low cable fly|pec deck/i.test(name)) {
    const seated = /pec deck/i.test(name);
    const pose = seated ? sit : upright;
    return demo(arms(pose,[184,64],[205,68]), arms(pose,[165,75],[158,89]), seated ? 'seat' : undefined, true);
  }
  if (name === 'Incline Push-up') return demo([[96,78],[119,92],[164,126],[111,115],[106,144],[199,148],[234,175]],
    [[77,111],[99,123],[151,139],[117,121],[106,144],[195,155],[234,175]], 'step');
  if (name === 'Knee Push-up') return demo(offset(plank,{knee:[180,176],foot:[213,159]}),offset(lowPush,{knee:[177,176],foot:[211,159]}));
  if (name === 'Seated Leg Curl') return demo(offset(legBase,{foot:[238,125]}),offset(legBase,{foot:[177,157]}),'seat');
  if (name === 'Standing Leg Curl') return demo(upright,offset(upright,{knee:[154,141],foot:[121,128]}));
  if (/hip thrust/i.test(name)) return demo(offset(floor,{head:[84,126],shoulder:[106,137],hip:[155,160]}),
    offset(floor,{head:[84,125],shoulder:[106,137],hip:[159,136]}),'lowBench');
  if (name === 'Single-leg Glute Bridge') return demo(offset(floor,{knee:[197,151],foot:[229,142]}),
    offset(floor,{hip:[165,140],knee:[198,132],foot:[234,119]}));
  if (name === 'Dumbbell Pullover') return demo(arms(lying,[122,86],[113,62]),arms(lying,[91,112],[63,115]),'bench');
  if (name === 'High Plank') return demo(offset(plank,{elbow:[105,147]}),offset(plank,{hip:[160,128]}));
  if (name === 'Curl-up') return demo(floor,offset(floor,{head:[96,142],shoulder:[118,153],elbow:[138,149],hand:[158,143]}));
  if (name === 'Hanging Leg Raise') return demo(hanging,offset(hanging,{knee:[184,123],foot:[222,122]}),'rack');
  if (/^(Back Squat|Box Squat)$/.test(name)) return demo(arms(upright,[135,77],[148,58]),arms(squat,[122,102],[137,85]));
  if (name === 'Front Squat') return demo(arms(upright,[123,64],[141,53]),arms(squat,[110,91],[131,79]));
  if (name === 'Zercher Squat') return demo(arms(upright,[127,81],[139,69]),arms(squat,[116,109],[129,96]));
  if (name === 'Goblet Squat') return demo(arms(upright,[126,81],[124,65]),arms(squat,[116,104],[113,88]));
  if (name === 'Air Squat') return demo(upright,arms(squat,[109,86],[83,93]));
  if (name === 'Lat Pulldown' || name === 'Neutral-grip Lat Pulldown') return demo(arms(sit,[146,43],[146,17]),arms(sit,[158,91],[159,64]),'seat');
  if (name === 'Push Press') return {poses:[arms(upright,[149,81],[149,54]),offset(squat,{head:[145,54],shoulder:[146,76],hip:[153,118],knee:[142,144]}),overhead]};
  if (variant === 'single') {
    const pose = movement === 'hinge' ? hinge : squat;
    return {...demo(upright,pose),balanced:true};
  }
  if (movement === 'walk' && name !== 'Treadmill Walk' && !name.includes('Treadmill')) return {...base,prop:undefined};
  return base;
}

const line = (start: Point, end: Point, color: string, width: number) =>
  `<line x1="${start[0]}" y1="${start[1]}" x2="${end[0]}" y2="${end[1]}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
const circle = (point: Point, radius: number, color: string) =>
  `<circle cx="${point[0]}" cy="${point[1]}" r="${radius}" fill="${color}"/>`;
const blend = (from: Point, to: Point, t: number): Point => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
const move = ([x,y]: Point, dx: number, dy: number): Point => [x + dx,y + dy];
const coord = (point: Point) => point.map((value) => value.toFixed(2)).join(' ');

function segment(start: Point, end: Point, proximal: number, distal: number, material: string) {
  const dx = end[0] - start[0], dy = end[1] - start[1];
  const length = Math.hypot(dx, dy) || 1;
  const edge = (origin: Point, width: number) => move(origin, -dy * width / length, dx * width / length);
  const top = edge(start, proximal), bottom = edge(start, -proximal);
  const near = edge(end, distal), far = edge(end, -distal);
  const shoulder = edge(blend(start, end, 0.43), proximal * 1.14);
  const shadow = edge(blend(start, end, 0.48), -proximal * 1.02);
  return `<path d="M ${coord(top)} Q ${coord(shoulder)} ${coord(near)} Q ${coord(move(end, dx * .07, dy * .07))} ${coord(far)} Q ${coord(shadow)} ${coord(bottom)} Q ${coord(move(start, -dx * .11, -dy * .11))} ${coord(top)}Z" fill="${material}"/>`;
}

const supports: Record<NonNullable<Demo['prop']>, string> = {
  bench: '<path d="M100 121L188 121 M116 126V177 M174 126V177" />',
  incline: '<path d="M107 96L166 126H188 M116 103V177 M174 131V177" />',
  decline: '<path d="M102 130L180 122 M116 131V177 M174 128V177" />',
  lowBench: '<path d="M68 144H111 M77 148V178 M104 148V178" />',
  seat: '<path d="M125 124H170 M141 128V177 M122 75L132 119" />',
  rack: '<path d="M75 178V22H218V178" />',
  dipBars: '<path d="M102 113H191 M108 117V176 M183 117V176" />',
  step: '<path d="M69 177V144H112V177" />',
  bike: '<path d="M123 175H217 M137 173L176 153L202 172 M176 153L154 120 M202 172L204 91" />',
  rower: '<path d="M114 157H240 M127 160V175 M224 160V175 M224 149L236 137" />',
  track: '<path d="M83 179H248 M233 174V100L219 84" />',
};

export function frameSvg(movement: Movement, exercise: string, focus: string, phase: number, variant?: string, equipment?: string) {
  const { poses, prop, front, balanced } = setup(movement, exercise, variant);
  const step = phase < .5 ? phase * 2 : (1 - phase) * 2;
  const position = step * (poses.length - 1);
  const index = Math.min(poses.length - 2, Math.floor(position));
  const t = (1 - Math.cos(Math.PI * (position - index))) / 2;
  const joints = poses[index].map((point, i) => blend(point, poses[index + 1][i], t));
  const [head, shoulder, hip, elbow, hand, knee, foot] = joints;
  const mirror = (point: Point): Point => [296 - point[0], point[1]];
  const oppositeArm = front ? mirror(elbow) : move(elbow,-9,-4);
  const oppositeHand = front ? mirror(hand) : move(hand,-10,-3);
  const farKnee = front ? mirror(knee) : balanced ? blend(poses[index + 1][5], poses[index][5], t) : move(knee,9,-2);
  const farFoot = front ? mirror(foot) : balanced ? blend(poses[index + 1][6], poses[index][6], t) : move(foot,12,-2);
  const light = 'url(#athlete)', shadow = 'url(#far)', targetMaterial = 'url(#focus)';
  const highlighted = (names: string[]) => names.includes(focus) ? targetMaterial : light;
  const freeWeight = equipment === 'Barbell' || equipment === 'Dumbbell';
  const grip = equipment === 'Barbell' && !/plate pinch/i.test(exercise) ? 19 : 10;
  const cable = equipment === 'Cable' || equipment === 'Band';
  const shoe = move(foot, movement === 'tibialis' ? 13 : -11, movement === 'tibialis' ? 5 : 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 320 200">
  <defs>
    <radialGradient id="studio" cx="48%" cy="41%" r="72%"><stop stop-color="#454a24"/><stop offset="1" stop-color="#171b0d"/></radialGradient>
    <linearGradient id="athlete" x1="0%" y1="0%" x2="95%" y2="70%"><stop stop-color="#f7f9e8"/><stop offset=".48" stop-color="#c9ccab"/><stop offset="1" stop-color="#7e8859"/></linearGradient>
    <linearGradient id="far"><stop stop-color="#a1a980"/><stop offset="1" stop-color="#5d6843"/></linearGradient>
    <linearGradient id="focus"><stop stop-color="#f5ffa0"/><stop offset=".46" stop-color="#eaff35"/><stop offset="1" stop-color="#a6bb16"/></linearGradient>
  </defs>
  <rect width="320" height="200" fill="url(#studio)"/>
  <ellipse cx="159" cy="178" rx="128" ry="15" fill="#111508" fill-opacity=".55"/>
  <path d="M24 179H296 M71 179L30 199 M122 179L106 199 M203 179L222 199 M252 179L299 199" fill="none" stroke="#78814d" opacity=".33" stroke-width=".7"/>
  <path d="M22 40V22h18 M280 22h18v18 M22 152v14h18 M280 166h18v-14" fill="none" stroke="#bdca74" opacity=".51" stroke-width=".9"/>
  <g fill="none" stroke="#8f9b62" stroke-width="3.3" opacity=".83" stroke-linecap="round" stroke-linejoin="round">${prop ? supports[prop] : ''}</g>
  ${cable ? line(hand,[257,exercise.includes('Pushdown') ? 38 : 95],'#a6b272',1.5) : ''}
  ${segment(hip,farKnee,7,4.3,shadow)}${segment(farKnee,farFoot,4.4,2.5,shadow)}
  ${segment(shoulder,oppositeArm,5.7,3,shadow)}${segment(oppositeArm,oppositeHand,3.3,2.1,shadow)}
  ${segment(shoulder,hip,11.5,8.3,highlighted(['Chest','Back','Core','Full body']))}
  ${segment(hip,knee,8.4,5.3,highlighted(['Quadriceps','Hamstrings','Glutes','Full body']))}
  ${segment(knee,foot,4.9,2.6,highlighted(['Calves']))}
  ${segment(foot,shoe,3.7,2.9,'#d4dbaf')}
  ${segment(shoulder,elbow,5.9,3.8,highlighted(['Shoulders','Biceps','Triceps','Full body']))}
  ${segment(elbow,hand,3.9,2.8,highlighted(['Forearms']))}
  ${segment(shoulder,head,4,3.2,light)}
  <ellipse cx="${head[0]}" cy="${head[1]}" rx="8.4" ry="10.2" fill="url(#athlete)"/>
  ${circle(hand,2.9,'#edfad0')}
  ${freeWeight ? line(move(hand,-grip,0),move(hand,grip,0),'#dcdfbd',3) + circle(move(hand,-grip,0),5,'#52613a') + circle(move(hand,grip,0),5,'#52613a') : ''}
  <rect x="24" y="187" width="272" height="2" rx="1" fill="#758452" opacity=".44"/>
  <rect x="24" y="187" width="${Math.max(2, phase * 272)}" height="2" rx="1" fill="#eaff35"/>
  </svg>`;
}

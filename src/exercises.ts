import type { Exercise } from './model';

const catalog = [
  ['Chest', 'Triceps, shoulders', 'Lower the load with control and press without flaring your elbows.', 'Barbell:Bench Press|Incline Bench Press|Decline Bench Press;Dumbbell:Dumbbell Bench Press|Incline Dumbbell Press|Dumbbell Fly;Cable:Cable Crossover|Low Cable Fly;Machine:Chest Press|Pec Deck;Bodyweight:Push-up|Incline Push-up|Chest Dip'],
  ['Back', 'Biceps, rear shoulders', 'Pull with your elbows, pause briefly and return without swinging.', 'Barbell:Bent-over Row|Pendlay Row|T-Bar Row;Dumbbell:Single-arm Dumbbell Row|Chest-supported Dumbbell Row;Cable:Lat Pulldown|Seated Cable Row|Straight-arm Pulldown;Machine:Machine Row|Assisted Pull-up;Bodyweight:Pull-up|Chin-up|Inverted Row'],
  ['Shoulders', 'Triceps, upper back', 'Brace your trunk and move through a controlled, comfortable range.', 'Barbell:Overhead Press|Push Press;Dumbbell:Dumbbell Shoulder Press|Arnold Press|Lateral Raise|Front Raise|Reverse Fly;Cable:Cable Lateral Raise|Face Pull|Cable Rear Delt Fly;Machine:Machine Shoulder Press|Reverse Pec Deck;Bodyweight:Pike Push-up'],
  ['Biceps', 'Forearms', 'Keep your upper arms steady and lower slowly after each curl.', 'Barbell:Barbell Curl|EZ-bar Curl;Dumbbell:Alternating Dumbbell Curl|Hammer Curl|Incline Dumbbell Curl|Concentration Curl;Cable:Cable Curl|Bayesian Curl;Machine:Preacher Curl'],
  ['Triceps', 'Shoulders', 'Keep your upper arms stable as you straighten and bend your elbows.', 'Barbell:Close-grip Bench Press|EZ-bar Skull Crusher;Dumbbell:Dumbbell Overhead Extension|Dumbbell Kickback;Cable:Rope Pushdown|Bar Pushdown|Cable Overhead Extension;Machine:Seated Dip;Bodyweight:Diamond Push-up|Bench Dip'],
  ['Quadriceps', 'Glutes, core', 'Keep your feet planted and your knees tracking with your toes.', 'Barbell:Back Squat|Front Squat|Zercher Squat;Dumbbell:Goblet Squat|Dumbbell Split Squat|Dumbbell Reverse Lunge;Machine:Leg Press|Hack Squat|Leg Extension;Bodyweight:Air Squat|Step-up|Reverse Lunge|Pistol Squat'],
  ['Hamstrings', 'Glutes, lower back', 'Control the lowering phase and keep your pelvis steady.', 'Barbell:Romanian Deadlift|Good Morning;Dumbbell:Dumbbell Romanian Deadlift|Single-leg Dumbbell Deadlift;Machine:Seated Leg Curl|Lying Leg Curl|Standing Leg Curl;Bodyweight:Nordic Curl|Sliding Leg Curl'],
  ['Glutes', 'Hamstrings, quadriceps', 'Drive through the working foot and finish with hips extended and ribs down.', 'Barbell:Barbell Hip Thrust|Sumo Deadlift;Dumbbell:Dumbbell Step-up|Dumbbell Bulgarian Split Squat;Cable:Cable Pull-through|Cable Glute Kickback;Machine:Hip Abduction|Machine Hip Thrust;Bodyweight:Glute Bridge|Single-leg Glute Bridge|Donkey Kick'],
  ['Calves', 'Feet', 'Lower the heel with control, then rise onto the ball of the foot.', 'Barbell:Barbell Calf Raise;Dumbbell:Dumbbell Calf Raise;Machine:Seated Calf Raise|Standing Calf Raise|Leg Press Calf Raise;Bodyweight:Single-leg Calf Raise|Standing Heel Raise'],
  ['Core', 'Hip flexors, shoulders', 'Keep your ribs and pelvis steady and breathe throughout the movement.', 'Cable:Cable Crunch|Pallof Press|Cable Wood Chop;Bodyweight:Plank|Side Plank|Dead Bug|Bird Dog|Hanging Knee Raise|Reverse Crunch|Hollow Hold|Bicycle Crunch'],
  ['Forearms', 'Biceps', 'Use a controlled grip and keep the movement within a comfortable wrist range.', 'Barbell:Barbell Wrist Curl|Reverse Barbell Curl;Dumbbell:Dumbbell Wrist Extension|Farmer Hold;Cable:Cable Reverse Curl;Bodyweight:Dead Hang'],
  ['Full body', 'Core, shoulders, legs', 'Brace before each repetition and prioritize control through the full movement.', 'Barbell:Deadlift|Hang Power Clean;Dumbbell:Dumbbell Thruster|Dumbbell Snatch|Renegade Row|Farmer Carry;Bodyweight:Burpee|Mountain Climber|Jumping Jack;Cardio equipment:Treadmill Walk|Stationary Bike|Rowing Ergometer|Elliptical Trainer|Stair Climber'],
];
const additions: Record<string, string> = {
  Chest: 'Machine:Incline Machine Press;Bodyweight:Knee Push-up',
  Back: 'Cable:Wide-grip Cable Row|Neutral-grip Lat Pulldown;Bodyweight:Neutral-grip Pull-up;Dumbbell:Dumbbell Pullover',
  Shoulders: 'Barbell:Landmine Press;Machine:Machine Lateral Raise;Band:Band Pull-apart',
  Biceps: 'Cable:Cable Rope Curl',
  Triceps: 'Cable:Cross-body Cable Pushdown',
  Quadriceps: 'Barbell:Box Squat;Bodyweight:Walking Lunge|Lateral Step-up',
  Hamstrings: 'Stability ball:Stability Ball Leg Curl',
  Glutes: 'Band:Banded Glute Bridge|Band Lateral Walk;Bodyweight:Side-lying Hip Abduction|Clamshell|Quadruped Hip Extension;Machine:Hip Adduction;Cable:Standing Cable Hip Adduction',
  Calves: 'Bodyweight:Tibialis Raise',
  Core: 'Bodyweight:High Plank|Knee Side Plank|Heel Tap|Hanging Leg Raise|Curl-up|Floor Back Extension;Band:Band Pallof Press|Band Wood Chop;Machine:Ab Crunch Machine|45-degree Back Extension',
  Forearms: 'Dumbbell:Reverse Wrist Curl;Barbell:Plate Pinch;Bodyweight:Active Hang',
  'Full body': 'Barbell:Trap Bar Deadlift|Barbell Thruster;Dumbbell:Suitcase Carry;Bodyweight:Step-back Burpee|Step Jack|Outdoor Run;Cardio equipment:Incline Treadmill Walk|Treadmill Run|Air Bike',
};
const unilateral = /single.arm|single.leg|split squat|lunge|step.up|kickback|pistol|pallof|wood chop|side plank|alternating|renegade|dumbbell snatch|suitcase carry|hip adduction|hip abduction|clamshell|cross.body/i;
const singleDumbbell = /goblet|overhead extension|concentration|single.arm|single.leg|snatch|kickback/i;
export const exercises: Exercise[] = catalog.flatMap(([muscle, secondary, instructions, groups]) =>
  (groups + ';' + additions[muscle]).split(';').flatMap((group) => {
    const [equipment, names] = group.split(':');
    return names.split('|').map((name) => ({
      id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, muscle, secondary, instructions, equipment,
      type: equipment === 'Cardio equipment' || name === 'Outdoor Run' ? 'Cardio' : 'Strength',
      measure: equipment === 'Cardio equipment' || /plank|hold|hang$|carry|outdoor run|plate pinch/i.test(name) ? 'Time' : 'Reps',
      load: unilateral.test(name) ? 'per side' : equipment === 'Dumbbell' && !singleDumbbell.test(name) ? 'pair' : 'single',
    }));
  }),
);
export const muscles = catalog.map(([muscle]) => muscle);
export const equipmentOptions = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Band', 'Stability ball', 'Cardio equipment', 'Other'];

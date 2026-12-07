import type { Exercise } from './model';

export type Movement =
  | 'press' | 'fly' | 'pushup' | 'dip' | 'row' | 'hingeRow' | 'pulldown' | 'pullup' | 'pullover' | 'invertedRow'
  | 'overhead' | 'lateral' | 'frontRaise' | 'reverseFly' | 'facePull' | 'pike'
  | 'curl' | 'inclineCurl' | 'preacher' | 'pushdown' | 'extension' | 'skull' | 'kickback'
  | 'squat' | 'split' | 'step' | 'legPress' | 'legExtend' | 'hinge' | 'legCurl' | 'nordic'
  | 'bridge' | 'gluteKick' | 'abduct' | 'calf' | 'seatedCalf' | 'crunch' | 'pallof' | 'chop'
  | 'plank' | 'sidePlank' | 'deadBug' | 'birdDog' | 'legRaise' | 'reverseCrunch' | 'hollow'
  | 'bicycleCrunch' | 'wrist' | 'hang' | 'hold' | 'deadlift' | 'clean' | 'thruster' | 'snatch'
  | 'renegade' | 'burpee' | 'climber' | 'jack' | 'walk' | 'run' | 'cycle' | 'rower' | 'elliptical'
  | 'stair' | 'adduct' | 'backExtension' | 'heelSlide' | 'tibialis';

type Guide = { movement: Movement; primary: string[]; secondary: string[]; form: string; pick: string; variant?: string };
const guides = new Map<string, Guide>();

function define(movement: Movement, names: string, primary: string, secondary: string, form: string, pick: string, variant?: string) {
  const guide = { movement, primary: primary.split('; '), secondary: secondary.split('; ').filter(Boolean), form, pick, variant };
  for (const name of names.split('|')) guides.set(name, guide);
}

define('press', 'Bench Press|Dumbbell Bench Press|Chest Press', 'Pectoralis major (sternocostal fibers)', 'Anterior deltoid; Triceps brachii', 'Bring the load toward mid-chest. Keep wrists stacked over elbows as you press.', 'Bench Press');
define('press', 'Incline Bench Press|Incline Dumbbell Press|Incline Machine Press', 'Pectoralis major (clavicular fibers)', 'Anterior deltoid; Triceps brachii', 'Set a shallow incline. Lower toward the upper chest with the forearms upright.', 'Bench Press', 'incline');
define('press', 'Decline Bench Press', 'Pectoralis major (sternocostal fibers)', 'Triceps brachii; Anterior deltoid', 'Secure your feet and lower toward the lower chest.', 'Bench Press', 'decline');
define('fly', 'Dumbbell Fly|Pec Deck|Cable Crossover|Low Cable Fly', 'Pectoralis major', 'Anterior deltoid; Coracobrachialis', 'Keep a slight elbow bend. Bring the upper arms together in an arc.', 'Push-up');
define('pushup', 'Push-up|Incline Push-up|Knee Push-up', 'Pectoralis major; Triceps brachii', 'Anterior deltoid; Serratus anterior; Abdominal wall', 'Keep shoulders, hips and knees in line. Lower the chest between the hands.', 'Push-up');
define('dip', 'Chest Dip', 'Pectoralis major (sternocostal fibers); Triceps brachii', 'Anterior deltoid', 'Lean slightly forward and lower only as far as you can keep the shoulders controlled.', 'Push-up', 'chest');
define('hingeRow', 'Bent-over Row|Pendlay Row|T-Bar Row|Single-arm Dumbbell Row|Chest-supported Dumbbell Row', 'Latissimus dorsi; Middle trapezius; Rhomboids', 'Posterior deltoid; Biceps brachii; Brachialis', 'Keep the trunk supported or braced. Pull the elbows toward the rib cage.', 'Seated Cable Row');
define('row', 'Seated Cable Row|Machine Row|Wide-grip Cable Row', 'Latissimus dorsi; Middle trapezius; Rhomboids', 'Posterior deltoid; Biceps brachii; Brachialis', 'Stay tall and draw your elbows back without rocking the torso.', 'Seated Cable Row');
define('pulldown', 'Lat Pulldown|Neutral-grip Lat Pulldown', 'Latissimus dorsi; Teres major', 'Biceps brachii; Brachialis; Lower trapezius', 'Drive the elbows down. Bring the handle to the upper chest without leaning far back.', 'Lat Pulldown');
define('pullover', 'Straight-arm Pulldown|Dumbbell Pullover', 'Latissimus dorsi; Teres major', 'Pectoralis major; Triceps brachii (long head)', 'Keep a small, fixed bend at the elbows and move from the shoulders.', 'Lat Pulldown');
define('pullup', 'Assisted Pull-up|Pull-up|Chin-up|Neutral-grip Pull-up', 'Latissimus dorsi; Teres major', 'Biceps brachii; Brachialis; Lower trapezius', 'Pull elbows down from a controlled hang and lower without swinging.', 'Lat Pulldown');
define('invertedRow', 'Inverted Row', 'Middle trapezius; Rhomboids; Latissimus dorsi', 'Posterior deltoid; Biceps brachii; Abdominal wall', 'Keep a straight line from shoulders to heels as you pull the chest toward the bar.', 'Seated Cable Row');
define('overhead', 'Overhead Press|Dumbbell Shoulder Press|Arnold Press|Machine Shoulder Press|Landmine Press', 'Anterior deltoid; Middle deltoid', 'Triceps brachii; Upper trapezius; Serratus anterior', 'Brace the ribs over the hips and press overhead without arching your lower back.', 'Dumbbell Shoulder Press');
define('overhead', 'Push Press', 'Anterior deltoid; Triceps brachii', 'Quadriceps; Gluteus maximus; Upper trapezius', 'Use a short vertical dip and drive through both feet before completing the press.', 'Overhead Press', 'drive');
define('lateral', 'Lateral Raise|Cable Lateral Raise|Machine Lateral Raise', 'Middle deltoid', 'Supraspinatus; Upper trapezius', 'Lead with the elbows and lift the upper arms out to the sides without swinging.', 'Lateral Raise');
define('frontRaise', 'Front Raise', 'Anterior deltoid', 'Clavicular pectoralis major; Serratus anterior', 'Raise the arms forward to about shoulder height while keeping the ribs down.', 'Dumbbell Shoulder Press');
define('reverseFly', 'Reverse Fly|Cable Rear Delt Fly|Reverse Pec Deck', 'Posterior deltoid', 'Middle trapezius; Rhomboids; Infraspinatus', 'Spread the upper arms without turning the movement into a row.', 'Reverse Pec Deck');
define('facePull', 'Face Pull|Band Pull-apart', 'Posterior deltoid; Middle trapezius; Rhomboids', 'Infraspinatus; Teres minor', 'Draw the hands toward ear level and keep your chin and ribs steady.', 'Face Pull');
define('pike', 'Pike Push-up', 'Anterior deltoid; Triceps brachii', 'Serratus anterior; Upper trapezius', 'Start with hips high. Lower the head forward between the hands, then push the floor away.', 'Dumbbell Shoulder Press');
define('curl', 'Barbell Curl|EZ-bar Curl|Alternating Dumbbell Curl|Cable Curl', 'Biceps brachii; Brachialis', 'Brachioradialis; Wrist flexors', 'Keep the upper arm still and curl without moving the torso.', 'Alternating Dumbbell Curl');
define('curl', 'Hammer Curl|Cable Rope Curl', 'Brachialis; Brachioradialis', 'Biceps brachii', 'Keep palms facing each other and control the return.', 'Hammer Curl', 'neutral');
define('inclineCurl', 'Incline Dumbbell Curl|Bayesian Curl', 'Biceps brachii; Brachialis', 'Brachioradialis', 'Let the upper arm rest slightly behind the torso and avoid letting the shoulder roll forward.', 'Alternating Dumbbell Curl');
define('preacher', 'Preacher Curl|Concentration Curl', 'Biceps brachii; Brachialis', 'Brachioradialis', 'Support the upper arm and lift the weight without pulling the elbow off its support.', 'Alternating Dumbbell Curl');
define('press', 'Close-grip Bench Press', 'Triceps brachii; Pectoralis major', 'Anterior deltoid', 'Use a comfortable close grip. Lower with elbows near the ribs and wrists stacked.', 'Rope Pushdown');
define('pushdown', 'Rope Pushdown|Bar Pushdown|Cross-body Cable Pushdown', 'Triceps brachii (all three heads)', 'Anconeus', 'Hold the upper arms near your ribs as the elbows straighten.', 'Rope Pushdown');
define('extension', 'Dumbbell Overhead Extension|Cable Overhead Extension', 'Triceps brachii (long head emphasized)', 'Anconeus', 'Keep your upper arms overhead and let only the elbows bend and extend.', 'Rope Pushdown');
define('skull', 'EZ-bar Skull Crusher', 'Triceps brachii', 'Anconeus', 'Keep the upper arms steady as the bar moves toward or slightly behind the forehead.', 'Rope Pushdown');
define('kickback', 'Dumbbell Kickback', 'Triceps brachii', 'Posterior deltoid (stabilizer)', 'Hinge with the upper arm beside your torso, then straighten the elbow without swinging.', 'Rope Pushdown');
define('dip', 'Seated Dip|Bench Dip', 'Triceps brachii', 'Pectoralis major; Anterior deltoid', 'Keep the torso upright and use a comfortable range at the shoulder.', 'Rope Pushdown');
define('pushup', 'Diamond Push-up', 'Triceps brachii; Pectoralis major', 'Anterior deltoid; Serratus anterior', 'Place hands close beneath the chest and keep the torso aligned.', 'Push-up');
define('squat', 'Back Squat|Front Squat|Zercher Squat|Goblet Squat|Air Squat|Hack Squat|Box Squat', 'Quadriceps; Gluteus maximus', 'Adductor magnus; Erector spinae; Abdominal wall', 'Keep feet planted and knees moving in the same direction as your toes.', 'Goblet Squat');
define('split', 'Dumbbell Split Squat|Dumbbell Reverse Lunge|Reverse Lunge|Walking Lunge|Dumbbell Bulgarian Split Squat', 'Quadriceps; Gluteus maximus', 'Gluteus medius; Adductor magnus; Hamstrings', 'Descend through both knees and drive through the front foot.', 'Reverse Lunge');
define('step', 'Step-up|Dumbbell Step-up|Lateral Step-up', 'Quadriceps; Gluteus maximus', 'Gluteus medius; Adductor magnus; Calves', 'Plant your whole lead foot on the box and push through it with minimal help from the trailing leg.', 'Step-up');
define('squat', 'Pistol Squat', 'Quadriceps; Gluteus maximus', 'Gluteus medius; Adductors; Abdominal wall', 'Reach the free leg forward. Keep pressure through the working foot and control the descent.', 'Goblet Squat', 'single');
define('legPress', 'Leg Press', 'Quadriceps; Gluteus maximus', 'Adductor magnus; Hamstrings', 'Lower the platform within a range that keeps the pelvis and back supported.', 'Leg Press');
define('legExtend', 'Leg Extension', 'Quadriceps (rectus femoris and vasti)', '', 'Align your knee with the machine pivot and straighten the leg smoothly.', 'Leg Extension');
define('hinge', 'Romanian Deadlift|Dumbbell Romanian Deadlift|Good Morning|Cable Pull-through', 'Hamstrings; Gluteus maximus', 'Adductor magnus; Erector spinae', 'Soften the knees and send your hips back. Stop where you can keep the spine steady.', 'Dumbbell Romanian Deadlift');
define('hinge', 'Single-leg Dumbbell Deadlift', 'Hamstrings; Gluteus maximus', 'Gluteus medius; Adductor magnus; Erector spinae', 'Reach the free heel back as the torso tips forward. Keep the pelvis facing down.', 'Dumbbell Romanian Deadlift', 'single');
define('legCurl', 'Seated Leg Curl|Lying Leg Curl|Standing Leg Curl', 'Hamstrings (semitendinosus, semimembranosus and biceps femoris)', 'Gastrocnemius', 'Keep your thigh steady and bend at the knee. Return the lever slowly.', 'Seated Leg Curl');
define('nordic', 'Nordic Curl', 'Hamstrings', 'Gastrocnemius; Gluteus maximus (stabilizer)', 'Anchor the ankles and lower from the knees while keeping hips extended.', 'Seated Leg Curl');
define('heelSlide', 'Sliding Leg Curl|Stability Ball Leg Curl', 'Hamstrings', 'Gluteus maximus; Gastrocnemius', 'Lift the hips before drawing the heels toward the body, then slide them out with control.', 'Seated Leg Curl');
define('bridge', 'Barbell Hip Thrust|Machine Hip Thrust|Glute Bridge|Single-leg Glute Bridge|Banded Glute Bridge', 'Gluteus maximus', 'Hamstrings; Adductor magnus; Gluteus medius', 'Drive through the feet until the hips are extended, with ribs down and a neutral lower back.', 'Glute Bridge');
define('deadlift', 'Sumo Deadlift|Deadlift|Trap Bar Deadlift', 'Gluteus maximus; Quadriceps; Hamstrings', 'Adductor magnus; Erector spinae; Trapezius; Forearm flexors', 'Brace before each pull. Push the floor away and keep the load close as you stand tall.', 'Dumbbell Romanian Deadlift');
define('gluteKick', 'Cable Glute Kickback|Donkey Kick|Quadruped Hip Extension', 'Gluteus maximus', 'Hamstrings; Abdominal wall', 'Move the thigh backward while keeping the pelvis steady and lower back quiet.', 'Glute Bridge');
define('abduct', 'Hip Abduction|Band Lateral Walk|Side-lying Hip Abduction|Clamshell', 'Gluteus medius; Gluteus minimus', 'Tensor fasciae latae; Upper gluteus maximus', 'Move the working thigh away from the midline without rolling your pelvis.', 'Hip Abduction');
define('adduct', 'Hip Adduction|Standing Cable Hip Adduction', 'Hip adductors (longus, brevis, magnus)', 'Gracilis; Pectineus', 'Guide the thigh back toward the midline without tipping the torso.', 'Hip Adduction');
define('calf', 'Barbell Calf Raise|Dumbbell Calf Raise|Standing Calf Raise|Single-leg Calf Raise|Standing Heel Raise|Leg Press Calf Raise', 'Gastrocnemius; Soleus', 'Intrinsic foot muscles (stabilizers)', 'Lift the heel while keeping pressure through the ball of the foot. Lower slowly.', 'Standing Heel Raise');
define('seatedCalf', 'Seated Calf Raise', 'Soleus', 'Gastrocnemius', 'Keep the knees bent and raise the heels through a controlled ankle range.', 'Standing Heel Raise');
define('tibialis', 'Tibialis Raise', 'Tibialis anterior', 'Extensor digitorum longus; Extensor hallucis longus', 'Keep your heels down and lift the front of your feet toward your shins.', 'Tibialis Raise');
define('crunch', 'Cable Crunch|Ab Crunch Machine|Curl-up', 'Rectus abdominis', 'Internal oblique; External oblique', 'Bring the ribs toward the pelvis without turning the movement into a hip hinge.', 'Dead Bug');
define('pallof', 'Pallof Press|Band Pallof Press', 'Internal and external obliques (anti-rotation); Transversus abdominis', 'Rectus abdominis; Gluteus medius', 'Press straight out and resist the cable or band pulling your torso sideways.', 'Pallof Press');
define('chop', 'Cable Wood Chop|Band Wood Chop', 'Internal oblique; External oblique', 'Rectus abdominis; Deltoids; Gluteus maximus', 'Move the handle diagonally with control and let your hips turn as appropriate.', 'Pallof Press');
define('plank', 'Plank|High Plank', 'Transversus abdominis; Rectus abdominis', 'Internal and external obliques; Serratus anterior; Gluteus maximus', 'Stack elbows or hands under shoulders and keep ribs and pelvis level.', 'Plank');
define('sidePlank', 'Side Plank|Knee Side Plank', 'Internal and external obliques; Quadratus lumborum', 'Gluteus medius; Transversus abdominis; Deltoid', 'Stack the supporting shoulder over the elbow and lift the hips into a straight line.', 'Side Plank');
define('deadBug', 'Dead Bug|Heel Tap', 'Rectus abdominis; Transversus abdominis', 'Obliques; Hip flexors', 'Reach the arm and opposite leg away without letting the lower back lift.', 'Dead Bug');
define('birdDog', 'Bird Dog', 'Multifidus; Erector spinae; Abdominal wall', 'Gluteus maximus; Posterior deltoid', 'Reach the opposite hand and heel away without twisting the hips.', 'Bird Dog');
define('legRaise', 'Hanging Knee Raise|Hanging Leg Raise', 'Iliopsoas; Rectus abdominis', 'Rectus femoris; Obliques; Forearm flexors', 'Avoid swinging. Curl the pelvis upward at the top of the raise.', 'Dead Bug');
define('reverseCrunch', 'Reverse Crunch', 'Rectus abdominis', 'Internal and external obliques; Hip flexors', 'Curl the pelvis toward the ribs and lower without dropping the legs.', 'Dead Bug');
define('hollow', 'Hollow Hold', 'Rectus abdominis; Transversus abdominis', 'Obliques; Hip flexors', 'Hold the ribs down with the lower back supported on the floor. Bend your knees to shorten the lever.', 'Dead Bug');
define('bicycleCrunch', 'Bicycle Crunch', 'Rectus abdominis; Internal and external obliques', 'Iliopsoas; Rectus femoris', 'Rotate the ribs toward the opposite knee and alternate sides slowly.', 'Dead Bug');
define('wrist', 'Barbell Wrist Curl', 'Flexor carpi radialis; Flexor carpi ulnaris', 'Palmaris longus; Finger flexors', 'Support the forearm, palm up, and flex at the wrist with a small controlled range.', 'Barbell Wrist Curl');
define('wrist', 'Dumbbell Wrist Extension|Reverse Wrist Curl', 'Extensor carpi radialis; Extensor carpi ulnaris', 'Extensor digitorum', 'Support the forearm, palm down, and lift the back of the hand.', 'Dumbbell Wrist Extension', 'extension');
define('curl', 'Reverse Barbell Curl|Cable Reverse Curl', 'Brachioradialis; Brachialis', 'Biceps brachii; Wrist extensors', 'Use an overhand grip and bend the elbow without curling the wrist.', 'Hammer Curl');
define('hold', 'Farmer Hold|Plate Pinch', 'Finger flexors; Wrist flexors and extensors', 'Upper trapezius; Abdominal wall', 'Stand tall with the load steady and avoid shrugging or leaning.', 'Farmer Hold');
define('hang', 'Dead Hang|Active Hang', 'Finger flexors; Forearm flexors', 'Latissimus dorsi; Lower trapezius; Rotator cuff (stabilizers)', 'Hold the bar without swinging and use a shoulder position you can control.', 'Dead Hang');
define('clean', 'Hang Power Clean', 'Quadriceps; Gluteus maximus; Hamstrings', 'Upper trapezius; Calves; Erector spinae', 'Extend the legs and hips before rotating the elbows around to receive the bar.', 'Deadlift');
define('thruster', 'Dumbbell Thruster|Barbell Thruster', 'Quadriceps; Gluteus maximus; Anterior deltoid; Triceps brachii', 'Abdominal wall; Upper trapezius; Adductor magnus', 'Drive from the squat directly into the overhead press and lower under control.', 'Goblet Squat');
define('snatch', 'Dumbbell Snatch', 'Gluteus maximus; Quadriceps; Hamstrings; Deltoid', 'Upper trapezius; Calves; Abdominal wall', 'Keep the dumbbell close and drive it upward with legs and hips before receiving it overhead.', 'Dumbbell Romanian Deadlift');
define('renegade', 'Renegade Row', 'Latissimus dorsi; Abdominal obliques (anti-rotation)', 'Middle trapezius; Rhomboids; Biceps brachii', 'Row with one arm from a wide plank and keep the hips level.', 'Seated Cable Row');
define('walk', 'Farmer Carry|Suitcase Carry', 'Finger flexors; Upper trapezius; Abdominal wall', 'Gluteus medius; Quadriceps; Calves', 'Walk steadily with ribs stacked and shoulders level.', 'Farmer Carry', 'loaded');
define('burpee', 'Burpee|Step-back Burpee', 'Quadriceps; Gluteus maximus; Pectoralis major', 'Triceps brachii; Abdominal wall; Calves', 'Plant the hands under the shoulders before moving into plank. Land softly on the return.', 'Step-back Burpee');
define('climber', 'Mountain Climber', 'Iliopsoas; Rectus abdominis', 'Quadriceps; Serratus anterior; Anterior deltoid', 'Drive one knee at a time without bouncing at the hips.', 'Mountain Climber');
define('jack', 'Jumping Jack|Step Jack', 'Gluteus medius; Gastrocnemius; Soleus', 'Deltoids; Quadriceps; Hip adductors', 'Move arms and legs together and land softly with knees slightly bent.', 'Step Jack');
define('walk', 'Treadmill Walk|Incline Treadmill Walk', 'Gluteus maximus; Quadriceps; Gastrocnemius; Soleus', 'Hamstrings; Tibialis anterior', 'Walk with a comfortable stride and stand upright instead of leaning on the rails.', 'Treadmill Walk');
define('run', 'Treadmill Run|Outdoor Run', 'Gluteus maximus; Quadriceps; Hamstrings; Calves', 'Gluteus medius; Tibialis anterior; Abdominal wall', 'Use a comfortable cadence and keep arm swing relaxed.', 'Treadmill Walk');
define('cycle', 'Stationary Bike|Air Bike', 'Quadriceps; Gluteus maximus', 'Hamstrings; Soleus; Gastrocnemius; Hip flexors', 'Set saddle height so the knee stays slightly bent at the bottom of the pedal stroke.', 'Stationary Bike');
define('rower', 'Rowing Ergometer', 'Quadriceps; Gluteus maximus; Latissimus dorsi', 'Hamstrings; Middle trapezius; Rhomboids; Biceps brachii', 'Drive with the legs, then open the hips and pull. Return arms, hips, then knees.', 'Rowing Ergometer');
define('elliptical', 'Elliptical Trainer', 'Quadriceps; Gluteus maximus; Hamstrings', 'Calves; Deltoids and triceps when using moving handles', 'Keep feet planted on the pedals and move through a smooth, even stride.', 'Elliptical Trainer');
define('stair', 'Stair Climber', 'Gluteus maximus; Quadriceps', 'Hamstrings; Gastrocnemius; Soleus', 'Step through the whole foot and use the rails lightly for balance.', 'Stair Climber');
define('backExtension', '45-degree Back Extension|Floor Back Extension', 'Erector spinae; Gluteus maximus', 'Hamstrings; Multifidus', 'Extend until the torso lines up with the legs and avoid forcing additional range.', 'Bird Dog');

export function guideFor(exercise: Exercise) {
  const catalogId = exercise.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return exercise.id === catalogId ? guides.get(exercise.name) : undefined;
}
export const starterPicks = ['Push-up', 'Lat Pulldown', 'Goblet Squat', 'Dumbbell Romanian Deadlift', 'Dead Bug', 'Treadmill Walk'];

export function recommendations(exercise: Exercise, candidates: Exercise[]) {
  const guide = guideFor(exercise);
  if (!guide) return [];
  const allowed = candidates.filter((choice) => choice.id !== exercise.id && choice.muscle === exercise.muscle && choice.type === exercise.type && guideFor(choice));
  return allowed.map((choice) => {
    const other = guideFor(choice);
    const sameMovement = other?.movement === guide.movement;
    const reason = choice.name === guide.pick ? 'Suggested starting option' : sameMovement ? 'Similar movement' : 'Same training area';
    const score = (choice.name === guide.pick ? 15 : 0) + (sameMovement ? 5 : 0) + (choice.equipment !== exercise.equipment ? 2 : 0) +
      (other?.primary.filter((muscle) => guide.primary.includes(muscle)).length ?? 0);
    return { exercise: choice, reason, score };
  }).sort((a, b) => b.score - a.score || a.exercise.name.localeCompare(b.exercise.name)).slice(0, 3);
}

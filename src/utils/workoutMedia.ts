import type { ExercisePoseId } from '../components/ExerciseIllustration';
import type { Exercise, MuscleGroup, Workout, WorkoutSet, WorkoutTemplate } from '../types/models';

export const GENERATED_WORKOUT_IMAGES = {
  benchPress: '/src/assets/images/ex_bench_press_1796708453131.jpg',
  inclineDumbbellPress: '/src/assets/images/workout_dumbbell_press_1796707084905.jpg',
  cableFly: '/src/assets/images/ex_cable_fly_1796708424212.jpg',
  barbellRowDeadlift: '/src/assets/images/workout_back_pull_1796705707880.jpg',
  latPulldown: '/src/assets/images/ex_lat_pulldown_1796708412757.jpg',
  backSquat: '/src/assets/images/workout_legs_squat_1796705715258.jpg',
  dumbbellLunges: '/src/assets/images/workout_legs_lunges_1796707151598.jpg',
  lateralRaise: '/src/assets/images/ex_lateral_raise_1796708422580.jpg',
  barbellCurl: '/src/assets/images/workout_arms_curl_1796705791497.jpg',
  tricepDips: '/src/assets/images/ex_tricep_dips_1796708421132.jpg',
  plank: '/src/assets/images/workout_core_cardio_1796705685219.jpg',
  treadmillRun: '/src/assets/images/ex_treadmill_run_1796708564724.jpg',
} as const;

export type EquipmentFilter = 'all' | 'dumbbell' | 'barbell' | 'cable_machine' | 'bodyweight';

export interface MuscleVisualTheme {
  accent: string;
  from: string;
  to: string;
  softText: string;
  coverPhoto: string;
  fallbackPose: ExercisePoseId;
}

export const MUSCLE_VISUAL_THEMES: Record<MuscleGroup, MuscleVisualTheme> = {
  Chest: {
    accent: '#e11d48',
    from: '#1e1b2e',
    to: '#881337',
    softText: 'text-rose-600 dark:text-rose-400',
    coverPhoto: GENERATED_WORKOUT_IMAGES.benchPress,
    fallbackPose: 'db_bench_press',
  },
  Back: {
    accent: '#4f46e5',
    from: '#1e1b4b',
    to: '#3730a3',
    softText: 'text-indigo-600 dark:text-indigo-400',
    coverPhoto: GENERATED_WORKOUT_IMAGES.latPulldown,
    fallbackPose: 'single_arm_db_row',
  },
  Legs: {
    accent: '#059669',
    from: '#064e3b',
    to: '#047857',
    softText: 'text-emerald-600 dark:text-emerald-400',
    coverPhoto: GENERATED_WORKOUT_IMAGES.backSquat,
    fallbackPose: 'goblet_squat',
  },
  Shoulders: {
    accent: '#d97706',
    from: '#27201a',
    to: '#92400e',
    softText: 'text-amber-600 dark:text-amber-400',
    coverPhoto: GENERATED_WORKOUT_IMAGES.lateralRaise,
    fallbackPose: 'db_shoulder_press',
  },
  Arms: {
    accent: '#7c3aed',
    from: '#2e1065',
    to: '#5b21b6',
    softText: 'text-violet-600 dark:text-violet-400',
    coverPhoto: GENERATED_WORKOUT_IMAGES.barbellCurl,
    fallbackPose: 'db_curl',
  },
  Core: {
    accent: '#0284c7',
    from: '#0c4a6e',
    to: '#0369a1',
    softText: 'text-sky-600 dark:text-sky-400',
    coverPhoto: GENERATED_WORKOUT_IMAGES.plank,
    fallbackPose: 'hanging_leg_raise',
  },
  Cardio: {
    accent: '#0d9488',
    from: '#134e4a',
    to: '#0f766e',
    softText: 'text-teal-600 dark:text-teal-400',
    coverPhoto: GENERATED_WORKOUT_IMAGES.treadmillRun,
    fallbackPose: 'plank_fallback',
  },
  'Full Body': {
    accent: '#db2777',
    from: '#3b0764',
    to: '#9d174d',
    softText: 'text-pink-600 dark:text-pink-400',
    coverPhoto: GENERATED_WORKOUT_IMAGES.dumbbellLunges,
    fallbackPose: 'db_thruster',
  },
};

export interface ExerciseMediaMeta {
  equipment: string;
  cue: string;
  /** Strict 1-to-1 photo ONLY when the photo literally depicts this exact exercise */
  exactPhotoSrc?: string;
  /** Dedicated movement-specific diagram pose matching this exact exercise */
  pose: ExercisePoseId;
  objectPosition?: string;
}

const EXERCISE_MEDIA_META: Record<string, ExerciseMediaMeta> = {
  // Chest
  'ex-bench-press': {
    equipment: 'Barbell · Flat Bench',
    cue: 'Retract shoulder blades, lower bar to mid-chest, drive feet into floor.',
    exactPhotoSrc: GENERATED_WORKOUT_IMAGES.benchPress,
    pose: 'bench_press_fallback',
    objectPosition: '50% 45%',
  },
  'ex-db-bench-press': {
    equipment: 'Dumbbells · Flat Bench',
    cue: 'Lower dumbbells to chest level at a 45° elbow angle, press smoothly together.',
    pose: 'db_bench_press',
  },
  'ex-incline-db-press': {
    equipment: 'Dumbbells · 30° Incline',
    cue: 'Target upper pecs with controlled 2-second descent and full press.',
    exactPhotoSrc: GENERATED_WORKOUT_IMAGES.inclineDumbbellPress,
    pose: 'db_bench_press',
    objectPosition: '46% 38%',
  },
  'ex-db-fly': {
    equipment: 'Dumbbells · Flat Bench',
    cue: 'Open arms wide with a soft elbow bend until chest stretches, then squeeze up.',
    pose: 'db_fly',
  },
  'ex-cable-fly': {
    equipment: 'Dual Cable Pulley',
    cue: 'Keep a soft elbow bend and squeeze pecs together across midline.',
    exactPhotoSrc: GENERATED_WORKOUT_IMAGES.cableFly,
    pose: 'db_fly',
    objectPosition: '50% 40%',
  },
  'ex-push-up': {
    equipment: 'Bodyweight',
    cue: 'Maintain a rigid plank line from shoulders to ankles through every rep.',
    pose: 'push_up',
  },

  // Back
  'ex-deadlift': {
    equipment: 'Barbell · Floor',
    cue: 'Hinge at the hips, keep bar tight to shins, brace core before pulling.',
    exactPhotoSrc: GENERATED_WORKOUT_IMAGES.barbellRowDeadlift,
    pose: 'barbell_row_fallback',
    objectPosition: '50% 46%',
  },
  'ex-pull-up': {
    equipment: 'Pull-Up Bar',
    cue: 'Pull chest toward bar while driving elbows down and back.',
    pose: 'pull_up',
  },
  'ex-lat-pulldown': {
    equipment: 'Cable Pulldown',
    cue: 'Lean slightly back and pull bar to upper chest without swinging.',
    exactPhotoSrc: GENERATED_WORKOUT_IMAGES.latPulldown,
    pose: 'pull_up',
    objectPosition: '52% 38%',
  },
  'ex-barbell-row': {
    equipment: 'Barbell · Bent-Over',
    cue: 'Keep spine neutral at 45° and row barbell toward lower ribs.',
    exactPhotoSrc: GENERATED_WORKOUT_IMAGES.barbellRowDeadlift,
    pose: 'barbell_row_fallback',
    objectPosition: '50% 42%',
  },
  'ex-db-row': {
    equipment: 'Dumbbell · Bench',
    cue: 'Brace hand on bench, pull dumbbell toward hip while keeping torso square.',
    pose: 'single_arm_db_row',
  },
  'ex-db-pullover': {
    equipment: 'Dumbbell · Flat Bench',
    cue: 'Keep ribs down and arc dumbbell overhead until lats fully stretch.',
    pose: 'db_pullover',
  },
  'ex-seated-cable-row': {
    equipment: 'Cable Row',
    cue: 'Drive elbows past torso and pause briefly at peak contraction.',
    pose: 'seated_cable_row',
  },

  // Legs
  'ex-squat': {
    equipment: 'Barbell · Power Rack',
    cue: 'Brace core, sit between hips to parallel, drive knees out on ascent.',
    exactPhotoSrc: GENERATED_WORKOUT_IMAGES.backSquat,
    pose: 'barbell_squat_fallback',
    objectPosition: '50% 45%',
  },
  'ex-db-goblet-squat': {
    equipment: 'Dumbbell · Front Hold',
    cue: 'Hold dumbbell vertically at chest, sink hips deep between knees with upright torso.',
    pose: 'goblet_squat',
  },
  'ex-db-bulgarian-split-squat': {
    equipment: 'Dumbbells · Bench',
    cue: 'Elevate rear foot on bench, lower back knee straight down, drive through front heel.',
    pose: 'bulgarian_split_squat',
  },
  'ex-db-walking-lunge': {
    equipment: 'Dumbbells',
    cue: 'Take controlled strides, lower back knee near floor, stay tall through torso.',
    exactPhotoSrc: GENERATED_WORKOUT_IMAGES.dumbbellLunges,
    pose: 'bulgarian_split_squat',
    objectPosition: '50% 48%',
  },
  'ex-db-rdl': {
    equipment: 'Dumbbells · Hip Hinge',
    cue: 'Slide dumbbells close down thighs as hips push back until hamstrings feel tight.',
    pose: 'db_rdl',
  },
  'ex-db-step-up': {
    equipment: 'Dumbbells · Box',
    cue: 'Drive firmly through the top foot without pushing off the back leg.',
    pose: 'step_up',
  },
  'ex-leg-press': {
    equipment: 'Leg Press Machine',
    cue: 'Keep lower back planted against pad and press evenly through midfoot.',
    pose: 'leg_press',
  },
  'ex-romanian-deadlift': {
    equipment: 'Barbell · Hip Hinge',
    cue: 'Push hips back with soft knees until hamstrings feel a deep stretch.',
    pose: 'barbell_rdl',
  },
  'ex-hip-thrust': {
    equipment: 'Barbell · Bench',
    cue: 'Keep ribs tucked, drive through heels, and pause 1 second at full glute lockout.',
    pose: 'hip_thrust',
  },
  'ex-leg-extension': {
    equipment: 'Leg Extension Machine',
    cue: 'Extend knees smoothly to full quad squeeze and control the 2-second lowering phase.',
    pose: 'leg_extension',
  },
  'ex-leg-curl': {
    equipment: 'Lying Curl Machine',
    cue: 'Curl heels smoothly toward glutes while keeping hips pressed down.',
    pose: 'lying_leg_curl',
  },
  'ex-calf-raise': {
    equipment: 'Calf Raise Block',
    cue: 'Pause at full stretch at bottom and rise high onto balls of feet.',
    pose: 'standing_calf_raise',
  },
  'ex-seated-calf-raise': {
    equipment: 'Calf Raise Machine',
    cue: 'Lower heels into a deep soleus stretch and drive up explosively.',
    pose: 'seated_calf_raise',
  },

  // Shoulders
  'ex-overhead-press': {
    equipment: 'Barbell · Standing',
    cue: 'Squeeze glutes and abs, press bar straight overhead past chin.',
    pose: 'overhead_press',
  },
  'ex-db-shoulder-press': {
    equipment: 'Dumbbells · Bench',
    cue: 'Keep wrists stacked over elbows and press dumbbells overhead without arching.',
    pose: 'db_shoulder_press',
  },
  'ex-db-arnold-press': {
    equipment: 'Dumbbells',
    cue: 'Start palms facing you, smoothly rotate palms forward as you press overhead.',
    pose: 'arnold_press',
  },
  'ex-lateral-raise': {
    equipment: 'Dumbbells',
    cue: 'Raise arms to shoulder height with slight forward angle and controlled tempo.',
    exactPhotoSrc: GENERATED_WORKOUT_IMAGES.lateralRaise,
    pose: 'rear_delt_fly',
    objectPosition: '50% 35%',
  },
  'ex-db-rear-delt-fly': {
    equipment: 'Dumbbells · Hinged',
    cue: 'Hinge torso forward and sweep dumbbells out wide to target rear delts.',
    pose: 'rear_delt_fly',
  },
  'ex-face-pull': {
    equipment: 'Cable Rope',
    cue: 'Pull rope toward forehead while externally rotating thumbs backward.',
    pose: 'face_pull',
  },

  // Arms
  'ex-barbell-curl': {
    equipment: 'Barbell · Standing',
    cue: 'Pin elbows by sides and curl cleanly without rocking torso.',
    exactPhotoSrc: GENERATED_WORKOUT_IMAGES.barbellCurl,
    pose: 'db_curl',
    objectPosition: '50% 30%',
  },
  'ex-db-bicep-curl': {
    equipment: 'Dumbbells · Standing',
    cue: 'Supinate wrists as you curl each dumbbell up; lower slowly with control.',
    pose: 'db_curl',
  },
  'ex-hammer-curl': {
    equipment: 'Dumbbells · Neutral Grip',
    cue: 'Keep palms facing inward to target brachialis and forearms.',
    pose: 'hammer_curl',
  },
  'ex-db-tricep-extension': {
    equipment: 'Dumbbell · Two-Hand',
    cue: 'Keep elbows tucked near ears, lower dumbbell behind head, press to lockout.',
    pose: 'overhead_tricep_ext',
  },
  'ex-tricep-pushdown': {
    equipment: 'Cable Rope',
    cue: 'Lock upper arms to ribs and extend fully while splitting rope at bottom.',
    pose: 'tricep_pushdown',
  },
  'ex-dips': {
    equipment: 'Parallel Bars',
    cue: 'Lower with control until elbows hit 90° and press to full lockout.',
    exactPhotoSrc: GENERATED_WORKOUT_IMAGES.tricepDips,
    pose: 'tricep_pushdown',
    objectPosition: '50% 38%',
  },

  // Core, Cardio & Full Body
  'ex-plank': {
    equipment: 'Bodyweight · Mat',
    cue: 'Stack elbows under shoulders, tuck pelvis, and breathe steadily.',
    exactPhotoSrc: GENERATED_WORKOUT_IMAGES.plank,
    pose: 'plank_fallback',
    objectPosition: '50% 55%',
  },
  'ex-hanging-leg-raise': {
    equipment: 'Pull-Up Bar',
    cue: 'Curl pelvis upward to engage lower abs without swinging momentum.',
    pose: 'hanging_leg_raise',
  },
  'ex-treadmill': {
    equipment: 'Treadmill · Cardio',
    cue: 'Maintain tall posture, light midfoot cadence, and steady breathing.',
    exactPhotoSrc: GENERATED_WORKOUT_IMAGES.treadmillRun,
    pose: 'plank_fallback',
    objectPosition: '50% 40%',
  },
  'ex-db-thruster': {
    equipment: 'Dumbbells · Squat to Press',
    cue: 'Drop into a front squat and use leg drive to press dumbbells overhead in one fluid motion.',
    pose: 'db_thruster',
  },
  'ex-db-farmer-walk': {
    equipment: 'Heavy Dumbbells',
    cue: 'Pack shoulders down, brace core tightly, and walk briskly with crisp posture.',
    pose: 'farmer_walk',
  },
};

export interface ResolvedExerciseVisual {
  photoSrc?: string;
  pose: ExercisePoseId;
  objectPosition?: string;
  isExactPhoto: boolean;
}

/**
 * Matches ANY exercise (built-in or custom) strictly by its exact ID or name
 * keywords so every single card displays an accurate visual for THAT exercise.
 */
export function resolveExerciseVisual(exercise: Exercise): ResolvedExerciseVisual {
  // 1. User-uploaded custom photo always takes priority
  if (exercise.imageUrl) {
    return {
      photoSrc: exercise.imageUrl,
      pose: EXERCISE_MEDIA_META[exercise.id]?.pose ?? MUSCLE_VISUAL_THEMES[exercise.muscleGroup].fallbackPose,
      isExactPhoto: true,
    };
  }

  // 2. Built-in exact ID match
  const preset = EXERCISE_MEDIA_META[exercise.id];
  if (preset) {
    return {
      photoSrc: preset.exactPhotoSrc,
      pose: preset.pose,
      objectPosition: preset.objectPosition,
      isExactPhoto: Boolean(preset.exactPhotoSrc),
    };
  }

  // 3. Name-based matching for custom exercises
  const name = exercise.name.toLowerCase();

  // Exact photo matches by name
  if (name.includes('incline') && (name.includes('dumbbell') || name.includes('db'))) {
    return { photoSrc: GENERATED_WORKOUT_IMAGES.inclineDumbbellPress, pose: 'db_bench_press', isExactPhoto: true };
  }
  if (name.includes('bench press') && !name.includes('dumbbell') && !name.includes('db')) {
    return { photoSrc: GENERATED_WORKOUT_IMAGES.benchPress, pose: 'bench_press_fallback', isExactPhoto: true };
  }
  if ((name.includes('cable') && name.includes('fly')) || name.includes('crossover')) {
    return { photoSrc: GENERATED_WORKOUT_IMAGES.cableFly, pose: 'db_fly', isExactPhoto: true };
  }
  if (name.includes('pulldown')) {
    return { photoSrc: GENERATED_WORKOUT_IMAGES.latPulldown, pose: 'pull_up', isExactPhoto: true };
  }
  if (name.includes('lateral raise')) {
    return { photoSrc: GENERATED_WORKOUT_IMAGES.lateralRaise, pose: 'rear_delt_fly', isExactPhoto: true };
  }
  if (name.includes('dip')) {
    return { photoSrc: GENERATED_WORKOUT_IMAGES.tricepDips, pose: 'tricep_pushdown', isExactPhoto: true };
  }
  if (name.includes('treadmill') || name.includes('run') || name.includes('jog') || name.includes('sprint')) {
    return { photoSrc: GENERATED_WORKOUT_IMAGES.treadmillRun, pose: 'plank_fallback', isExactPhoto: true };
  }
  if (name.includes('plank')) {
    return { photoSrc: GENERATED_WORKOUT_IMAGES.plank, pose: 'plank_fallback', isExactPhoto: true };
  }
  if (name.includes('lunge')) {
    return { photoSrc: GENERATED_WORKOUT_IMAGES.dumbbellLunges, pose: 'bulgarian_split_squat', isExactPhoto: true };
  }
  if ((name.includes('barbell') || name.includes('back')) && name.includes('squat') && !name.includes('split')) {
    return { photoSrc: GENERATED_WORKOUT_IMAGES.backSquat, pose: 'barbell_squat_fallback', isExactPhoto: true };
  }
  if ((name.includes('barbell') || name.includes('ez')) && name.includes('curl')) {
    return { photoSrc: GENERATED_WORKOUT_IMAGES.barbellCurl, pose: 'db_curl', isExactPhoto: true };
  }
  if (name.includes('barbell') && name.includes('row')) {
    return { photoSrc: GENERATED_WORKOUT_IMAGES.barbellRowDeadlift, pose: 'barbell_row_fallback', isExactPhoto: true };
  }
  if (name.includes('deadlift') && !name.includes('romanian') && !name.includes('rdl') && !name.includes('dumbbell') && !name.includes('db')) {
    return { photoSrc: GENERATED_WORKOUT_IMAGES.barbellRowDeadlift, pose: 'barbell_row_fallback', isExactPhoto: true };
  }

  // Exercise-specific illustrated pose matches by name
  if (name.includes('push-up') || name.includes('pushup') || name.includes('push up')) {
    return { pose: 'push_up', isExactPhoto: false };
  }
  if (name.includes('pull-up') || name.includes('pullup') || name.includes('chin-up') || name.includes('chinup')) {
    return { pose: 'pull_up', isExactPhoto: false };
  }
  if (name.includes('rear delt') || name.includes('reverse fly')) {
    return { pose: 'rear_delt_fly', isExactPhoto: false };
  }
  if (name.includes('fly') || name.includes('pec deck')) {
    return { pose: 'db_fly', isExactPhoto: false };
  }
  if (name.includes('pullover')) {
    return { pose: 'db_pullover', isExactPhoto: false };
  }
  if (name.includes('seated') && name.includes('row')) {
    return { pose: 'seated_cable_row', isExactPhoto: false };
  }
  if (name.includes('row')) {
    return { pose: 'single_arm_db_row', isExactPhoto: false };
  }
  if (name.includes('goblet')) {
    return { pose: 'goblet_squat', isExactPhoto: false };
  }
  if (name.includes('bulgarian') || name.includes('split squat')) {
    return { pose: 'bulgarian_split_squat', isExactPhoto: false };
  }
  if (name.includes('step-up') || name.includes('step up')) {
    return { pose: 'step_up', isExactPhoto: false };
  }
  if (name.includes('leg press') || name.includes('hack squat')) {
    return { pose: 'leg_press', isExactPhoto: false };
  }
  if (name.includes('hip thrust') || name.includes('glute bridge')) {
    return { pose: 'hip_thrust', isExactPhoto: false };
  }
  if (name.includes('leg extension') || name.includes('quad extension')) {
    return { pose: 'leg_extension', isExactPhoto: false };
  }
  if (name.includes('leg curl') || name.includes('hamstring curl')) {
    return { pose: 'lying_leg_curl', isExactPhoto: false };
  }
  if (name.includes('seated') && name.includes('calf')) {
    return { pose: 'seated_calf_raise', isExactPhoto: false };
  }
  if (name.includes('calf')) {
    return { pose: 'standing_calf_raise', isExactPhoto: false };
  }
  if (name.includes('romanian') || name.includes('rdl')) {
    return { pose: name.includes('dumbbell') || name.includes('db') ? 'db_rdl' : 'barbell_rdl', isExactPhoto: false };
  }
  if (name.includes('arnold')) {
    return { pose: 'arnold_press', isExactPhoto: false };
  }
  if (name.includes('shoulder press') || ((name.includes('dumbbell') || name.includes('db')) && name.includes('overhead'))) {
    return { pose: 'db_shoulder_press', isExactPhoto: false };
  }
  if (name.includes('overhead press') || name.includes('military press') || name.includes('ohp')) {
    return { pose: 'overhead_press', isExactPhoto: false };
  }
  if (name.includes('face pull')) {
    return { pose: 'face_pull', isExactPhoto: false };
  }
  if (name.includes('hammer')) {
    return { pose: 'hammer_curl', isExactPhoto: false };
  }
  if (name.includes('curl')) {
    return { pose: 'db_curl', isExactPhoto: false };
  }
  if (name.includes('pushdown') || name.includes('pressdown')) {
    return { pose: 'tricep_pushdown', isExactPhoto: false };
  }
  if (name.includes('tricep') || name.includes('skullcrusher') || name.includes('extension')) {
    return { pose: 'overhead_tricep_ext', isExactPhoto: false };
  }
  if (name.includes('leg raise') || name.includes('knee raise') || name.includes('toes to bar')) {
    return { pose: 'hanging_leg_raise', isExactPhoto: false };
  }
  if (name.includes('thruster') || name.includes('clean and press')) {
    return { pose: 'db_thruster', isExactPhoto: false };
  }
  if (name.includes('farmer') || name.includes('carry') || name.includes('walk')) {
    return { pose: 'farmer_walk', isExactPhoto: false };
  }
  if (name.includes('bench') || name.includes('chest press')) {
    return { pose: 'db_bench_press', isExactPhoto: false };
  }
  if (name.includes('squat')) {
    return { pose: 'goblet_squat', isExactPhoto: false };
  }

  return {
    pose: MUSCLE_VISUAL_THEMES[exercise.muscleGroup]?.fallbackPose ?? 'generic_dumbbell',
    isExactPhoto: false,
  };
}

export function getExerciseMeta(exercise: Exercise): ExerciseMediaMeta {
  const preset = EXERCISE_MEDIA_META[exercise.id];
  if (preset) {
    return {
      ...preset,
      equipment: exercise.equipment || preset.equipment,
    };
  }
  const resolved = resolveExerciseVisual(exercise);
  return {
    equipment: exercise.equipment || `${exercise.muscleGroup} Training`,
    cue: 'Focus on full range of motion, controlled tempo, and steady breathing.',
    exactPhotoSrc: resolved.photoSrc,
    pose: resolved.pose,
    objectPosition: resolved.objectPosition,
  };
}

export function matchesEquipmentFilter(exercise: Exercise, filter: EquipmentFilter): boolean {
  if (filter === 'all') return true;
  const text = `${exercise.name} ${getExerciseMeta(exercise).equipment}`.toLowerCase();
  if (filter === 'dumbbell') {
    return text.includes('dumbbell') || text.includes('goblet') || text.includes('hammer');
  }
  if (filter === 'barbell') {
    return text.includes('barbell') || (text.includes('deadlift') && !text.includes('dumbbell'));
  }
  if (filter === 'cable_machine') {
    return (
      text.includes('cable') ||
      text.includes('machine') ||
      text.includes('pulldown') ||
      text.includes('pulley') ||
      text.includes('sled') ||
      text.includes('treadmill')
    );
  }
  if (filter === 'bodyweight') {
    return (
      text.includes('bodyweight') ||
      text.includes('pull-up') ||
      text.includes('parallel bars') ||
      text.includes('plank')
    );
  }
  return true;
}

export function resolveTemplateMuscleGroup(
  template: WorkoutTemplate,
  exerciseMap: Map<string, Exercise>
): { muscleGroup: MuscleGroup; customImageUrl?: string; leadExercise?: Exercise } {
  const counts = new Map<MuscleGroup, number>();
  let leadExercise: Exercise | undefined;
  let photoLead: Exercise | undefined;
  let customImageUrl: string | undefined;

  for (const id of template.exerciseIds) {
    const ex = exerciseMap.get(id);
    if (!ex) continue;
    if (!leadExercise) leadExercise = ex;
    if (!customImageUrl && ex.imageUrl) customImageUrl = ex.imageUrl;
    if (!photoLead && resolveExerciseVisual(ex).photoSrc) photoLead = ex;
    counts.set(ex.muscleGroup, (counts.get(ex.muscleGroup) ?? 0) + 1);
  }

  let bestGroup: MuscleGroup = leadExercise?.muscleGroup ?? 'Full Body';
  let bestCount = 0;
  for (const [group, count] of counts.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestGroup = group;
    }
  }
  return { muscleGroup: bestGroup, customImageUrl, leadExercise: photoLead ?? leadExercise };
}

export function resolveWorkoutMuscleGroup(
  workout: Workout,
  sets: WorkoutSet[],
  exerciseMap: Map<string, Exercise>
): { muscleGroup: MuscleGroup; customImageUrl?: string; leadExercise?: Exercise } {
  const counts = new Map<MuscleGroup, number>();
  let leadExercise: Exercise | undefined;
  let photoLead: Exercise | undefined;
  let customImageUrl: string | undefined;

  for (const set of sets) {
    const ex = exerciseMap.get(set.exerciseId);
    if (!ex) continue;
    if (!leadExercise) leadExercise = ex;
    if (!customImageUrl && ex.imageUrl) customImageUrl = ex.imageUrl;
    if (!photoLead && resolveExerciseVisual(ex).photoSrc) photoLead = ex;
    counts.set(ex.muscleGroup, (counts.get(ex.muscleGroup) ?? 0) + 1);
  }

  if (counts.size > 0) {
    let bestGroup: MuscleGroup = leadExercise?.muscleGroup ?? 'Full Body';
    let bestCount = 0;
    for (const [group, count] of counts.entries()) {
      if (count > bestCount) {
        bestCount = count;
        bestGroup = group;
      }
    }
    return { muscleGroup: bestGroup, customImageUrl, leadExercise: photoLead ?? leadExercise };
  }

  const lower = workout.title.toLowerCase();
  if (lower.includes('push') || lower.includes('chest')) return { muscleGroup: 'Chest' };
  if (lower.includes('pull') || lower.includes('back')) return { muscleGroup: 'Back' };
  if (lower.includes('leg') || lower.includes('squat')) return { muscleGroup: 'Legs' };
  if (lower.includes('shoulder') || lower.includes('delt')) return { muscleGroup: 'Shoulders' };
  if (lower.includes('arm') || lower.includes('bicep') || lower.includes('tricep'))
    return { muscleGroup: 'Arms' };
  if (lower.includes('core') || lower.includes('ab')) return { muscleGroup: 'Core' };
  if (lower.includes('run') || lower.includes('cardio')) return { muscleGroup: 'Cardio' };
  return { muscleGroup: 'Full Body' };
}

/**
 * Compresses a user-selected image file into a lightweight JPEG data URL
 * so custom exercise photos stay fast and offline-safe in IndexedDB.
 */
export function compressImageFile(file: File, maxWidth = 720, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(img.width, 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

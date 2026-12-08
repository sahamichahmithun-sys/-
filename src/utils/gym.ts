import type { WeekStartDay, Workout, WorkoutSet } from '../types/models';
import { getWeekBounds, shiftDateKey, toLocalDateKey } from './date';

export function estimate1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weight * 10) / 10;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export function computeSetVolume(reps: number, weight: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  return reps * weight;
}

export function computeWorkoutVolume(sets: WorkoutSet[]): number {
  return sets.reduce((sum, s) => sum + computeSetVolume(s.reps, s.weight), 0);
}

export function detectPersonalRecord(
  exerciseId: string,
  weight: number,
  reps: number,
  historicalSets: WorkoutSet[],
  excludeWorkoutId?: string
): boolean {
  if (weight <= 0 || reps <= 0) return false;

  const priorSets = historicalSets.filter(
    (s) =>
      s.exerciseId === exerciseId &&
      s.workoutId !== excludeWorkoutId &&
      s.weight > 0 &&
      s.reps > 0
  );

  if (priorSets.length === 0) return false;

  const bestPrior1RM = Math.max(...priorSets.map((s) => estimate1RM(s.weight, s.reps)));
  const current1RM = estimate1RM(weight, reps);

  return current1RM > bestPrior1RM;
}

export function getLastSessionSets(
  exerciseId: string,
  workouts: Workout[],
  workoutSets: WorkoutSet[],
  excludeWorkoutId?: string
): WorkoutSet[] {
  const setsByWorkout = new Map<string, WorkoutSet[]>();
  for (const s of workoutSets) {
    if (s.exerciseId !== exerciseId || s.workoutId === excludeWorkoutId) continue;
    const list = setsByWorkout.get(s.workoutId) ?? [];
    list.push(s);
    setsByWorkout.set(s.workoutId, list);
  }

  const sortedWorkouts = [...workouts]
    .filter((w) => w.id !== excludeWorkoutId && setsByWorkout.has(w.id))
    .sort((a, b) => b.date.localeCompare(a.date));

  if (sortedWorkouts.length === 0) return [];
  const latest = sortedWorkouts[0];
  return [...(setsByWorkout.get(latest.id) ?? [])].sort((a, b) => a.setNumber - b.setNumber);
}

export interface ExerciseSessionPoint {
  workoutId: string;
  date: string;
  dateKey: string;
  bestWeight: number;
  best1RM: number;
  totalVolume: number;
  hadPR: boolean;
}

export interface ExerciseStats {
  bestSet: { weight: number; reps: number } | null;
  best1RM: number;
  totalVolume: number;
  sessionCount: number;
  history: ExerciseSessionPoint[];
}

export function getExerciseStats(
  exerciseId: string,
  workouts: Workout[],
  workoutSets: WorkoutSet[]
): ExerciseStats {
  const workoutMap = new Map(workouts.map((w) => [w.id, w]));
  const grouped = new Map<string, WorkoutSet[]>();

  let bestSet: { weight: number; reps: number } | null = null;
  let best1RM = 0;
  let totalVolume = 0;

  for (const s of workoutSets) {
    if (s.exerciseId !== exerciseId) continue;
    const w = workoutMap.get(s.workoutId);
    if (!w) continue;

    const list = grouped.get(s.workoutId) ?? [];
    list.push(s);
    grouped.set(s.workoutId, list);

    totalVolume += computeSetVolume(s.reps, s.weight);
    const est = estimate1RM(s.weight, s.reps);
    if (est > best1RM) {
      best1RM = est;
      bestSet = { weight: s.weight, reps: s.reps };
    }
  }

  const history: ExerciseSessionPoint[] = [];
  for (const [workoutId, sets] of grouped.entries()) {
    const w = workoutMap.get(workoutId);
    if (!w) continue;

    const bestWeight = Math.max(...sets.map((s) => s.weight));
    const sessionBest1RM = Math.max(...sets.map((s) => estimate1RM(s.weight, s.reps)));
    const sessionVolume = computeWorkoutVolume(sets);
    const hadPR = sets.some((s) => s.isPR);

    history.push({
      workoutId,
      date: w.date,
      dateKey: toLocalDateKey(w.date),
      bestWeight,
      best1RM: sessionBest1RM,
      totalVolume: sessionVolume,
      hadPR,
    });
  }

  history.sort((a, b) => a.date.localeCompare(b.date));

  return {
    bestSet,
    best1RM,
    totalVolume,
    sessionCount: history.length,
    history,
  };
}

export interface GymOverviewStats {
  workoutsThisWeek: number;
  weeklyStreak: number;
  totalWorkouts: number;
  totalPRs: number;
}

export function computeGymStats(
  workouts: Workout[],
  workoutSets: WorkoutSet[],
  referenceDateKey: string,
  weekStart: WeekStartDay
): GymOverviewStats {
  const { startKey, endKey } = getWeekBounds(referenceDateKey, weekStart);

  const workoutsThisWeek = workouts.filter((w) => {
    const k = toLocalDateKey(w.date);
    return k >= startKey && k <= endKey;
  }).length;

  const activeWeekStarts = new Set(
    workouts.map((w) => getWeekBounds(toLocalDateKey(w.date), weekStart).startKey)
  );

  let weeklyStreak = 0;
  let cursorStart = startKey;

  if (!activeWeekStarts.has(cursorStart)) {
    cursorStart = shiftDateKey(cursorStart, -7);
  }

  while (activeWeekStarts.has(cursorStart)) {
    weeklyStreak += 1;
    cursorStart = shiftDateKey(cursorStart, -7);
  }

  const totalPRs = workoutSets.filter((s) => s.isPR).length;

  return {
    workoutsThisWeek,
    weeklyStreak,
    totalWorkouts: workouts.length,
    totalPRs,
  };
}

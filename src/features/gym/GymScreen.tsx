import {
  Dumbbell,
  Flame,
  ImagePlus,
  LineChart as LineChartIcon,
  Play,
  Plus,
  Scale,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '../../components/EmptyState';
import { ProgressRing } from '../../components/ProgressRing';
import { WorkoutImage } from '../../components/WorkoutImage';
import type {
  BodyMetric,
  Exercise,
  MuscleGroup,
  TrackerSnapshot,
  Workout,
  WorkoutTemplate,
} from '../../types/models';
import { createId, formatDuration, toLocalDateKey } from '../../utils/date';
import { computeGymStats, computeWorkoutVolume } from '../../utils/gym';
import {
  compressImageFile,
  getExerciseMeta,
  matchesEquipmentFilter,
  MUSCLE_VISUAL_THEMES,
  resolveTemplateMuscleGroup,
  resolveWorkoutMuscleGroup,
  type EquipmentFilter,
} from '../../utils/workoutMedia';
import { ExerciseProgressModal } from './ExerciseProgressModal';

interface GymScreenProps {
  snapshot: TrackerSnapshot;
  onStartWorkout: (template?: WorkoutTemplate) => void;
  onEditWorkout: (workout: Workout) => void;
  onSaveExercise: (exercise: Exercise) => Promise<void>;
  onDeleteExercise: (id: string) => Promise<void>;
  onSaveTemplate: (template: WorkoutTemplate) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onSaveBodyMetric: (metric: BodyMetric) => Promise<void>;
  onDeleteBodyMetric: (id: string) => Promise<void>;
  onNotify: (message: string) => void;
}

const MUSCLE_GROUPS: MuscleGroup[] = [
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Arms',
  'Core',
  'Cardio',
  'Full Body',
];

export function GymScreen({
  snapshot,
  onStartWorkout,
  onEditWorkout,
  onSaveExercise,
  onDeleteExercise,
  onSaveTemplate,
  onDeleteTemplate,
  onSaveBodyMetric,
  onDeleteBodyMetric,
  onNotify,
}: GymScreenProps) {
  const [subTab, setSubTab] = useState<'workouts' | 'exercises' | 'templates' | 'body'>(
    'workouts'
  );
  const [muscleFilter, setMuscleFilter] = useState<'All' | MuscleGroup>('All');
  const [equipmentFilter, setEquipmentFilter] = useState<EquipmentFilter>('all');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null);

  const [newExName, setNewExName] = useState('');
  const [newExGroup, setNewExGroup] = useState<MuscleGroup>('Chest');
  const [newExImage, setNewExImage] = useState<string | undefined>(undefined);
  const newExFileRef = useRef<HTMLInputElement | null>(null);

  const [newTplName, setNewTplName] = useState('');
  const [newTplExerciseIds, setNewTplExerciseIds] = useState<string[]>([]);

  const [bmWeight, setBmWeight] = useState('');
  const [bmWaist, setBmWaist] = useState('');
  const [bmChest, setBmChest] = useState('');
  const [bmArms, setBmArms] = useState('');
  const [bmPhotoNote, setBmPhotoNote] = useState('');
  const [bmNote, setBmNote] = useState('');

  const todayKey = toLocalDateKey(new Date());
  const unit = snapshot.settings.weightUnit;

  const gymStats = useMemo(
    () =>
      computeGymStats(
        snapshot.workouts,
        snapshot.workoutSets,
        todayKey,
        snapshot.settings.weekStart
      ),
    [snapshot.workouts, snapshot.workoutSets, todayKey, snapshot.settings.weekStart]
  );

  const exerciseMap = useMemo(
    () => new Map(snapshot.exercises.map((e) => [e.id, e])),
    [snapshot.exercises]
  );

  const sortedWorkouts = useMemo(
    () => [...snapshot.workouts].sort((a, b) => b.date.localeCompare(a.date)),
    [snapshot.workouts]
  );

  const setsByWorkout = useMemo(() => {
    const map = new Map<string, typeof snapshot.workoutSets>();
    for (const s of snapshot.workoutSets) {
      const list = map.get(s.workoutId) ?? [];
      list.push(s);
      map.set(s.workoutId, list);
    }
    return map;
  }, [snapshot.workoutSets]);

  const filteredExercises = useMemo(
    () =>
      snapshot.exercises.filter((e) => {
        if (muscleFilter !== 'All' && e.muscleGroup !== muscleFilter) return false;
        if (!matchesEquipmentFilter(e, equipmentFilter)) return false;
        return true;
      }),
    [snapshot.exercises, muscleFilter, equipmentFilter]
  );

  const sortedBodyMetrics = useMemo(
    () => [...snapshot.bodyMetrics].sort((a, b) => b.date.localeCompare(a.date)),
    [snapshot.bodyMetrics]
  );

  const weightChartData = useMemo(
    () =>
      [...snapshot.bodyMetrics]
        .filter((m) => m.weight !== undefined)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((m) => ({
          dateKey: toLocalDateKey(m.date),
          weight: m.weight ?? 0,
        })),
    [snapshot.bodyMetrics]
  );

  const selectedExercise = useMemo(
    () => (selectedExerciseId ? exerciseMap.get(selectedExerciseId) ?? null : null),
    [selectedExerciseId, exerciseMap]
  );

  const handleNewExercisePhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 720, 0.82);
      setNewExImage(dataUrl);
    } catch {
      onNotify('Could not read selected image');
    }
  };

  const handleAddExercise = async (e: FormEvent) => {
    e.preventDefault();
    const name = newExName.trim();
    if (!name) return;
    await onSaveExercise({
      id: createId(),
      name,
      muscleGroup: newExGroup,
      isCustom: true,
      imageUrl: newExImage,
    });
    setNewExName('');
    setNewExImage(undefined);
    onNotify(`Added "${name}"`);
  };

  const handleAddTemplate = async (e: FormEvent) => {
    e.preventDefault();
    const name = newTplName.trim();
    if (!name || newTplExerciseIds.length === 0) return;
    await onSaveTemplate({
      id: createId(),
      name,
      exerciseIds: newTplExerciseIds,
    });
    setNewTplName('');
    setNewTplExerciseIds([]);
    onNotify(`Template "${name}" saved`);
  };

  const handleSaveMetric = async (e: FormEvent) => {
    e.preventDefault();
    const weightNum = bmWeight ? Number.parseFloat(bmWeight) : undefined;
    const extras: Record<string, number> = {};
    if (bmWaist) extras.waist = Number.parseFloat(bmWaist);
    if (bmChest) extras.chest = Number.parseFloat(bmChest);
    if (bmArms) extras.arms = Number.parseFloat(bmArms);

    if (weightNum === undefined && Object.keys(extras).length === 0 && !bmPhotoNote.trim()) {
      return;
    }

    await onSaveBodyMetric({
      id: createId(),
      date: new Date().toISOString(),
      weight: weightNum,
      extras,
      photoNote: bmPhotoNote.trim() || undefined,
      note: bmNote.trim() || undefined,
    });

    setBmWeight('');
    setBmWaist('');
    setBmChest('');
    setBmArms('');
    setBmPhotoNote('');
    setBmNote('');
    onNotify('Body metric logged');
  };

  return (
    <div className="space-y-6">
      {/* Top 4-Column Vibrant Gym KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-rose-200/80 dark:border-rose-900/50 bg-gradient-to-br from-white to-rose-50/70 dark:from-slate-900 dark:to-rose-950/30 p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-rose-700 dark:text-rose-300">This week</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {gymStats.workoutsThisWeek} / {snapshot.settings.gymWeeklyGoal}
            </div>
          </div>
          <ProgressRing
            value={Math.min(
              100,
              Math.round(
                (gymStats.workoutsThisWeek / Math.max(1, snapshot.settings.gymWeeklyGoal)) * 100
              )
            )}
            color="#e11d48"
            size={42}
          />
        </div>
        <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/50 bg-gradient-to-br from-white to-amber-50/70 dark:from-slate-900 dark:to-amber-950/30 p-4">
          <div className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5 text-amber-500" /> Weekly streak
          </div>
          <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {gymStats.weeklyStreak} wk
          </div>
        </div>
        <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900/50 bg-gradient-to-br from-white to-indigo-50/60 dark:from-slate-900 dark:to-indigo-950/25 p-4">
          <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            Total sessions
          </div>
          <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {gymStats.totalWorkouts}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-gradient-to-br from-white to-emerald-50/60 dark:from-slate-900 dark:to-emerald-950/25 p-4">
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
            <Trophy className="h-3.5 w-3.5 text-amber-500" /> PRs hit
          </div>
          <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {gymStats.totalPRs}
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="inline-flex w-full sm:w-auto rounded-xl bg-rose-100/70 dark:bg-slate-800 p-1">
        {(
          [
            { id: 'workouts', label: 'Workouts' },
            { id: 'exercises', label: 'Exercises & PRs' },
            { id: 'templates', label: 'Templates' },
            { id: 'body', label: 'Body Metrics' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`flex-1 sm:flex-none rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === t.id
                ? 'bg-white dark:bg-slate-900 shadow-xs text-rose-700 dark:text-rose-300'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* WORKOUTS TAB */}
      {subTab === 'workouts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-4 rounded-2xl border border-rose-200/80 dark:border-rose-900/50 bg-gradient-to-br from-white to-rose-50/40 dark:from-slate-900 dark:to-rose-950/20 p-5 space-y-4">
            <button
              type="button"
              onClick={() => onStartWorkout()}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-3 text-sm font-semibold text-white hover:bg-rose-700 transition-colors shadow-sm shadow-rose-600/20"
            >
              <Plus className="h-4 w-4" />
              Start Empty Workout
            </button>

            {snapshot.workoutTemplates.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500">Quick Start Templates</div>
                <div className="space-y-2">
                  {snapshot.workoutTemplates.map((tpl) => {
                    const resolved = resolveTemplateMuscleGroup(tpl, exerciseMap);
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => onStartWorkout(tpl)}
                        className="group flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 pr-3.5 text-left text-xs font-semibold hover:border-rose-500 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <WorkoutImage
                            muscleGroup={resolved.muscleGroup}
                            exercise={resolved.leadExercise}
                            customSrc={resolved.customImageUrl}
                            alt={tpl.name}
                            size="sm"
                            className="h-10 w-12 rounded-lg"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-slate-900 dark:text-white">{tpl.name}</div>
                            <div className="text-[11px] font-normal text-slate-500">
                              {resolved.muscleGroup} · {tpl.exerciseIds.length} exercises
                            </div>
                          </div>
                        </div>
                        <Play className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          <section className="lg:col-span-8">
            {sortedWorkouts.length === 0 ? (
              <EmptyState
                icon={<Dumbbell className="h-5 w-5" />}
                title="No workouts logged yet"
                description="Start from a Push/Pull/Legs template or log a custom session to track sets, volume, and PRs."
              />
            ) : (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                {sortedWorkouts.map((w) => {
                  const sets = setsByWorkout.get(w.id) ?? [];
                  const vol = computeWorkoutVolume(sets);
                  const prCount = sets.filter((s) => s.isPR).length;
                  const exCount = new Set(sets.map((s) => s.exerciseId)).size;
                  const resolved = resolveWorkoutMuscleGroup(w, sets, exerciseMap);

                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onEditWorkout(w)}
                      className="group w-full text-left px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <WorkoutImage
                            muscleGroup={resolved.muscleGroup}
                            exercise={resolved.leadExercise}
                            customSrc={resolved.customImageUrl}
                            alt={w.title}
                            size="sm"
                            className="h-12 w-16 rounded-xl"
                          />
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {w.title}
                            </h3>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className="font-mono tabular-nums">{toLocalDateKey(w.date)}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {exCount} exercises · {sets.length} sets · {vol.toLocaleString()}{' '}
                                {unit}
                              </span>
                              {prCount > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                                    <Trophy className="h-3 w-3" /> {prCount} PR
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-200 shrink-0">
                          {formatDuration(w.durationMin)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* EXERCISES & PROGRESS TAB */}
      {subTab === 'exercises' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-2 w-full lg:w-auto">
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {(['All', ...MUSCLE_GROUPS] as const).map((group) => (
                  <button
                    key={group}
                    type="button"
                    onClick={() => setMuscleFilter(group)}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      muscleFilter === group
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {group}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All Equipment' },
                    { id: 'dumbbell', label: 'Dumbbells' },
                    { id: 'barbell', label: 'Barbell' },
                    { id: 'cable_machine', label: 'Cable & Machine' },
                    { id: 'bodyweight', label: 'Bodyweight' },
                  ] as const
                ).map((eq) => (
                  <button
                    key={eq.id}
                    type="button"
                    onClick={() => setEquipmentFilter(eq.id)}
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      equipmentFilter === eq.id
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {eq.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleAddExercise} className="flex items-center gap-2 w-full sm:w-auto">
              <input
                ref={newExFileRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleNewExercisePhoto(e)}
                className="hidden"
              />
              {newExImage ? (
                <div className="relative h-9 w-11 shrink-0 overflow-hidden rounded-lg border border-indigo-300 dark:border-indigo-700">
                  <img
                    src={newExImage}
                    alt="Custom exercise preview"
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setNewExImage(undefined)}
                    aria-label="Remove selected photo"
                    className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 hover:opacity-100 transition-opacity"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => newExFileRef.current?.click()}
                  title="Attach custom workout image"
                  aria-label="Attach custom workout image"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:border-indigo-500 hover:text-indigo-600 transition-colors"
                >
                  <ImagePlus className="h-4 w-4" />
                </button>
              )}
              <input
                type="text"
                value={newExName}
                onChange={(e) => setNewExName(e.target.value)}
                placeholder="Custom exercise..."
                className="flex-1 sm:w-44 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
              />
              <select
                value={newExGroup}
                onChange={(e) => setNewExGroup(e.target.value as MuscleGroup)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs"
              >
                {MUSCLE_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Add
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredExercises.map((ex) => {
              const exSets = snapshot.workoutSets.filter((s) => s.exerciseId === ex.id);
              const meta = getExerciseMeta(ex);
              const visualTheme = MUSCLE_VISUAL_THEMES[ex.muscleGroup];

              return (
                <div
                  key={ex.id}
                  className="group flex items-center justify-between gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 pr-4 hover:border-indigo-300 dark:hover:border-indigo-800 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedExerciseId(ex.id)}
                    className="flex flex-1 items-center gap-3.5 text-left min-w-0"
                  >
                    <WorkoutImage
                      muscleGroup={ex.muscleGroup}
                      exercise={ex}
                      alt={ex.name}
                      size="md"
                      className="h-16 w-20 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {ex.name}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <span className={`font-semibold ${visualTheme.softText}`}>
                          {ex.muscleGroup}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{meta.equipment}</span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-400">
                        <span className="font-mono tabular-nums">{exSets.length}</span> sets logged
                      </div>
                    </div>
                    <LineChartIcon className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0 ml-1" />
                  </button>
                  {ex.isCustom && (
                    <button
                      type="button"
                      onClick={() => void onDeleteExercise(ex.id)}
                      aria-label={`Delete ${ex.name}`}
                      className="pl-2 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TEMPLATES TAB */}
      {subTab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddTemplate}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Create Workout Template
            </h3>
            <input
              type="text"
              value={newTplName}
              onChange={(e) => setNewTplName(e.target.value)}
              placeholder="Template name (e.g., Upper Body)"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm"
            />
            <div className="max-h-56 overflow-y-auto space-y-1.5 rounded-xl border border-slate-200 dark:border-slate-800 p-2.5">
              {snapshot.exercises.map((ex) => {
                const checked = newTplExerciseIds.includes(ex.id);
                return (
                  <label
                    key={ex.id}
                    className="flex items-center gap-2.5 text-xs py-1 cursor-pointer rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 px-1"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setNewTplExerciseIds((cur) =>
                          checked ? cur.filter((id) => id !== ex.id) : [...cur, ex.id]
                        )
                      }
                    />
                    <WorkoutImage
                      muscleGroup={ex.muscleGroup}
                      exercise={ex}
                      alt={ex.name}
                      size="xs"
                      className="h-7 w-9 rounded-md"
                    />
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {ex.name}
                    </span>
                    <span className="text-slate-400 shrink-0">· {ex.muscleGroup}</span>
                  </label>
                );
              })}
            </div>
            <button
              type="submit"
              disabled={!newTplName.trim() || newTplExerciseIds.length === 0}
              className="min-h-[44px] w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white disabled:opacity-40 hover:bg-indigo-700 transition-colors"
            >
              Save Template ({newTplExerciseIds.length} exercises)
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {snapshot.workoutTemplates.map((tpl) => {
              const resolved = resolveTemplateMuscleGroup(tpl, exerciseMap);
              return (
                <div
                  key={tpl.id}
                  className="group flex items-start gap-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5"
                >
                  <WorkoutImage
                    muscleGroup={resolved.muscleGroup}
                    exercise={resolved.leadExercise}
                    customSrc={resolved.customImageUrl}
                    alt={tpl.name}
                    size="md"
                    className="h-20 w-24 rounded-xl"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {tpl.name}
                        </h3>
                        <div className="text-xs text-slate-500">
                          {resolved.muscleGroup} · {tpl.exerciseIds.length} exercises
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onStartWorkout(tpl)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                        >
                          <Play className="h-3 w-3" />
                          Start
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteTemplate(tpl.id)}
                          aria-label={`Delete ${tpl.name}`}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {tpl.exerciseIds.map((id) => exerciseMap.get(id)?.name ?? id).join(' · ')}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* BODY METRICS TAB */}
      {subTab === 'body' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveMetric}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Scale className="h-4 w-4 text-emerald-600" />
              <span>Log Body Metrics</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                step="any"
                value={bmWeight}
                onChange={(e) => setBmWeight(e.target.value)}
                placeholder={`Weight (${unit})`}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-sm tabular-nums"
              />
              <input
                type="number"
                step="any"
                value={bmWaist}
                onChange={(e) => setBmWaist(e.target.value)}
                placeholder="Waist (cm/in)"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-sm tabular-nums"
              />
              <input
                type="number"
                step="any"
                value={bmChest}
                onChange={(e) => setBmChest(e.target.value)}
                placeholder="Chest (optional)"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-sm tabular-nums"
              />
              <input
                type="number"
                step="any"
                value={bmArms}
                onChange={(e) => setBmArms(e.target.value)}
                placeholder="Arms (optional)"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>

            <input
              type="text"
              value={bmPhotoNote}
              onChange={(e) => setBmPhotoNote(e.target.value)}
              placeholder="Photo note (e.g., Morning check-in)"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={bmNote}
              onChange={(e) => setBmNote(e.target.value)}
              placeholder="General note (optional)"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />

            <button
              type="submit"
              className="min-h-[44px] w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              Save Measurement
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {weightChartData.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    Weight Trend ({unit})
                  </span>
                  <span className="font-mono text-sm font-bold tabular-nums">
                    Latest: {weightChartData[weightChartData.length - 1].weight} {unit}
                  </span>
                </div>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={weightChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                      <XAxis dataKey="dateKey" tick={{ fontSize: 10 }} />
                      <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10 }} width={36} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '10px',
                          fontSize: '12px',
                          border: '1px solid #cbd5e1',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="weight"
                        stroke="#059669"
                        strokeWidth={2.5}
                        dot={{ r: 3.5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {sortedBodyMetrics.length === 0 ? (
              <EmptyState
                icon={<Scale className="h-5 w-5" />}
                title="No body metrics logged"
                description="Track bodyweight and optional measurements over time."
              />
            ) : (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                {sortedBodyMetrics.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2 px-4 py-3.5">
                    <div>
                      <div className="font-mono text-xs text-slate-400 tabular-nums">
                        {toLocalDateKey(m.date)}
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {m.weight !== undefined ? `${m.weight} ${unit}` : 'Measurements'}
                      </div>
                      <div className="text-xs text-slate-500">
                        {Object.entries(m.extras)
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(' · ')}
                        {m.photoNote ? ` · Photo: ${m.photoNote}` : ''}
                        {m.note ? ` · ${m.note}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteBodyMetric(m.id)}
                      aria-label="Delete metric"
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <ExerciseProgressModal
        exercise={selectedExercise}
        snapshot={snapshot}
        onSaveExercise={onSaveExercise}
        onNotify={onNotify}
        onClose={() => setSelectedExerciseId(null)}
      />
    </div>
  );
}

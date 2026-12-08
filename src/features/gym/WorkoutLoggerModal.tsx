import {
  Copy,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Timer,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { WorkoutImage } from '../../components/WorkoutImage';
import type {
  Exercise,
  MuscleGroup,
  TrackerSnapshot,
  Workout,
  WorkoutSet,
  WorkoutTemplate,
} from '../../types/models';
import {
  createId,
  fromLocalDateTimeInputValue,
  toLocalDateTimeInputValue,
} from '../../utils/date';
import {
  computeWorkoutVolume,
  detectPersonalRecord,
  getLastSessionSets,
} from '../../utils/gym';

interface DraftSet {
  id: string;
  reps: string;
  weight: string;
}

interface DraftExerciseBlock {
  exerciseId: string;
  sets: DraftSet[];
}

interface WorkoutLoggerModalProps {
  open: boolean;
  snapshot: TrackerSnapshot;
  editWorkout?: Workout | null;
  initialTemplate?: WorkoutTemplate | null;
  onClose: () => void;
  onSaveWorkout: (workout: Workout, sets: WorkoutSet[]) => Promise<void>;
  onDeleteWorkout: (workout: Workout) => Promise<void>;
  onSaveTemplate: (template: WorkoutTemplate) => Promise<void>;
  onSaveExercise: (exercise: Exercise) => Promise<void>;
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

function playRestDoneBeep(): void {
  try {
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Ignore audio context restrictions
  }
}

export function WorkoutLoggerModal({
  open,
  snapshot,
  editWorkout,
  initialTemplate,
  onClose,
  onSaveWorkout,
  onDeleteWorkout,
  onSaveTemplate,
  onSaveExercise,
  onNotify,
}: WorkoutLoggerModalProps) {
  const [title, setTitle] = useState('Gym Workout');
  const [dateInput, setDateInput] = useState(toLocalDateTimeInputValue(new Date()));
  const [durationMin, setDurationMin] = useState('45');
  const [note, setNote] = useState('');
  const [blocks, setBlocks] = useState<DraftExerciseBlock[]>([]);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerGroup, setPickerGroup] = useState<'All' | MuscleGroup>('All');
  const [pickerSearch, setPickerSearch] = useState('');
  const [customExName, setCustomExName] = useState('');
  const [customExGroup, setCustomExGroup] = useState<MuscleGroup>('Chest');

  const [restSecondsLeft, setRestSecondsLeft] = useState(0);
  const [restRunning, setRestRunning] = useState(false);
  const prevRestRef = useRef(0);

  const exerciseMap = useMemo(
    () => new Map(snapshot.exercises.map((e) => [e.id, e])),
    [snapshot.exercises]
  );

  useEffect(() => {
    if (!open) return;
    setPickerOpen(false);
    setRestRunning(false);
    setRestSecondsLeft(0);

    if (editWorkout) {
      setTitle(editWorkout.title);
      setDateInput(toLocalDateTimeInputValue(editWorkout.date));
      setDurationMin(String(editWorkout.durationMin));
      setNote(editWorkout.note ?? '');

      const matchingSets = snapshot.workoutSets
        .filter((s) => s.workoutId === editWorkout.id)
        .sort((a, b) => a.setNumber - b.setNumber);

      const order: string[] = [];
      const byExercise = new Map<string, DraftSet[]>();
      for (const s of matchingSets) {
        if (!byExercise.has(s.exerciseId)) {
          order.push(s.exerciseId);
          byExercise.set(s.exerciseId, []);
        }
        byExercise.get(s.exerciseId)?.push({
          id: s.id,
          reps: String(s.reps),
          weight: String(s.weight),
        });
      }

      setBlocks(
        order.map((exerciseId) => ({
          exerciseId,
          sets: byExercise.get(exerciseId) ?? [],
        }))
      );
      return;
    }

    setDateInput(toLocalDateTimeInputValue(new Date()));
    setDurationMin('45');
    setNote('');

    if (initialTemplate) {
      setTitle(initialTemplate.name.split('—')[0].trim());
      setBlocks(
        initialTemplate.exerciseIds.map((exerciseId) => {
          const prev = getLastSessionSets(exerciseId, snapshot.workouts, snapshot.workoutSets);
          const first = prev[0];
          return {
            exerciseId,
            sets: [
              {
                id: createId(),
                weight: first ? String(first.weight) : '',
                reps: first ? String(first.reps) : '',
              },
            ],
          };
        })
      );
    } else {
      setTitle('Gym Workout');
      setBlocks([]);
    }
  }, [open, editWorkout, initialTemplate, snapshot.workoutSets, snapshot.workouts]);

  useEffect(() => {
    if (!restRunning) return;
    const id = window.setInterval(() => {
      setRestSecondsLeft((prev) => {
        if (prev <= 1) {
          setRestRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRunning]);

  useEffect(() => {
    if (prevRestRef.current > 0 && restSecondsLeft === 0) {
      playRestDoneBeep();
      onNotify('Rest timer finished');
    }
    prevRestRef.current = restSecondsLeft;
  }, [restSecondsLeft, onNotify]);

  const startRest = (seconds: number) => {
    setRestSecondsLeft(seconds);
    setRestRunning(true);
  };

  const addExerciseBlock = (exerciseId: string) => {
    if (blocks.some((b) => b.exerciseId === exerciseId)) {
      setPickerOpen(false);
      return;
    }
    const prev = getLastSessionSets(
      exerciseId,
      snapshot.workouts,
      snapshot.workoutSets,
      editWorkout?.id
    );
    const first = prev[0];

    setBlocks((cur) => [
      ...cur,
      {
        exerciseId,
        sets: [
          {
            id: createId(),
            weight: first ? String(first.weight) : '',
            reps: first ? String(first.reps) : '',
          },
        ],
      },
    ]);
    setPickerOpen(false);
    setPickerSearch('');
  };

  const addSet = (exerciseId: string, copyLast: boolean) => {
    setBlocks((cur) =>
      cur.map((b) => {
        if (b.exerciseId !== exerciseId) return b;
        const last = b.sets[b.sets.length - 1];
        return {
          ...b,
          sets: [
            ...b.sets,
            {
              id: createId(),
              weight: copyLast && last ? last.weight : '',
              reps: copyLast && last ? last.reps : '',
            },
          ],
        };
      })
    );
  };

  const updateSetField = (
    exerciseId: string,
    setId: string,
    field: 'weight' | 'reps',
    value: string
  ) => {
    setBlocks((cur) =>
      cur.map((b) => {
        if (b.exerciseId !== exerciseId) return b;
        return {
          ...b,
          sets: b.sets.map((s) => (s.id === setId ? { ...s, [field]: value } : s)),
        };
      })
    );
  };

  const removeSet = (exerciseId: string, setId: string) => {
    setBlocks((cur) =>
      cur
        .map((b) => {
          if (b.exerciseId !== exerciseId) return b;
          return { ...b, sets: b.sets.filter((s) => s.id !== setId) };
        })
        .filter((b) => b.sets.length > 0)
    );
  };

  const handleCreateCustomExercise = async () => {
    const name = customExName.trim();
    if (!name) return;
    const exercise: Exercise = {
      id: createId(),
      name,
      muscleGroup: customExGroup,
      isCustom: true,
    };
    await onSaveExercise(exercise);
    setCustomExName('');
    addExerciseBlock(exercise.id);
    onNotify(`Added exercise "${name}"`);
  };

  const handleSaveAsTemplate = async () => {
    if (blocks.length === 0) return;
    const tplName = title.trim() || 'Custom Workout';
    await onSaveTemplate({
      id: createId(),
      name: tplName,
      exerciseIds: blocks.map((b) => b.exerciseId),
    });
    onNotify(`Saved template "${tplName}"`);
  };

  const builtSets = useMemo<WorkoutSet[]>(() => {
    const workoutId = editWorkout?.id ?? 'draft-workout';
    const result: WorkoutSet[] = [];
    for (const block of blocks) {
      let setNum = 1;
      for (const s of block.sets) {
        const weight = Number.parseFloat(s.weight) || 0;
        const reps = Number.parseInt(s.reps, 10) || 0;
        if (reps <= 0 && weight <= 0) continue;
        const isPR = detectPersonalRecord(
          block.exerciseId,
          weight,
          reps,
          snapshot.workoutSets,
          editWorkout?.id
        );
        result.push({
          id: s.id,
          workoutId,
          exerciseId: block.exerciseId,
          setNumber: setNum,
          reps,
          weight,
          isPR,
        });
        setNum += 1;
      }
    }
    return result;
  }, [blocks, editWorkout?.id, snapshot.workoutSets]);

  const totalVolume = useMemo(() => computeWorkoutVolume(builtSets), [builtSets]);
  const unit = snapshot.settings.weightUnit;

  const filteredPickerExercises = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return snapshot.exercises.filter((ex) => {
      if (pickerGroup !== 'All' && ex.muscleGroup !== pickerGroup) return false;
      if (q && !ex.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [snapshot.exercises, pickerGroup, pickerSearch]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const workoutId = editWorkout?.id ?? createId();
    const finalWorkout: Workout = {
      id: workoutId,
      date: fromLocalDateTimeInputValue(dateInput),
      templateId: editWorkout?.templateId ?? initialTemplate?.id,
      title: title.trim() || 'Gym Workout',
      durationMin: Math.max(1, Number.parseInt(durationMin, 10) || 45),
      note: note.trim() || undefined,
    };

    const finalSets: WorkoutSet[] = builtSets.map((s) => ({
      ...s,
      workoutId,
    }));

    await onSaveWorkout(finalWorkout, finalSets);
    onNotify(
      editWorkout
        ? 'Workout updated'
        : `Workout saved (${finalSets.length} sets · ${totalVolume.toLocaleString()} ${unit})`
    );
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={editWorkout ? 'Edit Workout' : 'Log Workout'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Rest Timer */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Timer className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>Rest</span>
            <span className="font-mono text-sm tabular-nums">
              {Math.floor(restSecondsLeft / 60)}:
              {String(restSecondsLeft % 60).padStart(2, '0')}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {[60, 90, 120].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => startRest(sec)}
                className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-mono font-semibold hover:border-indigo-500 transition-colors"
              >
                {sec}s
              </button>
            ))}
            {restSecondsLeft > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setRestRunning((r) => !r)}
                  aria-label={restRunning ? 'Pause rest timer' : 'Resume rest timer'}
                  className="rounded-lg bg-indigo-600 p-1.5 text-white"
                >
                  {restRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRestRunning(false);
                    setRestSecondsLeft(0);
                  }}
                  aria-label="Reset rest timer"
                  className="rounded-lg bg-slate-200 dark:bg-slate-700 p-1.5"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="space-y-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Workout title (e.g., Push Day)"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="wrk-date" className="mb-1 block text-xs font-medium text-slate-500">
                Date &amp; Time
              </label>
              <input
                id="wrk-date"
                type="datetime-local"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="wrk-duration" className="mb-1 block text-xs font-medium text-slate-500">
                Duration (min)
              </label>
              <input
                id="wrk-duration"
                type="number"
                min="1"
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-xs tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Exercise Blocks */}
        <div className="space-y-3">
          {blocks.map((block) => {
            const ex = exerciseMap.get(block.exerciseId);
            const lastSets = getLastSessionSets(
              block.exerciseId,
              snapshot.workouts,
              snapshot.workoutSets,
              editWorkout?.id
            );

            return (
              <div
                key={block.exerciseId}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    {ex && (
                      <WorkoutImage
                        muscleGroup={ex.muscleGroup}
                        exercise={ex}
                        alt={ex.name}
                        size="sm"
                        className="h-11 w-14 rounded-xl"
                      />
                    )}
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {ex?.name ?? 'Exercise'}
                      </h3>
                      <span className="text-xs text-slate-400">{ex?.muscleGroup}</span>
                    </div>
                  </div>
                  {lastSets.length > 0 && (
                    <div className="text-right text-xs text-slate-500 dark:text-slate-400 shrink-0">
                      <div>Last session</div>
                      <div className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                        {lastSets.map((ls) => `${ls.weight}×${ls.reps}`).join(', ')}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="grid grid-cols-12 gap-1.5 px-1 text-[11px] font-medium text-slate-400">
                    <span className="col-span-2">Set</span>
                    <span className="col-span-4">Weight ({unit})</span>
                    <span className="col-span-4">Reps</span>
                    <span className="col-span-2 text-right">PR</span>
                  </div>

                  {block.sets.map((s, idx) => {
                    const weightNum = Number.parseFloat(s.weight) || 0;
                    const repsNum = Number.parseInt(s.reps, 10) || 0;
                    const isPR = detectPersonalRecord(
                      block.exerciseId,
                      weightNum,
                      repsNum,
                      snapshot.workoutSets,
                      editWorkout?.id
                    );

                    return (
                      <div key={s.id} className="grid grid-cols-12 items-center gap-1.5">
                        <span className="col-span-2 pl-1 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                          {idx + 1}
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          min="0"
                          aria-label={`Set ${idx + 1} weight`}
                          value={s.weight}
                          onChange={(e) =>
                            updateSetField(block.exerciseId, s.id, 'weight', e.target.value)
                          }
                          placeholder="0"
                          className="col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 font-mono text-sm font-semibold tabular-nums"
                        />
                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          aria-label={`Set ${idx + 1} reps`}
                          value={s.reps}
                          onChange={(e) =>
                            updateSetField(block.exerciseId, s.id, 'reps', e.target.value)
                          }
                          placeholder="0"
                          className="col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 font-mono text-sm font-semibold tabular-nums"
                        />
                        <div className="col-span-2 flex items-center justify-end gap-1">
                          {isPR && (
                            <span
                              title="Personal Record"
                              className="inline-flex items-center text-amber-600 dark:text-amber-400"
                            >
                              <Trophy className="h-3.5 w-3.5" />
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => removeSet(block.exerciseId, s.id)}
                            aria-label="Remove set"
                            className="p-1.5 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => addSet(block.exerciseId, true)}
                    className="inline-flex flex-1 min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 py-1.5 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Previous Set
                  </button>
                  <button
                    type="button"
                    onClick={() => addSet(block.exerciseId, false)}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Empty
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Exercise Picker */}
        {pickerOpen ? (
          <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-slate-50 dark:bg-slate-800/50 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Select Exercise</span>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                Cancel
              </button>
            </div>

            <input
              type="text"
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              placeholder="Search exercises..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
            />

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {(['All', ...MUSCLE_GROUPS] as const).map((group) => (
                <button
                  key={group}
                  type="button"
                  onClick={() => setPickerGroup(group)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    pickerGroup === group
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {group}
                </button>
              ))}
            </div>

            <div className="max-h-48 space-y-1.5 overflow-y-auto">
              {filteredPickerExercises.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => addExerciseBlock(ex.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900 p-1.5 pr-3 text-left text-xs hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <WorkoutImage
                      muscleGroup={ex.muscleGroup}
                      exercise={ex}
                      alt={ex.name}
                      size="xs"
                      className="h-8 w-10 rounded-md"
                    />
                    <span className="font-semibold truncate">{ex.name}</span>
                  </div>
                  <span className="text-slate-400 shrink-0">{ex.muscleGroup}</span>
                </button>
              ))}
            </div>

            <div className="border-t border-slate-200 dark:border-slate-700 pt-2.5 space-y-1.5">
              <div className="text-xs font-medium text-slate-500">Or create custom exercise</div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={customExName}
                  onChange={(e) => setCustomExName(e.target.value)}
                  placeholder="Exercise name"
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                />
                <select
                  value={customExGroup}
                  onChange={(e) => setCustomExGroup(e.target.value as MuscleGroup)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                >
                  {MUSCLE_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handleCreateCustomExercise()}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-indigo-400 py-2.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Add Exercise
            </button>
            {blocks.length > 0 && !editWorkout && (
              <button
                type="button"
                onClick={() => void handleSaveAsTemplate()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Save className="h-4 w-4" />
                Save Template
              </button>
            )}
          </div>
        )}

        <div>
          <label htmlFor="wrk-note" className="mb-1 block text-xs font-medium text-slate-500">
            Session Note (optional)
          </label>
          <input
            id="wrk-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="How did the session feel?"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums px-1">
          <span>{builtSets.length} sets logged</span>
          <span>
            Volume: {totalVolume.toLocaleString()} {unit}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {editWorkout && (
            <button
              type="button"
              onClick={async () => {
                await onDeleteWorkout(editWorkout);
                onClose();
              }}
              aria-label="Delete workout"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/60 px-4 text-sm font-semibold text-rose-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button
            type="submit"
            className="flex-1 min-h-[44px] rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
          >
            {editWorkout ? 'Update Workout' : 'Save Workout'}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}

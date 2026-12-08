import { Camera, RotateCcw, Trophy } from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BottomSheet } from '../../components/BottomSheet';
import { WorkoutImage } from '../../components/WorkoutImage';
import type { Exercise, TrackerSnapshot } from '../../types/models';
import { getExerciseStats } from '../../utils/gym';
import { compressImageFile, getExerciseMeta } from '../../utils/workoutMedia';

interface ExerciseProgressModalProps {
  exercise: Exercise | null;
  snapshot: TrackerSnapshot;
  onSaveExercise?: (exercise: Exercise) => Promise<void>;
  onNotify?: (message: string) => void;
  onClose: () => void;
}

export function ExerciseProgressModal({
  exercise,
  snapshot,
  onSaveExercise,
  onNotify,
  onClose,
}: ExerciseProgressModalProps) {
  const [metric, setMetric] = useState<'best1RM' | 'totalVolume'>('best1RM');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => {
    if (!exercise) return null;
    return getExerciseStats(exercise.id, snapshot.workouts, snapshot.workoutSets);
  }, [exercise, snapshot.workouts, snapshot.workoutSets]);

  const meta = useMemo(() => (exercise ? getExerciseMeta(exercise) : null), [exercise]);
  const unit = snapshot.settings.weightUnit;

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !exercise || !onSaveExercise) return;
    setUploading(true);
    try {
      const dataUrl = await compressImageFile(file, 720, 0.82);
      await onSaveExercise({ ...exercise, imageUrl: dataUrl });
      onNotify?.(`Updated photo for ${exercise.name}`);
    } catch {
      onNotify?.('Could not load that image');
    } finally {
      setUploading(false);
    }
  };

  const handleResetPhoto = async () => {
    if (!exercise || !onSaveExercise || !exercise.imageUrl) return;
    const { imageUrl: _removed, ...rest } = exercise;
    await onSaveExercise(rest);
    onNotify?.(`Reset photo for ${exercise.name}`);
  };

  return (
    <BottomSheet
      open={Boolean(exercise)}
      onClose={onClose}
      title={exercise ? `${exercise.name} — ${exercise.muscleGroup}` : 'Exercise Progress'}
    >
      {exercise && stats && meta && (
        <div className="space-y-4">
          {/* Editorial Exercise Visual Banner */}
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
            <WorkoutImage
              muscleGroup={exercise.muscleGroup}
              exercise={exercise}
              alt={exercise.name}
              size="banner"
              className="h-44 w-full"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent"
            />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
              <div className="min-w-0 text-white">
                <div className="text-xs font-medium text-white/80">
                  {exercise.muscleGroup} · {meta.equipment}
                </div>
                <div className="mt-0.5 text-base font-bold tracking-tight truncate">
                  {exercise.name}
                </div>
              </div>
              {onSaveExercise && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handlePhotoChange(e)}
                    className="hidden"
                  />
                  {exercise.imageUrl && (
                    <button
                      type="button"
                      onClick={() => void handleResetPhoto()}
                      aria-label="Reset default exercise photo"
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-black/55 backdrop-blur-xs px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-black/75 transition-colors"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-white/90 text-slate-900 px-3 py-1.5 text-xs font-semibold hover:bg-white transition-colors disabled:opacity-60"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    {uploading ? 'Saving...' : exercise.imageUrl ? 'Change Photo' : 'Add Photo'}
                  </button>
                </div>
              )}
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 px-0.5">
            <span className="font-semibold text-slate-900 dark:text-white">Form cue:</span>{' '}
            {meta.cue}
          </p>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500">Best Set</div>
              <div className="mt-1 font-mono text-sm font-bold tabular-nums">
                {stats.bestSet ? `${stats.bestSet.weight}${unit} × ${stats.bestSet.reps}` : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500">Est. 1RM</div>
              <div className="mt-1 font-mono text-sm font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                {stats.best1RM > 0 ? `${stats.best1RM} ${unit}` : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500">Total Vol</div>
              <div className="mt-1 font-mono text-sm font-bold tabular-nums">
                {stats.totalVolume > 0 ? `${stats.totalVolume.toLocaleString()} ${unit}` : '—'}
              </div>
            </div>
          </div>

          {stats.history.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center text-sm text-slate-500">
              No sets logged for this exercise yet. Log a workout to view progress trends.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {stats.sessionCount} logged sessions
                </span>
                <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                  <button
                    type="button"
                    onClick={() => setMetric('best1RM')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                      metric === 'best1RM'
                        ? 'bg-white dark:bg-slate-900 shadow-xs text-slate-900 dark:text-white'
                        : 'text-slate-500'
                    }`}
                  >
                    Est. 1RM
                  </button>
                  <button
                    type="button"
                    onClick={() => setMetric('totalVolume')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                      metric === 'totalVolume'
                        ? 'bg-white dark:bg-slate-900 shadow-xs text-slate-900 dark:text-white'
                        : 'text-slate-500'
                    }`}
                  >
                    Volume
                  </button>
                </div>
              </div>

              <div className="h-52 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={stats.history}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                    <XAxis dataKey="dateKey" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} width={36} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '10px',
                        fontSize: '12px',
                        border: '1px solid #cbd5e1',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey={metric}
                      stroke="#4f46e5"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {[...stats.history].reverse().map((pt) => (
                  <div
                    key={pt.workoutId}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold tabular-nums">{pt.dateKey}</span>
                      {pt.hadPR && (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                          <Trophy className="h-3 w-3" /> PR
                        </span>
                      )}
                    </div>
                    <div className="font-mono tabular-nums text-slate-500">
                      1RM{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {pt.best1RM}
                        {unit}
                      </strong>{' '}
                      · Vol {pt.totalVolume.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </BottomSheet>
  );
}

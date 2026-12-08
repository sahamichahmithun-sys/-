import {
  Briefcase,
  Check,
  CheckSquare,
  Clock,
  Flame,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Square,
  Timer,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { CategoryLabel } from '../../components/CategoryLabel';
import { EmptyState } from '../../components/EmptyState';
import type { Activity, Habit, HabitPeriod, Task, TrackerSnapshot } from '../../types/models';
import {
  createId,
  formatDuration,
  formatElapsedSeconds,
  formatTime,
  shiftDateKey,
  toLocalDateKey,
} from '../../utils/date';
import { computeHabitStats, computeOfficeWeeklyProgress } from '../../utils/math';
import { hexToRgba } from '../../utils/theme';
import type { EditTarget } from '../quick-add/QuickAddSheet';

interface TrackScreenProps {
  snapshot: TrackerSnapshot;
  onEdit: (target: EditTarget) => void;
  onSaveActivity: (activity: Activity) => Promise<void>;
  onToggleTask: (task: Task) => Promise<void>;
  onToggleSubtask: (task: Task, subtaskId: string) => Promise<void>;
  onSaveHabit: (habit: Habit) => Promise<void>;
  onDeleteHabit: (habit: Habit) => Promise<void>;
  onToggleHabitDay: (habit: Habit, dateKey: string) => Promise<void>;
  onStartQuickTimer: (categoryId: string, title: string) => Promise<void>;
  onStopTimer: () => Promise<void>;
  onOpenAdd: (kind: 'activity' | 'task') => void;
  onNotify: (message: string) => void;
}

const HABIT_COLORS = ['#4f46e5', '#0284c7', '#059669', '#d97706', '#dc2626', '#9333ea'];

const FOCUS_PRESETS = [
  { id: 'focus-25', label: '25m Focus', seconds: 25 * 60, isBreak: false, color: '#0284c7' },
  { id: 'deep-50', label: '50m Deep Work', seconds: 50 * 60, isBreak: false, color: '#4f46e5' },
  { id: 'short-5', label: '5m Break', seconds: 5 * 60, isBreak: true, color: '#059669' },
  { id: 'long-15', label: '15m Break', seconds: 15 * 60, isBreak: true, color: '#0d9488' },
] as const;

function playFocusChime(): void {
  try {
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 660;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Ignore audio context blocks
  }
}

export function TrackScreen({
  snapshot,
  onEdit,
  onSaveActivity,
  onToggleTask,
  onToggleSubtask,
  onSaveHabit,
  onDeleteHabit,
  onToggleHabitDay,
  onStartQuickTimer,
  onStopTimer,
  onOpenAdd,
  onNotify,
}: TrackScreenProps) {
  const [subTab, setSubTab] = useState<'activities' | 'focus' | 'tasks' | 'habits'>('activities');
  const [taskFilter, setTaskFilter] = useState<'today' | 'all' | 'done'>('today');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // New habit form
  const [habitName, setHabitName] = useState('');
  const [habitPeriod, setHabitPeriod] = useState<HabitPeriod>('daily');
  const [habitTarget, setHabitTarget] = useState('7');
  const [habitColor, setHabitColor] = useState(HABIT_COLORS[0]);

  // Pomodoro Focus Timer state
  const [focusPresetId, setFocusPresetId] = useState<string>('focus-25');
  const [focusTotalSec, setFocusTotalSec] = useState(25 * 60);
  const [focusRemainingSec, setFocusRemainingSec] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [focusTitle, setFocusTitle] = useState('Deep Focus Sprint');
  const [focusCategoryId, setFocusCategoryId] = useState('cat-act-office');
  const [completedSessions, setCompletedSessions] = useState(0);
  const prevRemainingRef = useRef(25 * 60);

  const todayKey = toLocalDateKey(new Date());
  const categoryMap = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c])),
    [snapshot.categories]
  );

  const activityCategories = useMemo(
    () => snapshot.categories.filter((c) => c.type === 'activity'),
    [snapshot.categories]
  );

  const activePreset =
    FOCUS_PRESETS.find((p) => p.id === focusPresetId) ?? FOCUS_PRESETS[0];

  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setFocusRemainingSec((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusRunning]);

  useEffect(() => {
    if (prevRemainingRef.current > 0 && focusRemainingSec === 0) {
      playFocusChime();
      setCompletedSessions((n) => n + 1);
      onNotify(
        activePreset.isBreak
          ? 'Break complete — ready for your next focus sprint!'
          : 'Focus session complete! Tap "Log to Timeline" to save it.'
      );
    }
    prevRemainingRef.current = focusRemainingSec;
  }, [focusRemainingSec, activePreset.isBreak, onNotify]);

  const selectFocusPreset = (preset: (typeof FOCUS_PRESETS)[number]) => {
    setFocusRunning(false);
    setFocusPresetId(preset.id);
    setFocusTotalSec(preset.seconds);
    setFocusRemainingSec(preset.seconds);
    prevRemainingRef.current = preset.seconds;
  };

  const handleLogFocusSession = async () => {
    const elapsedSec = focusTotalSec - focusRemainingSec;
    const mins = Math.max(1, Math.round((elapsedSec > 0 ? elapsedSec : focusTotalSec) / 60));
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - mins * 60000);

    await onSaveActivity({
      id: createId(),
      categoryId: focusCategoryId || activityCategories[0]?.id || '',
      title: focusTitle.trim() || activePreset.label,
      start: startDate.toISOString(),
      end: endDate.toISOString(),
      durationMin: mins,
      tags: ['Focus'],
      note: `Logged from ${activePreset.label} timer`,
    });

    setFocusRunning(false);
    setFocusRemainingSec(focusTotalSec);
    prevRemainingRef.current = focusTotalSec;
    onNotify(`Saved ${mins}m focus session to Today's timeline`);
  };

  const officeProgress = useMemo(
    () =>
      computeOfficeWeeklyProgress(
        snapshot.activities,
        snapshot.categories,
        todayKey,
        snapshot.settings.weekStart,
        snapshot.settings.officeWeeklyTargetHours
      ),
    [
      snapshot.activities,
      snapshot.categories,
      todayKey,
      snapshot.settings.weekStart,
      snapshot.settings.officeWeeklyTargetHours,
    ]
  );

  const filteredActivities = useMemo<Activity[]>(() => {
    return [...snapshot.activities]
      .filter((a) => categoryFilter === 'all' || a.categoryId === categoryFilter)
      .sort((a, b) => b.start.localeCompare(a.start));
  }, [snapshot.activities, categoryFilter]);

  const filteredTasks = useMemo<Task[]>(() => {
    const list = snapshot.tasks.filter((t) => {
      if (taskFilter === 'done') return t.status === 'done';
      if (taskFilter === 'today') {
        if (t.status !== 'todo') return false;
        if (!t.due) return true;
        return toLocalDateKey(t.due) <= todayKey;
      }
      return t.status === 'todo';
    });

    const priorityWeight: Record<Task['priority'], number> = { high: 0, med: 1, low: 2 };
    return [...list].sort((a, b) => priorityWeight[a.priority] - priorityWeight[b.priority]);
  }, [snapshot.tasks, taskFilter, todayKey]);

  const officeCategory = activityCategories.find(
    (c) => c.id === 'cat-act-office' || c.name.toLowerCase().includes('office')
  );

  const heatmapDays = useMemo(
    () => Array.from({ length: 84 }, (_, idx) => shiftDateKey(todayKey, idx - 83)),
    [todayKey]
  );

  const last7Days = useMemo(
    () => Array.from({ length: 7 }, (_, idx) => shiftDateKey(todayKey, idx - 6)),
    [todayKey]
  );

  const handleAddHabit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = habitName.trim();
    if (!clean) return;
    await onSaveHabit({
      id: createId(),
      name: clean,
      period: habitPeriod,
      targetPerPeriod: Math.max(
        1,
        Number.parseInt(habitTarget, 10) || (habitPeriod === 'daily' ? 7 : 4)
      ),
      color: habitColor,
      createdAt: new Date().toISOString(),
      log: [],
    });
    setHabitName('');
  };

  // Focus ring math
  const focusProgress =
    focusTotalSec > 0 ? ((focusTotalSec - focusRemainingSec) / focusTotalSec) * 100 : 0;
  const ringRadius = 92;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (focusProgress / 100) * ringCircumference;

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="inline-flex w-full sm:w-auto rounded-xl bg-sky-100/70 dark:bg-slate-800 p-1 overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'activities', label: 'Activities & Office' },
            { id: 'focus', label: 'Focus Timer' },
            {
              id: 'tasks',
              label: `Tasks (${snapshot.tasks.filter((t) => t.status === 'todo').length})`,
            },
            { id: 'habits', label: `Habits (${snapshot.habits.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`flex-1 sm:flex-none rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === tab.id
                ? 'bg-white dark:bg-slate-900 shadow-xs text-sky-700 dark:text-sky-300'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ACTIVITIES & OFFICE MODE */}
      {subTab === 'activities' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Office Mode Card */}
          <section className="lg:col-span-4 rounded-2xl border border-indigo-200/80 dark:border-indigo-900/60 bg-gradient-to-br from-white via-white to-indigo-50/70 dark:from-slate-900 dark:to-indigo-950/30 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white">
                  <Briefcase className="h-4 w-4" />
                </span>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Office / Work Mode
                </h2>
              </div>
              <span className="font-mono text-xs font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                {officeProgress.loggedHours}h / {officeProgress.targetHours}h
              </span>
            </div>

            <div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-indigo-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-sky-500 transition-all"
                  style={{ width: `${officeProgress.percentage}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                <span className="font-mono tabular-nums">
                  {officeProgress.startKey} → {officeProgress.endKey}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {officeProgress.percentage}%
                </span>
              </div>
            </div>

            {officeProgress.projectBreakdown.length > 0 && (
              <div className="border-t border-indigo-100 dark:border-slate-800 pt-3 space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Hours by Project Tag
                </div>
                {officeProgress.projectBreakdown.map((item) => (
                  <div key={item.tag} className="flex items-center justify-between text-xs">
                    <span className="text-slate-700 dark:text-slate-200 font-medium truncate">
                      {item.tag}
                    </span>
                    <span className="font-mono font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
                      {item.hours}h
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-1">
              {snapshot.activeTimer ? (
                <button
                  type="button"
                  onClick={() => void onStopTimer()}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 transition-colors"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop Running Timer
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    void onStartQuickTimer(
                      officeCategory?.id ?? activityCategories[0]?.id ?? '',
                      'Office Work'
                    )
                  }
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Start Work Timer
                </button>
              )}
            </div>
          </section>

          {/* Activity Log Feed */}
          <section className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                    categoryFilter === 'all'
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  All
                </button>
                {activityCategories.map((cat) => {
                  const active = categoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                        active
                          ? 'border-transparent text-white'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                      style={active ? { backgroundColor: cat.color } : undefined}
                    >
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: active ? '#ffffff' : cat.color }}
                      />
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onOpenAdd('activity')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 transition-colors whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Log Activity
              </button>
            </div>

            {filteredActivities.length === 0 ? (
              <EmptyState
                icon={<Clock className="h-5 w-5 text-sky-600" />}
                title="No activities logged yet"
                description="Track work, study, gym, sleep, commute, or free time with a live timer or manual log."
                action={
                  <button
                    type="button"
                    onClick={() => onOpenAdd('activity')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    <Plus className="h-4 w-4" />
                    Log Activity
                  </button>
                }
              />
            ) : (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                {filteredActivities.map((act) => {
                  const cat = categoryMap.get(act.categoryId);
                  const col = cat?.color ?? '#0284c7';
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => onEdit({ kind: 'activity', item: act })}
                      className="w-full text-left px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <div className="flex items-start gap-3.5">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: hexToRgba(col, 0.14), color: col }}
                        >
                          <Clock className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                              {act.title}
                            </div>
                            <span
                              className="font-mono text-sm font-bold tabular-nums shrink-0"
                              style={{ color: col }}
                            >
                              {formatDuration(act.durationMin)}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <CategoryLabel category={cat} fallbackLabel="Activity" />
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {toLocalDateKey(act.start)} · {formatTime(act.start)}
                            </span>
                            {act.mood !== undefined && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Mood {act.mood}/5</span>
                              </>
                            )}
                            {act.energy !== undefined && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Energy {act.energy}/5</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* NEW: POMODORO / DEEP FOCUS TIMER */}
      {subTab === 'focus' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 rounded-2xl border border-sky-200/80 dark:border-sky-900/50 bg-gradient-to-br from-white via-white to-sky-50/70 dark:from-slate-900 dark:to-sky-950/30 p-6 flex flex-col items-center text-center space-y-5">
            <div className="flex flex-wrap justify-center gap-1.5">
              {FOCUS_PRESETS.map((preset) => {
                const active = focusPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => selectFocusPreset(preset)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors ${
                      active
                        ? 'border-transparent text-white shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                    style={active ? { backgroundColor: preset.color } : undefined}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Large SVG Countdown Ring */}
            <div className="relative flex h-56 w-56 items-center justify-center">
              <svg width="224" height="224" className="-rotate-90" aria-hidden="true">
                <circle
                  cx="112"
                  cy="112"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="12"
                  className="text-slate-200/80 dark:text-slate-800"
                />
                <circle
                  cx="112"
                  cy="112"
                  r={ringRadius}
                  fill="none"
                  stroke={activePreset.color}
                  strokeWidth="12"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  strokeLinecap="round"
                  className="transition-[stroke-dashoffset] duration-300 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {activePreset.isBreak ? 'Break Time' : 'Focus Time'}
                </span>
                <span className="mt-1 font-mono text-4xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatElapsedSeconds(focusRemainingSec)}
                </span>
                <span className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
                  {completedSessions} sessions today
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 w-full max-w-sm">
              <button
                type="button"
                onClick={() => setFocusRunning((r) => !r)}
                className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-colors"
                style={{ backgroundColor: activePreset.color }}
              >
                {focusRunning ? (
                  <>
                    <Pause className="h-4 w-4" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    {focusRemainingSec < focusTotalSec ? 'Resume' : 'Start Focus'}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setFocusRunning(false);
                  setFocusRemainingSec(focusTotalSec);
                  prevRemainingRef.current = focusTotalSec;
                }}
                aria-label="Reset focus timer"
                className="flex min-h-[46px] min-w-[46px] items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </section>

          <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-100 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400">
                <Timer className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Auto-Log Focus Session
                </h3>
                <p className="text-xs text-slate-500">
                  Save completed focus sprints directly to your timeline.
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="focus-title"
                className="mb-1 block text-xs font-medium text-slate-500"
              >
                Session Title
              </label>
              <input
                id="focus-title"
                type="text"
                value={focusTitle}
                onChange={(e) => setFocusTitle(e.target.value)}
                placeholder="e.g., Write report, Study algorithms"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="focus-cat"
                className="mb-1 block text-xs font-medium text-slate-500"
              >
                Activity Category
              </label>
              <select
                id="focus-cat"
                value={focusCategoryId}
                onChange={(e) => setFocusCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm"
              >
                {activityCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => void handleLogFocusSession()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              <Check className="h-4 w-4" />
              Finish &amp; Log to Timeline
            </button>
          </section>
        </div>
      )}

      {/* TASKS TAB */}
      {subTab === 'tasks' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
              {(
                [
                  { id: 'today', label: 'Today & Open' },
                  { id: 'all', label: 'All To-Do' },
                  { id: 'done', label: 'Completed' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTaskFilter(f.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    taskFilter === f.id
                      ? 'bg-white dark:bg-slate-900 shadow-xs text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onOpenAdd('task')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              New Task
            </button>
          </div>

          {filteredTasks.length === 0 ? (
            <EmptyState
              icon={<CheckSquare className="h-5 w-5 text-amber-600" />}
              title="No tasks in this view"
              description="Create daily or recurring tasks with priorities, due dates, and subtasks."
              action={
                <button
                  type="button"
                  onClick={() => onOpenAdd('task')}
                  className="rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Add Task
                </button>
              }
            />
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {filteredTasks.map((task) => {
                const cat = categoryMap.get(task.categoryId);
                const priorityLabel =
                  task.priority === 'high'
                    ? 'High priority'
                    : task.priority === 'med'
                      ? 'Medium'
                      : 'Low';
                const priorityTextColor =
                  task.priority === 'high'
                    ? 'text-rose-600 dark:text-rose-400 font-semibold'
                    : task.priority === 'med'
                      ? 'text-amber-600 dark:text-amber-400 font-medium'
                      : 'text-slate-500';

                return (
                  <div key={task.id} className="px-4 py-3.5">
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => void onToggleTask(task)}
                        aria-label={`Toggle ${task.title}`}
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          task.status === 'done'
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600 hover:border-indigo-500'
                        }`}
                      >
                        {task.status === 'done' && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onEdit({ kind: 'task', item: task })}
                          className="w-full text-left"
                        >
                          <div
                            className={`text-sm font-semibold ${
                              task.status === 'done'
                                ? 'line-through text-slate-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {task.title}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <CategoryLabel category={cat} fallbackLabel="Task" />
                            <span aria-hidden="true">·</span>
                            <span className={priorityTextColor}>{priorityLabel}</span>
                            {task.due && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  Due {toLocalDateKey(task.due)}
                                </span>
                              </>
                            )}
                            {task.recurrence && task.recurrence !== 'none' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 capitalize text-indigo-600 dark:text-indigo-400">
                                  <Repeat className="h-3 w-3" /> {task.recurrence}
                                </span>
                              </>
                            )}
                          </div>
                        </button>

                        {task.subtasks.length > 0 && (
                          <div className="mt-2.5 space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-2">
                            {task.subtasks.map((st) => (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => void onToggleSubtask(task, st.id)}
                                className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                              >
                                <span
                                  className={`flex h-4 w-4 items-center justify-center rounded border ${
                                    st.done
                                      ? 'border-emerald-600 bg-emerald-600 text-white'
                                      : 'border-slate-300 dark:border-slate-600'
                                  }`}
                                >
                                  {st.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                                </span>
                                <span className={st.done ? 'line-through text-slate-400' : ''}>
                                  {st.title}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* HABITS TAB */}
      {subTab === 'habits' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Create Habit Form */}
          <form
            onSubmit={handleAddHabit}
            className="lg:col-span-4 rounded-2xl border border-teal-200/70 dark:border-teal-900/50 bg-gradient-to-br from-white to-teal-50/40 dark:from-slate-900 dark:to-teal-950/20 p-5 space-y-4"
          >
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Add Recurring Habit
            </h2>

            <div>
              <label htmlFor="habit-name" className="mb-1 block text-xs font-medium text-slate-500">
                Habit Name
              </label>
              <input
                id="habit-name"
                type="text"
                required
                value={habitName}
                onChange={(e) => setHabitName(e.target.value)}
                placeholder="e.g., Read 20 min, Drink 3L water"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="habit-period"
                  className="mb-1 block text-xs font-medium text-slate-500"
                >
                  Cadence
                </label>
                <select
                  id="habit-period"
                  value={habitPeriod}
                  onChange={(e) => {
                    const p = e.target.value as HabitPeriod;
                    setHabitPeriod(p);
                    setHabitTarget(p === 'daily' ? '7' : '4');
                  }}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly target</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="habit-target"
                  className="mb-1 block text-xs font-medium text-slate-500"
                >
                  Days / Week
                </label>
                <input
                  id="habit-target"
                  type="number"
                  min="1"
                  max="7"
                  value={habitTarget}
                  onChange={(e) => setHabitTarget(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-500">Accent Color</span>
              <div className="flex gap-2">
                {HABIT_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    aria-label={`Select color ${col}`}
                    onClick={() => setHabitColor(col)}
                    className={`h-7 w-7 rounded-lg transition-transform ${
                      habitColor === col
                        ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-105'
                        : ''
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Create Habit
            </button>
          </form>

          {/* Habits List + 12-Week Calendar Heatmaps */}
          <div className="lg:col-span-8 space-y-4">
            {snapshot.habits.length === 0 ? (
              <EmptyState
                icon={<Flame className="h-5 w-5 text-amber-500" />}
                title="No habits tracked yet"
                description="Track daily or weekly habits like reading, hydration, or sleep consistency with streaks and heatmaps."
              />
            ) : (
              snapshot.habits.map((habit) => {
                const stats = computeHabitStats(habit, todayKey, snapshot.settings.weekStart);
                const logSet = new Set(habit.log);

                return (
                  <div
                    key={habit.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className="h-3 w-3 rounded-full shrink-0"
                            style={{ backgroundColor: habit.color }}
                          />
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            {habit.name}
                          </h3>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">
                            {stats.completedThisWeek}/{habit.targetPerPeriod} this week
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-amber-600 dark:text-amber-400 font-semibold">
                            <Flame className="h-3.5 w-3.5" /> {stats.currentStreak}d streak
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">Best {stats.bestStreak}d</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void onToggleHabitDay(habit, todayKey)}
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                            stats.completedToday
                              ? 'text-white'
                              : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                          style={
                            stats.completedToday ? { backgroundColor: habit.color } : undefined
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                          {stats.completedToday ? 'Done Today' : 'Check In'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteHabit(habit)}
                          aria-label={`Delete ${habit.name}`}
                          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Interactive Last 7 Days Row */}
                    <div className="grid grid-cols-7 gap-1.5">
                      {last7Days.map((dayKey) => {
                        const checked = logSet.has(dayKey);
                        const dayLabel = dayKey.slice(8);
                        return (
                          <button
                            key={dayKey}
                            type="button"
                            onClick={() => void onToggleHabitDay(habit, dayKey)}
                            aria-label={`Toggle ${habit.name} on ${dayKey}`}
                            className={`flex min-h-[40px] flex-col items-center justify-center rounded-lg border text-xs font-mono tabular-nums transition-colors ${
                              checked
                                ? 'border-transparent text-white font-semibold'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-500'
                            }`}
                            style={checked ? { backgroundColor: habit.color } : undefined}
                          >
                            {dayLabel}
                          </button>
                        );
                      })}
                    </div>

                    {/* 12-Week Calendar Heatmap */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
                        <span>12-week consistency</span>
                        <span className="font-mono tabular-nums">
                          {habit.log.length} total days
                        </span>
                      </div>
                      <div className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1">
                        {heatmapDays.map((dKey) => {
                          const done = logSet.has(dKey);
                          return (
                            <button
                              key={dKey}
                              type="button"
                              title={`${dKey}: ${done ? 'Completed' : 'Not logged'}`}
                              onClick={() => void onToggleHabitDay(habit, dKey)}
                              className="h-3.5 w-3.5 rounded-[3px] transition-opacity hover:opacity-80"
                              style={{
                                backgroundColor: done ? habit.color : undefined,
                              }}
                            >
                              {!done && (
                                <span className="block h-full w-full rounded-[3px] bg-slate-100 dark:bg-slate-800" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

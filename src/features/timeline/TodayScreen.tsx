import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  Dumbbell,
  Flame,
  Link2,
  Minus,
  Plus,
  Sparkles,
  Trophy,
  Wallet,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CategoryLabel } from '../../components/CategoryLabel';
import { EmptyState } from '../../components/EmptyState';
import { ProgressRing } from '../../components/ProgressRing';
import type {
  Activity,
  DailyCheckIn,
  Expense,
  Habit,
  QuickAddKind,
  Task,
  TrackerSnapshot,
  Workout,
} from '../../types/models';
import {
  formatDateHeading,
  formatDayStripItem,
  formatDuration,
  formatTime,
  shiftDateKey,
  toLocalDateKey,
} from '../../utils/date';
import { computeWorkoutVolume } from '../../utils/gym';
import {
  computeDailySummary,
  computeHabitStats,
  computeOfficeWeeklyProgress,
  computeUntrackedGaps,
  formatMoney,
} from '../../utils/math';
import { getAccentPalette, hexToRgba } from '../../utils/theme';
import type { EditTarget } from '../quick-add/QuickAddSheet';

interface TodayScreenProps {
  snapshot: TrackerSnapshot;
  onEdit: (target: EditTarget) => void;
  onEditWorkout: (workout: Workout) => void;
  onToggleTask: (task: Task) => Promise<void>;
  onToggleHabitDay: (habit: Habit, dateKey: string) => Promise<void>;
  onSaveDailyCheckIn: (checkIn: DailyCheckIn) => Promise<void>;
  onQuickAdd: (kind: QuickAddKind) => void;
  onLoadDemoWeek: () => Promise<void>;
}

type TimelineEntry =
  | { sortMs: number; kind: 'activity'; item: Activity; linkedExpenses: Expense[] }
  | { sortMs: number; kind: 'expense'; item: Expense; linkedTask?: Task }
  | { sortMs: number; kind: 'task'; item: Task; linkedExpenses: Expense[] }
  | { sortMs: number; kind: 'workout'; item: Workout; setCount: number; volume: number; prCount: number }
  | { sortMs: number; kind: 'gap'; start: string; end: string; durationMin: number };

const MOOD_OPTIONS = [
  { value: 1, label: 'Rough', activeBg: 'bg-rose-600 text-white border-rose-600', dot: '#e11d48' },
  { value: 2, label: 'Low', activeBg: 'bg-orange-500 text-white border-orange-500', dot: '#f97316' },
  { value: 3, label: 'Okay', activeBg: 'bg-amber-500 text-white border-amber-500', dot: '#f59e0b' },
  { value: 4, label: 'Good', activeBg: 'bg-sky-600 text-white border-sky-600', dot: '#0284c7' },
  { value: 5, label: 'Great', activeBg: 'bg-emerald-600 text-white border-emerald-600', dot: '#059669' },
] as const;

export function TodayScreen({
  snapshot,
  onEdit,
  onEditWorkout,
  onToggleTask,
  onToggleHabitDay,
  onSaveDailyCheckIn,
  onQuickAdd,
  onLoadDemoWeek,
}: TodayScreenProps) {
  const [dateKey, setDateKey] = useState(() => toLocalDateKey(new Date()));
  const todayKey = toLocalDateKey(new Date());
  const palette = getAccentPalette(snapshot.settings.accentTheme);

  const defaultWaterGoal = snapshot.settings.dailyWaterGoal ?? 8;
  const currentCheckIn = useMemo(
    () => snapshot.dailyCheckIns.find((c) => c.dateKey === dateKey),
    [snapshot.dailyCheckIns, dateKey]
  );

  const [journalDraft, setJournalDraft] = useState('');
  const [gratitudeDraft, setGratitudeDraft] = useState('');
  const [journalDirty, setJournalDirty] = useState(false);

  useEffect(() => {
    setJournalDraft(currentCheckIn?.journalNote ?? '');
    setGratitudeDraft(currentCheckIn?.gratitude ?? '');
    setJournalDirty(false);
  }, [dateKey, currentCheckIn?.journalNote, currentCheckIn?.gratitude]);

  const categoryMap = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c])),
    [snapshot.categories]
  );
  const accountMap = useMemo(
    () => new Map(snapshot.accounts.map((a) => [a.id, a])),
    [snapshot.accounts]
  );
  const taskMap = useMemo(() => new Map(snapshot.tasks.map((t) => [t.id, t])), [snapshot.tasks]);

  const dateStrip = useMemo(
    () => [-3, -2, -1, 0, 1, 2, 3].map((delta) => shiftDateKey(dateKey, delta)),
    [dateKey]
  );

  const summary = useMemo(
    () =>
      computeDailySummary(
        dateKey,
        snapshot.activities,
        snapshot.expenses,
        snapshot.tasks,
        snapshot.categories,
        snapshot.workouts
      ),
    [
      dateKey,
      snapshot.activities,
      snapshot.expenses,
      snapshot.tasks,
      snapshot.categories,
      snapshot.workouts,
    ]
  );

  const officeProgress = useMemo(
    () =>
      computeOfficeWeeklyProgress(
        snapshot.activities,
        snapshot.categories,
        dateKey,
        snapshot.settings.weekStart,
        snapshot.settings.officeWeeklyTargetHours
      ),
    [
      snapshot.activities,
      snapshot.categories,
      dateKey,
      snapshot.settings.weekStart,
      snapshot.settings.officeWeeklyTargetHours,
    ]
  );

  const dueOrOverdueTasks = useMemo(() => {
    if (dateKey !== todayKey) return [];
    return snapshot.tasks.filter((t) => {
      if (t.status !== 'todo' || !t.due) return false;
      return toLocalDateKey(t.due) <= todayKey;
    });
  }, [dateKey, todayKey, snapshot.tasks]);

  const timelineEntries = useMemo<TimelineEntry[]>(() => {
    const dayActivities = snapshot.activities.filter((a) => toLocalDateKey(a.start) === dateKey);
    const dayExpenses = snapshot.expenses.filter((e) => toLocalDateKey(e.date) === dateKey);
    const dayWorkouts = snapshot.workouts.filter((w) => toLocalDateKey(w.date) === dateKey);
    const dayTasksDone = snapshot.tasks.filter(
      (t) => t.status === 'done' && t.completedAt && toLocalDateKey(t.completedAt) === dateKey
    );

    const activityIdsToday = new Set(dayActivities.map((a) => a.id));
    const taskIdsDoneToday = new Set(dayTasksDone.map((t) => t.id));

    const expensesByActivity = new Map<string, Expense[]>();
    const expensesByTask = new Map<string, Expense[]>();
    const standaloneExpenses: Expense[] = [];

    for (const exp of dayExpenses) {
      if (exp.linkedActivityId && activityIdsToday.has(exp.linkedActivityId)) {
        const list = expensesByActivity.get(exp.linkedActivityId) ?? [];
        list.push(exp);
        expensesByActivity.set(exp.linkedActivityId, list);
      } else if (exp.linkedTaskId && taskIdsDoneToday.has(exp.linkedTaskId)) {
        const list = expensesByTask.get(exp.linkedTaskId) ?? [];
        list.push(exp);
        expensesByTask.set(exp.linkedTaskId, list);
      } else {
        standaloneExpenses.push(exp);
      }
    }

    const entries: TimelineEntry[] = [];

    for (const act of dayActivities) {
      entries.push({
        sortMs: new Date(act.start).getTime(),
        kind: 'activity',
        item: act,
        linkedExpenses: expensesByActivity.get(act.id) ?? [],
      });
    }

    for (const w of dayWorkouts) {
      const sets = snapshot.workoutSets.filter((s) => s.workoutId === w.id);
      entries.push({
        sortMs: new Date(w.date).getTime(),
        kind: 'workout',
        item: w,
        setCount: sets.length,
        volume: computeWorkoutVolume(sets),
        prCount: sets.filter((s) => s.isPR).length,
      });
    }

    for (const exp of standaloneExpenses) {
      entries.push({
        sortMs: new Date(exp.date).getTime(),
        kind: 'expense',
        item: exp,
        linkedTask: exp.linkedTaskId ? taskMap.get(exp.linkedTaskId) : undefined,
      });
    }

    for (const task of dayTasksDone) {
      entries.push({
        sortMs: new Date(task.completedAt!).getTime(),
        kind: 'task',
        item: task,
        linkedExpenses: expensesByTask.get(task.id) ?? [],
      });
    }

    const gaps = computeUntrackedGaps(dayActivities, 30);
    for (const gap of gaps) {
      entries.push({
        sortMs: new Date(gap.start).getTime() + 1,
        kind: 'gap',
        start: gap.start,
        end: gap.end,
        durationMin: gap.durationMin,
      });
    }

    return entries.sort((a, b) => a.sortMs - b.sortMs);
  }, [
    dateKey,
    snapshot.activities,
    snapshot.expenses,
    snapshot.tasks,
    snapshot.workouts,
    snapshot.workoutSets,
    taskMap,
  ]);

  const upsertCheckIn = async (patch: Partial<DailyCheckIn>) => {
    const next: DailyCheckIn = {
      id: dateKey,
      dateKey,
      waterGlasses: currentCheckIn?.waterGlasses ?? 0,
      waterGoal: currentCheckIn?.waterGoal ?? defaultWaterGoal,
      mood: currentCheckIn?.mood,
      energy: currentCheckIn?.energy,
      journalNote: currentCheckIn?.journalNote,
      gratitude: currentCheckIn?.gratitude,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await onSaveDailyCheckIn(next);
  };

  const handleAdjustWater = async (delta: number) => {
    const nextCount = Math.max(0, Math.min(20, (currentCheckIn?.waterGlasses ?? 0) + delta));
    await upsertCheckIn({ waterGlasses: nextCount, waterGoal: defaultWaterGoal });
  };

  const handleSaveJournal = async () => {
    await upsertCheckIn({
      journalNote: journalDraft.trim() || undefined,
      gratitude: gratitudeDraft.trim() || undefined,
    });
    setJournalDirty(false);
  };

  const isWorkspaceCompletelyEmpty =
    snapshot.activities.length === 0 &&
    snapshot.expenses.length === 0 &&
    snapshot.workouts.length === 0 &&
    snapshot.tasks.length === 0;

  const sym = snapshot.settings.currencySymbol;
  const unit = snapshot.settings.weightUnit;
  const spendCap = snapshot.settings.dailySpendLimit ?? 0;
  const spendPct = spendCap > 0 ? Math.min(100, Math.round((summary.totalSpent / spendCap) * 100)) : 0;
  const spendStatus =
    spendCap <= 0
      ? null
      : summary.totalSpent > spendCap
        ? { text: 'Over daily cap', ring: '#e11d48', textClass: 'text-rose-600 dark:text-rose-400' }
        : summary.totalSpent >= spendCap * 0.8
          ? { text: 'Near cap', ring: '#d97706', textClass: 'text-amber-600 dark:text-amber-400' }
          : { text: `of ${formatMoney(spendCap, sym)} cap`, ring: '#059669', textClass: 'text-emerald-600 dark:text-emerald-400' };

  const trackedPct = Math.min(100, Math.round((summary.trackedMinutes / 480) * 100));
  const waterGlasses = currentCheckIn?.waterGlasses ?? 0;
  const waterGoal = currentCheckIn?.waterGoal ?? defaultWaterGoal;
  const waterPct = Math.min(100, Math.round((waterGlasses / Math.max(1, waterGoal)) * 100));
  const habitsDoneCount = snapshot.habits.filter((h) => h.log.includes(dateKey)).length;

  return (
    <div className="space-y-6">
      {/* Vibrant Overview Hero & Quick Launch Strip */}
      <section
        className={`rounded-2xl bg-gradient-to-br ${palette.banner} p-5 sm:p-6 text-white shadow-sm`}
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-white/80">
              <span className="font-mono tabular-nums">{dateKey}</span>
              {dateKey !== todayKey && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => setDateKey(todayKey)}
                    className="underline underline-offset-2 font-semibold text-white hover:text-white/90"
                  >
                    Jump to Today
                  </button>
                </>
              )}
            </div>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">
              {formatDateHeading(dateKey)}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-white/85">
              {formatDuration(summary.trackedMinutes)} tracked · {formatMoney(summary.totalSpent, sym)} spent ·{' '}
              {habitsDoneCount}/{snapshot.habits.length} habits
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { kind: 'expense', label: 'Expense', icon: Wallet },
                { kind: 'activity', label: 'Activity', icon: Clock },
                { kind: 'workout', label: 'Workout', icon: Dumbbell },
                { kind: 'task', label: 'Task', icon: CheckSquare },
              ] as const
            ).map((btn) => {
              const Icon = btn.icon;
              return (
                <button
                  key={btn.kind}
                  type="button"
                  onClick={() => onQuickAdd(btn.kind)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-xs border border-white/20 px-3 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <Icon className="h-3.5 w-3.5" />
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 7-Day Interactive Date Strip */}
        <div className="mt-5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDateKey((d) => shiftDateKey(d, -1))}
            aria-label="Previous day"
            className="flex min-h-[44px] min-w-[36px] items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="grid flex-1 grid-cols-7 gap-1.5">
            {dateStrip.map((k) => {
              const { weekday, dayNum } = formatDayStripItem(k);
              const selected = k === dateKey;
              const isToday = k === todayKey;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setDateKey(k)}
                  className={`flex min-h-[52px] flex-col items-center justify-center rounded-xl py-1.5 transition-all ${
                    selected
                      ? 'bg-white text-slate-900 shadow-sm'
                      : isToday
                        ? 'bg-white/20 text-white ring-1 ring-white/40 hover:bg-white/25'
                        : 'text-white/80 hover:bg-white/15 hover:text-white'
                  }`}
                >
                  <span className="text-[11px] font-medium opacity-80">{weekday}</span>
                  <span className="mt-0.5 font-mono text-sm font-bold tabular-nums">{dayNum}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setDateKey((d) => shiftDateKey(d, 1))}
            aria-label="Next day"
            className="flex min-h-[44px] min-w-[36px] items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* 4-Column Vibrant KPI Strip with Progress Rings */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-rose-200/70 dark:border-rose-900/50 bg-gradient-to-br from-white to-rose-50/60 dark:from-slate-900 dark:to-rose-950/25 p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-rose-700 dark:text-rose-300">Spent</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white truncate">
              {formatMoney(summary.totalSpent, sym)}
            </div>
            {spendStatus && (
              <div className={`mt-0.5 text-[11px] font-medium truncate ${spendStatus.textClass}`}>
                {spendStatus.text}
              </div>
            )}
          </div>
          {spendCap > 0 && (
            <ProgressRing
              value={spendPct}
              color={spendStatus?.ring ?? '#e11d48'}
              label={`${spendPct}%`}
            />
          )}
        </div>

        <div className="rounded-2xl border border-indigo-200/70 dark:border-indigo-900/50 bg-gradient-to-br from-white to-indigo-50/60 dark:from-slate-900 dark:to-indigo-950/25 p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              Tracked Time
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatDuration(summary.trackedMinutes)}
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Goal: 8h day
            </div>
          </div>
          <ProgressRing value={trackedPct} color="#4f46e5" label={`${trackedPct}%`} />
        </div>

        <div className="rounded-2xl border border-emerald-200/70 dark:border-emerald-900/50 bg-gradient-to-br from-white to-emerald-50/60 dark:from-slate-900 dark:to-emerald-950/25 p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              Tasks &amp; Gym
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {summary.tasksDone} done
            </div>
            <div className="mt-0.5 text-[11px] font-semibold">
              {summary.didWorkout ? (
                <span className="text-emerald-600 dark:text-emerald-400">Workout logged</span>
              ) : (
                <span className="text-slate-500 dark:text-slate-400">No workout yet</span>
              )}
            </div>
          </div>
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-xl shrink-0 ${
              summary.didWorkout
                ? 'bg-emerald-600 text-white'
                : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            <Dumbbell className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-sky-200/70 dark:border-sky-900/50 bg-gradient-to-br from-white to-sky-50/70 dark:from-slate-900 dark:to-sky-950/25 p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-sky-700 dark:text-sky-300">Hydration</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {waterGlasses}/{waterGoal}
            </div>
            <button
              type="button"
              onClick={() => void handleAdjustWater(1)}
              className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline"
            >
              <Plus className="h-3 w-3" /> Add glass
            </button>
          </div>
          <ProgressRing
            value={waterPct}
            color={waterGlasses >= waterGoal ? '#059669' : '#0284c7'}
            label={`${waterPct}%`}
          />
        </div>
      </div>

      {/* Main 2-Column Responsive Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Chronological Unified Feed */}
        <section className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Chronological Feed
            </h3>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {timelineEntries.filter((e) => e.kind !== 'gap').length} entries
            </span>
          </div>

          {timelineEntries.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />}
              title="Nothing logged for this day yet"
              description="Log an expense, start a live activity timer, record a gym workout, or add a task."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onQuickAdd('expense')}
                    className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${palette.cta}`}
                  >
                    Log First Entry
                  </button>
                  {isWorkspaceCompletelyEmpty && (
                    <button
                      type="button"
                      onClick={() => void onLoadDemoWeek()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/40 px-4 py-2.5 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950 transition-colors"
                    >
                      <Sparkles className="h-4 w-4" />
                      Load Sample Week
                    </button>
                  )}
                </div>
              }
            />
          ) : (
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden shadow-xs">
              {timelineEntries.map((entry, idx) => {
                if (entry.kind === 'gap') {
                  return (
                    <div
                      key={`gap-${entry.start}-${idx}`}
                      className="flex items-center gap-3 bg-slate-50/80 dark:bg-slate-950/40 px-4 py-2 text-xs text-slate-400"
                    >
                      <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                      <span className="font-mono tabular-nums whitespace-nowrap">
                        {formatDuration(entry.durationMin)} untracked · {formatTime(entry.start)} –{' '}
                        {formatTime(entry.end)}
                      </span>
                      <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                    </div>
                  );
                }

                if (entry.kind === 'workout') {
                  const w = entry.item;
                  return (
                    <button
                      key={`wrk-${w.id}`}
                      type="button"
                      onClick={() => onEditWorkout(w)}
                      className="w-full text-left px-4 py-3.5 hover:bg-rose-50/40 dark:hover:bg-rose-950/20 transition-colors"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400">
                          <Dumbbell className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                              {w.title}
                            </h4>
                            <span className="font-mono text-sm font-bold tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                              {formatDuration(w.durationMin)}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono tabular-nums">{formatTime(w.date)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-rose-600 dark:text-rose-400">
                              Gym Workout
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {entry.setCount} sets / {entry.volume.toLocaleString()} {unit}
                            </span>
                            {entry.prCount > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                                  <Trophy className="h-3 w-3" /> {entry.prCount} PR
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                }

                if (entry.kind === 'activity') {
                  const cat = categoryMap.get(entry.item.categoryId);
                  const accentColor = cat?.color ?? '#4f46e5';
                  return (
                    <div
                      key={`act-${entry.item.id}`}
                      className="px-4 py-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onEdit({ kind: 'activity', item: entry.item })}
                        className="w-full text-left"
                      >
                        <div className="flex items-start gap-3.5">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                            style={{
                              backgroundColor: hexToRgba(accentColor, 0.14),
                              color: accentColor,
                            }}
                          >
                            <Clock className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-3">
                              <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                                {entry.item.title}
                              </h4>
                              <span
                                className="font-mono text-sm font-bold tabular-nums shrink-0"
                                style={{ color: accentColor }}
                              >
                                {formatDuration(entry.item.durationMin)}
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-mono tabular-nums">
                                {formatTime(entry.item.start)} – {formatTime(entry.item.end)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <CategoryLabel category={cat} fallbackLabel="Activity" />
                              {entry.item.tags.length > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{entry.item.tags.join(', ')}</span>
                                </>
                              )}
                            </div>
                            {entry.item.note && (
                              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                                {entry.item.note}
                              </p>
                            )}
                          </div>
                        </div>
                      </button>

                      {entry.linkedExpenses.length > 0 && (
                        <div className="mt-2.5 ml-13 border-t border-slate-100 dark:border-slate-800 pt-2 space-y-1.5">
                          {entry.linkedExpenses.map((exp) => (
                            <button
                              key={exp.id}
                              type="button"
                              onClick={() => onEdit({ kind: 'expense', item: exp })}
                              className="flex w-full items-center justify-between text-xs hover:text-indigo-600 transition-colors"
                            >
                              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate">
                                <Link2 className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                                <span className="truncate">
                                  {exp.note ||
                                    categoryMap.get(exp.categoryId)?.name ||
                                    'Linked expense'}
                                </span>
                              </span>
                              <span className="font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                                -{formatMoney(exp.amount, sym)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }

                if (entry.kind === 'expense') {
                  const exp = entry.item;
                  const cat = categoryMap.get(exp.categoryId);
                  const acc = accountMap.get(exp.accountId);
                  const toAcc = exp.toAccountId ? accountMap.get(exp.toAccountId) : undefined;
                  const iconColor =
                    exp.type === 'income'
                      ? '#059669'
                      : exp.type === 'transfer'
                        ? '#0284c7'
                        : (cat?.color ?? '#e11d48');
                  const amountColor =
                    exp.type === 'income'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : exp.type === 'transfer'
                        ? 'text-sky-600 dark:text-sky-400'
                        : 'text-rose-600 dark:text-rose-400';

                  return (
                    <button
                      key={`exp-${exp.id}`}
                      type="button"
                      onClick={() => onEdit({ kind: 'expense', item: exp })}
                      className="w-full text-left px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <div className="flex items-start gap-3.5">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                          style={{
                            backgroundColor: hexToRgba(iconColor, 0.14),
                            color: iconColor,
                          }}
                        >
                          <Wallet className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                              {exp.note || cat?.name || exp.type}
                            </h4>
                            <span
                              className={`font-mono text-sm font-bold tabular-nums shrink-0 ${amountColor}`}
                            >
                              {exp.type === 'income' ? '+' : exp.type === 'expense' ? '-' : ''}
                              {formatMoney(exp.amount, sym)}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono tabular-nums">{formatTime(exp.date)}</span>
                            <span aria-hidden="true">·</span>
                            <CategoryLabel category={cat} fallbackLabel={exp.type} />
                            <span aria-hidden="true">·</span>
                            <span>
                              {acc?.name}
                              {toAcc ? ` → ${toAcc.name}` : ''}
                            </span>
                          </div>
                          {entry.linkedTask && (
                            <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                              <Link2 className="h-3 w-3" />
                              Linked task: {entry.linkedTask.title}
                            </p>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                }

                // Completed Task
                const task = entry.item;
                const cat = categoryMap.get(task.categoryId);
                return (
                  <button
                    key={`tsk-${task.id}`}
                    type="button"
                    onClick={() => onEdit({ kind: 'task', item: task })}
                    className="w-full text-left px-4 py-3.5 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 transition-colors"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                          {task.title}
                        </h4>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">
                            {task.completedAt ? formatTime(task.completedAt) : ''}
                          </span>
                          <span aria-hidden="true">·</span>
                          <CategoryLabel category={cat} fallbackLabel="Task" />
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            Completed
                          </span>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Hydration/Mood Journal, Due Tasks, Daily Habits & Office Pace */}
        <aside className="lg:col-span-4 space-y-5">
          {/* NEW: Daily Check-In (Hydration + Mood + Reflection Journal) */}
          <section className="rounded-2xl border border-sky-200/80 dark:border-sky-900/60 bg-white dark:bg-slate-900 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-100 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400">
                  <Droplets className="h-4 w-4" />
                </span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Daily Check-In
                </h3>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-sky-600 dark:text-sky-400">
                {waterGlasses}/{waterGoal} glasses
              </span>
            </div>

            {/* Interactive Water Bars */}
            <div className="space-y-2">
              <div className="flex items-center gap-1">
                {Array.from({ length: waterGoal }, (_, i) => {
                  const filled = i < waterGlasses;
                  return (
                    <button
                      key={i}
                      type="button"
                      aria-label={`Set water intake to ${i + 1} glasses`}
                      onClick={() =>
                        void upsertCheckIn({
                          waterGlasses: i + 1 === waterGlasses ? i : i + 1,
                          waterGoal,
                        })
                      }
                      className={`h-7 flex-1 rounded-md transition-all ${
                        filled
                          ? waterGlasses >= waterGoal
                            ? 'bg-emerald-500 hover:bg-emerald-600'
                            : 'bg-sky-500 hover:bg-sky-600'
                          : 'bg-slate-100 dark:bg-slate-800 hover:bg-sky-100 dark:hover:bg-sky-950/60'
                      }`}
                    />
                  );
                })}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {waterGlasses >= waterGoal ? 'Hydration goal reached' : 'Tap glass bars or +/-'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleAdjustWater(-1)}
                    aria-label="Remove one glass"
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAdjustWater(1)}
                    aria-label="Add one glass"
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-600 text-white hover:bg-sky-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Mood Selector */}
            <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Day Mood</span>
                {currentCheckIn?.mood && (
                  <span className="font-medium text-slate-500">
                    {MOOD_OPTIONS.find((m) => m.value === currentCheckIn.mood)?.label}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-5 gap-1">
                {MOOD_OPTIONS.map((m) => {
                  const selected = currentCheckIn?.mood === m.value;
                  return (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => void upsertCheckIn({ mood: selected ? undefined : m.value })}
                      className={`rounded-lg border py-1.5 text-[11px] font-semibold transition-colors ${
                        selected
                          ? m.activeBg
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Daily Journal / Reflection */}
            <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <BookOpen className="h-3.5 w-3.5 text-violet-500" />
                <span>Quick Reflection</span>
              </div>
              <textarea
                rows={2}
                value={journalDraft}
                onChange={(e) => {
                  setJournalDraft(e.target.value);
                  setJournalDirty(true);
                }}
                placeholder="How did today go? Wins, thoughts, lessons..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500 resize-none"
              />
              <input
                type="text"
                value={gratitudeDraft}
                onChange={(e) => {
                  setGratitudeDraft(e.target.value);
                  setJournalDirty(true);
                }}
                placeholder="One thing you're grateful for..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500"
              />
              {journalDirty && (
                <button
                  type="button"
                  onClick={() => void handleSaveJournal()}
                  className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl bg-violet-600 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 transition-colors"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save Note
                </button>
              )}
            </div>
          </section>

          {/* Due / Overdue Tasks */}
          {dueOrOverdueTasks.length > 0 && (
            <section className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Due Today &amp; Overdue ({dueOrOverdueTasks.length})</span>
              </div>
              <div className="divide-y divide-amber-200/60 dark:divide-amber-900/40">
                {dueOrOverdueTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <button
                      type="button"
                      onClick={() => void onToggleTask(task)}
                      className="flex min-h-[36px] flex-1 items-center gap-2.5 text-left text-sm"
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-md border border-amber-500 bg-white dark:bg-slate-900 shrink-0" />
                      <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                        {task.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit({ kind: 'task', item: task })}
                      className="text-xs font-semibold text-amber-700 dark:text-amber-300 hover:underline px-2 py-1"
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Daily Habits Check-in */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Habits for {formatDateHeading(dateKey)}
              </h3>
              <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {habitsDoneCount}/{snapshot.habits.length}
              </span>
            </div>

            {snapshot.habits.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add daily or weekly habits in the Track tab to check them off here.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {snapshot.habits.map((habit) => {
                  const done = habit.log.includes(dateKey);
                  const stats = computeHabitStats(habit, todayKey, snapshot.settings.weekStart);
                  return (
                    <button
                      key={habit.id}
                      type="button"
                      onClick={() => void onToggleHabitDay(habit, dateKey)}
                      className="flex min-h-[44px] w-full items-center justify-between gap-3 py-2.5 text-left first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors"
                          style={
                            done
                              ? { backgroundColor: habit.color, borderColor: habit.color, color: '#fff' }
                              : { borderColor: habit.color }
                          }
                        >
                          {done && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                        </span>
                        <span
                          className={`text-sm font-medium truncate ${
                            done
                              ? 'text-slate-400 line-through'
                              : 'text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {habit.name}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                        <Flame className="h-3.5 w-3.5" />
                        {stats.currentStreak}d
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Office Weekly Pace */}
          <section className="rounded-2xl border border-indigo-200/70 dark:border-indigo-900/50 bg-gradient-to-br from-white to-indigo-50/40 dark:from-slate-900 dark:to-indigo-950/20 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-bold text-slate-900 dark:text-white">Work Week Pace</span>
              <span className="font-mono text-xs font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                {officeProgress.loggedHours}h / {officeProgress.targetHours}h
              </span>
            </div>
            <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all"
                style={{ width: `${officeProgress.percentage}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums">
                {officeProgress.startKey} – {officeProgress.endKey}
              </span>
              <span className="font-mono font-semibold tabular-nums">
                {officeProgress.percentage}%
              </span>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

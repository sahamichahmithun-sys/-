import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Compass,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '../../components/EmptyState';
import type { TrackerSnapshot, Workout } from '../../types/models';
import {
  formatDuration,
  getMonthBounds,
  getWeekBounds,
  shiftDateKey,
  toLocalDateKey,
} from '../../utils/date';
import { computeWorkoutVolume } from '../../utils/gym';
import { computeAutomaticInsights, formatMoney } from '../../utils/math';
import type { EditTarget } from '../quick-add/QuickAddSheet';

interface InsightsScreenProps {
  snapshot: TrackerSnapshot;
  onEdit: (target: EditTarget) => void;
  onEditWorkout: (workout: Workout) => void;
}

type PeriodScope = 'today' | 'week' | 'month';

export function InsightsScreen({ snapshot, onEdit, onEditWorkout }: InsightsScreenProps) {
  const [viewMode, setViewMode] = useState<'analytics' | 'review' | 'search'>('analytics');
  const [period, setPeriod] = useState<PeriodScope>('week');

  // Global search filters
  const [query, setQuery] = useState('');
  const [searchKind, setSearchKind] = useState<'all' | 'expense' | 'activity' | 'workout' | 'task'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minAmount, setMinAmount] = useState('');

  const todayKey = toLocalDateKey(new Date());
  const sym = snapshot.settings.currencySymbol;
  const unit = snapshot.settings.weightUnit;

  const categoryMap = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c])),
    [snapshot.categories]
  );

  const bounds = useMemo(() => {
    if (period === 'today') return { startKey: todayKey, endKey: todayKey };
    if (period === 'week') return getWeekBounds(todayKey, snapshot.settings.weekStart);
    return getMonthBounds(todayKey.slice(0, 7));
  }, [period, todayKey, snapshot.settings.weekStart]);

  const inPeriod = (iso: string): boolean => {
    const k = toLocalDateKey(iso);
    return k >= bounds.startKey && k <= bounds.endKey;
  };

  const periodActivities = useMemo(
    () => snapshot.activities.filter((a) => inPeriod(a.start)),
    [snapshot.activities, bounds]
  );

  const periodExpenses = useMemo(
    () => snapshot.expenses.filter((e) => e.type === 'expense' && inPeriod(e.date)),
    [snapshot.expenses, bounds]
  );

  const periodWorkouts = useMemo(
    () => snapshot.workouts.filter((w) => inPeriod(w.date)),
    [snapshot.workouts, bounds]
  );

  const totalPeriodSpend = useMemo(
    () => periodExpenses.reduce((sum, e) => sum + e.amount, 0),
    [periodExpenses]
  );

  const totalPeriodMinutes = useMemo(
    () =>
      periodActivities.reduce((sum, a) => sum + a.durationMin, 0) +
      periodWorkouts.reduce((sum, w) => sum + w.durationMin, 0),
    [periodActivities, periodWorkouts]
  );

  // Donut: Time by category
  const timeByCategory = useMemo(() => {
    const map = new Map<string, { name: string; color: string; hours: number }>();
    for (const a of periodActivities) {
      const cat = categoryMap.get(a.categoryId);
      const id = a.categoryId || 'other';
      const cur = map.get(id) ?? {
        name: cat?.name ?? 'Other',
        color: cat?.color ?? '#64748b',
        hours: 0,
      };
      cur.hours += a.durationMin / 60;
      map.set(id, cur);
    }
    if (periodWorkouts.length > 0) {
      const gymHours = periodWorkouts.reduce((s, w) => s + w.durationMin, 0) / 60;
      const existing = map.get('cat-act-gym') ?? {
        name: 'Gym',
        color: '#dc2626',
        hours: 0,
      };
      existing.hours += gymHours;
      map.set('cat-act-gym', existing);
    }
    return Array.from(map.values())
      .map((item) => ({ ...item, hours: Math.round(item.hours * 10) / 10 }))
      .sort((a, b) => b.hours - a.hours);
  }, [periodActivities, periodWorkouts, categoryMap]);

  // Donut: Money by category
  const moneyByCategory = useMemo(() => {
    const map = new Map<string, { name: string; color: string; amount: number }>();
    for (const e of periodExpenses) {
      const cat = categoryMap.get(e.categoryId);
      const id = e.categoryId || 'other';
      const cur = map.get(id) ?? {
        name: cat?.name ?? 'Other',
        color: cat?.color ?? '#64748b',
        amount: 0,
      };
      cur.amount += e.amount;
      map.set(id, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
  }, [periodExpenses, categoryMap]);

  // Daily Spend & Tracked Hours (last 7 days)
  const dailyComparisonData = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => shiftDateKey(todayKey, i - 6));
    return days.map((k) => {
      const spend = snapshot.expenses
        .filter((e) => e.type === 'expense' && toLocalDateKey(e.date) === k)
        .reduce((s, e) => s + e.amount, 0);
      const mins =
        snapshot.activities
          .filter((a) => toLocalDateKey(a.start) === k)
          .reduce((s, a) => s + a.durationMin, 0) +
        snapshot.workouts
          .filter((w) => toLocalDateKey(w.date) === k)
          .reduce((s, w) => s + w.durationMin, 0);
      return {
        day: k.slice(5),
        spend,
        hours: Math.round((mins / 60) * 10) / 10,
      };
    });
  }, [snapshot.expenses, snapshot.activities, snapshot.workouts, todayKey]);

  // Gym volume trend
  const gymVolumeTrend = useMemo(() => {
    return [...snapshot.workouts]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-12)
      .map((w) => {
        const sets = snapshot.workoutSets.filter((s) => s.workoutId === w.id);
        return {
          date: toLocalDateKey(w.date).slice(5),
          volume: computeWorkoutVolume(sets),
          title: w.title,
        };
      });
  }, [snapshot.workouts, snapshot.workoutSets]);

  // 7-day Wellness trend (Mood & Hydration)
  const wellnessTrendData = useMemo(() => {
    const checkInMap = new Map(snapshot.dailyCheckIns.map((c) => [c.dateKey, c]));
    return Array.from({ length: 7 }, (_, i) => shiftDateKey(todayKey, i - 6)).map((k) => {
      const c = checkInMap.get(k);
      return {
        day: k.slice(5),
        water: c?.waterGlasses ?? 0,
        mood: c?.mood ?? 0,
      };
    });
  }, [snapshot.dailyCheckIns, todayKey]);

  // Automatic insights & weekly review
  const { insights, review } = useMemo(
    () => computeAutomaticInsights(snapshot, todayKey),
    [snapshot, todayKey]
  );

  // Global search results
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const minAmt = minAmount ? Number.parseFloat(minAmount) : undefined;

    type ResultItem =
      | { id: string; dateKey: string; kind: 'expense'; title: string; subtitle: string; metric: string; onClick: () => void }
      | { id: string; dateKey: string; kind: 'activity'; title: string; subtitle: string; metric: string; onClick: () => void }
      | { id: string; dateKey: string; kind: 'workout'; title: string; subtitle: string; metric: string; onClick: () => void }
      | { id: string; dateKey: string; kind: 'task'; title: string; subtitle: string; metric: string; onClick: () => void };

    const items: ResultItem[] = [];

    const matchesDate = (k: string) => {
      if (dateFrom && k < dateFrom) return false;
      if (dateTo && k > dateTo) return false;
      return true;
    };

    if (searchKind === 'all' || searchKind === 'expense') {
      for (const e of snapshot.expenses) {
        const k = toLocalDateKey(e.date);
        if (!matchesDate(k)) continue;
        if (minAmt !== undefined && e.amount < minAmt) continue;
        const catName = categoryMap.get(e.categoryId)?.name ?? '';
        const hay = `${e.note ?? ''} ${catName} ${e.tags.join(' ')} ${e.type}`.toLowerCase();
        if (q && !hay.includes(q)) continue;
        items.push({
          id: `e-${e.id}`,
          dateKey: k,
          kind: 'expense',
          title: e.note || catName || e.type,
          subtitle: `Expense · ${catName}`,
          metric: `${e.type === 'income' ? '+' : '-'}${formatMoney(e.amount, sym)}`,
          onClick: () => onEdit({ kind: 'expense', item: e }),
        });
      }
    }

    if (searchKind === 'all' || searchKind === 'activity') {
      for (const a of snapshot.activities) {
        const k = toLocalDateKey(a.start);
        if (!matchesDate(k)) continue;
        if (minAmt !== undefined) continue;
        const catName = categoryMap.get(a.categoryId)?.name ?? '';
        const hay = `${a.title} ${a.note ?? ''} ${catName} ${a.tags.join(' ')}`.toLowerCase();
        if (q && !hay.includes(q)) continue;
        items.push({
          id: `a-${a.id}`,
          dateKey: k,
          kind: 'activity',
          title: a.title,
          subtitle: `Activity · ${catName}`,
          metric: formatDuration(a.durationMin),
          onClick: () => onEdit({ kind: 'activity', item: a }),
        });
      }
    }

    if (searchKind === 'all' || searchKind === 'workout') {
      for (const w of snapshot.workouts) {
        const k = toLocalDateKey(w.date);
        if (!matchesDate(k)) continue;
        if (minAmt !== undefined) continue;
        const hay = `${w.title} ${w.note ?? ''}`.toLowerCase();
        if (q && !hay.includes(q)) continue;
        items.push({
          id: `w-${w.id}`,
          dateKey: k,
          kind: 'workout',
          title: w.title,
          subtitle: 'Gym Workout',
          metric: formatDuration(w.durationMin),
          onClick: () => onEditWorkout(w),
        });
      }
    }

    if (searchKind === 'all' || searchKind === 'task') {
      for (const t of snapshot.tasks) {
        const k = t.due ? toLocalDateKey(t.due) : t.completedAt ? toLocalDateKey(t.completedAt) : todayKey;
        if (!matchesDate(k)) continue;
        if (minAmt !== undefined) continue;
        const catName = categoryMap.get(t.categoryId)?.name ?? '';
        const hay = `${t.title} ${t.note ?? ''} ${catName}`.toLowerCase();
        if (q && !hay.includes(q)) continue;
        items.push({
          id: `t-${t.id}`,
          dateKey: k,
          kind: 'task',
          title: t.title,
          subtitle: `Task · ${t.status === 'done' ? 'Completed' : 'Open'}`,
          metric: t.priority.toUpperCase(),
          onClick: () => onEdit({ kind: 'task', item: t }),
        });
      }
    }

    return items.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [
    query,
    searchKind,
    dateFrom,
    dateTo,
    minAmount,
    snapshot.expenses,
    snapshot.activities,
    snapshot.workouts,
    snapshot.tasks,
    categoryMap,
    sym,
    todayKey,
    onEdit,
    onEditWorkout,
  ]);

  return (
    <div className="space-y-6">
      {/* Top Mode & Period Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-violet-100/70 dark:bg-slate-800 p-1">
          {(
            [
              { id: 'analytics', label: 'Charts & Time vs Money' },
              { id: 'review', label: 'Weekly Review' },
              { id: 'search', label: 'Global Search' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === tab.id
                  ? 'bg-white dark:bg-slate-900 shadow-xs text-violet-700 dark:text-violet-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {viewMode === 'analytics' && (
          <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
            {(
              [
                { id: 'today', label: 'Today' },
                { id: 'week', label: 'This Week' },
                { id: 'month', label: 'This Month' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  period === p.id
                    ? 'bg-white dark:bg-slate-900 shadow-xs text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ANALYTICS DASHBOARD */}
      {viewMode === 'analytics' && (
        <div className="space-y-6">
          {/* Colorful Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900/50 bg-gradient-to-br from-white to-indigo-50/70 dark:from-slate-900 dark:to-indigo-950/30 p-4">
              <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                Tracked time
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                {formatDuration(totalPeriodMinutes)}
              </div>
            </div>
            <div className="rounded-2xl border border-rose-200/80 dark:border-rose-900/50 bg-gradient-to-br from-white to-rose-50/70 dark:from-slate-900 dark:to-rose-950/30 p-4">
              <div className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                Total spent
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400 truncate">
                {formatMoney(totalPeriodSpend, sym)}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-gradient-to-br from-white to-emerald-50/70 dark:from-slate-900 dark:to-emerald-950/30 p-4">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                Workouts
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {periodWorkouts.length}
              </div>
            </div>
            <div className="rounded-2xl border border-violet-200/80 dark:border-violet-900/50 bg-gradient-to-br from-white to-violet-50/70 dark:from-slate-900 dark:to-violet-950/30 p-4">
              <div className="text-xs font-semibold text-violet-700 dark:text-violet-300">
                Avg cost / tracked hr
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white truncate">
                {totalPeriodMinutes > 0
                  ? formatMoney(Math.round(totalPeriodSpend / (totalPeriodMinutes / 60)), sym)
                  : '—'}
              </div>
            </div>
          </div>

          {/* Time vs. Money Side-by-Side Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Where Your Time Goes
                </h3>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {formatDuration(totalPeriodMinutes)}
                </span>
              </div>

              {timeByCategory.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  No activities or workouts recorded in this period.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={timeByCategory}
                          dataKey="hours"
                          nameKey="name"
                          innerRadius={48}
                          outerRadius={76}
                          paddingAngle={2}
                        >
                          {timeByCategory.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val) => `${Number(val ?? 0)}h`} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2">
                    {timeByCategory.slice(0, 6).map((item) => (
                      <div key={item.name} className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 truncate">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate text-slate-700 dark:text-slate-200">
                            {item.name}
                          </span>
                        </span>
                        <span className="font-mono font-semibold tabular-nums">{item.hours}h</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Where Your Money Goes
                </h3>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {formatMoney(totalPeriodSpend, sym)}
                </span>
              </div>

              {moneyByCategory.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  No expenses recorded in this period.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={moneyByCategory}
                          dataKey="amount"
                          nameKey="name"
                          innerRadius={48}
                          outerRadius={76}
                          paddingAngle={2}
                        >
                          {moneyByCategory.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val) => formatMoney(Number(val ?? 0), sym)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2">
                    {moneyByCategory.slice(0, 6).map((item) => (
                      <div key={item.name} className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 truncate">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate text-slate-700 dark:text-slate-200">
                            {item.name}
                          </span>
                        </span>
                        <span className="font-mono font-semibold tabular-nums">
                          {formatMoney(item.amount, sym)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* 7-Day Daily Spend & Daily Hours Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Daily Spending (Last 7 Days)
              </h3>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyComparisonData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} width={42} />
                    <Tooltip formatter={(val) => formatMoney(Number(val ?? 0), sym)} />
                    <Bar dataKey="spend" fill="#e11d48" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Daily Tracked Hours (Last 7 Days)
              </h3>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyComparisonData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} width={32} />
                    <Tooltip formatter={(val) => `${Number(val ?? 0)}h`} />
                    <Bar dataKey="hours" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Gym Volume Trend & Automatic Insights */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Gym Volume Trend ({unit})
              </h3>
              {gymVolumeTrend.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Log gym workouts to chart total lifting volume over time.
                </p>
              ) : (
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={gymVolumeTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} width={44} />
                      <Tooltip formatter={(val) => `${Number(val ?? 0).toLocaleString()} ${unit}`} />
                      <Line
                        type="monotone"
                        dataKey="volume"
                        stroke="#059669"
                        strokeWidth={2.5}
                        dot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Automatic Insights
              </h3>
              {insights.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Keep logging expenses, activities, and workouts to surface weekly comparisons.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {insights.map((ins) => (
                    <div key={ins.id} className="py-2.5 first:pt-0 last:pb-0">
                      <div
                        className={`text-xs font-semibold ${
                          ins.tone === 'positive'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : ins.tone === 'warning'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-indigo-600 dark:text-indigo-400'
                        }`}
                      >
                        {ins.label}
                      </div>
                      <p className="mt-0.5 text-sm text-slate-700 dark:text-slate-300">
                        {ins.detail}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* 7-Day Hydration & Mood Wellness Chart */}
          <section className="rounded-2xl border border-sky-200/80 dark:border-sky-900/50 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Wellness Trend: Hydration (Glasses) &amp; Mood (1–5)
              </h3>
              <span className="text-xs text-slate-500">Last 7 days</span>
            </div>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={wellnessTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} width={30} />
                  <Tooltip />
                  <Bar
                    dataKey="water"
                    name="Water (glasses)"
                    fill="#0284c7"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar dataKey="mood" name="Mood (1-5)" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {/* WEEKLY REVIEW */}
      {viewMode === 'review' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              <span>This Week&apos;s Wins</span>
            </div>
            {review.wins.length === 0 ? (
              <p className="text-sm text-slate-500">
                Complete tasks, check off habits, or log workouts to populate weekly wins.
              </p>
            ) : (
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200">
                {review.wins.map((w, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-400">
              <AlertCircle className="h-4 w-4" />
              <span>Gaps &amp; Misses</span>
            </div>
            {review.misses.length === 0 ? (
              <p className="text-sm text-slate-500">No budget overruns or missed targets detected.</p>
            ) : (
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200">
                {review.misses.map((m, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
                    <span>{m}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="lg:col-span-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-indigo-700 dark:text-indigo-400">
              <Compass className="h-4 w-4" />
              <span>Suggested Focus for Next Week</span>
            </div>
            <p className="mt-2 text-base font-medium text-slate-900 dark:text-white">
              {review.nextWeekFocus}
            </p>
          </section>
        </div>
      )}

      {/* GLOBAL SEARCH & FILTERS */}
      {viewMode === 'search' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search notes, titles, categories, tags across everything..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-10 pr-4 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-slate-400 shrink-0" />
              <select
                aria-label="Filter record type"
                value={searchKind}
                onChange={(e) =>
                  setSearchKind(e.target.value as 'all' | 'expense' | 'activity' | 'workout' | 'task')
                }
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Types</option>
                <option value="expense">Expenses</option>
                <option value="activity">Activities</option>
                <option value="workout">Workouts</option>
                <option value="task">Tasks</option>
              </select>

              <input
                type="date"
                aria-label="From date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono"
              />
              <input
                type="date"
                aria-label="To date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono"
              />
              <input
                type="number"
                min="0"
                step="any"
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value)}
                placeholder={`Min ${sym}`}
                className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono"
              />
              {(query || dateFrom || dateTo || minAmount || searchKind !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSearchKind('all');
                    setDateFrom('');
                    setDateTo('');
                    setMinAmount('');
                  }}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 px-2 py-1"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {searchResults.length === 0 ? (
            <EmptyState
              icon={<BarChart3 className="h-5 w-5" />}
              title="No matching entries"
              description="Try broadening your search terms or clearing active date/amount filters."
            />
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {searchResults.slice(0, 60).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono tabular-nums">{item.dateKey}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.subtitle}</span>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200 shrink-0">
                    {item.metric}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

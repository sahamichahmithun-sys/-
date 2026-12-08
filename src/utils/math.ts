import type {
  Account,
  Activity,
  Budget,
  Category,
  Expense,
  Habit,
  Task,
  TrackerSnapshot,
  WeekStartDay,
  Workout,
} from '../types/models';
import { getWeekBounds, shiftDateKey, toLocalDateKey } from './date';

export function computeAccountBalance(account: Account, expenses: Expense[]): number {
  let balance = account.startingBalance;

  for (const exp of expenses) {
    if (exp.type === 'income' && exp.accountId === account.id) {
      balance += exp.amount;
    } else if (exp.type === 'expense' && exp.accountId === account.id) {
      balance -= exp.amount;
    } else if (exp.type === 'transfer') {
      if (exp.accountId === account.id) {
        balance -= exp.amount;
      }
      if (exp.toAccountId === account.id) {
        balance += exp.amount;
      }
    }
  }

  return balance;
}

export interface DailySummary {
  totalSpent: number;
  totalIncome: number;
  trackedMinutes: number;
  tasksDone: number;
  didWorkout: boolean;
}

export function computeDailySummary(
  dateKey: string,
  activities: Activity[],
  expenses: Expense[],
  tasks: Task[],
  categories: Category[],
  workouts: Workout[] = []
): DailySummary {
  const dayActivities = activities.filter((a) => toLocalDateKey(a.start) === dateKey);
  const dayExpenses = expenses.filter((e) => toLocalDateKey(e.date) === dateKey);
  const dayTasksDone = tasks.filter(
    (t) => t.status === 'done' && t.completedAt && toLocalDateKey(t.completedAt) === dateKey
  );
  const dayWorkouts = workouts.filter((w) => toLocalDateKey(w.date) === dateKey);

  const gymCategoryIds = new Set(
    categories
      .filter((c) => c.type === 'activity' && c.name.toLowerCase().includes('gym'))
      .map((c) => c.id)
  );

  const totalSpent = dayExpenses
    .filter((e) => e.type === 'expense')
    .reduce((sum, e) => sum + e.amount, 0);

  const totalIncome = dayExpenses
    .filter((e) => e.type === 'income')
    .reduce((sum, e) => sum + e.amount, 0);

  const trackedMinutes =
    dayActivities.reduce((sum, a) => sum + a.durationMin, 0) +
    dayWorkouts.reduce((sum, w) => sum + w.durationMin, 0);

  const didWorkout =
    dayWorkouts.length > 0 || dayActivities.some((a) => gymCategoryIds.has(a.categoryId));

  return {
    totalSpent,
    totalIncome,
    trackedMinutes,
    tasksDone: dayTasksDone.length,
    didWorkout,
  };
}

export interface UntrackedGap {
  start: string;
  end: string;
  durationMin: number;
}

export function computeUntrackedGaps(
  dayActivities: Activity[],
  minGapMinutes = 30
): UntrackedGap[] {
  if (dayActivities.length < 2) return [];

  const intervals = dayActivities
    .map((a) => ({
      startMs: new Date(a.start).getTime(),
      endMs: new Date(a.end).getTime(),
    }))
    .filter((i) => !Number.isNaN(i.startMs) && !Number.isNaN(i.endMs) && i.endMs > i.startMs)
    .sort((a, b) => a.startMs - b.startMs);

  if (intervals.length < 2) return [];

  const merged: Array<{ startMs: number; endMs: number }> = [intervals[0]];
  for (let i = 1; i < intervals.length; i += 1) {
    const prev = merged[merged.length - 1];
    const curr = intervals[i];
    if (curr.startMs <= prev.endMs) {
      prev.endMs = Math.max(prev.endMs, curr.endMs);
    } else {
      merged.push({ ...curr });
    }
  }

  const gaps: UntrackedGap[] = [];
  for (let i = 1; i < merged.length; i += 1) {
    const prevEnd = merged[i - 1].endMs;
    const nextStart = merged[i].startMs;
    const durationMin = Math.round((nextStart - prevEnd) / 60000);
    if (durationMin >= minGapMinutes) {
      gaps.push({
        start: new Date(prevEnd).toISOString(),
        end: new Date(nextStart).toISOString(),
        durationMin,
      });
    }
  }

  return gaps;
}

export interface OfficeWeeklyProgress {
  loggedHours: number;
  targetHours: number;
  percentage: number;
  startKey: string;
  endKey: string;
  projectBreakdown: Array<{ tag: string; hours: number }>;
}

export function computeOfficeWeeklyProgress(
  activities: Activity[],
  categories: Category[],
  referenceDateKey: string,
  weekStart: WeekStartDay,
  targetHours: number
): OfficeWeeklyProgress {
  const { startKey, endKey } = getWeekBounds(referenceDateKey, weekStart);

  const officeCategoryIds = new Set(
    categories
      .filter(
        (c) =>
          c.type === 'activity' &&
          (c.id === 'cat-act-office' ||
            c.name.toLowerCase().includes('office') ||
            c.name.toLowerCase().includes('work'))
      )
      .map((c) => c.id)
  );

  const weekOfficeActivities = activities.filter((a) => {
    if (!officeCategoryIds.has(a.categoryId)) return false;
    const key = toLocalDateKey(a.start);
    return key >= startKey && key <= endKey;
  });

  const loggedMinutes = weekOfficeActivities.reduce((sum, a) => sum + a.durationMin, 0);

  const tagMap = new Map<string, number>();
  for (const act of weekOfficeActivities) {
    const label = act.tags[0] ?? 'General';
    tagMap.set(label, (tagMap.get(label) ?? 0) + act.durationMin);
  }

  const projectBreakdown = Array.from(tagMap.entries())
    .map(([tag, mins]) => ({ tag, hours: Math.round((mins / 60) * 10) / 10 }))
    .sort((a, b) => b.hours - a.hours);

  const loggedHours = Math.round((loggedMinutes / 60) * 10) / 10;
  const safeTarget = Math.max(1, targetHours);
  const percentage = Math.min(100, Math.round((loggedHours / safeTarget) * 100));

  return {
    loggedHours,
    targetHours: safeTarget,
    percentage,
    startKey,
    endKey,
    projectBreakdown,
  };
}

export interface BudgetUsage {
  budget: Budget;
  spent: number;
  remaining: number;
  percentage: number;
  status: 'normal' | 'warning' | 'exceeded';
}

export function computeBudgetUsage(
  budget: Budget,
  expenses: Expense[]
): BudgetUsage {
  const spent = expenses
    .filter(
      (e) =>
        e.type === 'expense' &&
        e.categoryId === budget.categoryId &&
        toLocalDateKey(e.date).startsWith(budget.month)
    )
    .reduce((sum, e) => sum + e.amount, 0);

  const percentage = budget.limit > 0 ? Math.round((spent / budget.limit) * 100) : 0;
  const remaining = budget.limit - spent;
  const status: BudgetUsage['status'] =
    percentage >= 100 ? 'exceeded' : percentage >= 80 ? 'warning' : 'normal';

  return { budget, spent, remaining, percentage, status };
}

export interface HabitStreakStats {
  currentStreak: number;
  bestStreak: number;
  completedThisWeek: number;
  completedToday: boolean;
}

export function computeHabitStats(
  habit: Habit,
  todayKey: string,
  weekStart: WeekStartDay
): HabitStreakStats {
  const uniqueDays = new Set(habit.log);
  const completedToday = uniqueDays.has(todayKey);

  // Current daily streak (ending today or yesterday)
  let currentStreak = 0;
  let cursor = completedToday ? todayKey : shiftDateKey(todayKey, -1);
  while (uniqueDays.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  // Best streak across sorted days
  const sorted = Array.from(uniqueDays).sort();
  let bestStreak = 0;
  let run = 0;
  for (let i = 0; i < sorted.length; i += 1) {
    if (i === 0 || shiftDateKey(sorted[i - 1], 1) === sorted[i]) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
  }

  const { startKey, endKey } = getWeekBounds(todayKey, weekStart);
  let completedThisWeek = 0;
  for (const day of uniqueDays) {
    if (day >= startKey && day <= endKey) completedThisWeek += 1;
  }

  return { currentStreak, bestStreak, completedThisWeek, completedToday };
}

export interface AutomaticInsight {
  id: string;
  tone: 'positive' | 'warning' | 'neutral';
  label: string;
  detail: string;
}

export interface WeeklyReviewSummary {
  wins: string[];
  misses: string[];
  nextWeekFocus: string;
}

export function computeAutomaticInsights(
  snapshot: TrackerSnapshot,
  todayKey: string
): { insights: AutomaticInsight[]; review: WeeklyReviewSummary } {
  const { startKey, endKey } = getWeekBounds(todayKey, snapshot.settings.weekStart);
  const prevStart = shiftDateKey(startKey, -7);
  const prevEnd = shiftDateKey(endKey, -7);
  const sym = snapshot.settings.currencySymbol;

  const inRange = (iso: string, s: string, e: string) => {
    const k = toLocalDateKey(iso);
    return k >= s && k <= e;
  };

  const thisWeekExpenses = snapshot.expenses.filter(
    (e) => e.type === 'expense' && inRange(e.date, startKey, endKey)
  );
  const lastWeekExpenses = snapshot.expenses.filter(
    (e) => e.type === 'expense' && inRange(e.date, prevStart, prevEnd)
  );

  const thisWeekActs = snapshot.activities.filter((a) => inRange(a.start, startKey, endKey));
  const lastWeekActs = snapshot.activities.filter((a) => inRange(a.start, prevStart, prevEnd));

  const thisWeekWorkouts = snapshot.workouts.filter((w) => inRange(w.date, startKey, endKey));
  const officeProgress = computeOfficeWeeklyProgress(
    snapshot.activities,
    snapshot.categories,
    todayKey,
    snapshot.settings.weekStart,
    snapshot.settings.officeWeeklyTargetHours
  );

  const insights: AutomaticInsight[] = [];
  const wins: string[] = [];
  const misses: string[] = [];

  // Food spend comparison
  const foodCat = snapshot.categories.find(
    (c) => c.type === 'expense' && c.name.toLowerCase().includes('food')
  );
  if (foodCat) {
    const foodNow = thisWeekExpenses
      .filter((e) => e.categoryId === foodCat.id)
      .reduce((s, e) => s + e.amount, 0);
    const foodPrev = lastWeekExpenses
      .filter((e) => e.categoryId === foodCat.id)
      .reduce((s, e) => s + e.amount, 0);

    if (foodNow > 0 && foodPrev > 0) {
      const pct = Math.round(((foodNow - foodPrev) / foodPrev) * 100);
      if (pct >= 15) {
        insights.push({
          id: 'food-up',
          tone: 'warning',
          label: 'Food spend up',
          detail: `You spent ${pct}% more on Food this week (${formatMoney(foodNow, sym)} vs ${formatMoney(foodPrev, sym)}).`,
        });
        misses.push(`Food spending rose ${pct}% compared to last week.`);
      } else if (pct <= -10) {
        insights.push({
          id: 'food-down',
          tone: 'positive',
          label: 'Food spend saved',
          detail: `Food spending dropped ${Math.abs(pct)}% vs last week (${formatMoney(foodNow, sym)}).`,
        });
        wins.push(`Cut food spending by ${Math.abs(pct)}% this week.`);
      }
    } else if (foodNow > 0) {
      insights.push({
        id: 'food-total',
        tone: 'neutral',
        label: 'Weekly food total',
        detail: `You spent ${formatMoney(foodNow, sym)} on Food this week.`,
      });
    }
  }

  // Gym goal progress
  const gymGoal = Math.max(1, snapshot.settings.gymWeeklyGoal || 4);
  if (thisWeekWorkouts.length >= gymGoal) {
    insights.push({
      id: 'gym-hit',
      tone: 'positive',
      label: 'Gym goal hit',
      detail: `You trained ${thisWeekWorkouts.length} days this week, meeting your goal of ${gymGoal}.`,
    });
    wins.push(`Completed ${thisWeekWorkouts.length}/${gymGoal} weekly gym sessions.`);
  } else {
    insights.push({
      id: 'gym-track',
      tone: 'warning',
      label: 'Gym goal in progress',
      detail: `You trained ${thisWeekWorkouts.length} of ${gymGoal} planned gym days this week.`,
    });
    if (thisWeekWorkouts.length < gymGoal) {
      misses.push(`Trained ${thisWeekWorkouts.length} days against your ${gymGoal}-day gym goal.`);
    }
  }

  // Office hours
  if (officeProgress.loggedHours > 0) {
    if (officeProgress.percentage >= 85) {
      wins.push(`Logged ${officeProgress.loggedHours}h of Office/Work (${officeProgress.percentage}% of target).`);
    } else {
      insights.push({
        id: 'office-pace',
        tone: 'neutral',
        label: 'Work hours pace',
        detail: `${officeProgress.loggedHours}h logged out of your ${officeProgress.targetHours}h weekly Office target.`,
      });
    }
  }

  // Free time delta
  const freeCat = snapshot.categories.find(
    (c) => c.type === 'activity' && c.name.toLowerCase().includes('free')
  );
  if (freeCat) {
    const freeNowMin = thisWeekActs
      .filter((a) => a.categoryId === freeCat.id)
      .reduce((s, a) => s + a.durationMin, 0);
    const freePrevMin = lastWeekActs
      .filter((a) => a.categoryId === freeCat.id)
      .reduce((s, a) => s + a.durationMin, 0);
    const deltaHrs = Math.round(((freeNowMin - freePrevMin) / 60) * 10) / 10;
    if (freePrevMin > 0 && Math.abs(deltaHrs) >= 1) {
      insights.push({
        id: 'free-delta',
        tone: 'neutral',
        label: deltaHrs < 0 ? 'Less free time' : 'More free time',
        detail: `Free time ${deltaHrs < 0 ? 'dropped' : 'increased'} by ${Math.abs(deltaHrs)}h vs last week.`,
      });
    }
  }

  // Budget warnings this month
  const currentMonth = todayKey.slice(0, 7);
  const monthBudgets = snapshot.budgets.filter((b) => b.month === currentMonth);
  const catMap = new Map(snapshot.categories.map((c) => [c.id, c]));
  for (const b of monthBudgets) {
    const usage = computeBudgetUsage(b, snapshot.expenses);
    const catName = catMap.get(b.categoryId)?.name ?? 'Category';
    if (usage.status === 'exceeded') {
      insights.push({
        id: `bgt-over-${b.id}`,
        tone: 'warning',
        label: 'Over budget',
        detail: `${catName} is at ${usage.percentage}% (${formatMoney(usage.spent, sym)} / ${formatMoney(b.limit, sym)}).`,
      });
      misses.push(`${catName} exceeded monthly budget (${usage.percentage}%).`);
    } else if (usage.status === 'warning') {
      insights.push({
        id: `bgt-warn-${b.id}`,
        tone: 'warning',
        label: 'Budget alert',
        detail: `${catName} reached ${usage.percentage}% of its monthly limit.`,
      });
    }
  }

  // Completed tasks this week
  const tasksDoneWeek = snapshot.tasks.filter(
    (t) => t.status === 'done' && t.completedAt && inRange(t.completedAt, startKey, endKey)
  ).length;
  if (tasksDoneWeek > 0) {
    wins.push(`Checked off ${tasksDoneWeek} task${tasksDoneWeek === 1 ? '' : 's'} this week.`);
  }

  // Habits consistency
  for (const habit of snapshot.habits) {
    const st = computeHabitStats(habit, todayKey, snapshot.settings.weekStart);
    if (st.currentStreak >= 3) {
      wins.push(`${habit.name}: ${st.currentStreak}-day active streak.`);
    }
  }

  let nextWeekFocus = 'Keep logging every activity and expense daily to sharpen your weekly comparisons.';
  if (misses.length > 0) {
    if (thisWeekWorkouts.length < gymGoal) {
      nextWeekFocus = `Schedule ${gymGoal} fixed gym blocks on your calendar to close your training gap.`;
    } else {
      nextWeekFocus = `Watch your budget categories closely early in the week before discretionary spending compounds.`;
    }
  } else if (wins.length > 0) {
    nextWeekFocus = 'Protect your current momentum and review your largest time and spending categories on Sunday.';
  }

  return {
    insights,
    review: { wins, misses, nextWeekFocus },
  };
}

export function formatMoney(amount: number, symbol: string): string {
  const formatted = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${symbol}${formatted}`;
}

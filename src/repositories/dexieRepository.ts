import { db } from '../db/database';
import {
  buildDemoWeekData,
  DEFAULT_ACCOUNTS,
  DEFAULT_CATEGORIES,
  DEFAULT_EXERCISES,
  DEFAULT_SETTINGS,
  DEFAULT_WORKOUT_TEMPLATES,
} from '../db/seed';
import type {
  Account,
  ActiveTimer,
  Activity,
  BackupPayload,
  BodyMetric,
  Budget,
  Category,
  DailyCheckIn,
  DebtRecord,
  Exercise,
  Expense,
  Habit,
  RecurringExpenseRule,
  SavingsGoal,
  Settings,
  Task,
  TrackerSnapshot,
  Workout,
  WorkoutSet,
  WorkoutTemplate,
} from '../types/models';
import { advanceRecurrenceDate, createId, toLocalDateKey } from '../utils/date';
import type { TrackerRepository, UnsubscribeFn } from './trackerRepository';

class DexieTrackerRepository implements TrackerRepository {
  private listeners = new Set<() => void>();

  private notify(): void {
    this.listeners.forEach((listener) => listener());
  }

  subscribe(listener: () => void): UnsubscribeFn {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async ensureSeeded(): Promise<void> {
    const catalogKey = 'dayledger_gym_catalog_v2';
    const needsTemplateUpgrade =
      typeof window !== 'undefined' && window.localStorage.getItem(catalogKey) !== '1';

    await db.transaction(
      'rw',
      [db.categories, db.accounts, db.settings, db.exercises, db.workoutTemplates],
      async () => {
        if ((await db.categories.count()) === 0) {
          await db.categories.bulkPut(DEFAULT_CATEGORIES);
        }
        if ((await db.accounts.count()) === 0) {
          await db.accounts.bulkPut(DEFAULT_ACCOUNTS);
        }
        if ((await db.settings.count()) === 0) {
          await db.settings.put(DEFAULT_SETTINGS);
        }

        const existingExercises = await db.exercises.toArray();
        if (existingExercises.length === 0) {
          await db.exercises.bulkPut(DEFAULT_EXERCISES);
        } else {
          const existingIds = new Set(existingExercises.map((e) => e.id));
          const missingDefaults = DEFAULT_EXERCISES.filter((e) => !existingIds.has(e.id));
          if (missingDefaults.length > 0) {
            await db.exercises.bulkPut(missingDefaults);
          }
        }

        const existingTemplates = await db.workoutTemplates.toArray();
        if (existingTemplates.length === 0) {
          await db.workoutTemplates.bulkPut(DEFAULT_WORKOUT_TEMPLATES);
        } else if (needsTemplateUpgrade) {
          const existingTplIds = new Set(existingTemplates.map((t) => t.id));
          const missingTemplates = DEFAULT_WORKOUT_TEMPLATES.filter(
            (t) => !existingTplIds.has(t.id)
          );
          if (missingTemplates.length > 0) {
            await db.workoutTemplates.bulkPut(missingTemplates);
          }
        }
      }
    );

    if (needsTemplateUpgrade && typeof window !== 'undefined') {
      window.localStorage.setItem(catalogKey, '1');
    }

    await this.processDueRecurringRules();
  }

  private async processDueRecurringRules(): Promise<void> {
    const todayKey = toLocalDateKey(new Date());
    const rules = await db.recurringRules.toArray();
    const dueRules = rules.filter((r) => r.active && r.nextDueDate <= todayKey);
    if (dueRules.length === 0) return;

    await db.transaction('rw', [db.expenses, db.recurringRules], async () => {
      for (const rule of dueRules) {
        let cursor = rule.nextDueDate;
        let safety = 0;
        while (cursor <= todayKey && safety < 12) {
          const [y, m, d] = cursor.split('-').map(Number);
          const iso = new Date(y, m - 1, d, 9, 0, 0, 0).toISOString();
          await db.expenses.put({
            id: createId(),
            type: rule.type,
            amount: rule.amount,
            categoryId: rule.categoryId,
            accountId: rule.accountId,
            date: iso,
            note: `${rule.title} (Recurring)`,
            tags: ['recurring'],
          });
          cursor = advanceRecurrenceDate(cursor, rule.cadence);
          safety += 1;
        }
        await db.recurringRules.put({ ...rule, nextDueDate: cursor });
      }
    });
  }

  async getSnapshot(): Promise<TrackerSnapshot> {
    const [
      categories,
      accounts,
      activities,
      expenses,
      tasks,
      habits,
      budgets,
      recurringRules,
      debts,
      exercises,
      workoutTemplates,
      workouts,
      workoutSets,
      bodyMetrics,
      dailyCheckIns,
      savingsGoals,
      activeTimers,
      settingsRow,
    ] = await Promise.all([
      db.categories.toArray(),
      db.accounts.toArray(),
      db.activities.toArray(),
      db.expenses.toArray(),
      db.tasks.toArray(),
      db.habits.toArray(),
      db.budgets.toArray(),
      db.recurringRules.toArray(),
      db.debts.toArray(),
      db.exercises.toArray(),
      db.workoutTemplates.toArray(),
      db.workouts.toArray(),
      db.workoutSets.toArray(),
      db.bodyMetrics.toArray(),
      db.dailyCheckIns.toArray(),
      db.savingsGoals.toArray(),
      db.activeTimers.toArray(),
      db.settings.get('default'),
    ]);

    return {
      categories,
      accounts,
      activities,
      expenses,
      tasks,
      habits,
      budgets,
      recurringRules,
      debts,
      exercises,
      workoutTemplates,
      workouts,
      workoutSets,
      bodyMetrics,
      dailyCheckIns,
      savingsGoals,
      activeTimer: activeTimers[0] ?? null,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(settingsRow ?? {}),
      },
    };
  }

  async saveCategory(category: Category): Promise<void> {
    await db.categories.put(category);
    this.notify();
  }

  async deleteCategory(id: string): Promise<void> {
    await db.categories.delete(id);
    this.notify();
  }

  async saveAccount(account: Account): Promise<void> {
    await db.accounts.put(account);
    this.notify();
  }

  async deleteAccount(id: string): Promise<void> {
    await db.accounts.delete(id);
    this.notify();
  }

  async saveActivity(activity: Activity): Promise<void> {
    await db.activities.put(activity);
    this.notify();
  }

  async deleteActivity(id: string): Promise<void> {
    await db.activities.delete(id);
    this.notify();
  }

  async saveExpense(expense: Expense): Promise<void> {
    await db.expenses.put(expense);
    this.notify();
  }

  async deleteExpense(id: string): Promise<void> {
    await db.expenses.delete(id);
    this.notify();
  }

  async saveTask(task: Task): Promise<void> {
    await db.tasks.put(task);
    this.notify();
  }

  async deleteTask(id: string): Promise<void> {
    await db.tasks.delete(id);
    this.notify();
  }

  async saveHabit(habit: Habit): Promise<void> {
    await db.habits.put(habit);
    this.notify();
  }

  async deleteHabit(id: string): Promise<void> {
    await db.habits.delete(id);
    this.notify();
  }

  async saveBudget(budget: Budget): Promise<void> {
    await db.budgets.put(budget);
    this.notify();
  }

  async deleteBudget(id: string): Promise<void> {
    await db.budgets.delete(id);
    this.notify();
  }

  async saveRecurringRule(rule: RecurringExpenseRule): Promise<void> {
    await db.recurringRules.put(rule);
    await this.processDueRecurringRules();
    this.notify();
  }

  async deleteRecurringRule(id: string): Promise<void> {
    await db.recurringRules.delete(id);
    this.notify();
  }

  async saveDebt(debt: DebtRecord): Promise<void> {
    await db.debts.put(debt);
    this.notify();
  }

  async deleteDebt(id: string): Promise<void> {
    await db.debts.delete(id);
    this.notify();
  }

  async saveExercise(exercise: Exercise): Promise<void> {
    await db.exercises.put(exercise);
    this.notify();
  }

  async deleteExercise(id: string): Promise<void> {
    await db.exercises.delete(id);
    this.notify();
  }

  async saveWorkoutTemplate(template: WorkoutTemplate): Promise<void> {
    await db.workoutTemplates.put(template);
    this.notify();
  }

  async deleteWorkoutTemplate(id: string): Promise<void> {
    await db.workoutTemplates.delete(id);
    this.notify();
  }

  async saveWorkoutWithSets(workout: Workout, sets: WorkoutSet[]): Promise<void> {
    await db.transaction('rw', [db.workouts, db.workoutSets], async () => {
      await db.workouts.put(workout);
      await db.workoutSets.where('workoutId').equals(workout.id).delete();
      if (sets.length > 0) {
        await db.workoutSets.bulkPut(sets);
      }
    });
    this.notify();
  }

  async deleteWorkout(id: string): Promise<void> {
    await db.transaction('rw', [db.workouts, db.workoutSets], async () => {
      await db.workouts.delete(id);
      await db.workoutSets.where('workoutId').equals(id).delete();
    });
    this.notify();
  }

  async saveBodyMetric(metric: BodyMetric): Promise<void> {
    await db.bodyMetrics.put(metric);
    this.notify();
  }

  async deleteBodyMetric(id: string): Promise<void> {
    await db.bodyMetrics.delete(id);
    this.notify();
  }

  async saveDailyCheckIn(checkIn: DailyCheckIn): Promise<void> {
    await db.dailyCheckIns.put(checkIn);
    this.notify();
  }

  async saveSavingsGoal(goal: SavingsGoal): Promise<void> {
    await db.savingsGoals.put(goal);
    this.notify();
  }

  async deleteSavingsGoal(id: string): Promise<void> {
    await db.savingsGoals.delete(id);
    this.notify();
  }

  async setActiveTimer(timer: ActiveTimer | null): Promise<void> {
    if (timer === null) {
      await db.activeTimers.clear();
    } else {
      await db.activeTimers.put(timer);
    }
    this.notify();
  }

  async saveSettings(settings: Settings): Promise<void> {
    await db.settings.put(settings);
    this.notify();
  }

  async importBackup(payload: BackupPayload): Promise<void> {
    await db.transaction(
      'rw',
      [
        db.categories,
        db.accounts,
        db.activities,
        db.expenses,
        db.tasks,
        db.habits,
        db.budgets,
        db.recurringRules,
        db.debts,
        db.exercises,
        db.workoutTemplates,
        db.workouts,
        db.workoutSets,
        db.bodyMetrics,
        db.dailyCheckIns,
        db.savingsGoals,
        db.activeTimers,
        db.settings,
      ],
      async () => {
        await Promise.all([
          db.categories.clear(),
          db.accounts.clear(),
          db.activities.clear(),
          db.expenses.clear(),
          db.tasks.clear(),
          db.habits.clear(),
          db.budgets.clear(),
          db.recurringRules.clear(),
          db.debts.clear(),
          db.exercises.clear(),
          db.workoutTemplates.clear(),
          db.workouts.clear(),
          db.workoutSets.clear(),
          db.bodyMetrics.clear(),
          db.dailyCheckIns.clear(),
          db.savingsGoals.clear(),
          db.activeTimers.clear(),
          db.settings.clear(),
        ]);

        await db.categories.bulkPut(payload.categories);
        await db.accounts.bulkPut(payload.accounts);
        await db.activities.bulkPut(payload.activities);
        await db.expenses.bulkPut(payload.expenses);
        await db.tasks.bulkPut(payload.tasks);
        if (payload.habits?.length) await db.habits.bulkPut(payload.habits);
        if (payload.budgets?.length) await db.budgets.bulkPut(payload.budgets);
        if (payload.recurringRules?.length) await db.recurringRules.bulkPut(payload.recurringRules);
        if (payload.debts?.length) await db.debts.bulkPut(payload.debts);
        await db.exercises.bulkPut(
          payload.exercises && payload.exercises.length > 0 ? payload.exercises : DEFAULT_EXERCISES
        );
        await db.workoutTemplates.bulkPut(
          payload.workoutTemplates && payload.workoutTemplates.length > 0
            ? payload.workoutTemplates
            : DEFAULT_WORKOUT_TEMPLATES
        );
        if (payload.workouts?.length) await db.workouts.bulkPut(payload.workouts);
        if (payload.workoutSets?.length) await db.workoutSets.bulkPut(payload.workoutSets);
        if (payload.bodyMetrics?.length) await db.bodyMetrics.bulkPut(payload.bodyMetrics);
        if (payload.dailyCheckIns?.length) await db.dailyCheckIns.bulkPut(payload.dailyCheckIns);
        if (payload.savingsGoals?.length) await db.savingsGoals.bulkPut(payload.savingsGoals);
        await db.settings.put({ ...DEFAULT_SETTINGS, ...payload.settings });
      }
    );
    this.notify();
  }

  async loadDemoWeek(): Promise<void> {
    const demo = buildDemoWeekData();
    await db.transaction(
      'rw',
      [
        db.activities,
        db.expenses,
        db.tasks,
        db.habits,
        db.budgets,
        db.debts,
        db.workouts,
        db.workoutSets,
        db.bodyMetrics,
        db.dailyCheckIns,
        db.savingsGoals,
      ],
      async () => {
        await db.activities.bulkPut(demo.activities);
        await db.expenses.bulkPut(demo.expenses);
        await db.tasks.bulkPut(demo.tasks);
        await db.habits.bulkPut(demo.habits);
        await db.budgets.bulkPut(demo.budgets);
        await db.debts.bulkPut(demo.debts);
        await db.workouts.bulkPut(demo.workouts);
        await db.workoutSets.bulkPut(demo.workoutSets);
        await db.bodyMetrics.bulkPut(demo.bodyMetrics);
        await db.dailyCheckIns.bulkPut(demo.dailyCheckIns);
        await db.savingsGoals.bulkPut(demo.savingsGoals);
      }
    );
    this.notify();
  }

  async resetToDefaults(): Promise<void> {
    await db.transaction(
      'rw',
      [
        db.categories,
        db.accounts,
        db.activities,
        db.expenses,
        db.tasks,
        db.habits,
        db.budgets,
        db.recurringRules,
        db.debts,
        db.exercises,
        db.workoutTemplates,
        db.workouts,
        db.workoutSets,
        db.bodyMetrics,
        db.dailyCheckIns,
        db.savingsGoals,
        db.activeTimers,
        db.settings,
      ],
      async () => {
        await Promise.all([
          db.categories.clear(),
          db.accounts.clear(),
          db.activities.clear(),
          db.expenses.clear(),
          db.tasks.clear(),
          db.habits.clear(),
          db.budgets.clear(),
          db.recurringRules.clear(),
          db.debts.clear(),
          db.exercises.clear(),
          db.workoutTemplates.clear(),
          db.workouts.clear(),
          db.workoutSets.clear(),
          db.bodyMetrics.clear(),
          db.dailyCheckIns.clear(),
          db.savingsGoals.clear(),
          db.activeTimers.clear(),
          db.settings.clear(),
        ]);

        await db.categories.bulkPut(DEFAULT_CATEGORIES);
        await db.accounts.bulkPut(DEFAULT_ACCOUNTS);
        await db.exercises.bulkPut(DEFAULT_EXERCISES);
        await db.workoutTemplates.bulkPut(DEFAULT_WORKOUT_TEMPLATES);
        await db.settings.put(DEFAULT_SETTINGS);
      }
    );
    this.notify();
  }
}

export const trackerRepo: TrackerRepository = new DexieTrackerRepository();

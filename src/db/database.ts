import Dexie, { type Table } from 'dexie';
import type {
  Account,
  ActiveTimer,
  Activity,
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
  Workout,
  WorkoutSet,
  WorkoutTemplate,
} from '../types/models';

export class LifeTrackerDatabase extends Dexie {
  categories!: Table<Category, string>;
  accounts!: Table<Account, string>;
  activities!: Table<Activity, string>;
  expenses!: Table<Expense, string>;
  tasks!: Table<Task, string>;
  habits!: Table<Habit, string>;
  budgets!: Table<Budget, string>;
  recurringRules!: Table<RecurringExpenseRule, string>;
  debts!: Table<DebtRecord, string>;
  exercises!: Table<Exercise, string>;
  workoutTemplates!: Table<WorkoutTemplate, string>;
  workouts!: Table<Workout, string>;
  workoutSets!: Table<WorkoutSet, string>;
  bodyMetrics!: Table<BodyMetric, string>;
  dailyCheckIns!: Table<DailyCheckIn, string>;
  savingsGoals!: Table<SavingsGoal, string>;
  activeTimers!: Table<ActiveTimer, string>;
  settings!: Table<Settings, string>;

  constructor() {
    super('dayledger-life-tracker-db');
    this.version(1).stores({
      categories: 'id, type, name',
      accounts: 'id, type, name',
      activities: 'id, categoryId, start, end',
      expenses: 'id, type, categoryId, accountId, toAccountId, date, linkedActivityId, linkedTaskId',
      tasks: 'id, categoryId, status, due, completedAt',
      habits: 'id, name, period',
      budgets: 'id, categoryId, month',
      recurringRules: 'id, nextDueDate, active',
      debts: 'id, direction, settled, date',
      exercises: 'id, muscleGroup, name, isCustom',
      workoutTemplates: 'id, name',
      workouts: 'id, date, templateId',
      workoutSets: 'id, workoutId, exerciseId',
      bodyMetrics: 'id, date',
      activeTimers: 'id',
      settings: 'id',
    });
    this.version(2).stores({
      categories: 'id, type, name',
      accounts: 'id, type, name',
      activities: 'id, categoryId, start, end',
      expenses: 'id, type, categoryId, accountId, toAccountId, date, linkedActivityId, linkedTaskId',
      tasks: 'id, categoryId, status, due, completedAt',
      habits: 'id, name, period',
      budgets: 'id, categoryId, month',
      recurringRules: 'id, nextDueDate, active',
      debts: 'id, direction, settled, date',
      exercises: 'id, muscleGroup, name, isCustom',
      workoutTemplates: 'id, name',
      workouts: 'id, date, templateId',
      workoutSets: 'id, workoutId, exerciseId',
      bodyMetrics: 'id, date',
      dailyCheckIns: 'id, dateKey',
      savingsGoals: 'id, name, targetDate',
      activeTimers: 'id',
      settings: 'id',
    });
  }
}

export const db = new LifeTrackerDatabase();

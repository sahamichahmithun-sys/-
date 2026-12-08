export type CategoryType = 'activity' | 'expense' | 'task';

export interface Category {
  id: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
}

export type AccountType = 'cash' | 'bank' | 'mobile';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  startingBalance: number;
}

export interface Activity {
  id: string;
  categoryId: string;
  title: string;
  start: string; // ISO string
  end: string; // ISO string
  durationMin: number;
  note?: string;
  mood?: number; // 1-5
  energy?: number; // 1-5
  tags: string[];
}

export type ExpenseType = 'expense' | 'income' | 'transfer';

export interface Expense {
  id: string;
  type: ExpenseType;
  amount: number;
  categoryId: string;
  accountId: string;
  toAccountId?: string;
  date: string; // ISO string
  note?: string;
  tags: string[];
  linkedActivityId?: string;
  linkedTaskId?: string;
}

export type TaskPriority = 'low' | 'med' | 'high';
export type TaskStatus = 'todo' | 'done';
export type RecurrenceCadence = 'none' | 'daily' | 'weekly' | 'monthly';

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  due?: string; // ISO string
  priority: TaskPriority;
  categoryId: string;
  status: TaskStatus;
  completedAt?: string; // ISO string
  recurrence?: RecurrenceCadence;
  note?: string;
  subtasks: Subtask[];
}

export type HabitPeriod = 'daily' | 'weekly';

export interface Habit {
  id: string;
  name: string;
  targetPerPeriod: number;
  period: HabitPeriod;
  color: string;
  createdAt: string; // ISO string
  log: string[]; // local YYYY-MM-DD keys
}

export interface Budget {
  id: string;
  categoryId: string;
  month: string; // YYYY-MM
  limit: number;
}

export interface RecurringExpenseRule {
  id: string;
  title: string;
  type: 'expense' | 'income';
  amount: number;
  categoryId: string;
  accountId: string;
  cadence: 'daily' | 'weekly' | 'monthly';
  nextDueDate: string; // local YYYY-MM-DD
  active: boolean;
}

export type DebtDirection = 'owed_to_me' | 'i_owe';

export interface DebtRecord {
  id: string;
  person: string;
  direction: DebtDirection;
  amount: number;
  date: string; // ISO string
  note?: string;
  settled: boolean;
  settledAt?: string;
}

export interface ActiveTimer {
  id: 'current';
  categoryId: string;
  title: string;
  start: string; // ISO string
  tags: string[];
  note?: string;
}

export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Legs'
  | 'Shoulders'
  | 'Arms'
  | 'Core'
  | 'Cardio'
  | 'Full Body';

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  isCustom: boolean;
  imageUrl?: string;
  equipment?: string;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  exerciseIds: string[];
}

export interface Workout {
  id: string;
  date: string; // ISO string
  templateId?: string;
  title: string;
  durationMin: number;
  note?: string;
}

export interface WorkoutSet {
  id: string;
  workoutId: string;
  exerciseId: string;
  setNumber: number;
  reps: number;
  weight: number;
  isPR: boolean;
}

export interface BodyMetric {
  id: string;
  date: string; // ISO string
  weight?: number;
  extras: Record<string, number>;
  note?: string;
  photoNote?: string;
}

export interface DailyCheckIn {
  id: string; // local YYYY-MM-DD
  dateKey: string; // local YYYY-MM-DD
  waterGlasses: number;
  waterGoal: number;
  mood?: number; // 1-5
  energy?: number; // 1-5
  journalNote?: string;
  gratitude?: string;
  updatedAt: string; // ISO string
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  color: string;
  targetDate?: string; // local YYYY-MM-DD
  note?: string;
  createdAt: string; // ISO string
}

export type WeekStartDay = 'saturday' | 'sunday' | 'monday';
export type WeightUnit = 'kg' | 'lb';
export type ThemeMode = 'light' | 'dark' | 'auto';
export type AccentTheme = 'indigo' | 'emerald' | 'rose' | 'amber' | 'ocean';

export interface Settings {
  id: 'default';
  currency: string;
  currencySymbol: string;
  weekStart: WeekStartDay;
  weightUnit: WeightUnit;
  theme: ThemeMode;
  accentTheme?: AccentTheme;
  officeWeeklyTargetHours: number;
  gymWeeklyGoal: number;
  dailySpendLimit?: number;
  dailyWaterGoal?: number;
}

export interface TrackerSnapshot {
  categories: Category[];
  accounts: Account[];
  activities: Activity[];
  expenses: Expense[];
  tasks: Task[];
  habits: Habit[];
  budgets: Budget[];
  recurringRules: RecurringExpenseRule[];
  debts: DebtRecord[];
  exercises: Exercise[];
  workoutTemplates: WorkoutTemplate[];
  workouts: Workout[];
  workoutSets: WorkoutSet[];
  bodyMetrics: BodyMetric[];
  dailyCheckIns: DailyCheckIn[];
  savingsGoals: SavingsGoal[];
  activeTimer: ActiveTimer | null;
  settings: Settings;
}

export interface BackupPayload {
  version: 1 | 2 | 3 | 4;
  exportedAt: string;
  categories: Category[];
  accounts: Account[];
  activities: Activity[];
  expenses: Expense[];
  tasks: Task[];
  habits?: Habit[];
  budgets?: Budget[];
  recurringRules?: RecurringExpenseRule[];
  debts?: DebtRecord[];
  exercises?: Exercise[];
  workoutTemplates?: WorkoutTemplate[];
  workouts?: Workout[];
  workoutSets?: WorkoutSet[];
  bodyMetrics?: BodyMetric[];
  dailyCheckIns?: DailyCheckIn[];
  savingsGoals?: SavingsGoal[];
  settings: Settings;
}

export type MainTab = 'today' | 'track' | 'gym' | 'money' | 'insights';
export type QuickAddKind = 'expense' | 'activity' | 'workout' | 'task';

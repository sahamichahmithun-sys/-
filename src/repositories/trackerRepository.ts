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

export type UnsubscribeFn = () => void;

export interface TrackerRepository {
  ensureSeeded(): Promise<void>;
  getSnapshot(): Promise<TrackerSnapshot>;
  subscribe(listener: () => void): UnsubscribeFn;

  saveCategory(category: Category): Promise<void>;
  deleteCategory(id: string): Promise<void>;

  saveAccount(account: Account): Promise<void>;
  deleteAccount(id: string): Promise<void>;

  saveActivity(activity: Activity): Promise<void>;
  deleteActivity(id: string): Promise<void>;

  saveExpense(expense: Expense): Promise<void>;
  deleteExpense(id: string): Promise<void>;

  saveTask(task: Task): Promise<void>;
  deleteTask(id: string): Promise<void>;

  saveHabit(habit: Habit): Promise<void>;
  deleteHabit(id: string): Promise<void>;

  saveBudget(budget: Budget): Promise<void>;
  deleteBudget(id: string): Promise<void>;

  saveRecurringRule(rule: RecurringExpenseRule): Promise<void>;
  deleteRecurringRule(id: string): Promise<void>;

  saveDebt(debt: DebtRecord): Promise<void>;
  deleteDebt(id: string): Promise<void>;

  saveExercise(exercise: Exercise): Promise<void>;
  deleteExercise(id: string): Promise<void>;

  saveWorkoutTemplate(template: WorkoutTemplate): Promise<void>;
  deleteWorkoutTemplate(id: string): Promise<void>;

  saveWorkoutWithSets(workout: Workout, sets: WorkoutSet[]): Promise<void>;
  deleteWorkout(id: string): Promise<void>;

  saveBodyMetric(metric: BodyMetric): Promise<void>;
  deleteBodyMetric(id: string): Promise<void>;

  saveDailyCheckIn(checkIn: DailyCheckIn): Promise<void>;

  saveSavingsGoal(goal: SavingsGoal): Promise<void>;
  deleteSavingsGoal(id: string): Promise<void>;

  setActiveTimer(timer: ActiveTimer | null): Promise<void>;
  saveSettings(settings: Settings): Promise<void>;

  importBackup(payload: BackupPayload): Promise<void>;
  loadDemoWeek(): Promise<void>;
  resetToDefaults(): Promise<void>;
}

import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import {
  buildDemoWeekData,
  DEFAULT_ACCOUNTS,
  DEFAULT_CATEGORIES,
  DEFAULT_EXERCISES,
  DEFAULT_SETTINGS,
  DEFAULT_WORKOUT_TEMPLATES,
} from '../db/seed';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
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

const COLLECTION_LIMIT = 250;
const WORKOUT_SET_LIMIT = 500;
const BATCH_CHUNK_SIZE = 320;
const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

const LOCAL_EXERCISE_IMAGES_KEY = 'dinlipi_custom_exercise_images_v1';

interface HiddenDefaultsState {
  categories: string[];
  accounts: string[];
  exercises: string[];
  workoutTemplates: string[];
}

function readHiddenDefaults(uid: string): HiddenDefaultsState {
  if (typeof window === 'undefined') {
    return { categories: [], accounts: [], exercises: [], workoutTemplates: [] };
  }
  try {
    const raw = window.localStorage.getItem(`dinlipi_hidden_defaults_${uid}`);
    if (!raw) return { categories: [], accounts: [], exercises: [], workoutTemplates: [] };
    const parsed = JSON.parse(raw) as Partial<HiddenDefaultsState>;
    return {
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      exercises: Array.isArray(parsed.exercises) ? parsed.exercises : [],
      workoutTemplates: Array.isArray(parsed.workoutTemplates) ? parsed.workoutTemplates : [],
    };
  } catch {
    return { categories: [], accounts: [], exercises: [], workoutTemplates: [] };
  }
}

function saveHiddenDefaults(uid: string, state: HiddenDefaultsState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`dinlipi_hidden_defaults_${uid}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function readLocalExerciseImages(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_EXERCISE_IMAGES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalExerciseImage(exerciseId: string, imageUrl?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const map = readLocalExerciseImages();
    if (imageUrl) {
      map[exerciseId] = imageUrl;
    } else {
      delete map[exerciseId];
    }
    window.localStorage.setItem(LOCAL_EXERCISE_IMAGES_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function sanitizeId(raw: string | undefined, fallback: string): string {
  const cleaned = (raw ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return VALID_ID_RE.test(cleaned) ? cleaned : fallback;
}

function sanitizeRequiredString(raw: string | undefined, maxLen: number, fallback: string): string {
  const trimmed = (raw ?? '').trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback.slice(0, maxLen);
}

function sanitizeOptionalString(raw: string | undefined, maxLen: number): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : undefined;
}

function sanitizeNum(raw: unknown, min: number, max: number, fallback: number): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeOptionalNum(raw: unknown, min: number, max: number): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  return Math.min(max, Math.max(min, raw));
}

function sanitizeStringList(raw: unknown, maxItems: number, maxItemLen = 64): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .slice(0, maxItems)
    .map((v) => v.trim().slice(0, maxItemLen));
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return new Date().toISOString();
}

function mergeCatalog<T extends { id: string }>(
  defaults: T[],
  cloudItems: T[],
  hiddenIds: string[]
): T[] {
  const hidden = new Set(hiddenIds);
  const byId = new Map<string, T>();
  for (const item of defaults) {
    if (!hidden.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  for (const item of cloudItems) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values());
}

function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((existing) => existing.id === item.id);
  if (idx === -1) return [...list, item];
  const next = [...list];
  next[idx] = item;
  return next;
}

function removeById<T extends { id: string }>(list: T[], id: string): T[] {
  return list.filter((item) => item.id !== id);
}

interface BatchWriteOp {
  path: string;
  data: Record<string, unknown>;
}

export class FirestoreTrackerRepository implements TrackerRepository {
  private readonly uid: string;
  private readonly user: User;
  private listeners = new Set<() => void>();
  private cache: TrackerSnapshot | null = null;
  private parentEnsured = false;
  private profileUnsubscribe: UnsubscribeFn | null = null;
  private lastKnownProfileUpdateMs = 0;

  constructor(user: User) {
    this.user = user;
    this.uid = user.uid;
  }

  private userPath(subpath?: string): string {
    return subpath ? `users/${this.uid}/${subpath}` : `users/${this.uid}`;
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener());
  }

  subscribe(listener: () => void): UnsubscribeFn {
    this.listeners.add(listener);
    if (!this.profileUnsubscribe) {
      this.startProfileListener();
    }
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0 && this.profileUnsubscribe) {
        this.profileUnsubscribe();
        this.profileUnsubscribe = null;
      }
    };
  }

  dispose(): void {
    if (this.profileUnsubscribe) {
      this.profileUnsubscribe();
      this.profileUnsubscribe = null;
    }
    this.listeners.clear();
  }

  private startProfileListener(): void {
    const profileRef = doc(db, 'users', this.uid);
    const path = this.userPath();
    this.profileUnsubscribe = onSnapshot(
      profileRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const updatedAt = data?.updatedAt;
        const updatedMs = updatedAt instanceof Timestamp ? updatedAt.toMillis() : 0;
        if (this.lastKnownProfileUpdateMs > 0 && updatedMs > this.lastKnownProfileUpdateMs) {
          this.lastKnownProfileUpdateMs = updatedMs;
          void this.refreshFromCloud();
        } else if (updatedMs > 0) {
          this.lastKnownProfileUpdateMs = updatedMs;
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
  }

  private async ensureParentUser(): Promise<void> {
    if (this.parentEnsured) return;
    const path = this.userPath();
    const ref = doc(db, 'users', this.uid);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        const displayName = sanitizeRequiredString(
          this.user.displayName ?? 'দিনলিপি User',
          120,
          'দিনলিপি User'
        );
        const photoURL = sanitizeOptionalString(this.user.photoURL ?? undefined, 500);
        await setDoc(
          ref,
          stripUndefined({
            ownerId: this.uid,
            displayName,
            photoURL,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
      this.parentEnsured = true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async ensureSeeded(): Promise<void> {
    await this.ensureParentUser();
    await this.refreshFromCloud();
    await this.processDueRecurringRules();
  }

  async refreshFromCloud(): Promise<TrackerSnapshot> {
    await this.ensureParentUser();
    const hidden = readHiddenDefaults(this.uid);
    const localExerciseImages = readLocalExerciseImages();

    const listCol = async (colName: string, maxDocs = COLLECTION_LIMIT): Promise<DocumentData[]> => {
      const path = this.userPath(colName);
      try {
        const q = query(
          collection(db, 'users', this.uid, colName),
          where('ownerId', '==', this.uid),
          limit(maxDocs)
        );
        const snap = await getDocs(q);
        return snap.docs.map((d) => d.data());
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    };

    const getSingle = async (colName: string, docId: string): Promise<DocumentData | null> => {
      const path = this.userPath(`${colName}/${docId}`);
      try {
        const snap = await getDoc(doc(db, 'users', this.uid, colName, docId));
        return snap.exists() ? snap.data() : null;
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    };

    const [
      catDocs,
      accDocs,
      actDocs,
      expDocs,
      taskDocs,
      habitDocs,
      budgetDocs,
      ruleDocs,
      debtDocs,
      exerciseDocs,
      templateDocs,
      workoutDocs,
      setDocs,
      metricDocs,
      checkInDocs,
      goalDocs,
      timerDoc,
      settingsDoc,
    ] = await Promise.all([
      listCol('categories'),
      listCol('accounts'),
      listCol('activities'),
      listCol('expenses'),
      listCol('tasks'),
      listCol('habits'),
      listCol('budgets'),
      listCol('recurringRules'),
      listCol('debts'),
      listCol('exercises'),
      listCol('workoutTemplates'),
      listCol('workouts'),
      listCol('workoutSets', WORKOUT_SET_LIMIT),
      listCol('bodyMetrics'),
      listCol('dailyCheckIns'),
      listCol('savingsGoals'),
      getSingle('activeTimer', 'current'),
      getSingle('settings', 'default'),
    ]);

    const cloudCategories: Category[] = catDocs.map((d) => ({
      id: String(d.id),
      name: String(d.name),
      type: d.type,
      color: String(d.color),
      icon: String(d.icon),
    }));

    const cloudAccounts: Account[] = accDocs.map((d) => ({
      id: String(d.id),
      name: String(d.name),
      type: d.type,
      startingBalance: Number(d.startingBalance ?? 0),
    }));

    const cloudExercises: Exercise[] = exerciseDocs.map((d) => {
      const id = String(d.id);
      return {
        id,
        name: String(d.name),
        muscleGroup: d.muscleGroup,
        isCustom: Boolean(d.isCustom),
        equipment: typeof d.equipment === 'string' ? d.equipment : undefined,
        imageUrl: localExerciseImages[id],
      };
    });

    const cloudTemplates: WorkoutTemplate[] = templateDocs.map((d) => ({
      id: String(d.id),
      name: String(d.name),
      exerciseIds: Array.isArray(d.exerciseIds) ? d.exerciseIds.map(String) : [],
    }));

    const snapshot: TrackerSnapshot = {
      categories: mergeCatalog(DEFAULT_CATEGORIES, cloudCategories, hidden.categories),
      accounts: mergeCatalog(DEFAULT_ACCOUNTS, cloudAccounts, hidden.accounts),
      activities: actDocs.map((d) => ({
        id: String(d.id),
        categoryId: String(d.categoryId),
        title: String(d.title),
        start: String(d.start),
        end: String(d.end),
        durationMin: Number(d.durationMin ?? 0),
        note: typeof d.note === 'string' ? d.note : undefined,
        mood: typeof d.mood === 'number' ? d.mood : undefined,
        energy: typeof d.energy === 'number' ? d.energy : undefined,
        tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
      })),
      expenses: expDocs.map((d) => ({
        id: String(d.id),
        type: d.type,
        amount: Number(d.amount ?? 0),
        categoryId: String(d.categoryId),
        accountId: String(d.accountId),
        toAccountId: typeof d.toAccountId === 'string' ? d.toAccountId : undefined,
        date: String(d.date),
        note: typeof d.note === 'string' ? d.note : undefined,
        tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
        linkedActivityId: typeof d.linkedActivityId === 'string' ? d.linkedActivityId : undefined,
        linkedTaskId: typeof d.linkedTaskId === 'string' ? d.linkedTaskId : undefined,
      })),
      tasks: taskDocs.map((d) => ({
        id: String(d.id),
        title: String(d.title),
        due: typeof d.due === 'string' ? d.due : undefined,
        priority: d.priority,
        categoryId: String(d.categoryId),
        status: d.status,
        completedAt: typeof d.completedAt === 'string' ? d.completedAt : undefined,
        recurrence: d.recurrence,
        note: typeof d.note === 'string' ? d.note : undefined,
        subtasks: Array.isArray(d.subtasks)
          ? d.subtasks.map((st: Record<string, unknown>) => ({
              id: String(st.id ?? createId()),
              title: String(st.title ?? ''),
              done: Boolean(st.done),
            }))
          : [],
      })),
      habits: habitDocs.map((d) => ({
        id: String(d.id),
        name: String(d.name),
        targetPerPeriod: Number(d.targetPerPeriod ?? 1),
        period: d.period,
        color: String(d.color),
        createdAt: String(d.createdAt),
        log: Array.isArray(d.log) ? d.log.map(String) : [],
      })),
      budgets: budgetDocs.map((d) => ({
        id: String(d.id),
        categoryId: String(d.categoryId),
        month: String(d.month),
        limit: Number(d.limit ?? 0),
      })),
      recurringRules: ruleDocs.map((d) => ({
        id: String(d.id),
        title: String(d.title),
        type: d.type,
        amount: Number(d.amount ?? 0),
        categoryId: String(d.categoryId),
        accountId: String(d.accountId),
        cadence: d.cadence,
        nextDueDate: String(d.nextDueDate),
        active: Boolean(d.active),
      })),
      debts: debtDocs.map((d) => ({
        id: String(d.id),
        person: String(d.person),
        direction: d.direction,
        amount: Number(d.amount ?? 0),
        date: String(d.date),
        note: typeof d.note === 'string' ? d.note : undefined,
        settled: Boolean(d.settled),
        settledAt: typeof d.settledAt === 'string' ? d.settledAt : undefined,
      })),
      exercises: mergeCatalog(DEFAULT_EXERCISES, cloudExercises, hidden.exercises),
      workoutTemplates: mergeCatalog(
        DEFAULT_WORKOUT_TEMPLATES,
        cloudTemplates,
        hidden.workoutTemplates
      ),
      workouts: workoutDocs.map((d) => ({
        id: String(d.id),
        date: String(d.date),
        templateId: typeof d.templateId === 'string' ? d.templateId : undefined,
        title: String(d.title),
        durationMin: Number(d.durationMin ?? 0),
        note: typeof d.note === 'string' ? d.note : undefined,
      })),
      workoutSets: setDocs.map((d) => ({
        id: String(d.id),
        workoutId: String(d.workoutId),
        exerciseId: String(d.exerciseId),
        setNumber: Number(d.setNumber ?? 1),
        reps: Number(d.reps ?? 0),
        weight: Number(d.weight ?? 0),
        isPR: Boolean(d.isPR),
      })),
      bodyMetrics: metricDocs.map((d) => ({
        id: String(d.id),
        date: String(d.date),
        weight: typeof d.weight === 'number' ? d.weight : undefined,
        extras:
          d.extras && typeof d.extras === 'object' ? (d.extras as Record<string, number>) : {},
        note: typeof d.note === 'string' ? d.note : undefined,
        photoNote: typeof d.photoNote === 'string' ? d.photoNote : undefined,
      })),
      dailyCheckIns: checkInDocs.map((d) => ({
        id: String(d.id),
        dateKey: String(d.dateKey),
        waterGlasses: Number(d.waterGlasses ?? 0),
        waterGoal: Number(d.waterGoal ?? 8),
        mood: typeof d.mood === 'number' ? d.mood : undefined,
        energy: typeof d.energy === 'number' ? d.energy : undefined,
        journalNote: typeof d.journalNote === 'string' ? d.journalNote : undefined,
        gratitude: typeof d.gratitude === 'string' ? d.gratitude : undefined,
        updatedAt: timestampToIso(d.updatedAt),
      })),
      savingsGoals: goalDocs.map((d) => ({
        id: String(d.id),
        name: String(d.name),
        targetAmount: Number(d.targetAmount ?? 0),
        savedAmount: Number(d.savedAmount ?? 0),
        color: String(d.color),
        targetDate: typeof d.targetDate === 'string' ? d.targetDate : undefined,
        note: typeof d.note === 'string' ? d.note : undefined,
        createdAt: String(d.createdAt),
      })),
      activeTimer: timerDoc
        ? {
            id: 'current',
            categoryId: String(timerDoc.categoryId),
            title: String(timerDoc.title),
            start: String(timerDoc.start),
            tags: Array.isArray(timerDoc.tags) ? timerDoc.tags.map(String) : [],
            note: typeof timerDoc.note === 'string' ? timerDoc.note : undefined,
          }
        : null,
      settings: settingsDoc
        ? {
            ...DEFAULT_SETTINGS,
            id: 'default',
            currency: String(settingsDoc.currency ?? DEFAULT_SETTINGS.currency),
            currencySymbol: String(settingsDoc.currencySymbol ?? DEFAULT_SETTINGS.currencySymbol),
            weekStart: settingsDoc.weekStart ?? DEFAULT_SETTINGS.weekStart,
            weightUnit: settingsDoc.weightUnit ?? DEFAULT_SETTINGS.weightUnit,
            theme: settingsDoc.theme ?? DEFAULT_SETTINGS.theme,
            accentTheme: settingsDoc.accentTheme ?? DEFAULT_SETTINGS.accentTheme,
            officeWeeklyTargetHours: Number(
              settingsDoc.officeWeeklyTargetHours ?? DEFAULT_SETTINGS.officeWeeklyTargetHours
            ),
            gymWeeklyGoal: Number(settingsDoc.gymWeeklyGoal ?? DEFAULT_SETTINGS.gymWeeklyGoal),
            dailySpendLimit:
              typeof settingsDoc.dailySpendLimit === 'number'
                ? settingsDoc.dailySpendLimit
                : DEFAULT_SETTINGS.dailySpendLimit,
            dailyWaterGoal:
              typeof settingsDoc.dailyWaterGoal === 'number'
                ? settingsDoc.dailyWaterGoal
                : DEFAULT_SETTINGS.dailyWaterGoal,
          }
        : DEFAULT_SETTINGS,
    };

    this.cache = snapshot;
    this.notify();
    return snapshot;
  }

  async getSnapshot(): Promise<TrackerSnapshot> {
    if (this.cache) return this.cache;
    return this.refreshFromCloud();
  }

  // ==================== Entity Payload Sanitizers ====================

  private buildCategoryDoc(category: Category): Record<string, unknown> {
    const id = sanitizeId(category.id, createId());
    return {
      id,
      ownerId: this.uid,
      name: sanitizeRequiredString(category.name, 80, 'Category'),
      type: category.type,
      color: sanitizeRequiredString(category.color, 20, '#4f46e5'),
      icon: sanitizeRequiredString(category.icon, 16, 'tag'),
      updatedAt: serverTimestamp(),
    };
  }

  private buildAccountDoc(account: Account): Record<string, unknown> {
    const id = sanitizeId(account.id, createId());
    return {
      id,
      ownerId: this.uid,
      name: sanitizeRequiredString(account.name, 80, 'Account'),
      type: account.type,
      startingBalance: sanitizeNum(account.startingBalance, -1000000000, 1000000000, 0),
      updatedAt: serverTimestamp(),
    };
  }

  private buildActivityDoc(activity: Activity): Record<string, unknown> {
    const id = sanitizeId(activity.id, createId());
    return stripUndefined({
      id,
      ownerId: this.uid,
      categoryId: sanitizeId(activity.categoryId, 'cat-act-free'),
      title: sanitizeRequiredString(activity.title, 160, 'Activity'),
      start: sanitizeRequiredString(activity.start, 40, new Date().toISOString()),
      end: sanitizeRequiredString(activity.end, 40, new Date().toISOString()),
      durationMin: sanitizeNum(activity.durationMin, 0, 10080, 0),
      note: sanitizeOptionalString(activity.note, 1000),
      mood: sanitizeOptionalNum(activity.mood, 1, 5),
      energy: sanitizeOptionalNum(activity.energy, 1, 5),
      tags: sanitizeStringList(activity.tags, 10),
      updatedAt: serverTimestamp(),
    });
  }

  private buildExpenseDoc(expense: Expense): Record<string, unknown> {
    const id = sanitizeId(expense.id, createId());
    return stripUndefined({
      id,
      ownerId: this.uid,
      type: expense.type,
      amount: sanitizeNum(expense.amount, 0, 1000000000, 0),
      categoryId: sanitizeId(expense.categoryId, 'cat-exp-other'),
      accountId: sanitizeId(expense.accountId, 'acc-cash'),
      toAccountId: sanitizeOptionalString(expense.toAccountId, 128),
      date: sanitizeRequiredString(expense.date, 40, new Date().toISOString()),
      note: sanitizeOptionalString(expense.note, 500),
      tags: sanitizeStringList(expense.tags, 10),
      linkedActivityId: sanitizeOptionalString(expense.linkedActivityId, 128),
      linkedTaskId: sanitizeOptionalString(expense.linkedTaskId, 128),
      updatedAt: serverTimestamp(),
    });
  }

  private buildTaskDoc(task: Task): Record<string, unknown> {
    const id = sanitizeId(task.id, createId());
    const subtasks = (Array.isArray(task.subtasks) ? task.subtasks : []).slice(0, 30).map((st) => ({
      id: sanitizeId(st.id, createId()),
      title: sanitizeRequiredString(st.title, 120, 'Subtask'),
      done: Boolean(st.done),
    }));
    return stripUndefined({
      id,
      ownerId: this.uid,
      title: sanitizeRequiredString(task.title, 200, 'Task'),
      due: sanitizeOptionalString(task.due, 40),
      priority: task.priority,
      categoryId: sanitizeId(task.categoryId, 'cat-tsk-personal'),
      status: task.status,
      completedAt: sanitizeOptionalString(task.completedAt, 40),
      recurrence: task.recurrence,
      note: sanitizeOptionalString(task.note, 1000),
      subtasks,
      updatedAt: serverTimestamp(),
    });
  }

  private buildHabitDoc(habit: Habit): Record<string, unknown> {
    const id = sanitizeId(habit.id, createId());
    return {
      id,
      ownerId: this.uid,
      name: sanitizeRequiredString(habit.name, 120, 'Habit'),
      targetPerPeriod: sanitizeNum(habit.targetPerPeriod, 1, 31, 1),
      period: habit.period,
      color: sanitizeRequiredString(habit.color, 20, '#4f46e5'),
      createdAt: sanitizeRequiredString(habit.createdAt, 40, new Date().toISOString()),
      log: sanitizeStringList(habit.log, 400, 20),
      updatedAt: serverTimestamp(),
    };
  }

  private buildBudgetDoc(budget: Budget): Record<string, unknown> {
    const id = sanitizeId(budget.id, createId());
    return {
      id,
      ownerId: this.uid,
      categoryId: sanitizeId(budget.categoryId, 'cat-exp-other'),
      month: sanitizeRequiredString(budget.month, 10, toLocalDateKey(new Date()).slice(0, 7)),
      limit: sanitizeNum(budget.limit, 0, 1000000000, 0),
      updatedAt: serverTimestamp(),
    };
  }

  private buildRecurringRuleDoc(rule: RecurringExpenseRule): Record<string, unknown> {
    const id = sanitizeId(rule.id, createId());
    return {
      id,
      ownerId: this.uid,
      title: sanitizeRequiredString(rule.title, 120, 'Recurring'),
      type: rule.type,
      amount: sanitizeNum(rule.amount, 0, 1000000000, 0),
      categoryId: sanitizeId(rule.categoryId, 'cat-exp-other'),
      accountId: sanitizeId(rule.accountId, 'acc-cash'),
      cadence: rule.cadence,
      nextDueDate: sanitizeRequiredString(rule.nextDueDate, 20, toLocalDateKey(new Date())),
      active: Boolean(rule.active),
      updatedAt: serverTimestamp(),
    };
  }

  private buildDebtDoc(debt: DebtRecord): Record<string, unknown> {
    const id = sanitizeId(debt.id, createId());
    return stripUndefined({
      id,
      ownerId: this.uid,
      person: sanitizeRequiredString(debt.person, 100, 'Person'),
      direction: debt.direction,
      amount: sanitizeNum(debt.amount, 0, 1000000000, 0),
      date: sanitizeRequiredString(debt.date, 40, new Date().toISOString()),
      note: sanitizeOptionalString(debt.note, 500),
      settled: Boolean(debt.settled),
      settledAt: sanitizeOptionalString(debt.settledAt, 40),
      updatedAt: serverTimestamp(),
    });
  }

  private buildExerciseDoc(exercise: Exercise): Record<string, unknown> {
    const id = sanitizeId(exercise.id, createId());
    // Never write base64 imageUrl blobs to Firestore; store locally instead.
    return stripUndefined({
      id,
      ownerId: this.uid,
      name: sanitizeRequiredString(exercise.name, 120, 'Exercise'),
      muscleGroup: exercise.muscleGroup,
      isCustom: Boolean(exercise.isCustom),
      equipment: sanitizeOptionalString(exercise.equipment, 120),
      updatedAt: serverTimestamp(),
    });
  }

  private buildWorkoutTemplateDoc(template: WorkoutTemplate): Record<string, unknown> {
    const id = sanitizeId(template.id, createId());
    return {
      id,
      ownerId: this.uid,
      name: sanitizeRequiredString(template.name, 120, 'Workout Split'),
      exerciseIds: sanitizeStringList(template.exerciseIds, 30, 128),
      updatedAt: serverTimestamp(),
    };
  }

  private buildWorkoutDoc(workout: Workout): Record<string, unknown> {
    const id = sanitizeId(workout.id, createId());
    return stripUndefined({
      id,
      ownerId: this.uid,
      date: sanitizeRequiredString(workout.date, 40, new Date().toISOString()),
      templateId: sanitizeOptionalString(workout.templateId, 128),
      title: sanitizeRequiredString(workout.title, 160, 'Workout'),
      durationMin: sanitizeNum(workout.durationMin, 0, 1440, 45),
      note: sanitizeOptionalString(workout.note, 1000),
      updatedAt: serverTimestamp(),
    });
  }

  private buildWorkoutSetDoc(set: WorkoutSet): Record<string, unknown> {
    const id = sanitizeId(set.id, createId());
    return {
      id,
      ownerId: this.uid,
      workoutId: sanitizeId(set.workoutId, 'workout'),
      exerciseId: sanitizeId(set.exerciseId, 'ex-bench'),
      setNumber: sanitizeNum(set.setNumber, 1, 100, 1),
      reps: sanitizeNum(set.reps, 0, 1000, 0),
      weight: sanitizeNum(set.weight, 0, 5000, 0),
      isPR: Boolean(set.isPR),
      updatedAt: serverTimestamp(),
    };
  }

  private buildBodyMetricDoc(metric: BodyMetric): Record<string, unknown> {
    const id = sanitizeId(metric.id, createId());
    const extras: Record<string, number> = {};
    if (metric.extras && typeof metric.extras === 'object') {
      for (const [k, v] of Object.entries(metric.extras).slice(0, 15)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          extras[k.slice(0, 40)] = v;
        }
      }
    }
    return stripUndefined({
      id,
      ownerId: this.uid,
      date: sanitizeRequiredString(metric.date, 40, new Date().toISOString()),
      weight: sanitizeOptionalNum(metric.weight, 0, 1000),
      extras,
      note: sanitizeOptionalString(metric.note, 500),
      photoNote: sanitizeOptionalString(metric.photoNote, 200),
      updatedAt: serverTimestamp(),
    });
  }

  private buildDailyCheckInDoc(checkIn: DailyCheckIn): Record<string, unknown> {
    const id = sanitizeId(checkIn.id, checkIn.dateKey || toLocalDateKey(new Date()));
    return stripUndefined({
      id,
      ownerId: this.uid,
      dateKey: sanitizeRequiredString(checkIn.dateKey, 20, id),
      waterGlasses: sanitizeNum(checkIn.waterGlasses, 0, 50, 0),
      waterGoal: sanitizeNum(checkIn.waterGoal, 1, 30, 8),
      mood: sanitizeOptionalNum(checkIn.mood, 1, 5),
      energy: sanitizeOptionalNum(checkIn.energy, 1, 5),
      journalNote: sanitizeOptionalString(checkIn.journalNote, 1500),
      gratitude: sanitizeOptionalString(checkIn.gratitude, 500),
      updatedAt: serverTimestamp(),
    });
  }

  private buildSavingsGoalDoc(goal: SavingsGoal): Record<string, unknown> {
    const id = sanitizeId(goal.id, createId());
    return stripUndefined({
      id,
      ownerId: this.uid,
      name: sanitizeRequiredString(goal.name, 120, 'Savings Goal'),
      targetAmount: sanitizeNum(goal.targetAmount, 0, 1000000000, 0),
      savedAmount: sanitizeNum(goal.savedAmount, 0, 1000000000, 0),
      color: sanitizeRequiredString(goal.color, 20, '#059669'),
      targetDate: sanitizeOptionalString(goal.targetDate, 20),
      note: sanitizeOptionalString(goal.note, 500),
      createdAt: sanitizeRequiredString(goal.createdAt, 40, new Date().toISOString()),
      updatedAt: serverTimestamp(),
    });
  }

  private buildActiveTimerDoc(timer: ActiveTimer): Record<string, unknown> {
    return stripUndefined({
      id: 'current',
      ownerId: this.uid,
      categoryId: sanitizeId(timer.categoryId, 'cat-act-free'),
      title: sanitizeRequiredString(timer.title, 160, 'Timer'),
      start: sanitizeRequiredString(timer.start, 40, new Date().toISOString()),
      tags: sanitizeStringList(timer.tags, 10),
      note: sanitizeOptionalString(timer.note, 500),
      updatedAt: serverTimestamp(),
    });
  }

  private buildSettingsDoc(settings: Settings): Record<string, unknown> {
    return stripUndefined({
      id: 'default',
      ownerId: this.uid,
      currency: sanitizeRequiredString(settings.currency, 10, 'BDT'),
      currencySymbol: sanitizeRequiredString(settings.currencySymbol, 6, '৳'),
      weekStart: settings.weekStart,
      weightUnit: settings.weightUnit,
      theme: settings.theme,
      accentTheme: settings.accentTheme,
      officeWeeklyTargetHours: sanitizeNum(settings.officeWeeklyTargetHours, 0, 168, 40),
      gymWeeklyGoal: sanitizeNum(settings.gymWeeklyGoal, 0, 14, 4),
      dailySpendLimit: sanitizeOptionalNum(settings.dailySpendLimit, 0, 1000000000),
      dailyWaterGoal: sanitizeOptionalNum(settings.dailyWaterGoal, 1, 30),
      updatedAt: serverTimestamp(),
    });
  }

  // ==================== Low-level Write Helpers ====================

  private async writeSingle(
    colName: string,
    docId: string,
    data: Record<string, unknown>
  ): Promise<void> {
    await this.ensureParentUser();
    const path = this.userPath(`${colName}/${docId}`);
    try {
      await setDoc(doc(db, 'users', this.uid, colName, docId), data);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  private async removeSingle(colName: string, docId: string): Promise<void> {
    await this.ensureParentUser();
    const path = this.userPath(`${colName}/${docId}`);
    try {
      await deleteDoc(doc(db, 'users', this.uid, colName, docId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  private async commitBatchOps(ops: BatchWriteOp[]): Promise<void> {
    await this.ensureParentUser();
    for (let i = 0; i < ops.length; i += BATCH_CHUNK_SIZE) {
      const chunk = ops.slice(i, i + BATCH_CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        batch.set(doc(db, op.path), op.data);
      }
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, chunk[0]?.path ?? this.userPath());
      }
    }
  }

  private async processDueRecurringRules(): Promise<void> {
    if (!this.cache) return;
    const todayKey = toLocalDateKey(new Date());
    const dueRules = this.cache.recurringRules.filter(
      (r) => r.active && r.nextDueDate <= todayKey
    );
    if (dueRules.length === 0) return;

    const ops: BatchWriteOp[] = [];
    const newExpenses: Expense[] = [];
    const updatedRules: RecurringExpenseRule[] = [];

    for (const rule of dueRules) {
      let cursor = rule.nextDueDate;
      let safety = 0;
      while (cursor <= todayKey && safety < 12) {
        const [y, m, d] = cursor.split('-').map(Number);
        const iso = new Date(y, m - 1, d, 9, 0, 0, 0).toISOString();
        const expense: Expense = {
          id: createId(),
          type: rule.type,
          amount: rule.amount,
          categoryId: rule.categoryId,
          accountId: rule.accountId,
          date: iso,
          note: `${rule.title} (Recurring)`,
          tags: ['recurring'],
        };
        newExpenses.push(expense);
        ops.push({
          path: this.userPath(`expenses/${expense.id}`),
          data: this.buildExpenseDoc(expense),
        });
        cursor = advanceRecurrenceDate(cursor, rule.cadence);
        safety += 1;
      }
      const nextRule: RecurringExpenseRule = { ...rule, nextDueDate: cursor };
      updatedRules.push(nextRule);
      ops.push({
        path: this.userPath(`recurringRules/${nextRule.id}`),
        data: this.buildRecurringRuleDoc(nextRule),
      });
    }

    await this.commitBatchOps(ops);

    let nextExpenses = this.cache.expenses;
    for (const exp of newExpenses) nextExpenses = upsertById(nextExpenses, exp);
    let nextRules = this.cache.recurringRules;
    for (const rule of updatedRules) nextRules = upsertById(nextRules, rule);

    this.cache = {
      ...this.cache,
      expenses: nextExpenses,
      recurringRules: nextRules,
    };
    this.notify();
  }

  // ==================== TrackerRepository Implementation ====================

  async saveCategory(category: Category): Promise<void> {
    const payload = this.buildCategoryDoc(category);
    await this.writeSingle('categories', String(payload.id), payload);
    const hidden = readHiddenDefaults(this.uid);
    if (hidden.categories.includes(category.id)) {
      hidden.categories = hidden.categories.filter((x) => x !== category.id);
      saveHiddenDefaults(this.uid, hidden);
    }
    if (this.cache) {
      this.cache = { ...this.cache, categories: upsertById(this.cache.categories, category) };
      this.notify();
    }
  }

  async deleteCategory(id: string): Promise<void> {
    await this.removeSingle('categories', id);
    if (DEFAULT_CATEGORIES.some((c) => c.id === id)) {
      const hidden = readHiddenDefaults(this.uid);
      if (!hidden.categories.includes(id)) {
        hidden.categories.push(id);
        saveHiddenDefaults(this.uid, hidden);
      }
    }
    if (this.cache) {
      this.cache = { ...this.cache, categories: removeById(this.cache.categories, id) };
      this.notify();
    }
  }

  async saveAccount(account: Account): Promise<void> {
    const payload = this.buildAccountDoc(account);
    await this.writeSingle('accounts', String(payload.id), payload);
    const hidden = readHiddenDefaults(this.uid);
    if (hidden.accounts.includes(account.id)) {
      hidden.accounts = hidden.accounts.filter((x) => x !== account.id);
      saveHiddenDefaults(this.uid, hidden);
    }
    if (this.cache) {
      this.cache = { ...this.cache, accounts: upsertById(this.cache.accounts, account) };
      this.notify();
    }
  }

  async deleteAccount(id: string): Promise<void> {
    await this.removeSingle('accounts', id);
    if (DEFAULT_ACCOUNTS.some((a) => a.id === id)) {
      const hidden = readHiddenDefaults(this.uid);
      if (!hidden.accounts.includes(id)) {
        hidden.accounts.push(id);
        saveHiddenDefaults(this.uid, hidden);
      }
    }
    if (this.cache) {
      this.cache = { ...this.cache, accounts: removeById(this.cache.accounts, id) };
      this.notify();
    }
  }

  async saveActivity(activity: Activity): Promise<void> {
    const payload = this.buildActivityDoc(activity);
    await this.writeSingle('activities', String(payload.id), payload);
    if (this.cache) {
      this.cache = { ...this.cache, activities: upsertById(this.cache.activities, activity) };
      this.notify();
    }
  }

  async deleteActivity(id: string): Promise<void> {
    await this.removeSingle('activities', id);
    if (this.cache) {
      this.cache = { ...this.cache, activities: removeById(this.cache.activities, id) };
      this.notify();
    }
  }

  async saveExpense(expense: Expense): Promise<void> {
    const payload = this.buildExpenseDoc(expense);
    await this.writeSingle('expenses', String(payload.id), payload);
    if (this.cache) {
      this.cache = { ...this.cache, expenses: upsertById(this.cache.expenses, expense) };
      this.notify();
    }
  }

  async deleteExpense(id: string): Promise<void> {
    await this.removeSingle('expenses', id);
    if (this.cache) {
      this.cache = { ...this.cache, expenses: removeById(this.cache.expenses, id) };
      this.notify();
    }
  }

  async saveTask(task: Task): Promise<void> {
    const payload = this.buildTaskDoc(task);
    await this.writeSingle('tasks', String(payload.id), payload);
    if (this.cache) {
      this.cache = { ...this.cache, tasks: upsertById(this.cache.tasks, task) };
      this.notify();
    }
  }

  async deleteTask(id: string): Promise<void> {
    await this.removeSingle('tasks', id);
    if (this.cache) {
      this.cache = { ...this.cache, tasks: removeById(this.cache.tasks, id) };
      this.notify();
    }
  }

  async saveHabit(habit: Habit): Promise<void> {
    const existing = this.cache?.habits.find((h) => h.id === habit.id);
    const preservedHabit: Habit = existing ? { ...habit, createdAt: existing.createdAt } : habit;
    const payload = this.buildHabitDoc(preservedHabit);
    await this.writeSingle('habits', String(payload.id), payload);
    if (this.cache) {
      this.cache = { ...this.cache, habits: upsertById(this.cache.habits, preservedHabit) };
      this.notify();
    }
  }

  async deleteHabit(id: string): Promise<void> {
    await this.removeSingle('habits', id);
    if (this.cache) {
      this.cache = { ...this.cache, habits: removeById(this.cache.habits, id) };
      this.notify();
    }
  }

  async saveBudget(budget: Budget): Promise<void> {
    const payload = this.buildBudgetDoc(budget);
    await this.writeSingle('budgets', String(payload.id), payload);
    if (this.cache) {
      this.cache = { ...this.cache, budgets: upsertById(this.cache.budgets, budget) };
      this.notify();
    }
  }

  async deleteBudget(id: string): Promise<void> {
    await this.removeSingle('budgets', id);
    if (this.cache) {
      this.cache = { ...this.cache, budgets: removeById(this.cache.budgets, id) };
      this.notify();
    }
  }

  async saveRecurringRule(rule: RecurringExpenseRule): Promise<void> {
    const payload = this.buildRecurringRuleDoc(rule);
    await this.writeSingle('recurringRules', String(payload.id), payload);
    if (this.cache) {
      this.cache = {
        ...this.cache,
        recurringRules: upsertById(this.cache.recurringRules, rule),
      };
    }
    await this.processDueRecurringRules();
    this.notify();
  }

  async deleteRecurringRule(id: string): Promise<void> {
    await this.removeSingle('recurringRules', id);
    if (this.cache) {
      this.cache = { ...this.cache, recurringRules: removeById(this.cache.recurringRules, id) };
      this.notify();
    }
  }

  async saveDebt(debt: DebtRecord): Promise<void> {
    const payload = this.buildDebtDoc(debt);
    await this.writeSingle('debts', String(payload.id), payload);
    if (this.cache) {
      this.cache = { ...this.cache, debts: upsertById(this.cache.debts, debt) };
      this.notify();
    }
  }

  async deleteDebt(id: string): Promise<void> {
    await this.removeSingle('debts', id);
    if (this.cache) {
      this.cache = { ...this.cache, debts: removeById(this.cache.debts, id) };
      this.notify();
    }
  }

  async saveExercise(exercise: Exercise): Promise<void> {
    saveLocalExerciseImage(exercise.id, exercise.imageUrl);
    const payload = this.buildExerciseDoc(exercise);
    await this.writeSingle('exercises', String(payload.id), payload);
    const hidden = readHiddenDefaults(this.uid);
    if (hidden.exercises.includes(exercise.id)) {
      hidden.exercises = hidden.exercises.filter((x) => x !== exercise.id);
      saveHiddenDefaults(this.uid, hidden);
    }
    if (this.cache) {
      this.cache = { ...this.cache, exercises: upsertById(this.cache.exercises, exercise) };
      this.notify();
    }
  }

  async deleteExercise(id: string): Promise<void> {
    saveLocalExerciseImage(id, undefined);
    await this.removeSingle('exercises', id);
    if (DEFAULT_EXERCISES.some((e) => e.id === id)) {
      const hidden = readHiddenDefaults(this.uid);
      if (!hidden.exercises.includes(id)) {
        hidden.exercises.push(id);
        saveHiddenDefaults(this.uid, hidden);
      }
    }
    if (this.cache) {
      this.cache = { ...this.cache, exercises: removeById(this.cache.exercises, id) };
      this.notify();
    }
  }

  async saveWorkoutTemplate(template: WorkoutTemplate): Promise<void> {
    const payload = this.buildWorkoutTemplateDoc(template);
    await this.writeSingle('workoutTemplates', String(payload.id), payload);
    const hidden = readHiddenDefaults(this.uid);
    if (hidden.workoutTemplates.includes(template.id)) {
      hidden.workoutTemplates = hidden.workoutTemplates.filter((x) => x !== template.id);
      saveHiddenDefaults(this.uid, hidden);
    }
    if (this.cache) {
      this.cache = {
        ...this.cache,
        workoutTemplates: upsertById(this.cache.workoutTemplates, template),
      };
      this.notify();
    }
  }

  async deleteWorkoutTemplate(id: string): Promise<void> {
    await this.removeSingle('workoutTemplates', id);
    if (DEFAULT_WORKOUT_TEMPLATES.some((t) => t.id === id)) {
      const hidden = readHiddenDefaults(this.uid);
      if (!hidden.workoutTemplates.includes(id)) {
        hidden.workoutTemplates.push(id);
        saveHiddenDefaults(this.uid, hidden);
      }
    }
    if (this.cache) {
      this.cache = {
        ...this.cache,
        workoutTemplates: removeById(this.cache.workoutTemplates, id),
      };
      this.notify();
    }
  }

  async saveWorkoutWithSets(workout: Workout, sets: WorkoutSet[]): Promise<void> {
    await this.ensureParentUser();
    const oldSetIds = (this.cache?.workoutSets ?? [])
      .filter((s) => s.workoutId === workout.id)
      .map((s) => s.id);
    const newSetIds = new Set(sets.map((s) => s.id));
    const removedSetIds = oldSetIds.filter((id) => !newSetIds.has(id));

    const batch = writeBatch(db);
    const workoutPath = this.userPath(`workouts/${workout.id}`);
    batch.set(doc(db, workoutPath), this.buildWorkoutDoc(workout));

    for (const removedId of removedSetIds) {
      batch.delete(doc(db, this.userPath(`workoutSets/${removedId}`)));
    }
    for (const set of sets) {
      batch.set(doc(db, this.userPath(`workoutSets/${set.id}`)), this.buildWorkoutSetDoc(set));
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, workoutPath);
    }

    if (this.cache) {
      const remainingSets = this.cache.workoutSets.filter((s) => s.workoutId !== workout.id);
      this.cache = {
        ...this.cache,
        workouts: upsertById(this.cache.workouts, workout),
        workoutSets: [...remainingSets, ...sets],
      };
      this.notify();
    }
  }

  async deleteWorkout(id: string): Promise<void> {
    await this.ensureParentUser();
    const setIds = (this.cache?.workoutSets ?? [])
      .filter((s) => s.workoutId === id)
      .map((s) => s.id);

    const batch = writeBatch(db);
    const workoutPath = this.userPath(`workouts/${id}`);
    batch.delete(doc(db, workoutPath));
    for (const setId of setIds) {
      batch.delete(doc(db, this.userPath(`workoutSets/${setId}`)));
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, workoutPath);
    }

    if (this.cache) {
      this.cache = {
        ...this.cache,
        workouts: removeById(this.cache.workouts, id),
        workoutSets: this.cache.workoutSets.filter((s) => s.workoutId !== id),
      };
      this.notify();
    }
  }

  async saveBodyMetric(metric: BodyMetric): Promise<void> {
    const payload = this.buildBodyMetricDoc(metric);
    await this.writeSingle('bodyMetrics', String(payload.id), payload);
    if (this.cache) {
      this.cache = { ...this.cache, bodyMetrics: upsertById(this.cache.bodyMetrics, metric) };
      this.notify();
    }
  }

  async deleteBodyMetric(id: string): Promise<void> {
    await this.removeSingle('bodyMetrics', id);
    if (this.cache) {
      this.cache = { ...this.cache, bodyMetrics: removeById(this.cache.bodyMetrics, id) };
      this.notify();
    }
  }

  async saveDailyCheckIn(checkIn: DailyCheckIn): Promise<void> {
    const payload = this.buildDailyCheckInDoc(checkIn);
    await this.writeSingle('dailyCheckIns', String(payload.id), payload);
    if (this.cache) {
      this.cache = {
        ...this.cache,
        dailyCheckIns: upsertById(this.cache.dailyCheckIns, checkIn),
      };
      this.notify();
    }
  }

  async saveSavingsGoal(goal: SavingsGoal): Promise<void> {
    const existing = this.cache?.savingsGoals.find((g) => g.id === goal.id);
    const preservedGoal: SavingsGoal = existing
      ? { ...goal, createdAt: existing.createdAt }
      : goal;
    const payload = this.buildSavingsGoalDoc(preservedGoal);
    await this.writeSingle('savingsGoals', String(payload.id), payload);
    if (this.cache) {
      this.cache = {
        ...this.cache,
        savingsGoals: upsertById(this.cache.savingsGoals, preservedGoal),
      };
      this.notify();
    }
  }

  async deleteSavingsGoal(id: string): Promise<void> {
    await this.removeSingle('savingsGoals', id);
    if (this.cache) {
      this.cache = { ...this.cache, savingsGoals: removeById(this.cache.savingsGoals, id) };
      this.notify();
    }
  }

  async setActiveTimer(timer: ActiveTimer | null): Promise<void> {
    if (timer === null) {
      await this.removeSingle('activeTimer', 'current');
    } else {
      const payload = this.buildActiveTimerDoc(timer);
      await this.writeSingle('activeTimer', 'current', payload);
    }
    if (this.cache) {
      this.cache = { ...this.cache, activeTimer: timer };
      this.notify();
    }
  }

  async saveSettings(settings: Settings): Promise<void> {
    const payload = this.buildSettingsDoc(settings);
    await this.writeSingle('settings', 'default', payload);
    if (this.cache) {
      this.cache = { ...this.cache, settings };
      this.notify();
    }
  }

  async syncFromLocal(localSnapshot: TrackerSnapshot): Promise<number> {
    const ops: BatchWriteOp[] = [];
    const defaultCatIds = new Set(DEFAULT_CATEGORIES.map((c) => c.id));
    const defaultAccIds = new Set(DEFAULT_ACCOUNTS.map((a) => a.id));
    const defaultExIds = new Set(DEFAULT_EXERCISES.map((e) => e.id));
    const defaultTplIds = new Set(DEFAULT_WORKOUT_TEMPLATES.map((t) => t.id));

    for (const cat of localSnapshot.categories) {
      const def = DEFAULT_CATEGORIES.find((d) => d.id === cat.id);
      if (!defaultCatIds.has(cat.id) || (def && JSON.stringify(def) !== JSON.stringify(cat))) {
        ops.push({ path: this.userPath(`categories/${cat.id}`), data: this.buildCategoryDoc(cat) });
      }
    }
    for (const acc of localSnapshot.accounts) {
      const def = DEFAULT_ACCOUNTS.find((d) => d.id === acc.id);
      if (!defaultAccIds.has(acc.id) || (def && JSON.stringify(def) !== JSON.stringify(acc))) {
        ops.push({ path: this.userPath(`accounts/${acc.id}`), data: this.buildAccountDoc(acc) });
      }
    }
    for (const act of localSnapshot.activities) {
      ops.push({ path: this.userPath(`activities/${act.id}`), data: this.buildActivityDoc(act) });
    }
    for (const exp of localSnapshot.expenses) {
      ops.push({ path: this.userPath(`expenses/${exp.id}`), data: this.buildExpenseDoc(exp) });
    }
    for (const task of localSnapshot.tasks) {
      ops.push({ path: this.userPath(`tasks/${task.id}`), data: this.buildTaskDoc(task) });
    }
    for (const habit of localSnapshot.habits) {
      ops.push({ path: this.userPath(`habits/${habit.id}`), data: this.buildHabitDoc(habit) });
    }
    for (const b of localSnapshot.budgets) {
      ops.push({ path: this.userPath(`budgets/${b.id}`), data: this.buildBudgetDoc(b) });
    }
    for (const r of localSnapshot.recurringRules) {
      ops.push({
        path: this.userPath(`recurringRules/${r.id}`),
        data: this.buildRecurringRuleDoc(r),
      });
    }
    for (const d of localSnapshot.debts) {
      ops.push({ path: this.userPath(`debts/${d.id}`), data: this.buildDebtDoc(d) });
    }
    for (const ex of localSnapshot.exercises) {
      if (ex.imageUrl) saveLocalExerciseImage(ex.id, ex.imageUrl);
      if (!defaultExIds.has(ex.id) || ex.isCustom) {
        ops.push({ path: this.userPath(`exercises/${ex.id}`), data: this.buildExerciseDoc(ex) });
      }
    }
    for (const tpl of localSnapshot.workoutTemplates) {
      const def = DEFAULT_WORKOUT_TEMPLATES.find((d) => d.id === tpl.id);
      if (!defaultTplIds.has(tpl.id) || (def && JSON.stringify(def) !== JSON.stringify(tpl))) {
        ops.push({
          path: this.userPath(`workoutTemplates/${tpl.id}`),
          data: this.buildWorkoutTemplateDoc(tpl),
        });
      }
    }
    for (const w of localSnapshot.workouts) {
      ops.push({ path: this.userPath(`workouts/${w.id}`), data: this.buildWorkoutDoc(w) });
    }
    for (const s of localSnapshot.workoutSets) {
      ops.push({ path: this.userPath(`workoutSets/${s.id}`), data: this.buildWorkoutSetDoc(s) });
    }
    for (const m of localSnapshot.bodyMetrics) {
      ops.push({ path: this.userPath(`bodyMetrics/${m.id}`), data: this.buildBodyMetricDoc(m) });
    }
    for (const ci of localSnapshot.dailyCheckIns) {
      ops.push({
        path: this.userPath(`dailyCheckIns/${ci.id}`),
        data: this.buildDailyCheckInDoc(ci),
      });
    }
    for (const g of localSnapshot.savingsGoals) {
      ops.push({ path: this.userPath(`savingsGoals/${g.id}`), data: this.buildSavingsGoalDoc(g) });
    }
    if (localSnapshot.activeTimer) {
      ops.push({
        path: this.userPath('activeTimer/current'),
        data: this.buildActiveTimerDoc(localSnapshot.activeTimer),
      });
    }
    ops.push({
      path: this.userPath('settings/default'),
      data: this.buildSettingsDoc(localSnapshot.settings),
    });

    await this.commitBatchOps(ops);
    await this.refreshFromCloud();
    return ops.length;
  }

  async importBackup(payload: BackupPayload): Promise<void> {
    const pseudoSnapshot: TrackerSnapshot = {
      categories: payload.categories,
      accounts: payload.accounts,
      activities: payload.activities,
      expenses: payload.expenses,
      tasks: payload.tasks,
      habits: payload.habits ?? [],
      budgets: payload.budgets ?? [],
      recurringRules: payload.recurringRules ?? [],
      debts: payload.debts ?? [],
      exercises: payload.exercises ?? DEFAULT_EXERCISES,
      workoutTemplates: payload.workoutTemplates ?? DEFAULT_WORKOUT_TEMPLATES,
      workouts: payload.workouts ?? [],
      workoutSets: payload.workoutSets ?? [],
      bodyMetrics: payload.bodyMetrics ?? [],
      dailyCheckIns: payload.dailyCheckIns ?? [],
      savingsGoals: payload.savingsGoals ?? [],
      activeTimer: null,
      settings: { ...DEFAULT_SETTINGS, ...payload.settings },
    };
    await this.syncFromLocal(pseudoSnapshot);
  }

  async loadDemoWeek(): Promise<void> {
    const demo = buildDemoWeekData();
    const ops: BatchWriteOp[] = [
      ...demo.activities.map((a) => ({
        path: this.userPath(`activities/${a.id}`),
        data: this.buildActivityDoc(a),
      })),
      ...demo.expenses.map((e) => ({
        path: this.userPath(`expenses/${e.id}`),
        data: this.buildExpenseDoc(e),
      })),
      ...demo.tasks.map((t) => ({
        path: this.userPath(`tasks/${t.id}`),
        data: this.buildTaskDoc(t),
      })),
      ...demo.habits.map((h) => ({
        path: this.userPath(`habits/${h.id}`),
        data: this.buildHabitDoc(h),
      })),
      ...demo.budgets.map((b) => ({
        path: this.userPath(`budgets/${b.id}`),
        data: this.buildBudgetDoc(b),
      })),
      ...demo.debts.map((d) => ({
        path: this.userPath(`debts/${d.id}`),
        data: this.buildDebtDoc(d),
      })),
      ...demo.workouts.map((w) => ({
        path: this.userPath(`workouts/${w.id}`),
        data: this.buildWorkoutDoc(w),
      })),
      ...demo.workoutSets.map((s) => ({
        path: this.userPath(`workoutSets/${s.id}`),
        data: this.buildWorkoutSetDoc(s),
      })),
      ...demo.bodyMetrics.map((m) => ({
        path: this.userPath(`bodyMetrics/${m.id}`),
        data: this.buildBodyMetricDoc(m),
      })),
      ...demo.dailyCheckIns.map((ci) => ({
        path: this.userPath(`dailyCheckIns/${ci.id}`),
        data: this.buildDailyCheckInDoc(ci),
      })),
      ...demo.savingsGoals.map((g) => ({
        path: this.userPath(`savingsGoals/${g.id}`),
        data: this.buildSavingsGoalDoc(g),
      })),
    ];

    await this.commitBatchOps(ops);
    await this.refreshFromCloud();
  }

  async resetToDefaults(): Promise<void> {
    await this.ensureParentUser();
    const collections = [
      'categories',
      'accounts',
      'activities',
      'expenses',
      'tasks',
      'habits',
      'budgets',
      'recurringRules',
      'debts',
      'exercises',
      'workoutTemplates',
      'workouts',
      'workoutSets',
      'bodyMetrics',
      'dailyCheckIns',
      'savingsGoals',
    ];

    const deletePaths: string[] = [];
    for (const colName of collections) {
      const path = this.userPath(colName);
      try {
        const q = query(
          collection(db, 'users', this.uid, colName),
          where('ownerId', '==', this.uid),
          limit(WORKOUT_SET_LIMIT)
        );
        const snap = await getDocs(q);
        snap.docs.forEach((d) => deletePaths.push(this.userPath(`${colName}/${d.id}`)));
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }

    for (let i = 0; i < deletePaths.length; i += BATCH_CHUNK_SIZE) {
      const chunk = deletePaths.slice(i, i + BATCH_CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((p) => batch.delete(doc(db, p)));
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, chunk[0] ?? this.userPath());
      }
    }

    await this.removeSingle('activeTimer', 'current');
    await this.writeSingle('settings', 'default', this.buildSettingsDoc(DEFAULT_SETTINGS));
    saveHiddenDefaults(this.uid, {
      categories: [],
      accounts: [],
      exercises: [],
      workoutTemplates: [],
    });

    await this.refreshFromCloud();
  }
}

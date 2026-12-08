import type {
  Account,
  Activity,
  BackupPayload,
  Category,
  Exercise,
  Expense,
  Task,
  TrackerSnapshot,
  Workout,
  WorkoutSet,
} from '../types/models';

function escapeCsvCell(value: string | number | boolean | undefined): string {
  const str = value === undefined ? '' : String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function expensesToCsv(
  expenses: Expense[],
  categories: Category[],
  accounts: Account[]
): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const accMap = new Map(accounts.map((a) => [a.id, a.name]));

  const headers = [
    'id',
    'date',
    'type',
    'amount',
    'category',
    'account',
    'toAccount',
    'note',
    'tags',
    'linkedActivityId',
    'linkedTaskId',
  ];

  const rows = expenses.map((e) => [
    e.id,
    e.date,
    e.type,
    e.amount,
    catMap.get(e.categoryId) ?? e.categoryId,
    accMap.get(e.accountId) ?? e.accountId,
    e.toAccountId ? (accMap.get(e.toAccountId) ?? e.toAccountId) : '',
    e.note ?? '',
    e.tags.join(';'),
    e.linkedActivityId ?? '',
    e.linkedTaskId ?? '',
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function activitiesToCsv(activities: Activity[], categories: Category[]): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const headers = [
    'id',
    'title',
    'category',
    'start',
    'end',
    'durationMin',
    'mood',
    'energy',
    'tags',
    'note',
  ];

  const rows = activities.map((a) => [
    a.id,
    a.title,
    catMap.get(a.categoryId) ?? a.categoryId,
    a.start,
    a.end,
    a.durationMin,
    a.mood ?? '',
    a.energy ?? '',
    a.tags.join(';'),
    a.note ?? '',
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function tasksToCsv(tasks: Task[], categories: Category[]): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const headers = ['id', 'title', 'category', 'priority', 'status', 'recurrence', 'due', 'completedAt', 'note'];

  const rows = tasks.map((t) => [
    t.id,
    t.title,
    catMap.get(t.categoryId) ?? t.categoryId,
    t.priority,
    t.status,
    t.recurrence ?? 'none',
    t.due ?? '',
    t.completedAt ?? '',
    t.note ?? '',
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function workoutsToCsv(
  workouts: Workout[],
  sets: WorkoutSet[],
  exercises: Exercise[]
): string {
  const workoutMap = new Map(workouts.map((w) => [w.id, w]));
  const exMap = new Map(exercises.map((e) => [e.id, e]));

  const headers = [
    'workoutId',
    'date',
    'workoutTitle',
    'durationMin',
    'exercise',
    'muscleGroup',
    'setNumber',
    'weight',
    'reps',
    'isPR',
  ];

  const rows = sets.map((s) => {
    const w = workoutMap.get(s.workoutId);
    const ex = exMap.get(s.exerciseId);
    return [
      s.workoutId,
      w?.date ?? '',
      w?.title ?? '',
      w?.durationMin ?? '',
      ex?.name ?? s.exerciseId,
      ex?.muscleGroup ?? '',
      s.setNumber,
      s.weight,
      s.reps,
      s.isPR,
    ];
  });

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function createBackupPayload(snapshot: TrackerSnapshot): BackupPayload {
  return {
    version: 4,
    exportedAt: new Date().toISOString(),
    categories: snapshot.categories,
    accounts: snapshot.accounts,
    activities: snapshot.activities,
    expenses: snapshot.expenses,
    tasks: snapshot.tasks,
    habits: snapshot.habits,
    budgets: snapshot.budgets,
    recurringRules: snapshot.recurringRules,
    debts: snapshot.debts,
    exercises: snapshot.exercises,
    workoutTemplates: snapshot.workoutTemplates,
    workouts: snapshot.workouts,
    workoutSets: snapshot.workoutSets,
    bodyMetrics: snapshot.bodyMetrics,
    dailyCheckIns: snapshot.dailyCheckIns,
    savingsGoals: snapshot.savingsGoals,
    settings: snapshot.settings,
  };
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function parseBackupJson(rawText: string): BackupPayload {
  const parsed: unknown = JSON.parse(rawText);
  if (!isRecord(parsed)) {
    throw new Error('Invalid backup format.');
  }

  if (
    (parsed.version !== 1 &&
      parsed.version !== 2 &&
      parsed.version !== 3 &&
      parsed.version !== 4) ||
    !Array.isArray(parsed.categories) ||
    !Array.isArray(parsed.accounts) ||
    !Array.isArray(parsed.activities) ||
    !Array.isArray(parsed.expenses) ||
    !Array.isArray(parsed.tasks) ||
    !isRecord(parsed.settings)
  ) {
    throw new Error('Backup file is missing required fields or has an unsupported version.');
  }

  return parsed as unknown as BackupPayload;
}

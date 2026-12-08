import type {
  Account,
  Activity,
  BodyMetric,
  Budget,
  Category,
  DailyCheckIn,
  DebtRecord,
  Exercise,
  Expense,
  Habit,
  SavingsGoal,
  Settings,
  Task,
  Workout,
  WorkoutSet,
  WorkoutTemplate,
} from '../types/models';
import { shiftDateKey, toLocalDateKey } from '../utils/date';

export const DEFAULT_SETTINGS: Settings = {
  id: 'default',
  currency: 'BDT',
  currencySymbol: '৳',
  weekStart: 'saturday',
  weightUnit: 'kg',
  theme: 'auto',
  accentTheme: 'indigo',
  officeWeeklyTargetHours: 40,
  gymWeeklyGoal: 4,
  dailySpendLimit: 1500,
  dailyWaterGoal: 8,
};

export const DEFAULT_CATEGORIES: Category[] = [
  // Activity categories
  { id: 'cat-act-office', name: 'Office/Work', type: 'activity', color: '#4f46e5', icon: '💼' },
  { id: 'cat-act-gym', name: 'Gym', type: 'activity', color: '#dc2626', icon: '🏋️' },
  { id: 'cat-act-study', name: 'Study', type: 'activity', color: '#0284c7', icon: '📚' },
  { id: 'cat-act-free', name: 'Free time', type: 'activity', color: '#059669', icon: '🎮' },
  { id: 'cat-act-social', name: 'Social', type: 'activity', color: '#d97706', icon: '🍽️' },
  { id: 'cat-act-travel', name: 'Travel/Commute', type: 'activity', color: '#64748b', icon: '🚌' },
  { id: 'cat-act-sleep', name: 'Sleep', type: 'activity', color: '#6366f1', icon: '😴' },
  { id: 'cat-act-chores', name: 'Chores', type: 'activity', color: '#0d9488', icon: '🧹' },
  { id: 'cat-act-hobby', name: 'Hobby', type: 'activity', color: '#db2777', icon: '🎨' },

  // Expense categories
  { id: 'cat-exp-food', name: 'Food', type: 'expense', color: '#ea580c', icon: '🍛' },
  { id: 'cat-exp-transport', name: 'Transport', type: 'expense', color: '#2563eb', icon: '🛺' },
  { id: 'cat-exp-bills', name: 'Bills', type: 'expense', color: '#ca8a04', icon: '💡' },
  { id: 'cat-exp-rent', name: 'Rent', type: 'expense', color: '#7c3aed', icon: '🏠' },
  { id: 'cat-exp-shopping', name: 'Shopping', type: 'expense', color: '#db2777', icon: '🛍️' },
  { id: 'cat-exp-health', name: 'Health', type: 'expense', color: '#059669', icon: '🩺' },
  { id: 'cat-exp-gym', name: 'Gym/Fitness', type: 'expense', color: '#dc2626', icon: '💪' },
  { id: 'cat-exp-education', name: 'Education', type: 'expense', color: '#0284c7', icon: '🎓' },
  { id: 'cat-exp-entertainment', name: 'Entertainment', type: 'expense', color: '#9333ea', icon: '🎬' },
  { id: 'cat-exp-gifts', name: 'Gifts', type: 'expense', color: '#e11d48', icon: '🎁' },
  { id: 'cat-exp-savings', name: 'Savings', type: 'expense', color: '#16a34a', icon: '🏦' },
  { id: 'cat-exp-income', name: 'Salary/Income', type: 'expense', color: '#15803d', icon: '💵' },

  // Task categories
  { id: 'cat-tsk-work', name: 'Work', type: 'task', color: '#4f46e5', icon: '📌' },
  { id: 'cat-tsk-personal', name: 'Personal', type: 'task', color: '#059669', icon: '✅' },
  { id: 'cat-tsk-errands', name: 'Errands', type: 'task', color: '#d97706', icon: '🛒' },
  { id: 'cat-tsk-health', name: 'Health', type: 'task', color: '#dc2626', icon: '❤️' },
];

export const DEFAULT_ACCOUNTS: Account[] = [
  { id: 'acc-cash', name: 'Cash', type: 'cash', startingBalance: 0 },
  { id: 'acc-bank', name: 'Bank', type: 'bank', startingBalance: 0 },
  { id: 'acc-bkash', name: 'bKash / Mobile', type: 'mobile', startingBalance: 0 },
];

export const DEFAULT_EXERCISES: Exercise[] = [
  // Chest
  { id: 'ex-bench-press', name: 'Barbell Bench Press', muscleGroup: 'Chest', isCustom: false, equipment: 'Barbell · Flat Bench' },
  { id: 'ex-db-bench-press', name: 'Dumbbell Bench Press', muscleGroup: 'Chest', isCustom: false, equipment: 'Dumbbells · Flat Bench' },
  { id: 'ex-incline-db-press', name: 'Incline Dumbbell Press', muscleGroup: 'Chest', isCustom: false, equipment: 'Dumbbells · 30° Incline' },
  { id: 'ex-db-fly', name: 'Dumbbell Chest Fly', muscleGroup: 'Chest', isCustom: false, equipment: 'Dumbbells · Flat Bench' },
  { id: 'ex-cable-fly', name: 'Cable Chest Fly', muscleGroup: 'Chest', isCustom: false, equipment: 'Dual Cable Pulley' },
  { id: 'ex-push-up', name: 'Push-Up', muscleGroup: 'Chest', isCustom: false, equipment: 'Bodyweight' },

  // Back
  { id: 'ex-deadlift', name: 'Deadlift', muscleGroup: 'Back', isCustom: false, equipment: 'Barbell · Floor' },
  { id: 'ex-pull-up', name: 'Pull-Up', muscleGroup: 'Back', isCustom: false, equipment: 'Pull-Up Bar' },
  { id: 'ex-lat-pulldown', name: 'Lat Pulldown', muscleGroup: 'Back', isCustom: false, equipment: 'Cable Pulldown' },
  { id: 'ex-barbell-row', name: 'Barbell Row', muscleGroup: 'Back', isCustom: false, equipment: 'Barbell · Bent-Over' },
  { id: 'ex-db-row', name: 'Single-Arm Dumbbell Row', muscleGroup: 'Back', isCustom: false, equipment: 'Dumbbell · Bench' },
  { id: 'ex-db-pullover', name: 'Dumbbell Pullover', muscleGroup: 'Back', isCustom: false, equipment: 'Dumbbell · Flat Bench' },
  { id: 'ex-seated-cable-row', name: 'Seated Cable Row', muscleGroup: 'Back', isCustom: false, equipment: 'Cable Row' },

  // Legs
  { id: 'ex-squat', name: 'Barbell Back Squat', muscleGroup: 'Legs', isCustom: false, equipment: 'Barbell · Power Rack' },
  { id: 'ex-db-goblet-squat', name: 'Dumbbell Goblet Squat', muscleGroup: 'Legs', isCustom: false, equipment: 'Dumbbell · Front Hold' },
  { id: 'ex-db-bulgarian-split-squat', name: 'Bulgarian Split Squat', muscleGroup: 'Legs', isCustom: false, equipment: 'Dumbbells · Bench' },
  { id: 'ex-db-walking-lunge', name: 'Dumbbell Walking Lunges', muscleGroup: 'Legs', isCustom: false, equipment: 'Dumbbells' },
  { id: 'ex-db-rdl', name: 'Dumbbell Romanian Deadlift', muscleGroup: 'Legs', isCustom: false, equipment: 'Dumbbells · Hip Hinge' },
  { id: 'ex-db-step-up', name: 'Dumbbell Step-Ups', muscleGroup: 'Legs', isCustom: false, equipment: 'Dumbbells · Box' },
  { id: 'ex-leg-press', name: 'Leg Press', muscleGroup: 'Legs', isCustom: false, equipment: 'Leg Press Machine' },
  { id: 'ex-romanian-deadlift', name: 'Romanian Deadlift', muscleGroup: 'Legs', isCustom: false, equipment: 'Barbell · Hip Hinge' },
  { id: 'ex-hip-thrust', name: 'Barbell Hip Thrust', muscleGroup: 'Legs', isCustom: false, equipment: 'Barbell · Bench' },
  { id: 'ex-leg-extension', name: 'Seated Leg Extension', muscleGroup: 'Legs', isCustom: false, equipment: 'Leg Extension Machine' },
  { id: 'ex-leg-curl', name: 'Lying Leg Curl', muscleGroup: 'Legs', isCustom: false, equipment: 'Lying Curl Machine' },
  { id: 'ex-calf-raise', name: 'Standing Calf Raise', muscleGroup: 'Legs', isCustom: false, equipment: 'Calf Raise Block' },
  { id: 'ex-seated-calf-raise', name: 'Seated Calf Raise', muscleGroup: 'Legs', isCustom: false, equipment: 'Calf Raise Machine' },

  // Shoulders
  { id: 'ex-overhead-press', name: 'Overhead Press', muscleGroup: 'Shoulders', isCustom: false, equipment: 'Barbell · Standing' },
  { id: 'ex-db-shoulder-press', name: 'Seated Dumbbell Shoulder Press', muscleGroup: 'Shoulders', isCustom: false, equipment: 'Dumbbells · Bench' },
  { id: 'ex-db-arnold-press', name: 'Arnold Dumbbell Press', muscleGroup: 'Shoulders', isCustom: false, equipment: 'Dumbbells' },
  { id: 'ex-lateral-raise', name: 'Dumbbell Lateral Raise', muscleGroup: 'Shoulders', isCustom: false, equipment: 'Dumbbells' },
  { id: 'ex-db-rear-delt-fly', name: 'Dumbbell Rear Delt Fly', muscleGroup: 'Shoulders', isCustom: false, equipment: 'Dumbbells · Hinged' },
  { id: 'ex-face-pull', name: 'Face Pull', muscleGroup: 'Shoulders', isCustom: false, equipment: 'Cable Rope' },

  // Arms
  { id: 'ex-barbell-curl', name: 'Barbell Bicep Curl', muscleGroup: 'Arms', isCustom: false, equipment: 'Barbell · Standing' },
  { id: 'ex-db-bicep-curl', name: 'Alternating Dumbbell Curl', muscleGroup: 'Arms', isCustom: false, equipment: 'Dumbbells · Standing' },
  { id: 'ex-hammer-curl', name: 'Hammer Curl', muscleGroup: 'Arms', isCustom: false, equipment: 'Dumbbells · Neutral Grip' },
  { id: 'ex-db-tricep-extension', name: 'Overhead Dumbbell Tricep Extension', muscleGroup: 'Arms', isCustom: false, equipment: 'Dumbbell · Two-Hand' },
  { id: 'ex-tricep-pushdown', name: 'Tricep Rope Pushdown', muscleGroup: 'Arms', isCustom: false, equipment: 'Cable Rope' },
  { id: 'ex-dips', name: 'Tricep Dips', muscleGroup: 'Arms', isCustom: false, equipment: 'Parallel Bars' },

  // Core, Cardio & Full Body
  { id: 'ex-plank', name: 'Plank', muscleGroup: 'Core', isCustom: false, equipment: 'Bodyweight · Mat' },
  { id: 'ex-hanging-leg-raise', name: 'Hanging Leg Raise', muscleGroup: 'Core', isCustom: false, equipment: 'Pull-Up Bar' },
  { id: 'ex-treadmill', name: 'Treadmill Run', muscleGroup: 'Cardio', isCustom: false, equipment: 'Treadmill · Cardio' },
  { id: 'ex-db-thruster', name: 'Dumbbell Thruster', muscleGroup: 'Full Body', isCustom: false, equipment: 'Dumbbells · Squat to Press' },
  { id: 'ex-db-farmer-walk', name: 'Dumbbell Farmer’s Walk', muscleGroup: 'Full Body', isCustom: false, equipment: 'Heavy Dumbbells' },
];

export const DEFAULT_WORKOUT_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'tpl-push',
    name: 'Push — Chest, Shoulders & Triceps',
    exerciseIds: [
      'ex-bench-press',
      'ex-incline-db-press',
      'ex-overhead-press',
      'ex-lateral-raise',
      'ex-tricep-pushdown',
    ],
  },
  {
    id: 'tpl-pull',
    name: 'Pull — Back & Biceps',
    exerciseIds: [
      'ex-pull-up',
      'ex-barbell-row',
      'ex-db-row',
      'ex-lat-pulldown',
      'ex-face-pull',
      'ex-barbell-curl',
    ],
  },
  {
    id: 'tpl-legs',
    name: 'Legs — Quads, Hamstrings & Calves',
    exerciseIds: [
      'ex-squat',
      'ex-romanian-deadlift',
      'ex-leg-press',
      'ex-leg-extension',
      'ex-leg-curl',
      'ex-calf-raise',
    ],
  },
  {
    id: 'tpl-dumbbell-full',
    name: 'Dumbbell Full Body',
    exerciseIds: [
      'ex-db-goblet-squat',
      'ex-db-bench-press',
      'ex-db-row',
      'ex-db-shoulder-press',
      'ex-db-rdl',
      'ex-db-bicep-curl',
    ],
  },
  {
    id: 'tpl-dumbbell-upper',
    name: 'Dumbbell Upper Body',
    exerciseIds: [
      'ex-db-bench-press',
      'ex-incline-db-press',
      'ex-db-row',
      'ex-db-arnold-press',
      'ex-lateral-raise',
      'ex-hammer-curl',
      'ex-db-tricep-extension',
    ],
  },
  {
    id: 'tpl-dumbbell-legs',
    name: 'Dumbbell Legs & Glutes',
    exerciseIds: [
      'ex-db-goblet-squat',
      'ex-db-bulgarian-split-squat',
      'ex-db-rdl',
      'ex-db-walking-lunge',
      'ex-db-step-up',
      'ex-calf-raise',
    ],
  },
  {
    id: 'tpl-leg-hypertrophy',
    name: 'Leg Day Hypertrophy — Quads, Hamstrings & Glutes',
    exerciseIds: [
      'ex-squat',
      'ex-hip-thrust',
      'ex-db-bulgarian-split-squat',
      'ex-leg-extension',
      'ex-leg-curl',
      'ex-seated-calf-raise',
    ],
  },
];

export function buildDemoWeekData(): {
  activities: Activity[];
  expenses: Expense[];
  tasks: Task[];
  habits: Habit[];
  budgets: Budget[];
  debts: DebtRecord[];
  workouts: Workout[];
  workoutSets: WorkoutSet[];
  bodyMetrics: BodyMetric[];
  dailyCheckIns: DailyCheckIn[];
  savingsGoals: SavingsGoal[];
} {
  const now = new Date();
  const todayKey = toLocalDateKey(now);
  const currentMonth = todayKey.slice(0, 7);

  const mkIso = (dayOffset: number, hour: number, minute = 0): string => {
    const key = shiftDateKey(todayKey, dayOffset);
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d, hour, minute, 0, 0).toISOString();
  };

  const activities: Activity[] = [
    {
      id: 'demo-act-1',
      categoryId: 'cat-act-office',
      title: 'Product architecture & sprint review',
      start: mkIso(0, 9, 30),
      end: mkIso(0, 12, 30),
      durationMin: 180,
      mood: 4,
      energy: 4,
      tags: ['CoreApp', 'DeepWork'],
      note: 'Shipped milestone specs and unblocked mobile build',
    },
    {
      id: 'demo-act-2',
      categoryId: 'cat-act-social',
      title: 'Team lunch at Dhanmondi',
      start: mkIso(0, 13, 30),
      end: mkIso(0, 14, 45),
      durationMin: 75,
      mood: 5,
      energy: 4,
      tags: ['Team'],
    },
    {
      id: 'demo-act-3',
      categoryId: 'cat-act-office',
      title: 'API integration & code review',
      start: mkIso(0, 15, 0),
      end: mkIso(0, 17, 30),
      durationMin: 150,
      mood: 4,
      energy: 3,
      tags: ['CoreApp'],
    },
    {
      id: 'demo-act-4',
      categoryId: 'cat-act-office',
      title: 'Client delivery & QA',
      start: mkIso(-1, 10, 0),
      end: mkIso(-1, 16, 30),
      durationMin: 390,
      tags: ['ClientA'],
    },
    {
      id: 'demo-act-5',
      categoryId: 'cat-act-study',
      title: 'System design reading',
      start: mkIso(-1, 20, 0),
      end: mkIso(-1, 21, 30),
      durationMin: 90,
      tags: ['Learning'],
    },
    {
      id: 'demo-act-6',
      categoryId: 'cat-act-office',
      title: 'Feature implementation',
      start: mkIso(-2, 9, 30),
      end: mkIso(-2, 16, 0),
      durationMin: 390,
      tags: ['CoreApp'],
    },
    {
      id: 'demo-act-7',
      categoryId: 'cat-act-free',
      title: 'Evening walk & podcast',
      start: mkIso(-2, 18, 30),
      end: mkIso(-2, 19, 30),
      durationMin: 60,
      tags: ['Recovery'],
    },
  ];

  const expenses: Expense[] = [
    {
      id: 'demo-exp-1',
      type: 'expense',
      amount: 680,
      categoryId: 'cat-exp-food',
      accountId: 'acc-bkash',
      date: mkIso(0, 14, 30),
      note: 'Team lunch platter',
      tags: ['lunch'],
      linkedActivityId: 'demo-act-2',
    },
    {
      id: 'demo-exp-2',
      type: 'expense',
      amount: 240,
      categoryId: 'cat-exp-transport',
      accountId: 'acc-cash',
      date: mkIso(0, 9, 10),
      note: 'Morning CNG commute',
      tags: ['commute'],
    },
    {
      id: 'demo-exp-3',
      type: 'expense',
      amount: 1450,
      categoryId: 'cat-exp-food',
      accountId: 'acc-bkash',
      date: mkIso(-1, 19, 40),
      note: 'Weekly groceries & protein',
      tags: ['groceries'],
    },
    {
      id: 'demo-exp-4',
      type: 'expense',
      amount: 2200,
      categoryId: 'cat-exp-gym',
      accountId: 'acc-bank',
      date: mkIso(-2, 17, 15),
      note: 'Monthly gym membership',
      tags: ['fitness'],
    },
    {
      id: 'demo-exp-5',
      type: 'income',
      amount: 65000,
      categoryId: 'cat-exp-income',
      accountId: 'acc-bank',
      date: mkIso(-3, 11, 0),
      note: 'Monthly salary credit',
      tags: ['salary'],
    },
    {
      id: 'demo-exp-6',
      type: 'expense',
      amount: 3200,
      categoryId: 'cat-exp-bills',
      accountId: 'acc-bkash',
      date: mkIso(-3, 14, 20),
      note: 'Electricity & broadband',
      tags: ['utilities'],
    },
  ];

  const tasks: Task[] = [
    {
      id: 'demo-tsk-1',
      title: 'Service bike & change engine oil',
      due: mkIso(0, 18, 0),
      priority: 'high',
      categoryId: 'cat-tsk-errands',
      status: 'todo',
      recurrence: 'none',
      subtasks: [
        { id: 'st-1', title: 'Check brake pads', done: true },
        { id: 'st-2', title: 'Synthetic oil replacement', done: false },
      ],
    },
    {
      id: 'demo-tsk-2',
      title: 'Send weekly status summary',
      due: mkIso(0, 17, 0),
      priority: 'med',
      categoryId: 'cat-tsk-work',
      status: 'done',
      completedAt: mkIso(0, 16, 40),
      recurrence: 'weekly',
      subtasks: [],
    },
    {
      id: 'demo-tsk-3',
      title: 'Prepare meal prep list for weekend',
      due: mkIso(1, 12, 0),
      priority: 'low',
      categoryId: 'cat-tsk-personal',
      status: 'todo',
      recurrence: 'weekly',
      subtasks: [],
    },
  ];

  const habits: Habit[] = [
    {
      id: 'demo-hab-1',
      name: 'Drink 3L water',
      targetPerPeriod: 7,
      period: 'daily',
      color: '#0284c7',
      createdAt: mkIso(-14, 8, 0),
      log: [-6, -5, -4, -3, -2, -1, 0].map((d) => shiftDateKey(todayKey, d)),
    },
    {
      id: 'demo-hab-2',
      name: 'Read 20 minutes',
      targetPerPeriod: 7,
      period: 'daily',
      color: '#4f46e5',
      createdAt: mkIso(-14, 8, 0),
      log: [-5, -4, -2, -1].map((d) => shiftDateKey(todayKey, d)),
    },
    {
      id: 'demo-hab-3',
      name: 'Sleep before 11:30 PM',
      targetPerPeriod: 5,
      period: 'weekly',
      color: '#059669',
      createdAt: mkIso(-14, 8, 0),
      log: [-6, -4, -3, -1].map((d) => shiftDateKey(todayKey, d)),
    },
  ];

  const budgets: Budget[] = [
    { id: `demo-bgt-food-${currentMonth}`, categoryId: 'cat-exp-food', month: currentMonth, limit: 8000 },
    { id: `demo-bgt-trans-${currentMonth}`, categoryId: 'cat-exp-transport', month: currentMonth, limit: 3000 },
    { id: `demo-bgt-bills-${currentMonth}`, categoryId: 'cat-exp-bills', month: currentMonth, limit: 4000 },
  ];

  const debts: DebtRecord[] = [
    {
      id: 'demo-debt-1',
      person: 'Rafiq',
      direction: 'owed_to_me',
      amount: 1200,
      date: mkIso(-2, 21, 0),
      note: 'Dinner split',
      settled: false,
    },
  ];

  const workouts: Workout[] = [
    {
      id: 'demo-wrk-1',
      date: mkIso(-4, 18, 15),
      templateId: 'tpl-push',
      title: 'Push Day',
      durationMin: 55,
      note: 'Felt strong on flat bench',
    },
    {
      id: 'demo-wrk-2',
      date: mkIso(-2, 18, 0),
      templateId: 'tpl-pull',
      title: 'Pull Day',
      durationMin: 50,
    },
    {
      id: 'demo-wrk-3',
      date: mkIso(0, 18, 10),
      templateId: 'tpl-push',
      title: 'Push Day',
      durationMin: 60,
      note: 'New bench press PR',
    },
  ];

  const workoutSets: WorkoutSet[] = [
    { id: 'ds-1', workoutId: 'demo-wrk-1', exerciseId: 'ex-bench-press', setNumber: 1, weight: 60, reps: 10, isPR: false },
    { id: 'ds-2', workoutId: 'demo-wrk-1', exerciseId: 'ex-bench-press', setNumber: 2, weight: 65, reps: 8, isPR: false },
    { id: 'ds-3', workoutId: 'demo-wrk-1', exerciseId: 'ex-overhead-press', setNumber: 1, weight: 35, reps: 10, isPR: false },
    { id: 'ds-4', workoutId: 'demo-wrk-2', exerciseId: 'ex-barbell-row', setNumber: 1, weight: 60, reps: 10, isPR: false },
    { id: 'ds-5', workoutId: 'demo-wrk-2', exerciseId: 'ex-lat-pulldown', setNumber: 1, weight: 55, reps: 12, isPR: false },
    { id: 'ds-6', workoutId: 'demo-wrk-3', exerciseId: 'ex-bench-press', setNumber: 1, weight: 65, reps: 10, isPR: true },
    { id: 'ds-7', workoutId: 'demo-wrk-3', exerciseId: 'ex-bench-press', setNumber: 2, weight: 67.5, reps: 8, isPR: true },
    { id: 'ds-8', workoutId: 'demo-wrk-3', exerciseId: 'ex-overhead-press', setNumber: 1, weight: 37.5, reps: 10, isPR: true },
  ];

  const bodyMetrics: BodyMetric[] = [
    { id: 'demo-bm-1', date: mkIso(-14, 8, 0), weight: 74.8, extras: { waist: 84 }, note: 'Morning fasted' },
    { id: 'demo-bm-2', date: mkIso(-7, 8, 0), weight: 74.3, extras: { waist: 83.5 } },
    { id: 'demo-bm-3', date: mkIso(0, 8, 0), weight: 73.9, extras: { waist: 83 }, note: 'Consistent cut' },
  ];

  const dailyCheckIns: DailyCheckIn[] = [
    {
      id: shiftDateKey(todayKey, -2),
      dateKey: shiftDateKey(todayKey, -2),
      waterGlasses: 7,
      waterGoal: 8,
      mood: 4,
      energy: 4,
      journalNote: 'Strong deep work block in the morning and relaxing evening walk.',
      gratitude: 'Finished feature sprint ahead of schedule',
      updatedAt: mkIso(-2, 21, 30),
    },
    {
      id: shiftDateKey(todayKey, -1),
      dateKey: shiftDateKey(todayKey, -1),
      waterGlasses: 8,
      waterGoal: 8,
      mood: 4,
      energy: 3,
      journalNote: 'Good client handoff; kept grocery spending within budget.',
      gratitude: 'Supportive team feedback',
      updatedAt: mkIso(-1, 22, 0),
    },
    {
      id: todayKey,
      dateKey: todayKey,
      waterGlasses: 6,
      waterGoal: 8,
      mood: 5,
      energy: 4,
      journalNote: 'Hit a new bench press PR and stayed focused through afternoon review.',
      gratitude: 'Great lunch with teammates',
      updatedAt: mkIso(0, 19, 0),
    },
  ];

  const savingsGoals: SavingsGoal[] = [
    {
      id: 'demo-goal-1',
      name: 'Emergency Fund',
      targetAmount: 100000,
      savedAmount: 62500,
      color: '#059669',
      targetDate: shiftDateKey(todayKey, 120),
      note: '6-month safety cushion',
      createdAt: mkIso(-30, 10, 0),
    },
    {
      id: 'demo-goal-2',
      name: 'Laptop & Desk Upgrade',
      targetAmount: 85000,
      savedAmount: 34000,
      color: '#4f46e5',
      targetDate: shiftDateKey(todayKey, 75),
      note: 'Ergonomic monitor + chair',
      createdAt: mkIso(-20, 10, 0),
    },
    {
      id: 'demo-goal-3',
      name: 'Cox’s Bazar Trip',
      targetAmount: 25000,
      savedAmount: 18500,
      color: '#0284c7',
      targetDate: shiftDateKey(todayKey, 40),
      note: 'Weekend coastal getaway',
      createdAt: mkIso(-14, 10, 0),
    },
  ];

  return {
    activities,
    expenses,
    tasks,
    habits,
    budgets,
    debts,
    workouts,
    workoutSets,
    bodyMetrics,
    dailyCheckIns,
    savingsGoals,
  };
}

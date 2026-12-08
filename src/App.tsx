import { useCallback, useEffect, useRef, useState } from 'react';
import { Layout } from './components/Layout';
import { Toast, type ToastState } from './components/Toast';
import { MoneyScreen } from './features/expenses/MoneyScreen';
import { GymScreen } from './features/gym/GymScreen';
import { WorkoutLoggerModal } from './features/gym/WorkoutLoggerModal';
import { InsightsScreen } from './features/insights/InsightsScreen';
import { QuickAddSheet, type EditTarget } from './features/quick-add/QuickAddSheet';
import { SettingsModal } from './features/settings/SettingsModal';
import { TodayScreen } from './features/timeline/TodayScreen';
import { TrackScreen } from './features/track/TrackScreen';
import { useFirebaseAuth } from './hooks/useFirebaseAuth';
import { useTrackerData } from './hooks/useTrackerData';
import type {
  Activity,
  Expense,
  Habit,
  MainTab,
  QuickAddKind,
  Task,
  Workout,
  WorkoutTemplate,
} from './types/models';
import {
  advanceRecurrenceDate,
  createId,
  fromLocalDateTimeInputValue,
  toLocalDateKey,
  toLocalDateTimeInputValue,
} from './utils/date';

export default function App() {
  const { user, authReady, signingIn, authError, signInWithGoogle, signOutUser } =
    useFirebaseAuth();
  const { snapshot, loading, syncing, repo, syncLocalToCloud, refreshCloud } = useTrackerData(
    user,
    authReady
  );

  const [activeTab, setActiveTab] = useState<MainTab>('today');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddKind, setQuickAddKind] = useState<QuickAddKind>('expense');
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);

  const [workoutModalOpen, setWorkoutModalOpen] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState<Workout | null>(null);
  const [workoutTemplate, setWorkoutTemplate] = useState<WorkoutTemplate | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, onUndo?: () => void) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, onUndo });
    toastTimerRef.current = window.setTimeout(
      () => {
        setToast(null);
      },
      onUndo ? 5000 : 3000
    );
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Synchronize light / dark / auto theme class on <html>
  useEffect(() => {
    const mode = snapshot.settings.theme;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const isDark = mode === 'dark' || (mode === 'auto' && media.matches);
      document.documentElement.classList.toggle('dark', isDark);
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [snapshot.settings.theme]);

  const openQuickAdd = useCallback((kind: QuickAddKind = 'expense') => {
    setEditTarget(null);
    setQuickAddKind(kind);
    setQuickAddOpen(true);
  }, []);

  // Keyboard shortcut: press 'n' outside inputs to open Quick Add
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'n' && !quickAddOpen && !workoutModalOpen && !settingsOpen) {
        e.preventDefault();
        openQuickAdd('expense');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openQuickAdd, quickAddOpen, workoutModalOpen, settingsOpen]);

  const handleToggleTheme = useCallback(async () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    const nextTheme = isCurrentlyDark ? 'light' : 'dark';
    await repo.saveSettings({ ...snapshot.settings, theme: nextTheme });
  }, [repo, snapshot.settings]);

  const openEdit = useCallback((target: EditTarget) => {
    setEditTarget(target);
    setQuickAddKind(target.kind);
    setQuickAddOpen(true);
  }, []);

  const openWorkoutLogger = useCallback((template?: WorkoutTemplate) => {
    setEditingWorkout(null);
    setWorkoutTemplate(template ?? null);
    setWorkoutModalOpen(true);
  }, []);

  const openEditWorkout = useCallback((workout: Workout) => {
    setWorkoutTemplate(null);
    setEditingWorkout(workout);
    setWorkoutModalOpen(true);
  }, []);

  const handleStartTimer = useCallback(
    async (categoryId: string, title: string, tags: string[] = [], note?: string) => {
      await repo.setActiveTimer({
        id: 'current',
        categoryId,
        title,
        start: new Date().toISOString(),
        tags,
        note,
      });
      showToast(`Timer started: ${title}`);
    },
    [repo, showToast]
  );

  const handleStopTimer = useCallback(async () => {
    const timer = snapshot.activeTimer;
    if (!timer) return;
    const endIso = new Date().toISOString();
    const diffMs = Math.max(0, new Date(endIso).getTime() - new Date(timer.start).getTime());
    const durationMin = Math.max(1, Math.round(diffMs / 60000));

    await repo.saveActivity({
      id: createId(),
      categoryId: timer.categoryId,
      title: timer.title,
      start: timer.start,
      end: endIso,
      durationMin,
      tags: timer.tags,
      note: timer.note,
    });
    await repo.setActiveTimer(null);
    showToast(`Logged ${timer.title} (${durationMin}m)`);
  }, [snapshot.activeTimer, repo, showToast]);

  const handleToggleTask = useCallback(
    async (task: Task) => {
      const nextDone = task.status !== 'done';
      const nowIso = new Date().toISOString();

      await repo.saveTask({
        ...task,
        status: nextDone ? 'done' : 'todo',
        completedAt: nextDone ? nowIso : undefined,
      });

      if (nextDone && task.recurrence && task.recurrence !== 'none') {
        const baseDateKey = task.due ? toLocalDateKey(task.due) : toLocalDateKey(nowIso);
        const nextDueDateKey = advanceRecurrenceDate(baseDateKey, task.recurrence);
        const timeSuffix = task.due ? toLocalDateTimeInputValue(task.due).slice(11) : '09:00';
        await repo.saveTask({
          id: createId(),
          title: task.title,
          priority: task.priority,
          categoryId: task.categoryId,
          status: 'todo',
          due: fromLocalDateTimeInputValue(`${nextDueDateKey}T${timeSuffix}`),
          recurrence: task.recurrence,
          note: task.note,
          subtasks: task.subtasks.map((st) => ({ ...st, id: createId(), done: false })),
        });
        showToast(`Completed "${task.title}" · next scheduled for ${nextDueDateKey}`);
      } else {
        showToast(nextDone ? `Completed "${task.title}"` : `Reopened "${task.title}"`);
      }
    },
    [repo, showToast]
  );

  const handleToggleSubtask = useCallback(
    async (task: Task, subtaskId: string) => {
      const updatedSubtasks = task.subtasks.map((st) =>
        st.id === subtaskId ? { ...st, done: !st.done } : st
      );
      await repo.saveTask({ ...task, subtasks: updatedSubtasks });
    },
    [repo]
  );

  const handleToggleHabitDay = useCallback(
    async (habit: Habit, dateKey: string) => {
      const exists = habit.log.includes(dateKey);
      const nextLog = exists
        ? habit.log.filter((d) => d !== dateKey)
        : [...habit.log, dateKey].sort();
      await repo.saveHabit({ ...habit, log: nextLog });
    },
    [repo]
  );

  const handleDeleteExpense = useCallback(
    async (expense: Expense) => {
      await repo.deleteExpense(expense.id);
      showToast('Transaction deleted', () => {
        void repo.saveExpense(expense);
      });
    },
    [repo, showToast]
  );

  const handleDeleteActivity = useCallback(
    async (activity: Activity) => {
      await repo.deleteActivity(activity.id);
      showToast('Activity deleted', () => {
        void repo.saveActivity(activity);
      });
    },
    [repo, showToast]
  );

  const handleDeleteTask = useCallback(
    async (task: Task) => {
      await repo.deleteTask(task.id);
      showToast('Task deleted', () => {
        void repo.saveTask(task);
      });
    },
    [repo, showToast]
  );

  const handleDeleteHabit = useCallback(
    async (habit: Habit) => {
      await repo.deleteHabit(habit.id);
      showToast(`Deleted habit "${habit.name}"`, () => {
        void repo.saveHabit(habit);
      });
    },
    [repo, showToast]
  );

  const handleDeleteWorkout = useCallback(
    async (workout: Workout) => {
      const capturedSets = snapshot.workoutSets.filter((s) => s.workoutId === workout.id);
      await repo.deleteWorkout(workout.id);
      showToast(`Deleted "${workout.title}"`, () => {
        void repo.saveWorkoutWithSets(workout, capturedSets);
      });
    },
    [repo, snapshot.workoutSets, showToast]
  );

  const handleSignIn = useCallback(async () => {
    const signedInUser = await signInWithGoogle();
    if (signedInUser) {
      showToast(`Signed in as ${signedInUser.displayName ?? 'Google Account'} · Cloud sync active`);
    }
  }, [signInWithGoogle, showToast]);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    showToast('Signed out · Switched back to local storage');
  }, [signOutUser, showToast]);

  const handleSyncLocalToCloud = useCallback(async () => {
    const count = await syncLocalToCloud();
    showToast(`Uploaded ${count} local records to Firebase Cloud`);
  }, [syncLocalToCloud, showToast]);

  const handleRefreshCloud = useCallback(async () => {
    await refreshCloud();
    showToast('Refreshed latest data from Firebase Cloud');
  }, [refreshCloud, showToast]);

  if (!authReady || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
        <div className="text-center space-y-2.5">
          <img
            src="/src/assets/images/dinlipi_logo_clean.png"
            alt="দিনলিপি logo"
            referrerPolicy="no-referrer"
            className="mx-auto h-14 w-14 rounded-2xl object-cover shadow-md ring-1 ring-black/10 dark:ring-white/15"
          />
          <div className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            দিনলিপি
          </div>
          <p className="text-xs text-slate-500">
            {user ? 'Syncing your cloud ledger...' : 'Opening your daily ledger...'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Layout
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenQuickAdd={() => openQuickAdd('expense')}
        onOpenSettings={() => setSettingsOpen(true)}
        activeTimer={snapshot.activeTimer}
        categories={snapshot.categories}
        onStopActiveTimer={() => void handleStopTimer()}
        accentTheme={snapshot.settings.accentTheme}
        themeMode={snapshot.settings.theme}
        onToggleTheme={() => void handleToggleTheme()}
        user={user}
        signingIn={signingIn}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      >
        {activeTab === 'today' && (
          <TodayScreen
            snapshot={snapshot}
            onEdit={openEdit}
            onEditWorkout={openEditWorkout}
            onToggleTask={handleToggleTask}
            onToggleHabitDay={handleToggleHabitDay}
            onSaveDailyCheckIn={async (checkIn) => {
              await repo.saveDailyCheckIn(checkIn);
            }}
            onQuickAdd={(kind) => openQuickAdd(kind)}
            onLoadDemoWeek={async () => {
              await repo.loadDemoWeek();
              showToast('Sample week loaded');
            }}
          />
        )}

        {activeTab === 'track' && (
          <TrackScreen
            snapshot={snapshot}
            onEdit={openEdit}
            onSaveActivity={(act) => repo.saveActivity(act)}
            onToggleTask={handleToggleTask}
            onToggleSubtask={handleToggleSubtask}
            onSaveHabit={async (habit) => {
              await repo.saveHabit(habit);
              showToast(`Saved habit "${habit.name}"`);
            }}
            onDeleteHabit={handleDeleteHabit}
            onToggleHabitDay={handleToggleHabitDay}
            onStartQuickTimer={(categoryId, title) => handleStartTimer(categoryId, title)}
            onStopTimer={handleStopTimer}
            onOpenAdd={(kind) => openQuickAdd(kind)}
            onNotify={(msg) => showToast(msg)}
          />
        )}

        {activeTab === 'gym' && (
          <GymScreen
            snapshot={snapshot}
            onStartWorkout={openWorkoutLogger}
            onEditWorkout={openEditWorkout}
            onSaveExercise={(ex) => repo.saveExercise(ex)}
            onDeleteExercise={(id) => repo.deleteExercise(id)}
            onSaveTemplate={(tpl) => repo.saveWorkoutTemplate(tpl)}
            onDeleteTemplate={(id) => repo.deleteWorkoutTemplate(id)}
            onSaveBodyMetric={(m) => repo.saveBodyMetric(m)}
            onDeleteBodyMetric={(id) => repo.deleteBodyMetric(id)}
            onNotify={(msg) => showToast(msg)}
          />
        )}

        {activeTab === 'money' && (
          <MoneyScreen
            snapshot={snapshot}
            onEdit={openEdit}
            onOpenAddExpense={() => openQuickAdd('expense')}
            onSaveBudget={(b) => repo.saveBudget(b)}
            onDeleteBudget={(id) => repo.deleteBudget(id)}
            onSaveRecurringRule={(r) => repo.saveRecurringRule(r)}
            onDeleteRecurringRule={(id) => repo.deleteRecurringRule(id)}
            onSaveDebt={(d) => repo.saveDebt(d)}
            onDeleteDebt={(id) => repo.deleteDebt(id)}
            onSaveSavingsGoal={(g) => repo.saveSavingsGoal(g)}
            onDeleteSavingsGoal={(id) => repo.deleteSavingsGoal(id)}
            onNotify={(msg) => showToast(msg)}
          />
        )}

        {activeTab === 'insights' && (
          <InsightsScreen
            snapshot={snapshot}
            onEdit={openEdit}
            onEditWorkout={openEditWorkout}
          />
        )}
      </Layout>

      <QuickAddSheet
        open={quickAddOpen}
        initialKind={quickAddKind}
        editTarget={editTarget}
        snapshot={snapshot}
        onClose={() => {
          setQuickAddOpen(false);
          setEditTarget(null);
        }}
        onSaveExpense={async (expense) => {
          await repo.saveExpense(expense);
          showToast(editTarget ? 'Transaction updated' : 'Transaction saved');
        }}
        onDeleteExpense={handleDeleteExpense}
        onSaveActivity={async (activity) => {
          await repo.saveActivity(activity);
          showToast(editTarget ? 'Activity updated' : 'Activity logged');
        }}
        onDeleteActivity={handleDeleteActivity}
        onStartTimer={handleStartTimer}
        onSaveTask={async (task) => {
          await repo.saveTask(task);
          showToast(editTarget ? 'Task updated' : 'Task saved');
        }}
        onDeleteTask={handleDeleteTask}
        onOpenWorkoutLogger={openWorkoutLogger}
      />

      <WorkoutLoggerModal
        open={workoutModalOpen}
        snapshot={snapshot}
        editWorkout={editingWorkout}
        initialTemplate={workoutTemplate}
        onClose={() => {
          setWorkoutModalOpen(false);
          setEditingWorkout(null);
          setWorkoutTemplate(null);
        }}
        onSaveWorkout={(w, sets) => repo.saveWorkoutWithSets(w, sets)}
        onDeleteWorkout={handleDeleteWorkout}
        onSaveTemplate={(tpl) => repo.saveWorkoutTemplate(tpl)}
        onSaveExercise={(ex) => repo.saveExercise(ex)}
        onNotify={(msg) => showToast(msg)}
      />

      <SettingsModal
        open={settingsOpen}
        snapshot={snapshot}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={(s) => repo.saveSettings(s)}
        onSaveCategory={(c) => repo.saveCategory(c)}
        onDeleteCategory={(id) => repo.deleteCategory(id)}
        onSaveAccount={(a) => repo.saveAccount(a)}
        onDeleteAccount={(id) => repo.deleteAccount(id)}
        onImportBackup={(payload) => repo.importBackup(payload)}
        onLoadDemoWeek={() => repo.loadDemoWeek()}
        onResetDefaults={() => repo.resetToDefaults()}
        onNotify={(msg) => showToast(msg)}
        user={user}
        signingIn={signingIn}
        syncing={syncing}
        authError={authError}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSyncLocalToCloud={handleSyncLocalToCloud}
        onRefreshCloud={handleRefreshCloud}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}

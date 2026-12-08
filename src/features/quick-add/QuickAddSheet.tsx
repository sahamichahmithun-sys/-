import {
  CheckSquare,
  Clock,
  Dumbbell,
  Play,
  Plus,
  Repeat,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import type {
  Activity,
  Expense,
  ExpenseType,
  QuickAddKind,
  RecurrenceCadence,
  Subtask,
  Task,
  TaskPriority,
  TrackerSnapshot,
  WorkoutTemplate,
} from '../../types/models';
import {
  createId,
  fromLocalDateTimeInputValue,
  toLocalDateKey,
  toLocalDateTimeInputValue,
} from '../../utils/date';

export type EditTarget =
  | { kind: 'expense'; item: Expense }
  | { kind: 'activity'; item: Activity }
  | { kind: 'task'; item: Task };

interface QuickAddSheetProps {
  open: boolean;
  initialKind?: QuickAddKind;
  editTarget: EditTarget | null;
  snapshot: TrackerSnapshot;
  onClose: () => void;
  onSaveExpense: (expense: Expense) => Promise<void>;
  onDeleteExpense: (expense: Expense) => Promise<void>;
  onSaveActivity: (activity: Activity) => Promise<void>;
  onDeleteActivity: (activity: Activity) => Promise<void>;
  onStartTimer: (categoryId: string, title: string, tags: string[], note?: string) => Promise<void>;
  onSaveTask: (task: Task) => Promise<void>;
  onDeleteTask: (task: Task) => Promise<void>;
  onOpenWorkoutLogger: (template?: WorkoutTemplate) => void;
}

export function QuickAddSheet({
  open,
  initialKind = 'expense',
  editTarget,
  snapshot,
  onClose,
  onSaveExpense,
  onDeleteExpense,
  onSaveActivity,
  onDeleteActivity,
  onStartTimer,
  onSaveTask,
  onDeleteTask,
  onOpenWorkoutLogger,
}: QuickAddSheetProps) {
  const [kind, setKind] = useState<QuickAddKind>(initialKind);

  // Expense state
  const [expType, setExpType] = useState<ExpenseType>('expense');
  const [expAmount, setExpAmount] = useState('');
  const [expCategoryId, setExpCategoryId] = useState('');
  const [expAccountId, setExpAccountId] = useState('');
  const [expToAccountId, setExpToAccountId] = useState('');
  const [expDate, setExpDate] = useState(toLocalDateTimeInputValue(new Date()));
  const [expNote, setExpNote] = useState('');
  const [expTags, setExpTags] = useState('');
  const [linkedActivityId, setLinkedActivityId] = useState('');
  const [linkedTaskId, setLinkedTaskId] = useState('');

  // Activity state
  const [actCategoryId, setActCategoryId] = useState('');
  const [actTitle, setActTitle] = useState('');
  const [actMode, setActMode] = useState<'log' | 'timer'>('log');
  const [actDurationMin, setActDurationMin] = useState('60');
  const [actEnd, setActEnd] = useState(toLocalDateTimeInputValue(new Date()));
  const [actMood, setActMood] = useState<number | undefined>(undefined);
  const [actEnergy, setActEnergy] = useState<number | undefined>(undefined);
  const [actTags, setActTags] = useState('');
  const [actNote, setActNote] = useState('');

  // Task state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('med');
  const [taskCategoryId, setTaskCategoryId] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [taskRecurrence, setTaskRecurrence] = useState<RecurrenceCadence>('none');
  const [taskNote, setTaskNote] = useState('');
  const [taskSubtasks, setTaskSubtasks] = useState<Subtask[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');

  const expenseCategories = useMemo(() => {
    const list = snapshot.categories.filter((c) => c.type === 'expense');
    const recentIds = new Set(
      [...snapshot.expenses]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 6)
        .map((e) => e.categoryId)
    );
    return [...list].sort((a, b) => Number(recentIds.has(b.id)) - Number(recentIds.has(a.id)));
  }, [snapshot.categories, snapshot.expenses]);

  const activityCategories = useMemo(() => {
    const list = snapshot.categories.filter((c) => c.type === 'activity');
    const recentIds = new Set(
      [...snapshot.activities]
        .sort((a, b) => b.start.localeCompare(a.start))
        .slice(0, 6)
        .map((a) => a.categoryId)
    );
    return [...list].sort((a, b) => Number(recentIds.has(b.id)) - Number(recentIds.has(a.id)));
  }, [snapshot.categories, snapshot.activities]);

  const taskCategories = useMemo(
    () => snapshot.categories.filter((c) => c.type === 'task'),
    [snapshot.categories]
  );

  const todayActivities = useMemo(() => {
    const todayKey = toLocalDateKey(new Date());
    return snapshot.activities.filter((a) => toLocalDateKey(a.start) === todayKey);
  }, [snapshot.activities]);

  const openTasks = useMemo(
    () => snapshot.tasks.filter((t) => t.status === 'todo'),
    [snapshot.tasks]
  );

  const lastExpense = useMemo(
    () => [...snapshot.expenses].sort((a, b) => b.date.localeCompare(a.date))[0],
    [snapshot.expenses]
  );

  const lastActivity = useMemo(
    () => [...snapshot.activities].sort((a, b) => b.start.localeCompare(a.start))[0],
    [snapshot.activities]
  );

  useEffect(() => {
    if (!open) return;

    if (editTarget) {
      setKind(editTarget.kind);
      if (editTarget.kind === 'expense') {
        const e = editTarget.item;
        setExpType(e.type);
        setExpAmount(String(e.amount));
        setExpCategoryId(e.categoryId);
        setExpAccountId(e.accountId);
        setExpToAccountId(e.toAccountId ?? '');
        setExpDate(toLocalDateTimeInputValue(e.date));
        setExpNote(e.note ?? '');
        setExpTags(e.tags.join(', '));
        setLinkedActivityId(e.linkedActivityId ?? '');
        setLinkedTaskId(e.linkedTaskId ?? '');
      } else if (editTarget.kind === 'activity') {
        const a = editTarget.item;
        setActCategoryId(a.categoryId);
        setActTitle(a.title);
        setActMode('log');
        setActDurationMin(String(a.durationMin));
        setActEnd(toLocalDateTimeInputValue(a.end));
        setActMood(a.mood);
        setActEnergy(a.energy);
        setActTags(a.tags.join(', '));
        setActNote(a.note ?? '');
      } else {
        const t = editTarget.item;
        setTaskTitle(t.title);
        setTaskPriority(t.priority);
        setTaskCategoryId(t.categoryId);
        setTaskDue(t.due ? toLocalDateTimeInputValue(t.due) : '');
        setTaskRecurrence(t.recurrence ?? 'none');
        setTaskNote(t.note ?? '');
        setTaskSubtasks(t.subtasks ?? []);
        setNewSubtaskTitle('');
      }
      return;
    }

    setKind(initialKind);
    const nowLocal = toLocalDateTimeInputValue(new Date());

    setExpType('expense');
    setExpAmount('');
    setExpCategoryId(expenseCategories[0]?.id ?? '');
    setExpAccountId(snapshot.accounts[0]?.id ?? '');
    setExpToAccountId(snapshot.accounts[1]?.id ?? snapshot.accounts[0]?.id ?? '');
    setExpDate(nowLocal);
    setExpNote('');
    setExpTags('');
    setLinkedActivityId('');
    setLinkedTaskId('');

    setActCategoryId(activityCategories[0]?.id ?? '');
    setActTitle('');
    setActMode('log');
    setActDurationMin('60');
    setActEnd(nowLocal);
    setActMood(undefined);
    setActEnergy(undefined);
    setActTags('');
    setActNote('');

    setTaskTitle('');
    setTaskPriority('med');
    setTaskCategoryId(taskCategories[0]?.id ?? '');
    setTaskDue('');
    setTaskRecurrence('none');
    setTaskNote('');
    setTaskSubtasks([]);
    setNewSubtaskTitle('');
  }, [
    open,
    editTarget,
    initialKind,
    expenseCategories,
    activityCategories,
    taskCategories,
    snapshot.accounts,
  ]);

  const parseTags = (raw: string): string[] =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleRepeatLastExpense = () => {
    if (!lastExpense) return;
    setExpType(lastExpense.type);
    setExpAmount(String(lastExpense.amount));
    setExpCategoryId(lastExpense.categoryId);
    setExpAccountId(lastExpense.accountId);
    setExpToAccountId(lastExpense.toAccountId ?? '');
    setExpNote(lastExpense.note ?? '');
    setExpTags(lastExpense.tags.join(', '));
  };

  const handleRepeatLastActivity = () => {
    if (!lastActivity) return;
    setActCategoryId(lastActivity.categoryId);
    setActTitle(lastActivity.title);
    setActDurationMin(String(lastActivity.durationMin));
    setActTags(lastActivity.tags.join(', '));
    setActNote(lastActivity.note ?? '');
  };

  const handleAddSubtask = () => {
    const clean = newSubtaskTitle.trim();
    if (!clean) return;
    setTaskSubtasks((prev) => [...prev, { id: createId(), title: clean, done: false }]);
    setNewSubtaskTitle('');
  };

  const handleExpenseSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number.parseFloat(expAmount);
    if (!Number.isFinite(numeric) || numeric <= 0 || !expAccountId) return;

    const expense: Expense = {
      id: editTarget?.kind === 'expense' ? editTarget.item.id : createId(),
      type: expType,
      amount: numeric,
      categoryId: expCategoryId || expenseCategories[0]?.id || '',
      accountId: expAccountId,
      toAccountId: expType === 'transfer' ? expToAccountId || undefined : undefined,
      date: fromLocalDateTimeInputValue(expDate),
      note: expNote.trim() || undefined,
      tags: parseTags(expTags),
      linkedActivityId: linkedActivityId || undefined,
      linkedTaskId: linkedTaskId || undefined,
    };

    await onSaveExpense(expense);
    onClose();
  };

  const handleActivitySubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cat = activityCategories.find((c) => c.id === actCategoryId);
    const title = actTitle.trim() || cat?.name || 'Activity';
    const tags = parseTags(actTags);
    const note = actNote.trim() || undefined;

    if (actMode === 'timer' && !editTarget) {
      await onStartTimer(actCategoryId || activityCategories[0]?.id || '', title, tags, note);
      onClose();
      return;
    }

    const duration = Math.max(1, Number.parseInt(actDurationMin, 10) || 30);
    const endIso = fromLocalDateTimeInputValue(actEnd);
    const startIso = new Date(new Date(endIso).getTime() - duration * 60000).toISOString();

    const activity: Activity = {
      id: editTarget?.kind === 'activity' ? editTarget.item.id : createId(),
      categoryId: actCategoryId || activityCategories[0]?.id || '',
      title,
      start: startIso,
      end: endIso,
      durationMin: duration,
      mood: actMood,
      energy: actEnergy,
      tags,
      note,
    };

    await onSaveActivity(activity);
    onClose();
  };

  const handleTaskSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const title = taskTitle.trim();
    if (!title) return;

    const existing = editTarget?.kind === 'task' ? editTarget.item : undefined;
    const task: Task = {
      id: existing ? existing.id : createId(),
      title,
      priority: taskPriority,
      categoryId: taskCategoryId || taskCategories[0]?.id || '',
      status: existing ? existing.status : 'todo',
      completedAt: existing?.completedAt,
      due: taskDue ? fromLocalDateTimeInputValue(taskDue) : undefined,
      recurrence: taskRecurrence,
      note: taskNote.trim() || undefined,
      subtasks: taskSubtasks,
    };

    await onSaveTask(task);
    onClose();
  };

  const titleText = editTarget
    ? `Edit ${editTarget.kind.charAt(0).toUpperCase() + editTarget.kind.slice(1)}`
    : 'Quick Add';

  return (
    <BottomSheet open={open} onClose={onClose} title={titleText}>
      {!editTarget && (
        <div className="mb-5 grid grid-cols-4 gap-2">
          {(
            [
              {
                id: 'expense',
                label: 'Expense',
                icon: Wallet,
                activeClass:
                  'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300',
              },
              {
                id: 'activity',
                label: 'Activity',
                icon: Clock,
                activeClass:
                  'border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300',
              },
              {
                id: 'workout',
                label: 'Workout',
                icon: Dumbbell,
                activeClass:
                  'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300',
              },
              {
                id: 'task',
                label: 'Task',
                icon: CheckSquare,
                activeClass:
                  'border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300',
              },
            ] as const
          ).map((choice) => {
            const Icon = choice.icon;
            const active = kind === choice.id;
            return (
              <button
                key={choice.id}
                type="button"
                onClick={() => setKind(choice.id)}
                className={`flex min-h-[64px] flex-col items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? choice.activeClass
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{choice.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {kind === 'expense' && (
        <form onSubmit={handleExpenseSubmit} className="space-y-4">
          {!editTarget && (
            <div className="flex flex-wrap items-center gap-1.5">
              {lastExpense && (
                <button
                  type="button"
                  onClick={handleRepeatLastExpense}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition-colors"
                >
                  <Repeat className="h-3.5 w-3.5" />
                  Repeat ({snapshot.settings.currencySymbol}
                  {lastExpense.amount})
                </button>
              )}
              {[
                { label: 'Tea / Coffee', amount: '60', cat: 'cat-exp-food' },
                { label: 'Lunch', amount: '250', cat: 'cat-exp-food' },
                { label: 'Commute', amount: '150', cat: 'cat-exp-transport' },
                { label: 'Groceries', amount: '800', cat: 'cat-exp-food' },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setExpType('expense');
                    setExpAmount(preset.amount);
                    setExpNote(preset.label);
                    if (expenseCategories.some((c) => c.id === preset.cat)) {
                      setExpCategoryId(preset.cat);
                    }
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            {(['expense', 'income', 'transfer'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setExpType(t)}
                className={`rounded-lg py-2 text-xs font-semibold capitalize transition-colors ${
                  expType === t
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="exp-amount" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Amount ({snapshot.settings.currencySymbol})
            </label>
            <input
              id="exp-amount"
              type="number"
              inputMode="decimal"
              step="any"
              min="0.01"
              required
              autoFocus
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 font-mono text-2xl font-bold tabular-nums outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Category
            </span>
            <div className="flex flex-wrap gap-1.5">
              {expenseCategories.map((cat) => {
                const selected = expCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setExpCategoryId(cat.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors whitespace-nowrap ${
                      selected
                        ? 'border-transparent text-white shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                    style={selected ? { backgroundColor: cat.color } : undefined}
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: selected ? '#ffffff' : cat.color }}
                    />
                    <span>{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="exp-account" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                {expType === 'transfer' ? 'From Account' : 'Account'}
              </label>
              <select
                id="exp-account"
                value={expAccountId}
                onChange={(e) => setExpAccountId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
              >
                {snapshot.accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            {expType === 'transfer' ? (
              <div>
                <label htmlFor="exp-to-account" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                  To Account
                </label>
                <select
                  id="exp-to-account"
                  value={expToAccountId}
                  onChange={(e) => setExpToAccountId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                >
                  {snapshot.accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="exp-date" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Date &amp; Time
                </label>
                <input
                  id="exp-date"
                  type="datetime-local"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                />
              </div>
            )}
          </div>

          {expType === 'transfer' && (
            <div>
              <label htmlFor="exp-transfer-date" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                Date &amp; Time
              </label>
              <input
                id="exp-transfer-date"
                type="datetime-local"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="exp-note" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Note
            </label>
            <input
              id="exp-note"
              type="text"
              value={expNote}
              onChange={(e) => setExpNote(e.target.value)}
              placeholder="e.g., Lunch with team"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
            />
          </div>

          {(todayActivities.length > 0 || openTasks.length > 0) && expType === 'expense' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {todayActivities.length > 0 && (
                <div>
                  <label htmlFor="exp-link-act" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                    Link to Activity
                  </label>
                  <select
                    id="exp-link-act"
                    value={linkedActivityId}
                    onChange={(e) => setLinkedActivityId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  >
                    <option value="">None</option>
                    {todayActivities.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title} ({a.durationMin}m)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {openTasks.length > 0 && (
                <div>
                  <label htmlFor="exp-link-tsk" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                    Link to Task
                  </label>
                  <select
                    id="exp-link-tsk"
                    value={linkedTaskId}
                    onChange={(e) => setLinkedTaskId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  >
                    <option value="">None</option>
                    {openTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div>
            <label htmlFor="exp-tags" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Tags (comma separated)
            </label>
            <input
              id="exp-tags"
              type="text"
              value={expTags}
              onChange={(e) => setExpTags(e.target.value)}
              placeholder="e.g., team, client-a"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            {editTarget?.kind === 'expense' && (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteExpense(editTarget.item);
                  onClose();
                }}
                aria-label="Delete expense"
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/60 px-4 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="submit"
              className="flex-1 min-h-[44px] rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              {editTarget ? 'Update Entry' : 'Save Entry'}
            </button>
          </div>
        </form>
      )}

      {kind === 'activity' && (
        <form onSubmit={handleActivitySubmit} className="space-y-4">
          {!editTarget && (
            <div className="flex flex-wrap items-center gap-1.5">
              {lastActivity && (
                <button
                  type="button"
                  onClick={handleRepeatLastActivity}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/40 px-2.5 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300"
                >
                  <Repeat className="h-3.5 w-3.5" />
                  Repeat ({lastActivity.title})
                </button>
              )}
              {[
                { title: 'Deep Work', mins: '60', cat: 'cat-act-office' },
                { title: 'Study Session', mins: '45', cat: 'cat-act-study' },
                { title: 'Evening Walk', mins: '30', cat: 'cat-act-free' },
                { title: 'Commute', mins: '30', cat: 'cat-act-travel' },
              ].map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  onClick={() => {
                    setActTitle(preset.title);
                    setActDurationMin(preset.mins);
                    if (activityCategories.some((c) => c.id === preset.cat)) {
                      setActCategoryId(preset.cat);
                    }
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-sky-400 hover:text-sky-700 dark:hover:text-sky-300 transition-colors"
                >
                  {preset.title} ({preset.mins}m)
                </button>
              ))}
            </div>
          )}

          {!editTarget && (
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setActMode('log')}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  actMode === 'log'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Log Completed
              </button>
              <button
                type="button"
                onClick={() => setActMode('timer')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
                  actMode === 'timer'
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Play className="h-3.5 w-3.5" />
                Start Live Timer
              </button>
            </div>
          )}

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Category
            </span>
            <div className="flex flex-wrap gap-1.5">
              {activityCategories.map((cat) => {
                const selected = actCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActCategoryId(cat.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors whitespace-nowrap ${
                      selected
                        ? 'border-transparent text-white shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                    style={selected ? { backgroundColor: cat.color } : undefined}
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: selected ? '#ffffff' : cat.color }}
                    />
                    <span>{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="act-title" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              What did you do?
            </label>
            <input
              id="act-title"
              type="text"
              value={actTitle}
              onChange={(e) => setActTitle(e.target.value)}
              placeholder="e.g., Sprint planning, Dinner out, Commute"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
            />
          </div>

          {actMode === 'log' && (
            <>
              <div>
                <label htmlFor="act-duration" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Duration (minutes)
                </label>
                <div className="mb-2 flex gap-2">
                  {[15, 30, 60, 120].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setActDurationMin(String(mins))}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                        actDurationMin === String(mins)
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {mins >= 60 ? `${mins / 60}h` : `${mins}m`}
                    </button>
                  ))}
                </div>
                <input
                  id="act-duration"
                  type="number"
                  min="1"
                  value={actDurationMin}
                  onChange={(e) => setActDurationMin(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="act-end" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Ended at
                </label>
                <input
                  id="act-end"
                  type="datetime-local"
                  value={actEnd}
                  onChange={(e) => setActEnd(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                    Mood (1–5)
                  </span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setActMood(actMood === n ? undefined : n)}
                        className={`flex-1 rounded-lg py-1.5 text-xs font-semibold border transition-colors ${
                          actMood === n
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                    Energy (1–5)
                  </span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setActEnergy(actEnergy === n ? undefined : n)}
                        className={`flex-1 rounded-lg py-1.5 text-xs font-semibold border transition-colors ${
                          actEnergy === n
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          <div>
            <label htmlFor="act-tags" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Project / Tags (comma separated)
            </label>
            <input
              id="act-tags"
              type="text"
              value={actTags}
              onChange={(e) => setActTags(e.target.value)}
              placeholder="e.g., Project-Alpha, Deep-Work"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="act-note" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Note (optional)
            </label>
            <input
              id="act-note"
              type="text"
              value={actNote}
              onChange={(e) => setActNote(e.target.value)}
              placeholder="Any details..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            {editTarget?.kind === 'activity' && (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteActivity(editTarget.item);
                  onClose();
                }}
                aria-label="Delete activity"
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/60 px-4 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="submit"
              className={`flex-1 min-h-[44px] rounded-xl py-2.5 text-sm font-semibold text-white transition-colors ${
                actMode === 'timer' && !editTarget
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              {editTarget
                ? 'Update Activity'
                : actMode === 'timer'
                  ? 'Start Timer'
                  : 'Save Activity'}
            </button>
          </div>
        </form>
      )}

      {kind === 'workout' && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenWorkoutLogger();
            }}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Start Empty Workout
          </button>

          {snapshot.workoutTemplates.length > 0 && (
            <div className="space-y-2 pt-2">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Start from a saved template
              </div>
              {snapshot.workoutTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenWorkoutLogger(tpl);
                  }}
                  className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-left text-sm font-medium hover:border-indigo-500 transition-colors"
                >
                  <span className="truncate">{tpl.name}</span>
                  <Play className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {kind === 'task' && (
        <form onSubmit={handleTaskSubmit} className="space-y-4">
          <div>
            <label htmlFor="task-title" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Task Title
            </label>
            <input
              id="task-title"
              type="text"
              required
              autoFocus
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g., Pay electricity bill, Service bike"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
                Priority
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(['low', 'med', 'high'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setTaskPriority(p)}
                    className={`rounded-lg py-2 text-xs font-semibold capitalize border transition-colors ${
                      taskPriority === p
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="task-recurrence" className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
                Repeats
              </label>
              <select
                id="task-recurrence"
                value={taskRecurrence}
                onChange={(e) => setTaskRecurrence(e.target.value as RecurrenceCadence)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              >
                <option value="none">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Category
            </span>
            <div className="flex flex-wrap gap-1.5">
              {taskCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setTaskCategoryId(cat.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap ${
                    taskCategoryId === cat.id
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: taskCategoryId === cat.id ? '#ffffff' : cat.color }}
                  />
                  <span>{cat.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="task-due" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Due Date &amp; Time (optional)
            </label>
            <input
              id="task-due"
              type="datetime-local"
              value={taskDue}
              onChange={(e) => setTaskDue(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>

          {/* Subtasks */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Subtasks
            </span>
            <div className="space-y-1.5 mb-2">
              {taskSubtasks.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs"
                >
                  <label className="flex items-center gap-2 flex-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={st.done}
                      onChange={() =>
                        setTaskSubtasks((cur) =>
                          cur.map((item) =>
                            item.id === st.id ? { ...item, done: !item.done } : item
                          )
                        )
                      }
                    />
                    <span className={st.done ? 'line-through text-slate-400' : ''}>{st.title}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setTaskSubtasks((cur) => cur.filter((item) => item.id !== st.id))
                    }
                    aria-label="Remove subtask"
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
                placeholder="Add a subtask..."
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={handleAddSubtask}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Add
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="task-note" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Note (optional)
            </label>
            <input
              id="task-note"
              type="text"
              value={taskNote}
              onChange={(e) => setTaskNote(e.target.value)}
              placeholder="Extra details..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            {editTarget?.kind === 'task' && (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteTask(editTarget.item);
                  onClose();
                }}
                aria-label="Delete task"
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/60 px-4 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="submit"
              className="flex-1 min-h-[44px] rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              {editTarget ? 'Update Task' : 'Save Task'}
            </button>
          </div>
        </form>
      )}
    </BottomSheet>
  );
}

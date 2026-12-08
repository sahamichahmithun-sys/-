import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Building2,
  Check,
  HandCoins,
  PiggyBank,
  Plus,
  Repeat,
  Smartphone,
  Target,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { CategoryLabel } from '../../components/CategoryLabel';
import { EmptyState } from '../../components/EmptyState';
import { ProgressRing } from '../../components/ProgressRing';
import type {
  AccountType,
  Budget,
  DebtDirection,
  DebtRecord,
  ExpenseType,
  RecurringExpenseRule,
  SavingsGoal,
  TrackerSnapshot,
} from '../../types/models';
import { createId, formatTime, toLocalDateKey } from '../../utils/date';
import { computeAccountBalance, computeBudgetUsage, formatMoney } from '../../utils/math';
import { hexToRgba } from '../../utils/theme';
import type { EditTarget } from '../quick-add/QuickAddSheet';

interface MoneyScreenProps {
  snapshot: TrackerSnapshot;
  onEdit: (target: EditTarget) => void;
  onOpenAddExpense: () => void;
  onSaveBudget: (budget: Budget) => Promise<void>;
  onDeleteBudget: (id: string) => Promise<void>;
  onSaveRecurringRule: (rule: RecurringExpenseRule) => Promise<void>;
  onDeleteRecurringRule: (id: string) => Promise<void>;
  onSaveDebt: (debt: DebtRecord) => Promise<void>;
  onDeleteDebt: (id: string) => Promise<void>;
  onSaveSavingsGoal: (goal: SavingsGoal) => Promise<void>;
  onDeleteSavingsGoal: (id: string) => Promise<void>;
  onNotify: (message: string) => void;
}

const GOAL_COLORS = ['#059669', '#4f46e5', '#0284c7', '#db2777', '#d97706', '#7c3aed'];

const ACCOUNT_STYLE: Record<
  AccountType,
  { card: string; iconBg: string; icon: typeof Wallet }
> = {
  cash: {
    card: 'border-emerald-200/80 dark:border-emerald-900/50 bg-gradient-to-br from-emerald-50/90 to-teal-50/40 dark:from-emerald-950/50 dark:to-slate-900',
    iconBg: 'bg-emerald-600 text-white',
    icon: Banknote,
  },
  bank: {
    card: 'border-indigo-200/80 dark:border-indigo-900/50 bg-gradient-to-br from-indigo-50/90 to-sky-50/40 dark:from-indigo-950/50 dark:to-slate-900',
    iconBg: 'bg-indigo-600 text-white',
    icon: Building2,
  },
  mobile: {
    card: 'border-pink-200/80 dark:border-pink-900/50 bg-gradient-to-br from-pink-50/90 to-rose-50/40 dark:from-pink-950/50 dark:to-slate-900',
    iconBg: 'bg-pink-600 text-white',
    icon: Smartphone,
  },
};

export function MoneyScreen({
  snapshot,
  onEdit,
  onOpenAddExpense,
  onSaveBudget,
  onDeleteBudget,
  onSaveRecurringRule,
  onDeleteRecurringRule,
  onSaveDebt,
  onDeleteDebt,
  onSaveSavingsGoal,
  onDeleteSavingsGoal,
  onNotify,
}: MoneyScreenProps) {
  const [subTab, setSubTab] = useState<
    'transactions' | 'budgets' | 'goals' | 'recurring' | 'debts'
  >('transactions');
  const [typeFilter, setTypeFilter] = useState<'all' | ExpenseType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const todayKey = toLocalDateKey(new Date());
  const currentMonth = todayKey.slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);

  const expenseCategories = useMemo(
    () => snapshot.categories.filter((c) => c.type === 'expense'),
    [snapshot.categories]
  );
  const [bgtCategoryId, setBgtCategoryId] = useState(
    () => expenseCategories[0]?.id ?? 'cat-exp-food'
  );
  const [bgtLimit, setBgtLimit] = useState('');

  // Savings goal form
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaved, setGoalSaved] = useState('0');
  const [goalDate, setGoalDate] = useState('');
  const [goalColor, setGoalColor] = useState(GOAL_COLORS[0]);
  const [customAddByGoal, setCustomAddByGoal] = useState<Record<string, string>>({});

  // Recurring form
  const [recTitle, setRecTitle] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recType, setRecType] = useState<'expense' | 'income'>('expense');
  const [recCategoryId, setRecCategoryId] = useState(
    () => expenseCategories[0]?.id ?? 'cat-exp-rent'
  );
  const [recAccountId, setRecAccountId] = useState(() => snapshot.accounts[0]?.id ?? 'acc-bank');
  const [recCadence, setRecCadence] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [recNextDue, setRecNextDue] = useState(todayKey);

  // Debt form
  const [debtPerson, setDebtPerson] = useState('');
  const [debtDirection, setDebtDirection] = useState<DebtDirection>('owed_to_me');
  const [debtAmount, setDebtAmount] = useState('');
  const [debtNote, setDebtNote] = useState('');

  const sym = snapshot.settings.currencySymbol;

  const categoryMap = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c])),
    [snapshot.categories]
  );
  const accountMap = useMemo(
    () => new Map(snapshot.accounts.map((a) => [a.id, a])),
    [snapshot.accounts]
  );

  const accountBalances = useMemo(
    () =>
      snapshot.accounts.map((acc) => ({
        account: acc,
        balance: computeAccountBalance(acc, snapshot.expenses),
      })),
    [snapshot.accounts, snapshot.expenses]
  );

  const totalBalance = useMemo(
    () => accountBalances.reduce((sum, item) => sum + item.balance, 0),
    [accountBalances]
  );

  const monthStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const e of snapshot.expenses) {
      if (!toLocalDateKey(e.date).startsWith(currentMonth)) continue;
      if (e.type === 'income') income += e.amount;
      if (e.type === 'expense') expense += e.amount;
    }
    return { income, expense, net: income - expense };
  }, [snapshot.expenses, currentMonth]);

  const filteredExpenses = useMemo(
    () =>
      [...snapshot.expenses]
        .filter((e) => (typeFilter === 'all' ? true : e.type === typeFilter))
        .filter((e) => (categoryFilter === 'all' ? true : e.categoryId === categoryFilter))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [snapshot.expenses, typeFilter, categoryFilter]
  );

  const monthBudgets = useMemo(
    () =>
      snapshot.budgets
        .filter((b) => b.month === selectedMonth)
        .map((b) => computeBudgetUsage(b, snapshot.expenses))
        .sort((a, b) => b.percentage - a.percentage),
    [snapshot.budgets, selectedMonth, snapshot.expenses]
  );

  const debtTotals = useMemo(() => {
    let owedToMe = 0;
    let iOwe = 0;
    for (const d of snapshot.debts) {
      if (d.settled) continue;
      if (d.direction === 'owed_to_me') owedToMe += d.amount;
      else iOwe += d.amount;
    }
    return { owedToMe, iOwe };
  }, [snapshot.debts]);

  const totalSavedAcrossGoals = useMemo(
    () => snapshot.savingsGoals.reduce((sum, g) => sum + g.savedAmount, 0),
    [snapshot.savingsGoals]
  );

  const handleSaveBudgetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const limitNum = Number.parseFloat(bgtLimit);
    const catId = bgtCategoryId || expenseCategories[0]?.id;
    if (!Number.isFinite(limitNum) || limitNum <= 0 || !catId) return;

    const existing = snapshot.budgets.find(
      (b) => b.month === selectedMonth && b.categoryId === catId
    );
    await onSaveBudget({
      id: existing ? existing.id : createId(),
      categoryId: catId,
      month: selectedMonth,
      limit: limitNum,
    });
    setBgtLimit('');
    onNotify('Monthly budget saved');
  };

  const handleSaveGoalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const name = goalName.trim();
    const target = Number.parseFloat(goalTarget);
    const saved = Math.max(0, Number.parseFloat(goalSaved) || 0);
    if (!name || !Number.isFinite(target) || target <= 0) return;

    await onSaveSavingsGoal({
      id: createId(),
      name,
      targetAmount: target,
      savedAmount: saved,
      color: goalColor,
      targetDate: goalDate || undefined,
      createdAt: new Date().toISOString(),
    });
    setGoalName('');
    setGoalTarget('');
    setGoalSaved('0');
    setGoalDate('');
    onNotify(`Created savings goal "${name}"`);
  };

  const handleContributeGoal = async (goal: SavingsGoal, amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    await onSaveSavingsGoal({
      ...goal,
      savedAmount: goal.savedAmount + amount,
    });
    onNotify(`Added ${formatMoney(amount, sym)} to "${goal.name}"`);
  };

  const handleSaveRecurringSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const amountNum = Number.parseFloat(recAmount);
    const title = recTitle.trim();
    if (!title || !Number.isFinite(amountNum) || amountNum <= 0) return;

    await onSaveRecurringRule({
      id: createId(),
      title,
      type: recType,
      amount: amountNum,
      categoryId: recCategoryId || expenseCategories[0]?.id || '',
      accountId: recAccountId || snapshot.accounts[0]?.id || '',
      cadence: recCadence,
      nextDueDate: recNextDue,
      active: true,
    });
    setRecTitle('');
    setRecAmount('');
    onNotify(`Recurring rule "${title}" saved`);
  };

  const handleSaveDebtSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const person = debtPerson.trim();
    const amountNum = Number.parseFloat(debtAmount);
    if (!person || !Number.isFinite(amountNum) || amountNum <= 0) return;

    await onSaveDebt({
      id: createId(),
      person,
      direction: debtDirection,
      amount: amountNum,
      date: new Date().toISOString(),
      note: debtNote.trim() || undefined,
      settled: false,
    });
    setDebtPerson('');
    setDebtAmount('');
    setDebtNote('');
    onNotify(
      `Recorded ${debtDirection === 'owed_to_me' ? 'receivable' : 'payable'} with ${person}`
    );
  };

  return (
    <div className="space-y-6">
      {/* Colorful Accounts & Monthly Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Accounts &amp; Wallets
            </h2>
            <span className="font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              Total {formatMoney(totalBalance, sym)}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {accountBalances.map(({ account, balance }) => {
              const style = ACCOUNT_STYLE[account.type] ?? ACCOUNT_STYLE.bank;
              const Icon = style.icon;
              return (
                <div
                  key={account.id}
                  className={`rounded-xl border p-3.5 transition-colors ${style.card}`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-lg shrink-0 ${style.iconBg}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {account.name}
                    </span>
                  </div>
                  <div className="mt-2 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white truncate">
                    {formatMoney(balance, sym)}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-gradient-to-br from-emerald-50/90 to-white dark:from-emerald-950/40 dark:to-slate-900 p-4 flex flex-col justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <ArrowDownLeft className="h-4 w-4 shrink-0" />
              <span>Month Income</span>
            </div>
            <div className="mt-2 font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300 truncate">
              {formatMoney(monthStats.income, sym)}
            </div>
            <div className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Net: {monthStats.net >= 0 ? '+' : '-'}
              {formatMoney(Math.abs(monthStats.net), sym)}
            </div>
          </div>

          <div className="rounded-2xl border border-rose-200/80 dark:border-rose-900/50 bg-gradient-to-br from-rose-50/90 to-white dark:from-rose-950/40 dark:to-slate-900 p-4 flex flex-col justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-400">
              <ArrowUpRight className="h-4 w-4 shrink-0" />
              <span>Month Spent</span>
            </div>
            <div className="mt-2 font-mono text-xl font-bold tabular-nums text-rose-700 dark:text-rose-300 truncate">
              {formatMoney(monthStats.expense, sym)}
            </div>
            <div className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Goals saved: {formatMoney(totalSavedAcrossGoals, sym)}
            </div>
          </div>
        </section>
      </div>

      {/* Sub-navigation */}
      <div className="inline-flex w-full sm:w-auto rounded-xl bg-emerald-100/70 dark:bg-slate-800 p-1 overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'transactions', label: 'Transactions' },
            { id: 'budgets', label: `Budgets (${monthBudgets.length})` },
            { id: 'goals', label: `Savings Goals (${snapshot.savingsGoals.length})` },
            { id: 'recurring', label: `Recurring (${snapshot.recurringRules.length})` },
            {
              id: 'debts',
              label: `Debts (${snapshot.debts.filter((d) => !d.settled).length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`flex-1 sm:flex-none rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === tab.id
                ? 'bg-white dark:bg-slate-900 shadow-xs text-emerald-700 dark:text-emerald-300'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TRANSACTIONS TAB */}
      {subTab === 'transactions' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
              {(['all', 'expense', 'income', 'transfer'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                    typeFilter === t
                      ? 'bg-white dark:bg-slate-900 shadow-xs text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Filter by expense category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium"
              >
                <option value="all">All categories</option>
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={onOpenAddExpense}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Entry
              </button>
            </div>
          </div>

          {filteredExpenses.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-5 w-5 text-emerald-600" />}
              title="No transactions logged"
              description="Record expenses, income, or wallet transfers across Cash, Bank, and Mobile banking."
              action={
                <button
                  type="button"
                  onClick={onOpenAddExpense}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <Plus className="h-4 w-4" />
                  Add Expense
                </button>
              }
            />
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {filteredExpenses.map((exp) => {
                const cat = categoryMap.get(exp.categoryId);
                const acc = accountMap.get(exp.accountId);
                const toAcc = exp.toAccountId ? accountMap.get(exp.toAccountId) : undefined;
                const iconColor =
                  exp.type === 'income'
                    ? '#059669'
                    : exp.type === 'transfer'
                      ? '#0284c7'
                      : (cat?.color ?? '#e11d48');
                const amountColor =
                  exp.type === 'income'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : exp.type === 'transfer'
                      ? 'text-sky-600 dark:text-sky-400'
                      : 'text-rose-600 dark:text-rose-400';

                return (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => onEdit({ kind: 'expense', item: exp })}
                    className="w-full text-left px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: hexToRgba(iconColor, 0.14),
                          color: iconColor,
                        }}
                      >
                        <Wallet className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                            {exp.note || cat?.name || exp.type}
                          </div>
                          <span
                            className={`font-mono text-sm font-bold tabular-nums shrink-0 ${amountColor}`}
                          >
                            {exp.type === 'income' ? '+' : exp.type === 'expense' ? '-' : ''}
                            {formatMoney(exp.amount, sym)}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <CategoryLabel category={cat} fallbackLabel={exp.type} />
                          <span aria-hidden="true">·</span>
                          <span>
                            {acc?.name}
                            {toAcc ? ` → ${toAcc.name}` : ''}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {toLocalDateKey(exp.date)} · {formatTime(exp.date)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MONTHLY BUDGETS TAB */}
      {subTab === 'budgets' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveBudgetSubmit}
            className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Set Category Budget
            </h3>

            <div>
              <label htmlFor="bgt-month" className="mb-1 block text-xs font-medium text-slate-500">
                Month
              </label>
              <input
                id="bgt-month"
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label htmlFor="bgt-cat" className="mb-1 block text-xs font-medium text-slate-500">
                Category
              </label>
              <select
                id="bgt-cat"
                value={bgtCategoryId}
                onChange={(e) => setBgtCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm"
              >
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="bgt-limit" className="mb-1 block text-xs font-medium text-slate-500">
                Monthly Limit ({sym})
              </label>
              <input
                id="bgt-limit"
                type="number"
                min="1"
                step="any"
                required
                value={bgtLimit}
                onChange={(e) => setBgtLimit(e.target.value)}
                placeholder="e.g., 8000"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 font-mono text-sm tabular-nums"
              />
            </div>

            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              Save Budget Limit
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {monthBudgets.length === 0 ? (
              <EmptyState
                icon={<AlertTriangle className="h-5 w-5 text-amber-500" />}
                title={`No budgets set for ${selectedMonth}`}
                description="Set monthly spending limits per category to receive warnings at 80% and 100%."
              />
            ) : (
              monthBudgets.map((item) => {
                const cat = categoryMap.get(item.budget.categoryId);
                const barColor =
                  item.status === 'exceeded'
                    ? 'bg-rose-600'
                    : item.status === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-emerald-600';
                const statusText =
                  item.status === 'exceeded'
                    ? 'Over budget'
                    : item.status === 'warning'
                      ? 'Approaching limit (80%+)'
                      : 'On track';
                const statusClass =
                  item.status === 'exceeded'
                    ? 'text-rose-600 dark:text-rose-400 font-semibold'
                    : item.status === 'warning'
                      ? 'text-amber-600 dark:text-amber-400 font-semibold'
                      : 'text-emerald-600 dark:text-emerald-400 font-medium';

                return (
                  <div
                    key={item.budget.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <CategoryLabel category={cat} fallbackLabel="Category" />
                        <div className="mt-1 flex items-center gap-2 text-xs">
                          <span className={statusClass}>{statusText}</span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {item.remaining >= 0
                              ? `${formatMoney(item.remaining, sym)} left`
                              : `${formatMoney(Math.abs(item.remaining), sym)} over`}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right font-mono text-sm tabular-nums">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {formatMoney(item.spent, sym)}
                          </span>
                          <span className="text-slate-400">
                            {' '}
                            / {formatMoney(item.budget.limit, sym)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onDeleteBudget(item.budget.id)}
                          aria-label="Delete budget"
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${Math.min(100, item.percentage)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* NEW: SAVINGS GOALS TAB */}
      {subTab === 'goals' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveGoalSubmit}
            className="lg:col-span-4 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-gradient-to-br from-white to-emerald-50/40 dark:from-slate-900 dark:to-emerald-950/20 p-5 space-y-3.5"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <PiggyBank className="h-4 w-4 text-emerald-600" />
              <span>Create Savings Goal</span>
            </div>

            <input
              type="text"
              required
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              placeholder="e.g., Emergency Fund, New Bike"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                required
                min="1"
                step="any"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                placeholder={`Target (${sym})`}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-sm tabular-nums"
              />
              <input
                type="number"
                min="0"
                step="any"
                value={goalSaved}
                onChange={(e) => setGoalSaved(e.target.value)}
                placeholder={`Saved (${sym})`}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="goal-date" className="mb-1 block text-xs font-medium text-slate-500">
                Target Date (optional)
              </label>
              <input
                id="goal-date"
                type="date"
                value={goalDate}
                onChange={(e) => setGoalDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-xs"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-500">Goal Color</span>
              <div className="flex gap-2">
                {GOAL_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    aria-label={`Goal color ${col}`}
                    onClick={() => setGoalColor(col)}
                    className={`h-7 w-7 rounded-lg transition-transform ${
                      goalColor === col
                        ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-105'
                        : ''
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Add Goal
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            {snapshot.savingsGoals.length === 0 ? (
              <EmptyState
                icon={<Target className="h-5 w-5 text-emerald-600" />}
                title="No savings goals yet"
                description="Track emergency funds, travel, or major purchases and top them up in one tap."
              />
            ) : (
              snapshot.savingsGoals.map((goal) => {
                const pct = Math.min(
                  100,
                  Math.round((goal.savedAmount / Math.max(1, goal.targetAmount)) * 100)
                );
                const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
                const reached = goal.savedAmount >= goal.targetAmount;
                const customVal = customAddByGoal[goal.id] ?? '';

                return (
                  <div
                    key={goal.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <ProgressRing
                          value={pct}
                          size={54}
                          strokeWidth={5}
                          color={goal.color}
                          label={`${pct}%`}
                        />
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                            {goal.name}
                          </h3>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                              {formatMoney(goal.savedAmount, sym)}
                            </span>
                            <span>of {formatMoney(goal.targetAmount, sym)}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                reached
                                  ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                                  : 'font-mono tabular-nums'
                              }
                            >
                              {reached ? 'Goal reached!' : `${formatMoney(remaining, sym)} to go`}
                            </span>
                            {goal.targetDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  Target {goal.targetDate}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => void onDeleteSavingsGoal(goal.id)}
                        aria-label={`Delete ${goal.name}`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: goal.color }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {[500, 1000, 2500].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => void handleContributeGoal(goal, amt)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors"
                        >
                          +{formatMoney(amt, sym)}
                        </button>
                      ))}
                      <div className="flex flex-1 min-w-[140px] gap-1.5">
                        <input
                          type="number"
                          min="1"
                          step="any"
                          value={customVal}
                          onChange={(e) =>
                            setCustomAddByGoal((prev) => ({ ...prev, [goal.id]: e.target.value }))
                          }
                          placeholder={`Custom (${sym})`}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 font-mono text-xs tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const val = Number.parseFloat(customVal);
                            if (Number.isFinite(val) && val > 0) {
                              await handleContributeGoal(goal, val);
                              setCustomAddByGoal((prev) => ({ ...prev, [goal.id]: '' }));
                            }
                          }}
                          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors shrink-0"
                          style={{ backgroundColor: goal.color }}
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* RECURRING EXPENSES TAB */}
      {subTab === 'recurring' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveRecurringSubmit}
            className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Add Recurring Expense / Income
            </h3>

            <input
              type="text"
              required
              value={recTitle}
              onChange={(e) => setRecTitle(e.target.value)}
              placeholder="e.g., Apartment Rent, Gym, Internet"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />

            <div className="grid grid-cols-2 gap-2">
              <select
                value={recType}
                onChange={(e) => setRecType(e.target.value as 'expense' | 'income')}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              <input
                type="number"
                required
                min="1"
                step="any"
                value={recAmount}
                onChange={(e) => setRecAmount(e.target.value)}
                placeholder={`Amount (${sym})`}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={recCategoryId}
                onChange={(e) => setRecCategoryId(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              >
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={recAccountId}
                onChange={(e) => setRecAccountId(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              >
                {snapshot.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={recCadence}
                onChange={(e) =>
                  setRecCadence(e.target.value as 'daily' | 'weekly' | 'monthly')
                }
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              >
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
                <option value="daily">Daily</option>
              </select>
              <input
                type="date"
                value={recNextDue}
                onChange={(e) => setRecNextDue(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono"
              />
            </div>

            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Save Schedule
            </button>
          </form>

          <div className="lg:col-span-8">
            {snapshot.recurringRules.length === 0 ? (
              <EmptyState
                icon={<Repeat className="h-5 w-5 text-emerald-600" />}
                title="No recurring rules yet"
                description="Automate rent, subscriptions, or salary so transactions are created on schedule."
              />
            ) : (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                {snapshot.recurringRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div>
                      <div className="font-semibold text-sm text-slate-900 dark:text-white">
                        {rule.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <CategoryLabel category={categoryMap.get(rule.categoryId)} />
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{rule.cadence}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">Next: {rule.nextDueDate}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                          rule.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {rule.type === 'income' ? '+' : '-'}
                        {formatMoney(rule.amount, sym)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void onDeleteRecurringRule(rule.id)}
                        aria-label={`Delete ${rule.title}`}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* DEBTS / LOANS TAB */}
      {subTab === 'debts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveDebtSubmit}
            className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Add Debt or Loan Note
            </h3>

            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setDebtDirection('owed_to_me')}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  debtDirection === 'owed_to_me'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                Owed to Me
              </button>
              <button
                type="button"
                onClick={() => setDebtDirection('i_owe')}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  debtDirection === 'i_owe'
                    ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                I Owe
              </button>
            </div>

            <input
              type="text"
              required
              value={debtPerson}
              onChange={(e) => setDebtPerson(e.target.value)}
              placeholder="Person's name"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <input
              type="number"
              required
              min="1"
              step="any"
              value={debtAmount}
              onChange={(e) => setDebtAmount(e.target.value)}
              placeholder={`Amount (${sym})`}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-sm tabular-nums"
            />
            <input
              type="text"
              value={debtNote}
              onChange={(e) => setDebtNote(e.target.value)}
              placeholder="Reason / note (optional)"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />

            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Add Record
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-gradient-to-br from-emerald-50/70 to-white dark:from-emerald-950/30 dark:to-slate-900 p-4">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Owed to me (open)
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatMoney(debtTotals.owedToMe, sym)}
                </div>
              </div>
              <div className="rounded-2xl border border-rose-200/80 dark:border-rose-900/50 bg-gradient-to-br from-rose-50/70 to-white dark:from-rose-950/30 dark:to-slate-900 p-4">
                <div className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                  I owe (open)
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {formatMoney(debtTotals.iOwe, sym)}
                </div>
              </div>
            </div>

            {snapshot.debts.length === 0 ? (
              <EmptyState
                icon={<HandCoins className="h-5 w-5 text-emerald-600" />}
                title="No debts or loans recorded"
                description="Keep a clean list of who owes you and whom you owe, then settle up in one tap."
              />
            ) : (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                {[...snapshot.debts]
                  .sort((a, b) => Number(a.settled) - Number(b.settled))
                  .map((debt) => (
                    <div
                      key={debt.id}
                      className="flex items-center justify-between gap-3 px-4 py-3.5"
                    >
                      <div className="min-w-0">
                        <div
                          className={`font-semibold text-sm ${
                            debt.settled
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {debt.person}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{debt.direction === 'owed_to_me' ? 'Owes you' : 'You owe'}</span>
                          {debt.note && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{debt.note}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {toLocalDateKey(debt.date)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`font-mono text-sm font-bold tabular-nums ${
                            debt.settled
                              ? 'text-slate-400'
                              : debt.direction === 'owed_to_me'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatMoney(debt.amount, sym)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void onSaveDebt({
                              ...debt,
                              settled: !debt.settled,
                              settledAt: !debt.settled ? new Date().toISOString() : undefined,
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                            debt.settled
                              ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700'
                          }`}
                        >
                          <Check className="h-3 w-3" />
                          {debt.settled ? 'Settled' : 'Settle'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteDebt(debt.id)}
                          aria-label={`Delete debt with ${debt.person}`}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

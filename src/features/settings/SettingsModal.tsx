import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  Cloud,
  CloudUpload,
  Database,
  Download,
  LogIn,
  LogOut,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { PWAInstallButton } from '../../components/PWAInstallButton';
import type {
  AccentTheme,
  Account,
  AccountType,
  BackupPayload,
  Category,
  CategoryType,
  Settings,
  ThemeMode,
  TrackerSnapshot,
  WeekStartDay,
  WeightUnit,
} from '../../types/models';
import { createId, toLocalDateKey } from '../../utils/date';
import { ACCENT_PALETTES } from '../../utils/theme';
import {
  activitiesToCsv,
  createBackupPayload,
  downloadTextFile,
  expensesToCsv,
  parseBackupJson,
  tasksToCsv,
  workoutsToCsv,
} from '../../utils/exportImport';
import { computeAccountBalance, formatMoney } from '../../utils/math';

interface SettingsModalProps {
  open: boolean;
  snapshot: TrackerSnapshot;
  onClose: () => void;
  onSaveSettings: (settings: Settings) => Promise<void>;
  onSaveCategory: (category: Category) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onSaveAccount: (account: Account) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
  onImportBackup: (payload: BackupPayload) => Promise<void>;
  onLoadDemoWeek: () => Promise<void>;
  onResetDefaults: () => Promise<void>;
  onNotify: (message: string) => void;
  user: User | null;
  signingIn: boolean;
  syncing: boolean;
  authError: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSyncLocalToCloud: () => Promise<void>;
  onRefreshCloud: () => Promise<void>;
}

const CURRENCY_PRESETS = [
  { code: 'BDT', symbol: '৳', label: 'BDT (৳)' },
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  { code: 'INR', symbol: '₹', label: 'INR (₹)' },
];

const COLOR_SWATCHES = [
  '#4f46e5',
  '#0284c7',
  '#059669',
  '#d97706',
  '#dc2626',
  '#db2777',
  '#7c3aed',
  '#0d9488',
  '#ea580c',
  '#64748b',
];

export function SettingsModal({
  open,
  snapshot,
  onClose,
  onSaveSettings,
  onSaveCategory,
  onDeleteCategory,
  onSaveAccount,
  onDeleteAccount,
  onImportBackup,
  onLoadDemoWeek,
  onResetDefaults,
  onNotify,
  user,
  signingIn,
  syncing,
  authError,
  onSignIn,
  onSignOut,
  onSyncLocalToCloud,
  onRefreshCloud,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'general' | 'categories' | 'accounts' | 'data'>('general');

  // General form state
  const [currency, setCurrency] = useState(snapshot.settings.currency);
  const [currencySymbol, setCurrencySymbol] = useState(snapshot.settings.currencySymbol);
  const [weekStart, setWeekStart] = useState<WeekStartDay>(snapshot.settings.weekStart);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(snapshot.settings.weightUnit);
  const [theme, setTheme] = useState<ThemeMode>(snapshot.settings.theme);
  const [accentTheme, setAccentTheme] = useState<AccentTheme>(
    snapshot.settings.accentTheme ?? 'indigo'
  );
  const [officeTarget, setOfficeTarget] = useState(
    String(snapshot.settings.officeWeeklyTargetHours)
  );
  const [gymGoal, setGymGoal] = useState(String(snapshot.settings.gymWeeklyGoal));
  const [dailySpendLimit, setDailySpendLimit] = useState(
    String(snapshot.settings.dailySpendLimit ?? 1500)
  );
  const [dailyWaterGoal, setDailyWaterGoal] = useState(
    String(snapshot.settings.dailyWaterGoal ?? 8)
  );

  // Categories state
  const [catFilter, setCatFilter] = useState<CategoryType>('expense');
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(COLOR_SWATCHES[0]);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatColor, setEditCatColor] = useState(COLOR_SWATCHES[0]);

  // Accounts state
  const [newAccName, setNewAccName] = useState('');
  const [newAccType, setNewAccType] = useState<AccountType>('bank');
  const [newAccBalance, setNewAccBalance] = useState('0');
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [editAccName, setEditAccName] = useState('');
  const [editAccType, setEditAccType] = useState<AccountType>('bank');
  const [editAccBalance, setEditAccBalance] = useState('0');

  // Data state
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setCurrency(snapshot.settings.currency);
    setCurrencySymbol(snapshot.settings.currencySymbol);
    setWeekStart(snapshot.settings.weekStart);
    setWeightUnit(snapshot.settings.weightUnit);
    setTheme(snapshot.settings.theme);
    setAccentTheme(snapshot.settings.accentTheme ?? 'indigo');
    setOfficeTarget(String(snapshot.settings.officeWeeklyTargetHours));
    setGymGoal(String(snapshot.settings.gymWeeklyGoal));
    setDailySpendLimit(String(snapshot.settings.dailySpendLimit ?? 1500));
    setDailyWaterGoal(String(snapshot.settings.dailyWaterGoal ?? 8));
    setConfirmReset(false);
    setImportError(null);
    setEditingCatId(null);
    setEditingAccId(null);
  }, [open, snapshot.settings]);

  const handleSaveGeneral = async (e: FormEvent) => {
    e.preventDefault();
    await onSaveSettings({
      id: 'default',
      currency: currency.trim().toUpperCase() || 'BDT',
      currencySymbol: currencySymbol.trim() || '৳',
      weekStart,
      weightUnit,
      theme,
      accentTheme,
      officeWeeklyTargetHours: Math.max(1, Number.parseFloat(officeTarget) || 40),
      gymWeeklyGoal: Math.max(1, Number.parseInt(gymGoal, 10) || 4),
      dailySpendLimit: Math.max(0, Number.parseFloat(dailySpendLimit) || 0),
      dailyWaterGoal: Math.max(1, Math.min(20, Number.parseInt(dailyWaterGoal, 10) || 8)),
    });
    onNotify('Preferences saved');
  };

  const handleQuickThemeChange = async (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    await onSaveSettings({
      ...snapshot.settings,
      theme: nextTheme,
    });
  };

  const handleQuickAccentChange = async (nextAccent: AccentTheme) => {
    setAccentTheme(nextAccent);
    await onSaveSettings({
      ...snapshot.settings,
      accentTheme: nextAccent,
    });
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    const name = newCatName.trim();
    if (!name) return;
    await onSaveCategory({
      id: createId(),
      name,
      type: catFilter,
      color: newCatColor,
      icon: 'tag',
    });
    setNewCatName('');
    onNotify(`Added category "${name}"`);
  };

  const handleUpdateCategory = async (cat: Category) => {
    const name = editCatName.trim();
    if (!name) return;
    await onSaveCategory({
      ...cat,
      name,
      color: editCatColor,
    });
    setEditingCatId(null);
    onNotify(`Updated "${name}"`);
  };

  const handleAddAccount = async (e: FormEvent) => {
    e.preventDefault();
    const name = newAccName.trim();
    if (!name) return;
    await onSaveAccount({
      id: createId(),
      name,
      type: newAccType,
      startingBalance: Number.parseFloat(newAccBalance) || 0,
    });
    setNewAccName('');
    setNewAccBalance('0');
    onNotify(`Added account "${name}"`);
  };

  const handleUpdateAccount = async (acc: Account) => {
    const name = editAccName.trim();
    if (!name) return;
    await onSaveAccount({
      ...acc,
      name,
      type: editAccType,
      startingBalance: Number.parseFloat(editAccBalance) || 0,
    });
    setEditingAccId(null);
    onNotify(`Updated "${name}"`);
  };

  const handleExportCsv = (kind: 'expenses' | 'activities' | 'workouts' | 'tasks') => {
    const dateStamp = toLocalDateKey(new Date());
    if (kind === 'expenses') {
      const csv = expensesToCsv(snapshot.expenses, snapshot.categories, snapshot.accounts);
      downloadTextFile(`dinlipi-expenses-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8');
    } else if (kind === 'activities') {
      const csv = activitiesToCsv(snapshot.activities, snapshot.categories);
      downloadTextFile(`dinlipi-activities-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8');
    } else if (kind === 'workouts') {
      const csv = workoutsToCsv(snapshot.workouts, snapshot.workoutSets, snapshot.exercises);
      downloadTextFile(`dinlipi-workouts-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8');
    } else {
      const csv = tasksToCsv(snapshot.tasks, snapshot.categories);
      downloadTextFile(`dinlipi-tasks-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8');
    }
    onNotify(`Exported ${kind} CSV`);
  };

  const handleExportBackup = () => {
    const payload = createBackupPayload(snapshot);
    const dateStamp = toLocalDateKey(new Date());
    downloadTextFile(
      `dinlipi-backup-${dateStamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    onNotify('Full JSON backup downloaded');
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const payload = parseBackupJson(text);
      await onImportBackup(payload);
      onNotify('Backup restored successfully');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to parse backup file.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const filteredCategories = snapshot.categories.filter((c) => c.type === catFilter);
  const sym = snapshot.settings.currencySymbol;

  return (
    <BottomSheet open={open} onClose={onClose} title="Settings & Data">
      {/* Section Tabs */}
      <div className="mb-5 grid grid-cols-4 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
        {(
          [
            { id: 'general', label: 'General' },
            { id: 'categories', label: 'Categories' },
            { id: 'accounts', label: 'Accounts' },
            { id: 'data', label: 'Data' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* GENERAL TAB */}
      {tab === 'general' && (
        <div className="space-y-5">
          <form onSubmit={handleSaveGeneral} className="space-y-4">
            {/* Theme */}
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
                Appearance
              </span>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                {(['auto', 'light', 'dark'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => void handleQuickThemeChange(mode)}
                    className={`rounded-lg py-2 text-xs font-semibold capitalize transition-colors ${
                      theme === mode
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {/* App Color Theme */}
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
                App Color Palette
              </span>
              <div className="grid grid-cols-5 gap-2">
                {(Object.values(ACCENT_PALETTES) as Array<(typeof ACCENT_PALETTES)[AccentTheme]>).map(
                  (pal) => {
                    const active = accentTheme === pal.id;
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        onClick={() => void handleQuickAccentChange(pal.id)}
                        className={`flex flex-col items-center gap-1.5 rounded-xl border p-2 text-[11px] font-semibold transition-all ${
                          active
                            ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-slate-800'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <span
                          className="h-5 w-full rounded-md"
                          style={{ backgroundColor: pal.swatch }}
                        />
                        <span className="truncate max-w-full">{pal.label.split(' ')[0]}</span>
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {/* Currency */}
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
                Currency
              </span>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {CURRENCY_PRESETS.map((preset) => {
                  const active = currency === preset.code && currencySymbol === preset.symbol;
                  return (
                    <button
                      key={preset.code}
                      type="button"
                      onClick={() => {
                        setCurrency(preset.code);
                        setCurrencySymbol(preset.symbol);
                      }}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold border transition-colors ${
                        active
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="set-currency-code" className="mb-1 block text-[11px] text-slate-400">
                    Code
                  </label>
                  <input
                    id="set-currency-code"
                    type="text"
                    maxLength={6}
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono uppercase"
                  />
                </div>
                <div>
                  <label htmlFor="set-currency-sym" className="mb-1 block text-[11px] text-slate-400">
                    Symbol
                  </label>
                  <input
                    id="set-currency-sym"
                    type="text"
                    maxLength={4}
                    value={currencySymbol}
                    onChange={(e) => setCurrencySymbol(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Week start & Weight unit */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="set-week-start"
                  className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Week starts on
                </label>
                <select
                  id="set-week-start"
                  value={weekStart}
                  onChange={(e) => setWeekStart(e.target.value as WeekStartDay)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm"
                >
                  <option value="saturday">Saturday</option>
                  <option value="sunday">Sunday</option>
                  <option value="monday">Monday</option>
                </select>
              </div>
              <div>
                <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Weight unit
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                  {(['kg', 'lb'] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setWeightUnit(u)}
                      className={`rounded-lg py-2 text-xs font-semibold uppercase transition-colors ${
                        weightUnit === u
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Targets */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="set-office-target"
                  className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Office Weekly Hours
                </label>
                <input
                  id="set-office-target"
                  type="number"
                  min="1"
                  max="120"
                  value={officeTarget}
                  onChange={(e) => setOfficeTarget(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="set-gym-goal"
                  className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Gym Sessions / Week
                </label>
                <input
                  id="set-gym-goal"
                  type="number"
                  min="1"
                  max="14"
                  value={gymGoal}
                  onChange={(e) => setGymGoal(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="set-spend-cap"
                  className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Daily Spend Cap ({sym})
                </label>
                <input
                  id="set-spend-cap"
                  type="number"
                  min="0"
                  step="any"
                  value={dailySpendLimit}
                  onChange={(e) => setDailySpendLimit(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="set-water-goal"
                  className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Daily Water Goal (glasses)
                </label>
                <input
                  id="set-water-goal"
                  type="number"
                  min="1"
                  max="20"
                  value={dailyWaterGoal}
                  onChange={(e) => setDailyWaterGoal(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              <Check className="h-4 w-4" />
              Save Preferences
            </button>
          </form>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
            <PWAInstallButton variant="settings" />
          </div>
        </div>
      )}

      {/* CATEGORIES TAB */}
      {tab === 'categories' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            {(['expense', 'activity', 'task'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setCatFilter(type);
                  setEditingCatId(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-semibold capitalize transition-colors ${
                  catFilter === type
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleAddCategory}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Palette className="h-3.5 w-3.5 text-indigo-600" />
              <span>Add {catFilter} category</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Category name"
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {COLOR_SWATCHES.map((col) => (
                <button
                  key={col}
                  type="button"
                  aria-label={`Color ${col}`}
                  onClick={() => setNewCatColor(col)}
                  className={`h-6 w-6 rounded-md ${
                    newCatColor === col ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white' : ''
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {filteredCategories.map((cat) => {
              const isEditing = editingCatId === cat.id;
              return (
                <div key={cat.id} className="px-3.5 py-2.5 bg-white dark:bg-slate-900">
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={editCatName}
                          onChange={(e) => setEditCatName(e.target.value)}
                          className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void handleUpdateCategory(cat)}
                          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCatId(null)}
                          className="rounded-lg px-2 py-1.5 text-xs text-slate-500"
                        >
                          Cancel
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {COLOR_SWATCHES.map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => setEditCatColor(col)}
                            className={`h-5 w-5 rounded ${
                              editCatColor === col
                                ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white'
                                : ''
                            }`}
                            style={{ backgroundColor: col }}
                          />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-100">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span>{cat.name}</span>
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatId(cat.id);
                            setEditCatName(cat.name);
                            setEditCatColor(cat.color);
                          }}
                          aria-label={`Edit ${cat.name}`}
                          className="p-1.5 text-slate-400 hover:text-indigo-600"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteCategory(cat.id)}
                          aria-label={`Delete ${cat.name}`}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ACCOUNTS TAB */}
      {tab === 'accounts' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddAccount}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Wallet className="h-3.5 w-3.5 text-indigo-600" />
              <span>Add Wallet / Account</span>
            </div>
            <input
              type="text"
              required
              value={newAccName}
              onChange={(e) => setNewAccName(e.target.value)}
              placeholder="e.g., Nagad, Savings Bank, Wallet"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newAccType}
                onChange={(e) => setNewAccType(e.target.value as AccountType)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
              >
                <option value="cash">Cash</option>
                <option value="bank">Bank</option>
                <option value="mobile">Mobile Wallet</option>
              </select>
              <input
                type="number"
                step="any"
                value={newAccBalance}
                onChange={(e) => setNewAccBalance(e.target.value)}
                placeholder={`Starting (${sym})`}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Account
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {snapshot.accounts.map((acc) => {
              const balance = computeAccountBalance(acc, snapshot.expenses);
              const isEditing = editingAccId === acc.id;
              return (
                <div key={acc.id} className="px-3.5 py-3 bg-white dark:bg-slate-900">
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editAccName}
                        onChange={(e) => setEditAccName(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={editAccType}
                          onChange={(e) => setEditAccType(e.target.value as AccountType)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-xs"
                        >
                          <option value="cash">Cash</option>
                          <option value="bank">Bank</option>
                          <option value="mobile">Mobile Wallet</option>
                        </select>
                        <input
                          type="number"
                          step="any"
                          value={editAccBalance}
                          onChange={(e) => setEditAccBalance(e.target.value)}
                          placeholder="Starting balance"
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 font-mono text-xs tabular-nums"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingAccId(null)}
                          className="rounded-lg px-3 py-1 text-xs text-slate-500"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleUpdateAccount(acc)}
                          className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {acc.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          <span className="capitalize">{acc.type}</span> · Current:{' '}
                          <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                            {formatMoney(balance, sym)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAccId(acc.id);
                            setEditAccName(acc.name);
                            setEditAccType(acc.type);
                            setEditAccBalance(String(acc.startingBalance));
                          }}
                          aria-label={`Edit ${acc.name}`}
                          className="p-1.5 text-slate-400 hover:text-indigo-600"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {snapshot.accounts.length > 1 && (
                          <button
                            type="button"
                            onClick={() => void onDeleteAccount(acc.id)}
                            aria-label={`Delete ${acc.name}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* DATA & BACKUP TAB */}
      {tab === 'data' && (
        <div className="space-y-5">
          {/* Firebase Cloud Database */}
          <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-900/70 bg-indigo-50/60 dark:bg-indigo-950/30 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-800 dark:text-indigo-200">
                <Cloud className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <span>Firebase Cloud Database</span>
              </div>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  user
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300'
                    : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {user ? 'Cloud Active' : 'Local Only'}
              </span>
            </div>

            {user ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-white/90 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 px-3 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName ?? 'Account'}
                        referrerPolicy="no-referrer"
                        className="h-8 w-8 rounded-lg object-cover shrink-0"
                      />
                    ) : (
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-xs font-bold text-white shrink-0">
                        {(user.displayName ?? 'U').slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {user.displayName ?? 'Google Account'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        All changes save directly to your private Firestore database.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-rose-300 hover:text-rose-600 transition-colors shrink-0"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={syncing}
                    onClick={() => void onSyncLocalToCloud()}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
                  >
                    <CloudUpload className="h-3.5 w-3.5 shrink-0" />
                    <span>{syncing ? 'Syncing...' : 'Upload Local Data'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={syncing}
                    onClick={() => void onRefreshCloud()}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition-colors disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${syncing ? 'animate-spin' : ''}`} />
                    <span>Refresh Cloud</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Sign in with Google to store your activities, expenses, workouts, habits, and
                  goals in your private Firebase Firestore database and access them across devices.
                </p>
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void onSignIn()}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{signingIn ? 'Signing in...' : 'Sign in with Google'}</span>
                </button>
              </div>
            )}

            {authError && (
              <p className="rounded-lg bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                {authError}
              </p>
            )}
          </div>

          {/* CSV Exports */}
          <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV Spreadsheets</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'expenses', label: 'Expenses CSV' },
                  { id: 'activities', label: 'Activities CSV' },
                  { id: 'workouts', label: 'Workouts CSV' },
                  { id: 'tasks', label: 'Tasks CSV' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleExportCsv(item.id)}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition-colors"
                >
                  <Download className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Full JSON Backup / Restore */}
          <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Database className="h-3.5 w-3.5" />
              <span>Full Local Backup (JSON)</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Download Backup
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition-colors"
              >
                <Upload className="h-3.5 w-3.5" />
                Restore JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleImportFile(e)}
                className="hidden"
              />
            </div>
            {importError && (
              <p className="rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                {importError}
              </p>
            )}
          </div>

          {/* Demo Data & Reset */}
          <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-800 pt-4">
            <button
              type="button"
              onClick={async () => {
                await onLoadDemoWeek();
                onNotify('Loaded sample 7-day data');
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/70 dark:bg-indigo-950/30 px-4 py-2.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/60 transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              Load Sample Week (Demo Data)
            </button>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
                Reset All Local Data
              </button>
            ) : (
              <div className="rounded-xl border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-3.5 space-y-2.5">
                <div className="flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    This clears all logged expenses, activities, workouts, tasks, habits, and
                    restores default categories and accounts. Download a JSON backup first if you
                    want to keep your records.
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onResetDefaults();
                      setConfirmReset(false);
                      onNotify('Local data reset to defaults');
                    }}
                    className="flex-1 rounded-lg bg-rose-600 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </BottomSheet>
  );
}

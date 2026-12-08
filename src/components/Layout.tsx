import type { User } from 'firebase/auth';
import {
  BarChart3,
  CalendarDays,
  Clock,
  Cloud,
  Dumbbell,
  LogIn,
  LogOut,
  Moon,
  Plus,
  Settings as SettingsIcon,
  Square,
  Sun,
  Timer,
  Wallet,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { AccentTheme, ActiveTimer, Category, MainTab, ThemeMode } from '../types/models';
import { formatElapsedSeconds } from '../utils/date';
import { getAccentPalette } from '../utils/theme';
import { OfflineBanner, PWAInstallButton } from './PWAInstallButton';

interface LayoutProps {
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
  onOpenQuickAdd: () => void;
  onOpenSettings: () => void;
  activeTimer: ActiveTimer | null;
  categories: Category[];
  onStopActiveTimer: () => void;
  accentTheme?: AccentTheme;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  user: User | null;
  signingIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: MainTab;
  label: string;
  heading: string;
  icon: typeof CalendarDays;
  activeDesktop: string;
  activeMobile: string;
  iconBg: string;
}> = [
  {
    id: 'today',
    label: 'Today',
    heading: 'Daily Timeline',
    icon: CalendarDays,
    activeDesktop:
      'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-200/80 dark:ring-indigo-800/70',
    activeMobile: 'text-indigo-600 dark:text-indigo-400',
    iconBg: 'bg-indigo-600 text-white',
  },
  {
    id: 'track',
    label: 'Track',
    heading: 'Activities, Focus & Habits',
    icon: Clock,
    activeDesktop:
      'bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 ring-1 ring-sky-200/80 dark:ring-sky-800/70',
    activeMobile: 'text-sky-600 dark:text-sky-400',
    iconBg: 'bg-sky-600 text-white',
  },
  {
    id: 'gym',
    label: 'Gym',
    heading: 'Gym & Strength',
    icon: Dumbbell,
    activeDesktop:
      'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 ring-1 ring-rose-200/80 dark:ring-rose-800/70',
    activeMobile: 'text-rose-600 dark:text-rose-400',
    iconBg: 'bg-rose-600 text-white',
  },
  {
    id: 'money',
    label: 'Money',
    heading: 'Money, Budgets & Goals',
    icon: Wallet,
    activeDesktop:
      'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-200/80 dark:ring-emerald-800/70',
    activeMobile: 'text-emerald-600 dark:text-emerald-400',
    iconBg: 'bg-emerald-600 text-white',
  },
  {
    id: 'insights',
    label: 'Insights',
    heading: 'Insights & Search',
    icon: BarChart3,
    activeDesktop:
      'bg-violet-50 dark:bg-violet-950/70 text-violet-700 dark:text-violet-300 ring-1 ring-violet-200/80 dark:ring-violet-800/70',
    activeMobile: 'text-violet-600 dark:text-violet-400',
    iconBg: 'bg-violet-600 text-white',
  },
];

export function Layout({
  activeTab,
  onTabChange,
  onOpenQuickAdd,
  onOpenSettings,
  activeTimer,
  categories,
  onStopActiveTimer,
  accentTheme,
  themeMode,
  onToggleTheme,
  user,
  signingIn,
  onSignIn,
  onSignOut,
  children,
}: LayoutProps) {
  const [elapsedSec, setElapsedSec] = useState(0);
  const palette = getAccentPalette(accentTheme);

  useEffect(() => {
    if (!activeTimer) {
      setElapsedSec(0);
      return;
    }

    const update = () => {
      const diff = Math.floor((Date.now() - new Date(activeTimer.start).getTime()) / 1000);
      setElapsedSec(Math.max(0, diff));
    };

    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [activeTimer]);

  const timerCategory = activeTimer
    ? categories.find((c) => c.id === activeTimer.categoryId)
    : undefined;

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];
  const isDarkSelected =
    themeMode === 'dark' ||
    (themeMode === 'auto' &&
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark'));

  return (
    <div className="min-h-screen bg-slate-50/90 dark:bg-slate-950 text-slate-900 dark:text-slate-100 lg:flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200/90 dark:lg:border-slate-800/90 lg:bg-white dark:lg:bg-slate-900/90 lg:sticky lg:top-0 lg:h-screen">
        <div className="flex h-16 items-center gap-3 px-5 border-b border-slate-100 dark:border-slate-800/80">
          <img
            src="/src/assets/images/dinlipi_logo_clean.png"
            alt="দিনলিপি logo"
            referrerPolicy="no-referrer"
            className="h-9 w-9 rounded-xl object-cover shadow-sm ring-1 ring-black/10 dark:ring-white/15 shrink-0"
          />
          <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap leading-none">
            দিনলিপি
          </span>
        </div>

        <nav aria-label="Primary desktop navigation" className="flex-1 space-y-1.5 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all whitespace-nowrap ${
                  isActive
                    ? item.activeDesktop
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors shrink-0 ${
                    isActive
                      ? item.iconBg
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-slate-100 dark:border-slate-800/80 p-4">
          {activeTimer && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/60 dark:to-teal-950/40 p-3">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Timer className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{activeTimer.title}</span>
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-bold tabular-nums text-emerald-800 dark:text-emerald-200">
                  {formatElapsedSeconds(elapsedSec)}
                </span>
                <button
                  type="button"
                  onClick={onStopActiveTimer}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                >
                  <Square className="h-2.5 w-2.5 fill-current" />
                  Stop
                </button>
              </div>
            </div>
          )}

          <PWAInstallButton variant="sidebar" />

          {user ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/60 dark:bg-emerald-950/30 px-2.5 py-2">
              <div className="flex items-center gap-2 min-w-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'Account'}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-lg object-cover shrink-0 ring-1 ring-emerald-500/30"
                  />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-xs font-bold text-white shrink-0">
                    {(user.displayName ?? 'U').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {user.displayName ?? 'Signed in'}
                  </div>
                  <div className="flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                    <Cloud className="h-2.5 w-2.5 shrink-0" />
                    <span>Firebase Cloud</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-white dark:hover:bg-slate-800 hover:text-rose-600 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/70 dark:bg-indigo-950/40 px-3 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/70 transition-colors disabled:opacity-60"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0" />
              <span>{signingIn ? 'Signing in...' : 'Sign in for Cloud Sync'}</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onToggleTheme}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 px-2.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {isDarkSelected ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                  <span>Dark</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 px-2.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <SettingsIcon className="h-3.5 w-3.5 shrink-0" />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-10">
        {/* Top Bar (Mobile + Desktop) */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
          <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 lg:px-8">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/src/assets/images/dinlipi_logo_clean.png"
                alt="দিনলিপি logo"
                referrerPolicy="no-referrer"
                className="lg:hidden h-8 w-8 rounded-lg object-cover shadow-xs ring-1 ring-black/10 dark:ring-white/15 shrink-0"
              />
              <span className="lg:hidden text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 leading-none">
                দিনলিপি
              </span>
              <div className="hidden lg:flex items-center gap-2.5 min-w-0">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg shrink-0 ${activeNav.iconBg}`}
                >
                  <activeNav.icon className="h-4 w-4" />
                </span>
                <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                  {activeNav.heading}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeTimer && (
                <div className="lg:hidden flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <Timer className="h-3.5 w-3.5 shrink-0" />
                  <span className="max-w-[78px] truncate">
                    {timerCategory?.name ?? activeTimer.title}
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatElapsedSeconds(elapsedSec)}
                  </span>
                  <button
                    type="button"
                    onClick={onStopActiveTimer}
                    aria-label="Stop running timer"
                    className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    <Square className="h-2.5 w-2.5 fill-current" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onOpenQuickAdd}
                title="Quick Add (Shortcut: N)"
                className={`hidden lg:inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all whitespace-nowrap shrink-0 ${palette.cta}`}
              >
                <Plus className="h-4 w-4" />
                <span>Quick Add</span>
              </button>

              <button
                type="button"
                onClick={user ? onOpenSettings : onSignIn}
                disabled={!user && signingIn}
                aria-label={user ? 'Cloud sync active' : 'Sign in with Google for cloud sync'}
                title={user ? `Synced as ${user.displayName ?? 'User'}` : 'Sign in with Google'}
                className="lg:hidden flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {user ? (
                  user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName ?? 'Account'}
                      referrerPolicy="no-referrer"
                      className="h-6 w-6 rounded-full object-cover ring-2 ring-emerald-500"
                    />
                  ) : (
                    <Cloud className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  )
                ) : (
                  <Cloud className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                )}
              </button>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label="Toggle light or dark theme"
                className="lg:hidden flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {isDarkSelected ? (
                  <Sun className="h-5 w-5 text-amber-500" />
                ) : (
                  <Moon className="h-5 w-5 text-indigo-600" />
                )}
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Open settings"
                className="lg:hidden flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <SettingsIcon className="h-5 w-5" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 lg:px-8 lg:py-6">{children}</main>
      </div>

      {/* Mobile Floating Quick Add Button */}
      <button
        type="button"
        onClick={onOpenQuickAdd}
        aria-label="Quick Add"
        className={`lg:hidden fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-2xl active:scale-95 transition-transform ${palette.fab}`}
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md pb-safe"
      >
        <div className="grid h-16 grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? item.activeMobile
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className={`h-5 w-5 ${isActive ? 'stroke-[2.4]' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineBanner />
    </div>
  );
}

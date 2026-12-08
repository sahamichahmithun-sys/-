import type { RecurrenceCadence, WeekStartDay } from '../types/models';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function toLocalDateKey(input: Date | string): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const d = parseLocalDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return toLocalDateKey(d);
}

export function advanceRecurrenceDate(
  dateKey: string,
  cadence: Exclude<RecurrenceCadence, 'none'>
): string {
  const d = parseLocalDateKey(dateKey);
  if (cadence === 'daily') {
    d.setDate(d.getDate() + 1);
  } else if (cadence === 'weekly') {
    d.setDate(d.getDate() + 7);
  } else {
    d.setMonth(d.getMonth() + 1);
  }
  return toLocalDateKey(d);
}

export function formatTime(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function formatDateHeading(dateKey: string, now: Date = new Date()): string {
  const todayKey = toLocalDateKey(now);
  const yesterdayKey = shiftDateKey(todayKey, -1);
  const tomorrowKey = shiftDateKey(todayKey, 1);

  if (dateKey === todayKey) return 'Today';
  if (dateKey === yesterdayKey) return 'Yesterday';
  if (dateKey === tomorrowKey) return 'Tomorrow';

  const d = parseLocalDateKey(dateKey);
  return d.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDayStripItem(dateKey: string): { weekday: string; dayNum: string } {
  const d = parseLocalDateKey(dateKey);
  return {
    weekday: d.toLocaleDateString([], { weekday: 'short' }).slice(0, 2),
    dayNum: String(d.getDate()),
  };
}

export function toLocalDateTimeInputValue(input: Date | string): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}`;
}

export function fromLocalDateTimeInputValue(value: string): string {
  const [datePart, timePart = '00:00'] = value.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0).toISOString();
}

export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatElapsedSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
  }
  return `${pad2(m)}:${pad2(s)}`;
}

export function getWeekBounds(
  referenceDateKey: string,
  weekStart: WeekStartDay
): { startKey: string; endKey: string } {
  const ref = parseLocalDateKey(referenceDateKey);
  const dayIndex = ref.getDay();
  const startDayNum = weekStart === 'sunday' ? 0 : weekStart === 'monday' ? 1 : 6;
  const diff = (dayIndex - startDayNum + 7) % 7;

  const startKey = shiftDateKey(referenceDateKey, -diff);
  const endKey = shiftDateKey(startKey, 6);
  return { startKey, endKey };
}

export function getMonthBounds(monthKey: string): { startKey: string; endKey: string } {
  const [y, m] = monthKey.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    startKey: `${monthKey}-01`,
    endKey: `${monthKey}-${pad2(lastDay)}`,
  };
}

import type { AccentTheme } from '../types/models';

export interface AccentPalette {
  id: AccentTheme;
  label: string;
  swatch: string;
  cta: string;
  fab: string;
  banner: string;
  ring: string;
}

export const ACCENT_PALETTES: Record<AccentTheme, AccentPalette> = {
  indigo: {
    id: 'indigo',
    label: 'Indigo',
    swatch: '#4f46e5',
    cta: 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm shadow-indigo-600/20',
    fab: 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-600/30',
    banner: 'from-indigo-600 via-indigo-600 to-violet-600',
    ring: '#4f46e5',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    swatch: '#059669',
    cta: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20',
    fab: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/30',
    banner: 'from-emerald-600 via-teal-600 to-cyan-600',
    ring: '#059669',
  },
  rose: {
    id: 'rose',
    label: 'Coral Rose',
    swatch: '#e11d48',
    cta: 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm shadow-rose-600/20',
    fab: 'bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-600/30',
    banner: 'from-rose-600 via-pink-600 to-orange-500',
    ring: '#e11d48',
  },
  amber: {
    id: 'amber',
    label: 'Sunset Amber',
    swatch: '#d97706',
    cta: 'bg-amber-600 hover:bg-amber-700 text-white shadow-sm shadow-amber-600/20',
    fab: 'bg-amber-600 hover:bg-amber-700 text-white shadow-lg shadow-amber-600/30',
    banner: 'from-amber-500 via-orange-500 to-rose-500',
    ring: '#d97706',
  },
  ocean: {
    id: 'ocean',
    label: 'Ocean Sky',
    swatch: '#0284c7',
    cta: 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm shadow-sky-600/20',
    fab: 'bg-sky-600 hover:bg-sky-700 text-white shadow-lg shadow-sky-600/30',
    banner: 'from-sky-600 via-blue-600 to-indigo-600',
    ring: '#0284c7',
  },
};

export function getAccentPalette(theme?: AccentTheme): AccentPalette {
  return ACCENT_PALETTES[theme ?? 'indigo'] ?? ACCENT_PALETTES.indigo;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(79, 70, 229, ${alpha})`;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return `rgba(79, 70, 229, ${alpha})`;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

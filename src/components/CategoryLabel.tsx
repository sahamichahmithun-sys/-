import type { Category } from '../types/models';

interface CategoryLabelProps {
  category?: Category;
  fallbackLabel?: string;
}

export function CategoryLabel({ category, fallbackLabel = 'General' }: CategoryLabelProps) {
  const color = category?.color ?? '#64748b';
  const name = category?.name ?? fallbackLabel;

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
      <span
        className="h-2 w-2 rounded-full shrink-0"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      <span>{name}</span>
    </span>
  );
}

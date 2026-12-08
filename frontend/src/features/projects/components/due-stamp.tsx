import { AlertTriangle, Clock } from 'lucide-react';
import { formatDueDate } from '@/lib/format';
import { cn } from '@/lib/cn';

/**
 * A due date set as data. Overdue is red, bold and carries a warning mark;
 * due within the week is amber with a clock. The icon and the words ("3 days
 * overdue", "Today") say it without the colour.
 */
export function DueStamp({ dueDate, className }: { dueDate: string; className?: string }) {
  const { label, tone } = formatDueDate(dueDate);

  return (
    <span
      className={cn(
        'type-data inline-flex shrink-0 items-center gap-1 text-[12px]',
        tone === 'overdue' && 'font-bold text-[color:var(--tone-danger-text)]',
        tone === 'soon' && 'font-semibold text-[color:var(--tone-warning-text)]',
        tone === 'normal' && 'text-[color:var(--text-muted)]',
        className,
      )}
    >
      {tone === 'overdue' ? <AlertTriangle className="size-3" aria-hidden /> : null}
      {tone === 'soon' ? <Clock className="size-3" aria-hidden /> : null}
      {label}
    </span>
  );
}

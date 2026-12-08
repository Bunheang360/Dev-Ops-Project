import type { TaskPriority } from '@worksync/shared';
import { ChevronDown, ChevronsUp, ChevronUp, Equal } from 'lucide-react';
import { Badge } from '@/components/ui/primitives';
import { cn } from '@/lib/cn';

/**
 * Priority rises in alarm, not just in ink. Low and Medium stay quiet, since
 * they are most of the board. High takes the warning amber, and Urgent is the
 * one solid red stamp, so it is seen across a column. The chevrons and the word
 * carry the level for anyone who can't tell the colours apart.
 */
const PRIORITY: Record<TaskPriority, { label: string; icon: typeof ChevronUp; className: string }> =
  {
    LOW: {
      label: 'Low',
      icon: ChevronDown,
      className: 'border-[var(--border-subtle)] text-[color:var(--text-muted)]',
    },
    MEDIUM: {
      label: 'Medium',
      icon: Equal,
      className: 'border-[var(--border-subtle)] text-[color:var(--text-body)]',
    },
    HIGH: {
      label: 'High',
      icon: ChevronUp,
      className:
        'border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] text-[color:var(--tone-warning-text)] font-[750]',
    },
    URGENT: {
      label: 'Urgent',
      icon: ChevronsUp,
      className:
        'border-[var(--alert-solid)] bg-[var(--alert-solid)] text-[color:var(--on-alert-solid)] font-[750]',
    },
  };

export function PriorityBadge({
  priority,
  className,
}: {
  priority: TaskPriority;
  className?: string;
}) {
  const { label, icon: Icon, className: tone } = PRIORITY[priority];
  return (
    <Badge tone="plain" className={cn(tone, className)}>
      <Icon className="size-3" aria-hidden />
      {label}
    </Badge>
  );
}

import { ListChecks } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, Skeleton } from '@/components/ui/primitives';
import { PriorityBadge } from '@/features/projects/components/priority-badge';
import { daysUntil } from '@/lib/format';
import type { DashboardTask } from '@/lib/types';
import { DueStamp, SectionHead } from './section-head';

const GROUPS = [
  { key: 'overdue', label: 'Overdue' },
  { key: 'week', label: 'Due this week' },
  { key: 'later', label: 'Later' },
  { key: 'none', label: 'No date' },
] as const;

type GroupKey = (typeof GROUPS)[number]['key'];

/** Same boundaries as `formatDueDate`: overdue, today through seven days, later. */
function dueGroup(dueDate: string | null): GroupKey {
  if (!dueDate) return 'none';
  const days = daysUntil(dueDate);
  if (days < 0) return 'overdue';
  if (days <= 7) return 'week';
  return 'later';
}

export function YourWork({
  tasks,
  total,
  loading,
}: {
  tasks?: DashboardTask[];
  total?: number;
  loading: boolean;
}) {
  const groups = GROUPS.map((group) => ({
    ...group,
    tasks: (tasks ?? []).filter((task) => dueGroup(task.dueDate) === group.key),
  })).filter((group) => group.tasks.length > 0);

  return (
    <section className="leaf min-w-0 overflow-hidden">
      <SectionHead count={loading ? undefined : total}>Your work</SectionHead>
      {loading ? (
        <div className="space-y-2 p-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-11 w-full" />
        </div>
      ) : tasks?.length ? (
        <>
          {groups.map((group) => (
            <div key={group.key} className="[&:last-child>ul]:border-b-0">
              <h3 className="type-caps flex items-baseline gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-muted)] px-4 py-1.5 text-[12px] text-[color:var(--text-muted)]">
                {group.label}
                <span className="type-data">{group.tasks.length}</span>
              </h3>
              <ul className="divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)]">
                {group.tasks.map((task) => (
                  <li key={task.id}>
                    <TaskRow task={task} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {total !== undefined && total > tasks.length ? (
            <p className="px-4 py-2.5 text-[13px] text-[color:var(--text-muted)]">
              Showing <span className="type-data">{tasks.length}</span> of{' '}
              <span className="type-data">{total}</span>, soonest due first
            </p>
          ) : null}
        </>
      ) : (
        <EmptyState
          icon={ListChecks}
          title="Nothing assigned to you"
          description="Tasks people put your name on will collect here."
        />
      )}
    </section>
  );
}

/** Deep-links to the task on its board — the same ?task= the board uses. */
export function TaskRow({ task }: { task: DashboardTask }) {
  return (
    <Link
      to={`/projects/${task.projectId}?task=${task.id}`}
      className="group flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--surface-muted)]"
    >
      <span className="type-data w-12 shrink-0 text-[12px] text-body sm:w-16">{task.key}</span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-[14px] font-medium group-hover:underline group-hover:decoration-brand-500 group-hover:decoration-2 group-hover:underline-offset-4 sm:line-clamp-1">
          {task.title}
        </span>
        <span className="block truncate text-[12px] text-[color:var(--text-muted)]">
          {task.projectName} · {task.columnName}
        </span>
      </span>
      {task.dueDate ? (
        <span className="hidden sm:inline">
          <DueStamp dueDate={task.dueDate} />
        </span>
      ) : null}
      <PriorityBadge priority={task.priority} />
    </Link>
  );
}

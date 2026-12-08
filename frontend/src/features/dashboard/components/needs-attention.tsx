import { AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/primitives';
import { PriorityBadge } from '@/features/projects/components/priority-badge';
import type { DashboardResponse } from '@/lib/types';
import { DueStamp, SectionHead } from './section-head';

type Attention = DashboardResponse['attention'];

/**
 * Workspace problems nobody has picked up: overdue work by project, urgent
 * tasks without an owner, and projects past their own due date.
 */
export function NeedsAttention({
  attention,
  loading,
}: {
  attention?: Attention;
  loading: boolean;
}) {
  const a = attention;
  const empty =
    a && !a.overdueByProject.length && !a.unassignedUrgent.length && !a.projectsPastDue.length;

  return (
    <section className="leaf min-w-0 overflow-hidden">
      <SectionHead>Needs attention</SectionHead>
      {loading || !a ? (
        <div className="space-y-2 p-4">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : empty ? (
        <p className="type-caps px-4 py-5 text-[12px] text-[color:var(--text-muted)]">
          Nothing needs attention
        </p>
      ) : (
        <>
          {a.overdueByProject.length ? (
            <Group label="Overdue">
              {a.overdueByProject.map((row) => (
                <li key={row.projectId}>
                  <Row to={`/projects/${row.projectId}`}>
                    <Key>{row.key}</Key>
                    <span className="min-w-0 flex-1 truncate">{row.name}</span>
                    <span className="type-data inline-flex shrink-0 items-center gap-1 text-[12px] font-bold text-[color:var(--tone-danger-text)]">
                      <AlertTriangle className="size-3" aria-hidden />
                      {row.count} overdue
                    </span>
                  </Row>
                </li>
              ))}
            </Group>
          ) : null}

          {a.unassignedUrgent.length ? (
            <Group label="Urgent, no assignee" count={a.unassignedUrgentCount}>
              {a.unassignedUrgent.map((task) => (
                <li key={task.id}>
                  <Row to={`/projects/${task.projectId}?task=${task.id}`}>
                    <Key>{task.key}</Key>
                    <span className="min-w-0 flex-1 truncate">{task.title}</span>
                    <PriorityBadge priority={task.priority} />
                  </Row>
                </li>
              ))}
            </Group>
          ) : null}

          {a.projectsPastDue.length ? (
            <Group label="Projects past due">
              {a.projectsPastDue.map((project) => (
                <li key={project.id}>
                  <Row to={`/projects/${project.id}`}>
                    <Key>{project.key}</Key>
                    <span className="min-w-0 flex-1 truncate">{project.name}</span>
                    <DueStamp dueDate={project.dueDate} />
                  </Row>
                </li>
              ))}
            </Group>
          ) : null}
        </>
      )}
    </section>
  );
}

function Group({
  label,
  count,
  children,
}: {
  label: string;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="[&:last-child>ul]:border-b-0">
      <h3 className="type-caps flex items-baseline gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-muted)] px-4 py-1.5 text-[12px] text-[color:var(--text-muted)]">
        {label}
        {count !== undefined ? <span className="type-data">{count}</span> : null}
      </h3>
      <ul className="divide-y divide-[var(--border-subtle)] border-b border-[var(--border-subtle)]">
        {children}
      </ul>
    </div>
  );
}

function Row({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 px-4 py-2.5 text-[14px] hover:bg-[var(--surface-muted)]"
    >
      {children}
    </Link>
  );
}

function Key({ children }: { children: React.ReactNode }) {
  return <span className="type-data w-14 shrink-0 text-[12px] text-body">{children}</span>;
}

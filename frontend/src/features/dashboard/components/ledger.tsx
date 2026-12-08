import { AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/primitives';
import { cn } from '@/lib/cn';
import type { DashboardResponse } from '@/lib/types';

type Counts = DashboardResponse['counts'];

/**
 * The page's four measures in one leaf, ruled into cells like a spec table:
 * a caps label, the figure, and what it compares against. Change is carried
 * by its sign, never by colour alone.
 */
export function Ledger({
  counts,
  tracksCompletion,
  loading,
}: {
  counts?: Counts;
  tracksCompletion: boolean;
  loading: boolean;
}) {
  const c = counts;
  const tracking = loading || tracksCompletion;

  return (
    <section aria-label="Workspace measures">
      <dl className="leaf grid grid-cols-2 gap-px overflow-hidden bg-[var(--border-subtle)] sm:grid-cols-4">
        <Cell label="Your open tasks" value={c?.myOpen} loading={loading}>
          {c && c.myOverdue > 0 ? (
            <span className="inline-flex items-center gap-1 font-bold text-[color:var(--tone-danger-text)]">
              <AlertTriangle className="size-3.5" aria-hidden />
              {c.myOverdue} overdue
            </span>
          ) : c && c.myDueThisWeek > 0 ? (
            `${c.myDueThisWeek} due this week`
          ) : (
            'Nothing due this week'
          )}
        </Cell>
        <Cell
          label="Overdue"
          value={tracking ? c?.overdue : null}
          loading={loading}
          alert={Boolean(tracking && c && c.overdue > 0)}
        >
          {!tracking
            ? 'No finished column yet'
            : c && c.overdue > 0
              ? `across ${c.overdueProjects} ${c.overdueProjects === 1 ? 'project' : 'projects'}`
              : 'Nothing past due'}
        </Cell>
        <Cell
          label="Completed"
          period="7 days"
          value={tracking ? c?.completedThisWeek : null}
          loading={loading}
        >
          {!tracking
            ? 'No finished column yet'
            : c
              ? compare(c.completedThisWeek, c.completedLastWeek)
              : null}
        </Cell>
        <Cell label="Created" period="7 days" value={c?.createdThisWeek} loading={loading}>
          {c ? compare(c.createdThisWeek, c.createdLastWeek) : null}
        </Cell>
      </dl>
      {!tracking ? (
        <p className="mt-2.5 text-[13px] text-body">
          Mark a column as finished on a board to count overdue and completed work.{' '}
          <Link
            to="/projects"
            className="font-semibold underline decoration-brand-500 decoration-2 underline-offset-4"
          >
            Open projects
          </Link>
        </p>
      ) : null}
    </section>
  );
}

function Cell({
  label,
  period,
  value,
  loading,
  alert = false,
  children,
}: {
  label: string;
  /** The figure is a problem: set in red, and the label says so too. */
  alert?: boolean;
  period?: string;
  /** `null` = not measurable here; shown as a dash. */
  value: number | null | undefined;
  loading: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 bg-[var(--surface-raised)] px-4 py-3.5">
      <dt className="flex items-baseline gap-2">
        <span className="type-caps text-[12px] text-[color:var(--text-muted)]">{label}</span>
        {period ? (
          <span className="type-data text-[12px] text-[color:var(--text-muted)]">{period}</span>
        ) : null}
      </dt>
      <dd>
        {loading ? (
          <Skeleton className="mt-2 h-9 w-14" />
        ) : (
          <span
            className={cn(
              'type-data mt-1.5 block text-[36px] leading-none font-semibold',
              alert && 'text-[color:var(--tone-danger-text)]',
            )}
          >
            {value === null ? '—' : (value ?? 0)}
          </span>
        )}
        <span className="mt-2 block min-h-[1.25rem] truncate text-[13px] text-body">
          {loading ? null : children}
        </span>
      </dd>
    </div>
  );
}

/** "+3 vs prior 7 days". A true minus sign, so the change reads without colour. */
function compare(current: number, previous: number): string {
  const diff = current - previous;
  if (diff === 0) return 'Same as prior 7 days';
  return `${diff > 0 ? '+' : '−'}${Math.abs(diff)} vs prior 7 days`;
}

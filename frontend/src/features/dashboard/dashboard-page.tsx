import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PLANS, formatLimit } from '@worksync/shared';
import { QueryError } from '@/components/query-error';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/primitives';
import type { DashboardResponse } from '@/lib/types';
import { useAuth } from '@/stores/auth';
import { ActivityLog } from './components/activity-log';
import { Ledger } from './components/ledger';
import { NeedsAttention } from './components/needs-attention';
import { ProjectIndex } from './components/project-index';
import { YourWork } from './components/your-work';
import { useDashboard } from './use-dashboard';

/**
 * The workspace's table of contents.
 *
 * Your own desk first (what is overdue, what is due), then what the workspace
 * needs from someone, then what moved, and an index of projects set like a
 * manual's contents page. Everything sits on one 12-column grid.
 */
export function DashboardPage() {
  const { user, organizations, activeOrgSlug } = useAuth();
  const org = organizations.find((o) => o.slug === activeOrgSlug) ?? organizations[0];

  const { data, isLoading, isError, error, refetch, isRefetching } = useDashboard(org?.slug);

  if (!org || !user) return null;

  const plan = PLANS[org.plan];

  return (
    <div className="mx-auto w-full max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 border-b border-[var(--border-strong)] pb-6">
        <div className="min-w-0">
          <h1 className="type-display text-[48px] sm:text-[64px]">{org.name}</h1>
          {data ? <p className="type-read mt-3 text-body">{factLine(data.counts)}</p> : null}
          {/* The spec caption: what the workspace holds against its plan. */}
          {isError ? null : (
            <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-1.5">
              <Spec
                label="Projects"
                value={data?.projectCount}
                of={formatLimit(plan.limits.projects)}
                loading={isLoading}
              />
              <Spec
                label="Members"
                value={org.memberCount}
                of={formatLimit(plan.limits.members)}
                loading={false}
              />
              <div className="flex items-baseline gap-2">
                <dt className="type-caps text-[11.5px] text-[color:var(--text-muted)]">Plan</dt>
                <dd className="text-[14px] font-semibold">{plan.name}</dd>
              </div>
            </dl>
          )}
        </div>
        <Button asChild>
          <Link to="/projects?new=1">
            <Plus aria-hidden />
            New project
          </Link>
        </Button>
      </header>

      {isError ? (
        <Card className="mt-6">
          <QueryError error={error} onRetry={() => void refetch()} retrying={isRefetching} />
        </Card>
      ) : (
        // Two independent columns on large screens, so a short "Your work"
        // never leaves a hole beside the side panels: the main column (8)
        // carries work then projects, the side column (4) attention then
        // activity. Below lg the wrappers dissolve (`contents`) and `order`
        // puts attention straight after your own work.
        <div className="mt-8 flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-12">
            <Ledger
              counts={data?.counts}
              tracksCompletion={data?.tracksCompletion ?? false}
              loading={isLoading}
            />
          </div>
          <div className="contents lg:col-span-8 lg:block lg:space-y-6">
            <div className="order-1">
              <YourWork tasks={data?.myTasks} total={data?.counts.myOpen} loading={isLoading} />
            </div>
            <div className="order-4">
              <ProjectIndex projects={data?.recentProjects} loading={isLoading} />
            </div>
          </div>
          <div className="contents lg:col-span-4 lg:block lg:space-y-6">
            <div className="order-2">
              <NeedsAttention attention={data?.attention} loading={isLoading} />
            </div>
            <div className="order-3">
              <ActivityLog activity={data?.recentActivity} loading={isLoading} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** One sentence of what is on your desk, or nothing when the ledger says it all. */
function factLine(counts: DashboardResponse['counts']): string {
  const parts: string[] = [];
  if (counts.myOverdue > 0) parts.push(`${counts.myOverdue} overdue on your desk`);
  if (counts.myDueThisWeek > 0) parts.push(`${counts.myDueThisWeek} due this week`);
  if (parts.length) return `${parts.join(', ')}.`;
  return counts.myOpen > 0 ? 'Nothing overdue on your desk.' : 'Nothing assigned to you.';
}

function Spec({
  label,
  value,
  of,
  loading,
}: {
  label: string;
  value: number | undefined;
  of?: string;
  loading: boolean;
}) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="type-caps text-[11.5px] text-[color:var(--text-muted)]">{label}</dt>
      <dd className="flex items-baseline gap-1 text-[14px]">
        {loading ? (
          <Skeleton className="h-4 w-10" />
        ) : (
          <>
            <span className="type-data font-semibold">{value ?? 0}</span>
            {of ? <span className="text-body">of {of}</span> : null}
          </>
        )}
      </dd>
    </div>
  );
}

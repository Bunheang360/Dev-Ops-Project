import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/primitives';
import { relativeTime } from '@/lib/format';
import type { DashboardActivity } from '@/lib/types';
import { SectionHead } from './section-head';

/** What other people changed across the workspace; your own edits are left out. */
export function ActivityLog({
  activity,
  loading,
}: {
  activity?: DashboardActivity[];
  loading: boolean;
}) {
  return (
    <section className="leaf min-w-0 overflow-hidden">
      <SectionHead>Recent activity</SectionHead>
      {loading ? (
        <div className="space-y-2 p-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : activity?.length ? (
        <ol className="divide-y divide-[var(--border-subtle)]">
          {activity.map((item) => (
            <li key={item.id}>
              <Link
                to={`/projects/${item.task.projectId}?task=${item.task.id}`}
                className="block px-4 py-2.5 text-[14px] hover:bg-[var(--surface-muted)]"
              >
                <span className="flex items-baseline gap-3">
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-semibold">{item.actor.name}</span>{' '}
                    <span className="text-body">{describeActivity(item)}</span>
                  </span>
                  <span className="type-data shrink-0 text-[12px] text-[color:var(--text-muted)]">
                    {relativeTime(item.createdAt)}
                  </span>
                </span>
                <span className="mt-0.5 flex items-baseline gap-2 text-[13px] text-[color:var(--text-muted)]">
                  <span className="type-data shrink-0 text-[12px]">{item.task.key}</span>
                  <span className="min-w-0 truncate">{item.task.title}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        // A side panel: one quiet line, not a full empty state that outgrows the main column.
        <p className="type-caps px-4 py-5 text-[12px] text-[color:var(--text-muted)]">
          No activity from others yet
        </p>
      )}
    </section>
  );
}

/** Terser than the per-task timeline: this list spans every project. */
function describeActivity(item: DashboardActivity): string {
  switch (item.type) {
    case 'CREATED':
      return 'created a task';
    case 'MOVED':
      return item.toColumn ? `moved a task to ${item.toColumn}` : 'moved a task';
    case 'ASSIGNEE_ADDED':
      return 'assigned someone';
    case 'ASSIGNEE_REMOVED':
      return 'unassigned someone';
    case 'LABEL_ADDED':
      return 'added a label';
    case 'LABEL_REMOVED':
      return 'removed a label';
    case 'PRIORITY_CHANGED':
      return 'changed the priority';
    case 'COMMENT_ADDED':
      return 'commented';
  }
}

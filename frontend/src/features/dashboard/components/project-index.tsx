import { AlertTriangle, FolderKanban, Plus, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge, EmptyState, Skeleton } from '@/components/ui/primitives';
import { relativeTime } from '@/lib/format';
import type { DashboardProject } from '@/lib/types';
import { SectionHead } from './section-head';

/** Same tones as the Projects page, so a status reads the same everywhere. */
const STATUS_TONE = {
  PLANNING: 'neutral',
  ACTIVE: 'brand',
  ON_HOLD: 'warning',
  COMPLETED: 'success',
  ARCHIVED: 'neutral',
} as const;

/**
 * Projects set as a contents page: key, name, a dotted leader, and progress
 * where a page number would be.
 */
export function ProjectIndex({
  projects,
  loading,
}: {
  projects?: DashboardProject[];
  loading: boolean;
}) {
  return (
    <section className="leaf overflow-hidden">
      <SectionHead
        action={
          <Button asChild variant="link" size="sm">
            <Link to="/projects">All projects</Link>
          </Button>
        }
      >
        Projects
      </SectionHead>
      {loading ? (
        <div className="space-y-2 p-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : projects?.length ? (
        <ol>
          {projects.map((project) => (
            <li key={project.id} className="border-b border-[var(--border-subtle)] last:border-b-0">
              <Link
                to={`/projects/${project.id}`}
                className="group flex items-baseline gap-3 px-4 py-3 hover:bg-[var(--surface-muted)]"
              >
                <span className="type-data w-14 shrink-0 rounded-[2px] border border-[var(--border-strong)] bg-tab-orange px-1.5 py-px text-center text-[11px] font-semibold text-[oklch(0.18_0.01_80)]">
                  {project.key}
                </span>
                <span className="min-w-0 shrink truncate text-[16px] font-semibold group-hover:underline group-hover:decoration-brand-500 group-hover:decoration-2 group-hover:underline-offset-4">
                  {project.name}
                </span>
                {project.status !== 'ACTIVE' ? (
                  <span className="hidden shrink-0 sm:inline">
                    <Badge tone={STATUS_TONE[project.status]}>
                      {project.status.replace('_', ' ')}
                    </Badge>
                  </span>
                ) : null}
                <span
                  className="min-w-6 flex-1 translate-y-[-3px] border-b-2 border-dotted border-[var(--border-subtle)]"
                  aria-hidden
                />
                {project.overdueCount > 0 ? (
                  <span className="type-data inline-flex shrink-0 items-center gap-1 text-[12px] font-bold text-[color:var(--tone-danger-text)]">
                    <AlertTriangle className="size-3" aria-hidden />
                    {project.overdueCount} overdue
                  </span>
                ) : (
                  <span className="hidden shrink-0 text-[12px] text-[color:var(--text-muted)] sm:inline">
                    updated {relativeTime(project.updatedAt)}
                  </span>
                )}
                <span className="type-data w-24 shrink-0 text-right text-[13px] font-semibold">
                  {project.tracksCompletion
                    ? `${project.doneTaskCount}/${project.taskCount} done`
                    : `${project.taskCount} ${project.taskCount === 1 ? 'task' : 'tasks'}`}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="A project holds a board, its docs and its reporting. Create one, then bring your team in."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link to="/projects?new=1">
                  <Plus aria-hidden />
                  New project
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/settings/members">
                  <Users aria-hidden />
                  Invite your team
                </Link>
              </Button>
            </div>
          }
        />
      )}
    </section>
  );
}

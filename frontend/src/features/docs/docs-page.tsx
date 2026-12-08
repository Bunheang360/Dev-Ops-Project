import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { Card, EmptyState, Skeleton } from '@/components/ui/primitives';
import { QueryError } from '@/components/query-error';
import { useAuth } from '@/stores/auth';
import { useProjects } from '@/features/projects/hooks/use-projects';
import { ProjectKey } from '@/features/projects/components/project-key';

/**
 * Top-level entry point for Docs. Each project has one document, so this page
 * is a picker: choose a project, land on its doc at /projects/:projectId/docs.
 */
export function DocsPage() {
  const { organizations, activeOrgSlug } = useAuth();
  const org = organizations.find((o) => o.slug === activeOrgSlug) ?? organizations[0];
  const {
    data: projects,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useProjects(org?.slug);

  if (!org) return null;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <header>
        <h1 className="type-display text-[44px] sm:text-[56px]">Docs</h1>
      </header>

      {isError ? (
        <Card>
          <QueryError error={error} onRetry={() => void refetch()} retrying={isRefetching} />
        </Card>
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="p-5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-3 h-5 w-40" />
            </Card>
          ))}
        </div>
      ) : projects && projects.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <Link key={project.id} to={`/projects/${project.id}/docs`} className="group">
              {/* Hover darkens the rule; the card stays put so a grid doesn't twitch under the pointer. */}
              <Card className="flex h-full items-center gap-3 p-5 transition-[border-color,background-color] duration-[90ms] [transition-timing-function:steps(2,end)] group-hover:border-[var(--border-strong)] group-hover:bg-[var(--surface-muted)]">
                <ProjectKey value={project.key} />
                <p className="min-w-0 flex-1 truncate text-sm font-semibold">{project.name}</p>
                <FileText
                  className="size-4 shrink-0 text-muted transition-colors duration-[90ms] [transition-timing-function:steps(2,end)] group-hover:text-[color:var(--text-strong)]"
                  aria-hidden
                />
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={FileText}
            title="No projects yet"
            description="Create a project first — its doc is ready as soon as you open it."
          />
        </Card>
      )}
    </div>
  );
}

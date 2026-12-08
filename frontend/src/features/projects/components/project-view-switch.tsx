import { NavLink } from 'react-router-dom';
import { FileText, SquareKanban } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Board ⇄ Doc: the two views of one project, one click apart. Links rather than
 * tabs, so the URL decides which is current and both can be bookmarked.
 */
export function ProjectViewSwitch({
  projectId,
  className,
}: {
  projectId: string;
  className?: string;
}) {
  const views = [
    { to: `/projects/${projectId}`, label: 'Board', icon: SquareKanban },
    { to: `/projects/${projectId}/docs`, label: 'Doc', icon: FileText },
  ];

  return (
    <nav
      aria-label="Project views"
      className={cn(
        'flex shrink-0 items-center gap-0.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] surface-raised p-0.5',
        className,
      )}
    >
      {views.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={label}
          to={to}
          end
          className={({ isActive }) =>
            cn(
              'type-caps flex h-8 items-center gap-1.5 rounded-[3px] px-2.5 text-[12px] transition-colors duration-[90ms] [transition-timing-function:steps(2,end)]',
              isActive
                ? 'bg-[var(--ink)] text-[color:var(--on-ink)]'
                : 'text-body hover:surface-muted hover:text-[color:var(--text-strong)]',
            )
          }
        >
          <Icon className="size-3.5" aria-hidden />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

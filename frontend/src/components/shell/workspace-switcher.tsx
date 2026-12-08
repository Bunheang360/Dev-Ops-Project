import { Check, ChevronsUpDown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Menu, MenuContent, MenuItem, MenuLabel, MenuTrigger } from '@/components/ui/menu';
import { Tooltip } from '@/components/ui/tooltip';
import { useAuth } from '@/stores/auth';

/**
 * The manual's spine label: which workspace this copy belongs to, and its plan.
 * `compact` (collapsed sidebar) shows only the workspace's initial; the name and
 * plan move to a tooltip, and the menu is the same.
 */
export function WorkspaceSwitcher({ compact = false }: { compact?: boolean }) {
  const navigate = useNavigate();
  const { organizations, activeOrgSlug, setActiveOrg } = useAuth();
  const active = organizations.find((org) => org.slug === activeOrgSlug) ?? organizations[0];

  if (!active) return null;

  const plan = `${active.plan[0]}${active.plan.slice(1).toLowerCase()} plan`;
  const label = `Current workspace: ${active.name}. Switch workspace`;

  return (
    <Menu>
      {compact ? (
        <Tooltip content={`${active.name} · ${plan}`} side="right">
          <MenuTrigger
            className="leaf type-display mx-auto flex size-10 cursor-pointer items-center justify-center text-[20px] hover:border-[var(--border-strong)]"
            aria-label={label}
          >
            {active.name.trim().charAt(0).toUpperCase()}
          </MenuTrigger>
        </Tooltip>
      ) : (
        <MenuTrigger
          className="leaf flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left hover:border-[var(--border-strong)]"
          aria-label={label}
        >
          <span className="animate-in-fade min-w-0 flex-1">
            <span className="block truncate text-[14px] font-bold leading-tight">
              {active.name}
            </span>
            <span className="type-caps mt-0.5 block truncate text-[11.5px] text-[color:var(--text-muted)]">
              {plan} · {active.memberCount} {active.memberCount === 1 ? 'member' : 'members'}
            </span>
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-[color:var(--text-muted)]" aria-hidden />
        </MenuTrigger>
      )}

      {/* No "New workspace" row: workspaces are only created at registration. */}
      <MenuContent align="start" className="w-[15rem]">
        <MenuLabel>Workspaces</MenuLabel>

        {organizations.map((org) => (
          <MenuItem
            key={org.id}
            onSelect={() => {
              setActiveOrg(org.slug);
              navigate('/');
            }}
          >
            <span className="min-w-0 flex-1 truncate">{org.name}</span>
            {org.slug === active.slug ? (
              <Check className="size-4 shrink-0" aria-label="Current workspace" />
            ) : null}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

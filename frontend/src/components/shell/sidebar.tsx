import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Kbd } from '@/components/ui/kbd';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/cn';
import { modKey } from '@/lib/platform';
import { useHotkeys } from '@/lib/use-hotkeys';
import { useSidebarPrefs } from '@/stores/sidebar';
import { sectionFor, type SectionKey } from './sections';
import { SidebarContext, useSidebar } from './sidebar-context';

/**
 * Sidebar state lives in a provider rather than in each screen, because the
 * header's toggle and the sidebar itself are siblings, not parent and child.
 */
/** The breakpoint at which the sidebar stops being an overlay and becomes a rail. */
const DESKTOP = '(min-width: 1024px)';

/** The app's hinged motion: two frames, no easing curve. */
const HINGE = '[transition-timing-function:steps(2,end)]';

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  // Closed by default on small screens, where it is an overlay rather than a rail.
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia(DESKTOP).matches);
  const [open, setOpen] = useState(isDesktop);

  // This used to be read once from window.innerWidth and never again, so
  // resizing a window past the breakpoint — or rotating a tablet — left the
  // sidebar in whatever state the *initial* width had chosen.
  useEffect(() => {
    const query = window.matchMedia(DESKTOP);
    const onChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches);
      setOpen(event.matches);
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  // Escape closes the overlay — every dismissible surface needs a keyboard exit.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !window.matchMedia(DESKTOP).matches) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const prefersCollapsed = useSidebarPrefs((state) => state.collapsed);
  const toggleCollapsed = useSidebarPrefs((state) => state.toggleCollapsed);
  // Collapse is a desktop idea: the phone overlay always shows the full index.
  const collapsed = isDesktop && prefersCollapsed;

  useHotkeys(
    useMemo(
      () => [
        {
          key: '\\',
          mod: true,
          allowInInput: true,
          handler: () => {
            if (window.matchMedia(DESKTOP).matches) toggleCollapsed();
          },
        },
      ],
      [toggleCollapsed],
    ),
  );

  return (
    <SidebarContext.Provider
      value={{
        open,
        isDesktop,
        collapsed,
        toggleCollapsed,
        setOpen,
        toggle: () => setOpen((v) => !v),
      }}
    >
      {children}
    </SidebarContext.Provider>
  );
}

export function Sidebar({ children }: { children: React.ReactNode }) {
  const { open, isDesktop, collapsed, setOpen } = useSidebar();
  const asideRef = useRef<HTMLElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  // Only the off-canvas overlay is hidden from assistive tech; the desktop rail
  // is always present and must stay reachable.
  const hidden = !isDesktop && !open;

  useEffect(() => {
    if (isDesktop || !open) return;
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    const appContent = document.querySelector<HTMLElement>('[data-app-content]');
    if (appContent) appContent.inert = true;
    requestAnimationFrame(() => {
      asideRef.current?.querySelector<HTMLElement>('a[href], button:not([disabled])')?.focus();
    });

    return () => {
      if (appContent) appContent.inert = false;
      restoreFocusRef.current?.focus();
    };
  }, [isDesktop, open]);

  return (
    <>
      {/* Scrim, mobile only. Clicking it dismisses, matching the Escape key. */}
      {open ? (
        <div
          className="fixed inset-0 z-30 bg-[oklch(0.2_0.01_80/0.45)] lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden
        />
      ) : null}

      <aside
        ref={asideRef}
        role={!isDesktop && open ? 'dialog' : undefined}
        aria-modal={!isDesktop && open ? true : undefined}
        aria-label={!isDesktop && open ? 'Navigation' : undefined}
        // Hidden from assistive tech while it is an off-canvas overlay, so its
        // links are not reachable by tab or virtual cursor behind the scrim.
        aria-hidden={hidden || undefined}
        inert={hidden || undefined}
        data-collapsed={collapsed || undefined}
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[var(--sidebar-width)] shrink-0 flex-col overflow-x-clip border-r border-[var(--border-strong)] surface-board lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0',
          // The phone slide keeps the hinged two frames. The width change is
          // ~180px of travel, and two frames over that distance read as
          // dropped frames, so it gets a short continuous ease-out instead.
          '[transition:width_200ms_cubic-bezier(0.2,0,0,1),translate_90ms_steps(2,end)]',
          open ? 'translate-x-0' : '-translate-x-full',
          collapsed && 'lg:w-[var(--sidebar-collapsed-width)]',
        )}
      >
        {children}
      </aside>
    </>
  );
}

export function SidebarSection({ label, children }: { label?: string; children: React.ReactNode }) {
  const { collapsed } = useSidebar();
  return (
    <div className="py-2">
      {label && collapsed ? (
        // Collapsed, the group heading becomes a short rule: grouping without text.
        <>
          <p className="sr-only">{label}</p>
          <span className="mx-4 mb-3 mt-1 block h-px bg-[var(--border-subtle)]" aria-hidden />
        </>
      ) : label ? (
        <p className="animate-in-fade type-caps px-5 pb-1.5 text-[11.5px] text-[color:var(--text-muted)]">
          {label}
        </p>
      ) : null}
      <div className="space-y-1">{children}</div>
    </div>
  );
}

/**
 * One entry in the manual's index. Every entry carries its divider tab — a
 * small block of the section's hue — so the colour you see on a page is the
 * colour you clicked. The active entry becomes the tab itself: the whole row
 * fills with the hue and runs through the sidebar's ruled edge into the page.
 */
export function SidebarLink({
  to,
  icon: Icon,
  children,
  end,
  hue,
  onHue,
  section,
}: {
  section: SectionKey;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  end?: boolean;
  hue: string;
  onHue: string;
}) {
  const { setOpen, collapsed } = useSidebar();
  const isActive = sectionFor(useLocation().pathname) === section;

  // Collapsed, only the divider tab shows; the name moves to a tooltip.
  return (
    <Tooltip content={collapsed ? children : null} side="right">
      <NavLink
        to={to}
        end={end}
        // Dismiss the overlay after navigating; leaving it open would cover the
        // page the user just asked for.
        onClick={() => {
          if (!window.matchMedia(DESKTOP).matches) setOpen(false);
        }}
        aria-current={isActive ? 'page' : undefined}
        // A plain string, not NavLink's function form: in the collapsed rail
        // the tooltip trigger merges classes as strings, and a function would
        // be stringified into the class list. Active state comes from
        // `sectionFor` above anyway.
        className={cn(
          // Every row has the same box, active or not, so nothing shifts
          // when the current page changes. The focus ring is drawn inside
          // the row: the scrolling list clips anything drawn outside it.
          'type-caps relative flex h-10 items-center gap-3 rounded-[var(--radius-control)] border text-[12.5px] transition-colors duration-[90ms] focus-visible:outline-offset-[-3px]',
          HINGE,
          collapsed ? 'mx-2 justify-center px-0' : 'mx-3 pl-2 pr-4',
          isActive
            ? cn(hue, onHue, 'border-[var(--border-strong)] shadow-[var(--shadow-soft)]')
            : 'border-transparent text-[color:var(--text-body)] hover:border-[var(--border-subtle)] hover:bg-[var(--surface-raised)] hover:text-[color:var(--text-strong)]',
        )}
      >
        <>
          {/* The divider tab. Active is marked three ways — the fill, the ink
              border, and a notch of the hue on the sidebar's edge — so it
              survives greyscale and colour blindness. */}
          <span
            className={cn(
              'flex size-6 shrink-0 items-center justify-center rounded-[3px] border',
              isActive
                ? 'border-current bg-transparent'
                : cn(hue, onHue, 'border-[var(--border-strong)]'),
            )}
            aria-hidden
          >
            <Icon className="size-3.5" />
          </span>
          <span className={collapsed ? 'sr-only' : 'animate-in-fade truncate'}>{children}</span>
          {isActive ? (
            <>
              <span className="sr-only">(current section)</span>
              {/* The tab's notch on the sidebar rule, pointing at the page. */}
              <span
                aria-hidden
                className={cn(
                  'absolute inset-y-1.5 w-[3px] rounded-l-[2px]',
                  hue,
                  collapsed ? '-right-[9px]' : '-right-[13px]',
                )}
              />
            </>
          ) : null}
        </>
      </NavLink>
    </Tooltip>
  );
}

/**
 * The last row of the index: folds the sidebar down to its tabs, or opens it
 * back up. Desktop only — on small screens the sidebar is an overlay instead.
 */
export function SidebarCollapseToggle() {
  const { collapsed, toggleCollapsed } = useSidebar();
  const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar';

  return (
    <div className="hidden border-t border-[var(--border-subtle)] py-3 lg:block">
      <Tooltip content={collapsed ? `${label} (${modKey} \\)` : null} side="right">
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? label : undefined}
          className={cn(
            'type-caps flex h-10 cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-transparent focus-visible:outline-offset-[-3px] text-[12.5px] text-[color:var(--text-body)] transition-colors duration-[90ms] hover:border-[var(--border-subtle)] hover:bg-[var(--surface-raised)] hover:text-[color:var(--text-strong)]',
            HINGE,
            collapsed ? 'mx-2 w-12 justify-center' : 'mx-3 w-[calc(100%-1.5rem)] pl-2 pr-3',
          )}
        >
          <span className="flex size-6 shrink-0 items-center justify-center" aria-hidden>
            {collapsed ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <PanelLeftClose className="size-4" />
            )}
          </span>
          {collapsed ? null : (
            <>
              <span className="animate-in-fade flex-1 text-left">Collapse</span>
              <span className="animate-in-fade flex items-center gap-0.5 normal-case">
                <Kbd>{modKey}</Kbd>
                <Kbd>{'\\'}</Kbd>
              </span>
            </>
          )}
        </button>
      </Tooltip>
    </div>
  );
}

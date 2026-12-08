import { create } from 'zustand';

const STORAGE_KEY = 'worksync-sidebar';

type SidebarPrefs = {
  /** Desktop only: the sidebar is a slim rail of section tabs. */
  collapsed: boolean;
  toggleCollapsed: () => void;
};

/**
 * Whether the desktop sidebar is collapsed. A store rather than shell state,
 * because the command palette (mounted outside the shell) toggles it too.
 * Read synchronously on load, so the page never flashes the other width.
 */
export const useSidebarPrefs = create<SidebarPrefs>((set) => ({
  collapsed: localStorage.getItem(STORAGE_KEY) === 'collapsed',
  toggleCollapsed: () =>
    set((state) => {
      const collapsed = !state.collapsed;
      localStorage.setItem(STORAGE_KEY, collapsed ? 'collapsed' : 'expanded');
      return { collapsed };
    }),
}));

import { createContext, useContext } from 'react';

export interface SidebarState {
  open: boolean;
  isDesktop: boolean;
  /** Desktop rail collapsed to section tabs. Always false on small screens. */
  collapsed: boolean;
  toggleCollapsed: () => void;
  setOpen: (open: boolean) => void;
  toggle: () => void;
}

export const SidebarContext = createContext<SidebarState | null>(null);

export function useSidebar(): SidebarState {
  const context = useContext(SidebarContext);
  if (!context) throw new Error('useSidebar must be used inside SidebarProvider');
  return context;
}

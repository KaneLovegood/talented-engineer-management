'use client';

import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';

interface SidebarContextType {
  closeMobileSidebar: () => void;
  isCollapsed: boolean;
  isMobileOpen: boolean;
  openMobileSidebar: () => void;
  toggleMobileSidebar: () => void;
  toggleSidebar: () => void;
}

const SidebarContext = createContext<SidebarContextType>({
  closeMobileSidebar: () => {},
  isCollapsed: false,
  isMobileOpen: false,
  openMobileSidebar: () => {},
  toggleMobileSidebar: () => {},
  toggleSidebar: () => {},
});

export const SIDEBAR_COLLAPSED_WIDTH = '4rem';
export const SIDEBAR_EXPANDED_WIDTH = '16.5rem';

export function SidebarProvider({ children }: { children: ReactNode }) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const toggleSidebar = useCallback(() => setIsCollapsed((prev) => !prev), []);
  const openMobileSidebar = useCallback(() => setIsMobileOpen(true), []);
  const closeMobileSidebar = useCallback(() => setIsMobileOpen(false), []);
  const toggleMobileSidebar = useCallback(() => setIsMobileOpen((prev) => !prev), []);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--sidebar-width',
      isCollapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH,
    );
  }, [isCollapsed]);

  // Prevent background scroll when mobile sidebar is open
  useEffect(() => {
    if (isMobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileOpen]);

  return (
    <SidebarContext.Provider
      value={{
        closeMobileSidebar,
        isCollapsed,
        isMobileOpen,
        openMobileSidebar,
        toggleMobileSidebar,
        toggleSidebar,
      }}
    >
      {children}
    </SidebarContext.Provider>
  );
}

export function useSidebar() {
  return useContext(SidebarContext);
}

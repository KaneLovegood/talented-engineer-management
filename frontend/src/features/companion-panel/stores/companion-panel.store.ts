'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { CompanionTool } from '@/features/companion-panel/types/companion.types';

export interface CompanionPanelState {
  activeTool: CompanionTool | null;
  isRailHidden: boolean;
  calendarReturnHref: string | null;
  calendarFocusDate: string | null;
  openTool: (tool: CompanionTool) => void;
  activateTool: (tool: CompanionTool) => void;
  closeDrawer: () => void;
  toggleRail: () => void;
  setRailHidden: (hidden: boolean) => void;
  setCalendarReturnHref: (href: string | null) => void;
  setCalendarFocusDate: (dateKey: string | null) => void;
}

export const useCompanionPanelStore = create<CompanionPanelState>()(
  persist(
    (set) => ({
      activeTool: null,
      isRailHidden: false,
      calendarReturnHref: null,
      calendarFocusDate: null,
      openTool: (tool) =>
        set((state) => {
          const resolvedTool: CompanionTool = tool === 'contacts' ? 'messages' : tool;
          return {
            activeTool: state.activeTool === resolvedTool ? null : resolvedTool,
            isRailHidden: false,
          };
        }),
      activateTool: (tool) =>
        set(() => {
          const resolvedTool: CompanionTool = tool === 'contacts' ? 'messages' : tool;
          return {
            activeTool: resolvedTool,
            isRailHidden: false,
          };
        }),
      closeDrawer: () => set({ activeTool: null }),
      toggleRail: () =>
        set((state) => {
          const nextHidden = !state.isRailHidden;
          return {
            isRailHidden: nextHidden,
            activeTool: nextHidden ? null : state.activeTool,
          };
        }),
      setRailHidden: (hidden) =>
        set((state) => ({
          isRailHidden: hidden,
          activeTool: hidden ? null : state.activeTool,
        })),
      setCalendarReturnHref: (href) => set({ calendarReturnHref: href }),
      setCalendarFocusDate: (dateKey) => set({ calendarFocusDate: dateKey }),
    }),
    {
      name: 'kstn-companion-panel',
      partialize: (state) => ({
        activeTool: state.activeTool,
        isRailHidden: state.isRailHidden,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<CompanionPanelState> | undefined) ?? {};
        const normalizedTool: CompanionTool | null =
          persisted.activeTool === 'contacts' ? 'messages' : (persisted.activeTool ?? null);
        return {
          ...currentState,
          ...persisted,
          activeTool: normalizedTool,
        };
      },
    },
  ),
);

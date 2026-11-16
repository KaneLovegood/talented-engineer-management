'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { CompanionTool } from '@/features/companion-panel/types/companion.types';

export interface CompanionPanelState {
  activeTool: CompanionTool | null;
  isRailHidden: boolean;
  openTool: (tool: CompanionTool) => void;
  closeDrawer: () => void;
  toggleRail: () => void;
  setRailHidden: (hidden: boolean) => void;
}

export const useCompanionPanelStore = create<CompanionPanelState>()(
  persist(
    (set) => ({
      activeTool: null,
      isRailHidden: false,
      openTool: (tool) =>
        set((state) => ({
          activeTool: state.activeTool === tool ? null : tool,
          isRailHidden: false,
        })),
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
    }),
    {
      name: 'kstn-companion-panel',
    },
  ),
);

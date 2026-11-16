import type { CompanionTool } from '@/features/companion-panel/types/companion.types';

export const COMPANION_RAIL_WIDTH = '3.5rem';
export const COMPANION_EXPANDED_WIDTH = '26rem';

export function getCompanionWidth(state: {
  isRailHidden: boolean;
  activeTool: CompanionTool | null;
}): string {
  if (state.isRailHidden) {
    return '0px';
  }
  if (state.activeTool) {
    return COMPANION_EXPANDED_WIDTH;
  }
  return COMPANION_RAIL_WIDTH;
}

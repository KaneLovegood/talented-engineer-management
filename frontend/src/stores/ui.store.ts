import { create } from 'zustand';

interface UiState {
  isBottomNavHidden: boolean;
  setBottomNavHidden: (hidden: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  isBottomNavHidden: false,
  setBottomNavHidden: (hidden: boolean) => set({ isBottomNavHidden: hidden }),
}));

import { create } from 'zustand';

/** Small UI state shared across the home screens. */
type UiState = {
  /** The navigation drawer on narrow windows. */
  navOpen: boolean;
  setNavOpen: (open: boolean) => void;
};

export const useUi = create<UiState>((set) => ({
  navOpen: false,
  setNavOpen: (navOpen) => set({ navOpen }),
}));

/** Element ids for keyboard shortcuts ("n" adds a task, "/" searches). */
export const QUICK_ADD_ID = 'quick-add';
export const SEARCH_ID = 'search';

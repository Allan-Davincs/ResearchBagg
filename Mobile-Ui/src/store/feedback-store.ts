import { create } from 'zustand';

interface FeedbackState {
  id: number;
  message: string | null;
  showSuccess: (message: string) => void;
  clear: () => void;
}

export const useFeedbackStore = create<FeedbackState>((set) => ({
  id: 0,
  message: null,
  showSuccess: (message) => set((state) => ({ id: state.id + 1, message })),
  clear: () => set({ message: null }),
}));

export function showSuccess(message: string) {
  useFeedbackStore.getState().showSuccess(message);
}

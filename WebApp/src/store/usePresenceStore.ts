import { create } from 'zustand';

interface PresenceState {
  onlineMap: Record<string, boolean>;
  setUserOnline: (userId: string, isOnline: boolean) => void;
  mergePresence: (map: Record<string, boolean>) => void;
  clearPresence: () => void;
}

export const usePresenceStore = create<PresenceState>((set) => ({
  onlineMap: {},
  setUserOnline: (userId, isOnline) =>
    set((state) => ({
      onlineMap: { ...state.onlineMap, [userId]: isOnline },
    })),
  mergePresence: (map) =>
    set((state) => ({
      onlineMap: { ...state.onlineMap, ...map },
    })),
  clearPresence: () => set({ onlineMap: {} }),
}));

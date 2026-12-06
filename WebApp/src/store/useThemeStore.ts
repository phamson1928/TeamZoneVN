import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type AppTheme = 'midnight' | 'discord';

interface ThemeState {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;
}

export function applyThemeToDom(theme: AppTheme) {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: 'discord',
      setTheme: (theme) => {
        applyThemeToDom(theme);
        set({ theme });
      },
      toggleTheme: () => {
        const next: AppTheme = get().theme === 'discord' ? 'midnight' : 'discord';
        applyThemeToDom(next);
        set({ theme: next });
      },
    }),
    {
      name: 'teamzone-web-theme',
      onRehydrateStorage: () => (state) => {
        applyThemeToDom(state?.theme ?? 'discord');
      },
    },
  ),
);

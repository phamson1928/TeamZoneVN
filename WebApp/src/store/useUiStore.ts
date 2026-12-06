import { create } from 'zustand';
import type { Zone } from '@/types';

interface UiState {
  activeZoneDrawerId: string | null;
  quickMatchOpen: boolean;
  createZoneOpen: boolean;
  editingZone: Zone | null;
  publicProfileUserId: string | null;
  lightboxImage: { url: string; title?: string } | null;

  openZoneDrawer: (zoneId: string) => void;
  closeZoneDrawer: () => void;
  openQuickMatch: () => void;
  closeQuickMatch: () => void;
  openCreateZone: (zone?: Zone | null) => void;
  closeCreateZone: () => void;
  openPublicProfile: (userId: string) => void;
  closePublicProfile: () => void;
  openLightbox: (url: string, title?: string) => void;
  closeLightbox: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  activeZoneDrawerId: null,
  quickMatchOpen: false,
  createZoneOpen: false,
  editingZone: null,
  publicProfileUserId: null,
  lightboxImage: null,

  openZoneDrawer: (zoneId) => set({ activeZoneDrawerId: zoneId }),
  closeZoneDrawer: () => set({ activeZoneDrawerId: null }),
  openQuickMatch: () => set({ quickMatchOpen: true }),
  closeQuickMatch: () => set({ quickMatchOpen: false }),
  openCreateZone: (zone = null) =>
    set({ createZoneOpen: true, editingZone: zone ?? null }),
  closeCreateZone: () => set({ createZoneOpen: false, editingZone: null }),
  openPublicProfile: (userId) => set({ publicProfileUserId: userId }),
  closePublicProfile: () => set({ publicProfileUserId: null }),
  openLightbox: (url, title) => set({ lightboxImage: { url, title } }),
  closeLightbox: () => set({ lightboxImage: null }),
}));

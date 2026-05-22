import { create } from 'zustand';
import { api } from '@/api/client';
import type { PlayerProfile } from '@/lib/types';

interface PlayerStore {
  profile: PlayerProfile | null;
  loading: boolean;
  error: string | null;
  load: () => Promise<void>;
  update: (patch: Partial<PlayerProfile>) => Promise<void>;
}

export const usePlayerStore = create<PlayerStore>((set) => ({
  profile: null,
  loading: false,
  error: null,
  load: async () => {
    set({ loading: true, error: null });
    try {
      const profile = await api.get<PlayerProfile>('/player');
      set({ profile, loading: false });
    } catch (e) {
      set({ error: (e as Error).message, loading: false });
    }
  },
  update: async (patch) => {
    const updated = await api.patch<PlayerProfile>('/player', patch);
    set({ profile: updated });
  },
}));

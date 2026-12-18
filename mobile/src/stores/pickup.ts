import { create } from 'zustand';

type PickupSelection = { selectedId: string | null; select: (id: string | null) => void };
export const usePickupSelection = create<PickupSelection>((set) => ({
  selectedId: null,
  select: (selectedId) => set({ selectedId }),
}));

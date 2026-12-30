import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { deviceStorage } from '../state/device'
import { useGame } from '../state/store'
import { FRESH, restoreGame, type Counters, type GameSave } from './rules'

interface SaveState extends GameSave {
  put: (patch: Partial<GameSave>) => void
  wipe: () => void
}
/** Everything the game remembers beyond the shared store. Same rule: this device only. */
export const useSave = create<SaveState>()(
  persist(
    (set) => ({ ...FRESH, put: (patch) => set(patch), wipe: () => set({ ...FRESH }) }),
    {
      name: 'ssn-campus-game', version: 1, storage: deviceStorage(),
      merge: (raw, current) => ({ ...current, ...restoreGame(raw) }),
      partialize: (s) => Object.fromEntries(Object.keys(FRESH).map((k) => [k, s[k as keyof GameSave]])) as unknown as GameSave,
    },
  ),
)
export const countersOf = (s: GameSave): Counters => ({
  clanPoints: s.clanPoints, metres: s.metres, tokens: s.tokens.length, laundryHours: s.laundryAt === null ? 0 : s.clock - s.laundryAt,
})
export const progress = () => useGame.getState().questStep

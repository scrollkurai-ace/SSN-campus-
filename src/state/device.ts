import { createJSONStorage } from 'zustand/middleware'

let blocked = false
/** Saves whose last write was refused. What they hold is only in memory. */
const unsaved = new Set<string>()
/** True while this device refuses to keep a save. The game goes on in memory. */
export const savingFailed = () => blocked || unsaved.size > 0

/** This browser's storage. A full or blocked one must never stop the game, so a failed write is only remembered. */
export const deviceStorage = () => createJSONStorage<unknown>(() => {
  let disk: Storage
  try { disk = window.localStorage } catch (e) { blocked = true; throw e }
  return {
    getItem: (key) => {
      try { return disk.getItem(key) } catch { blocked = true; return null }
    },
    removeItem: (key) => {
      try { disk.removeItem(key) } catch { unsaved.add(key) }
    },
    setItem: (key, value) => {
      try { disk.setItem(key, value); unsaved.delete(key) } catch { unsaved.add(key) }
    },
  }
})

let heardAt = -Infinity
/**
 * True in a window that is not the one in use, while another is saving. Both would run the clock and write all they hold
 * twice a second, each over the other, so this one waits.
 */
export const yielding = () => performance.now() - heardAt < 3000 && !document.hasFocus()

/** `persist` is missing where the browser blocks storage altogether. */
interface Kept { persist?: { rehydrate: () => Promise<void> | void } }
/**
 * Every write saves the whole store, so a tab left open behind another would put old progress back. Each tab therefore
 * takes over what the others write, and reads again when it comes to the front, since a sleeping tab hears nothing.
 */
export function followOtherTabs(stores: Readonly<Record<string, Kept>>): () => void {
  const read = (key: string) => { if (!unsaved.has(key)) void stores[key]?.persist?.rehydrate() }
  const all = () => Object.keys(stores).forEach(read)
  // No key: the other tab cleared everything.
  const heard = (e: StorageEvent) => {
    if (e.key === null) return all()
    if (e.key in stores) heardAt = performance.now()
    read(e.key)
  }
  const front = () => { if (!document.hidden) all() }
  addEventListener('storage', heard)
  addEventListener('pageshow', all)
  document.addEventListener('visibilitychange', front)
  return () => {
    removeEventListener('storage', heard)
    removeEventListener('pageshow', all)
    document.removeEventListener('visibilitychange', front)
  }
}

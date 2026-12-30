import { useEffect, useRef } from 'react'
import type { Interactable } from '../types'
import { nearestInteractable } from './logic'
import { usePlayerState } from './state'

const registry: Interactable[] = []

/** Adds something the player can use. Returns a function that removes it. */
export function registerInteractable(item: Interactable) {
  registry.push(item)
  return () => {
    const index = registry.indexOf(item)
    if (index >= 0) registry.splice(index, 1)
    refreshPrompt(NaN, 0, 0, item)
  }
}

/** Registers an interactable while mounted. Pass null to switch it off. Inline objects and callbacks are fine. */
export function useInteractable(item: Interactable | null) {
  const entry = useRef<Interactable | null>(null)
  const id = item?.id
  useEffect(() => {
    if (item && entry.current) Object.assign(entry.current, item)
  })
  useEffect(() => {
    if (!item) return
    const own = { ...item }
    entry.current = own
    const remove = registerInteractable(own)
    return () => {
      entry.current = null
      remove()
    }
    // The effect above keeps every other field current.
  }, [id])
}

let current: Interactable | null = null

/** Recomputes the prompt from the player's feet. With `removed`, only drops the prompt if it was that item. */
export function refreshPrompt(x: number, y: number, z: number, removed?: Interactable) {
  if (removed && removed !== current) return
  current = removed ? null : nearestInteractable(registry, x, y, z)
  const shown = usePlayerState.getState().prompt
  if (current ? shown?.id === current.id && shown.label === current.label : shown === null) return
  usePlayerState.setState({ prompt: current && { id: current.id, label: current.label } })
}

export function clearPrompt() {
  current = null
  if (usePlayerState.getState().prompt) usePlayerState.setState({ prompt: null })
}

/** Uses whatever the prompt shows. Returns false if there is nothing in range. */
export function interact() {
  if (!current) return false
  current.onInteract()
  return true
}

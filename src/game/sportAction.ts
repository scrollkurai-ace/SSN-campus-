import type { P3 } from '../types'

/** Shared trigger + camera framing bus connecting `SportHud` with whichever 3D sport zone is active. */
export interface SportCamTarget {
  from: P3
  to: P3
}

let activeAction: (() => void) | null = null
let activeClose: (() => void) | null = null
let activeCam: SportCamTarget | null = null

export function setSportHandlers(
  onAction: (() => void) | null,
  onClose: (() => void) | null = null,
  cam: SportCamTarget | null = null,
): void {
  activeAction = onAction
  activeClose = onClose
  if (onAction === null) activeCam = null
  else if (cam !== null) activeCam = cam
}

export function setSportCamera(cam: SportCamTarget | null): void {
  activeCam = cam
}

export function getSportCamera(): SportCamTarget | null {
  return activeCam
}

export function triggerSportAction(): void {
  activeAction?.()
}

export function closeActiveSport(): void {
  const fn = activeClose
  activeCam = null
  fn?.()
}

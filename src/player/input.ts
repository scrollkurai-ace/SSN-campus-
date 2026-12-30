import { useEffect } from 'react'
import { actionForKey, clamp, type Action, type Held } from './logic'
import { usePlayerState } from './state'

type Press = 'jump' | 'interact' | 'view' | 'sit' | 'bike' | 'horn'

/** Shared mutable input, filled by DOM events and drained by the player each frame. */
export const input = {
  held: {
    forward: 0, back: 0, left: 0, right: 0, run: 0, turnLeft: 0, turnRight: 0,
    jump: 0, interact: 0, view: 0, sit: 0, bike: 0, horn: 0,
  } as Held,
  stick: { x: 0, y: 0 },
  /** Unconsumed look movement in radians. */
  lookX: 0,
  lookY: 0,
  /** Unconsumed wheel zoom in metres. */
  zoom: 0,
  presses: { jump: false, interact: false, view: false, sit: false, bike: false, horn: false } as Record<Press, boolean>,
}

const isPress = (a: Action): a is Press => a in input.presses
const heldCodes = new Set<string>()
const clearListeners = new Set<() => void>()

export function press(name: Press) {
  if (!usePlayerState.getState().inputBlocked) input.presses[name] = true
}

/** Reads and resets a one-shot press. */
export function takePress(name: Press) {
  const pressed = input.presses[name]
  input.presses[name] = false
  return pressed
}

export function keyDown(code: string) {
  const action = actionForKey(code)
  if (!action || heldCodes.has(code) || usePlayerState.getState().inputBlocked) return
  heldCodes.add(code)
  input.held[action]++
  if (isPress(action)) input.presses[action] = true
}

export function keyUp(code: string) {
  const action = actionForKey(code)
  if (action && heldCodes.delete(code)) input.held[action]--
}

function clearHeld() {
  heldCodes.clear()
  for (const key in input.held) input.held[key as Action] = 0
}

/** Drops every held key, finger and pending press, so nothing stays stuck after focus is lost. */
export function clearInput() {
  clearHeld()
  for (const key in input.presses) input.presses[key as Press] = false
  input.stick.x = input.stick.y = 0
  input.lookX = input.lookY = input.zoom = 0
  if (usePlayerState.getState().runLocked || usePlayerState.getState().mobileRunActive) {
    usePlayerState.setState({ runLocked: false, mobileRunActive: false })
  }
  clearListeners.forEach((listener) => listener())
}

/** Lets pointer-tracking controls forget their finger when input is cleared. */
export function onInputCleared(listener: () => void): () => void {
  clearListeners.add(listener)
  return () => { clearListeners.delete(listener) }
}

let blockers = 0
function setBlockers(count: number) {
  blockers = count
  const inputBlocked = blockers > 0
  if (inputBlocked === usePlayerState.getState().inputBlocked) return
  usePlayerState.setState({ inputBlocked })
  clearInput()
  if (inputBlocked && typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock()
}

/** Stops the player while a panel is open. Panels may overlap; input returns when all have released it. */
export function blockInput() {
  setBlockers(blockers + 1)
  let held = true
  return () => {
    if (held) setBlockers(blockers - 1)
    held = false
  }
}

/** Blocks player input for as long as `active` is true and the component is mounted. */
export function useBlockInput(active = true) {
  useEffect(() => (active ? blockInput() : undefined), [active])
}

const MOUSE_LOOK = 0.0024
const TOUCH_LOOK = 0.0058
/** Browsers sometimes report one huge jump on a sudden pointer delta. */
const MAX_JUMP = 160

function addLook(dx: number, dy: number, scale: number) {
  if (usePlayerState.getState().inputBlocked) return
  input.lookX -= clamp(dx, -MAX_JUMP, MAX_JUMP) * scale
  input.lookY -= clamp(dy, -MAX_JUMP, MAX_JUMP) * scale
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
const isControl = (t: EventTarget | null) =>
  t instanceof HTMLElement && t.closest('button, a[href], summary, [role="button"], [role="slider"], [role="tab"]') !== null

/** Wires keyboard, free-cursor click-and-drag mouse orbit, and touch-look to the canvas. */
export function attachInput(canvas: HTMLElement) {
  const abort = new AbortController()
  const { signal } = abort
  let look: number | null = null
  let lastX = 0
  let lastY = 0
  const touchPts = new Map<number, { x: number; y: number }>()
  let lastPinchDist: number | null = null
  const { touchAction, userSelect, cursor } = canvas.style

  const endLook = () => {
    if (look !== null) {
      const id = look
      look = null
      try {
        if (canvas.hasPointerCapture?.(id)) canvas.releasePointerCapture(id)
      } catch { /* pointer already gone */ }
    }
    touchPts.clear()
    lastPinchDist = null
    canvas.style.cursor = 'grab'
  }

  window.addEventListener('keydown', (e) => {
    if ((e.code === 'Escape' || e.code === 'Tab') && typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock()
    }
    // Hybrid touchscreen laptops switch smoothly back to keyboard hints on key press.
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !isTyping(e.target) && usePlayerState.getState().touch) {
      usePlayerState.setState({ touch: false })
    }
    // A key a panel has just used, such as the E that ends a talk, must not also act in the world.
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return
    // Space and arrows still work normally on a focused button, link or slider.
    if ((e.code === 'Space' || e.code.startsWith('Arrow')) && isControl(e.target)) return
    if (!actionForKey(e.code) || usePlayerState.getState().inputBlocked) return
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    if (!e.repeat) keyDown(e.code)
  }, { signal })
  window.addEventListener('keyup', (e) => {
    // macOS sends no keyup for keys held together with Command.
    if (e.code.startsWith('Meta')) clearHeld()
    else keyUp(e.code)
  }, { signal })
  window.addEventListener('blur', clearInput, { signal })
  window.addEventListener('pagehide', clearInput, { signal })
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput() }, { signal })
  window.addEventListener('pointerdown', (e) => {
    // Keep touch controls visible in DevTools mobile/tablet emulation (coarse pointer + touch points),
    // while keeping desktop/laptop (pointer: fine, 0 touch points) strictly untouched.
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
    const touch = e.pointerType === 'touch' || (coarse && navigator.maxTouchPoints > 0)
    if (touch !== usePlayerState.getState().touch) usePlayerState.setState({ touch })
  }, { signal, capture: true })

  canvas.addEventListener('pointerdown', (e) => {
    if (isControl(e.target)) return
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      document.activeElement.blur()
    }
    if (usePlayerState.getState().inputBlocked) return
    if (e.pointerType === 'touch') {
      touchPts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (touchPts.size === 2) {
        const [a, b] = [...touchPts.values()]
        lastPinchDist = Math.hypot(a.x - b.x, a.y - b.y)
        look = null
      } else if (touchPts.size === 1 && look === null) {
        look = e.pointerId
        lastX = e.clientX
        lastY = e.clientY
        lastPinchDist = null
      }
      try { canvas.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
      return
    }
    // Free-cursor orbit: drag with left or right mouse button — never lock the pointer.
    if (look !== null || (e.button !== 0 && e.button !== 2) || document.pointerLockElement === canvas) return
    look = e.pointerId
    lastX = e.clientX
    lastY = e.clientY
    canvas.style.cursor = 'grabbing'
    try { canvas.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
  }, { signal })
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && touchPts.has(e.pointerId)) {
      touchPts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (touchPts.size >= 2) {
        const [a, b] = [...touchPts.values()]
        const dist = Math.hypot(a.x - b.x, a.y - b.y)
        if (lastPinchDist !== null) {
          input.zoom -= clamp(dist - lastPinchDist, -40, 40) * 0.012
        }
        lastPinchDist = dist
        return
      }
    }
    if (e.pointerId !== look) return
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      endLook()
      return
    }
    const dx = e.clientX - lastX
    const dy = e.clientY - lastY
    lastX = e.clientX
    lastY = e.clientY
    addLook(dx, dy, e.pointerType === 'touch' ? TOUCH_LOOK : MOUSE_LOOK * 1.6)
  }, { signal })
  const endTouch = (e: PointerEvent) => {
    if (e.pointerType === 'touch') {
      touchPts.delete(e.pointerId)
      if (touchPts.size < 2) lastPinchDist = null
      if (touchPts.size === 1) {
        const [[id, pt]] = [...touchPts.entries()]
        look = id
        lastX = pt.x
        lastY = pt.y
        return
      }
    }
    if (e.pointerId === look || touchPts.size === 0) endLook()
  }
  canvas.addEventListener('pointerup', endTouch, { signal })
  canvas.addEventListener('pointercancel', endTouch, { signal })
  canvas.addEventListener('lostpointercapture', endTouch, { signal })
  canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
  canvas.addEventListener('wheel', (e) => {
    if (e.ctrlKey || usePlayerState.getState().inputBlocked) return
    e.preventDefault()
    input.zoom += clamp(e.deltaY * (e.deltaMode === 1 ? 16 : 1), -120, 120) * 0.004
  }, { signal, passive: false })

  // Defensive sync in case pointer lock is ever engaged externally.
  document.addEventListener('pointerlockchange', () => {
    const pointerLocked = document.pointerLockElement === canvas
    if (pointerLocked) document.exitPointerLock()
    usePlayerState.setState({ pointerLocked: false })
  }, { signal })

  const stopClear = onInputCleared(endLook)
  canvas.style.cursor = 'grab'
  canvas.style.touchAction = 'none'
  canvas.style.userSelect = 'none'
  canvas.style.setProperty('-webkit-user-select', 'none')

  // Pinching works in panels. Someone who comes back still zoomed in needs the same fingers to get out again, so the
  // view and the controls give up touch until then. See base.css.
  const view = window.visualViewport, root = document.documentElement
  const zoom = () => { root.toggleAttribute('data-zoomed', view !== null && view.scale > 1.01) }
  view?.addEventListener('resize', zoom, { signal })
  zoom()

  return () => {
    abort.abort()
    stopClear()
    clearInput()
    root.removeAttribute('data-zoomed')
    canvas.style.cursor = cursor
    canvas.style.touchAction = touchAction
    canvas.style.userSelect = userSelect
    canvas.style.removeProperty('-webkit-user-select')
    if (document.pointerLockElement === canvas) document.exitPointerLock()
    usePlayerState.setState({ pointerLocked: false })
  }
}

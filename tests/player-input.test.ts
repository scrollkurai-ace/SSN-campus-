import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { blockInput, clearInput, input, keyDown, keyUp, onInputCleared, press, takePress } from '../src/player/input'
import { interact, refreshPrompt, registerInteractable } from '../src/player/interaction'
import { isInsideOAT } from '../src/data/ssnMapLayout'
import { commands, playerStatus, setDanceListener, setMobileRun, setPlayerDance, setReducedMotion, prefersReducedMotion, teleport, toggleMobileRun, togglePlayerDance, usePlayerState } from '../src/player/state'

beforeEach(clearInput)
const cleanup: (() => void)[] = []
afterEach(() => cleanup.splice(0).forEach((f) => f()))

test('releasing one of two keys for the same action keeps it held', () => {
  keyDown('KeyW')
  keyDown('KeyW')
  keyDown('ArrowUp')
  keyUp('KeyW')
  expect(input.held.forward).toBe(1)
  keyUp('ArrowUp')
  keyUp('ArrowUp')
  expect(input.held.forward).toBe(0)
})

test('a press is delivered once per key press', () => {
  keyDown('KeyV')
  keyDown('KeyV')
  expect(takePress('view')).toBe(true)
  expect(takePress('view')).toBe(false)
})

test('clearing drops keys, stick, look and run toggle and tells the joystick', () => {
  const told = vi.fn()
  cleanup.push(onInputCleared(told))
  keyDown('KeyW')
  press('jump')
  input.stick.y = 1
  input.lookX = 2
  usePlayerState.setState({ runLocked: true })
  clearInput()
  expect(input).toMatchObject({ held: { forward: 0 }, stick: { x: 0, y: 0 }, lookX: 0, presses: { jump: false } })
  expect(usePlayerState.getState().runLocked).toBe(false)
  expect(told).toHaveBeenCalledOnce()
  // The late keyup must not push the count below zero.
  keyUp('KeyW')
  expect(input.held.forward).toBe(0)
})

test('overlapping panels block input until the last one closes', () => {
  keyDown('KeyW')
  const a = blockInput()
  const b = blockInput()
  expect(input.held.forward).toBe(0)
  a()
  a()
  keyDown('KeyD')
  press('interact')
  expect(usePlayerState.getState().inputBlocked).toBe(true)
  expect(input.held.right).toBe(0)
  expect(takePress('interact')).toBe(false)
  b()
  keyDown('KeyD')
  expect(input.held.right).toBe(1)
})

test('prompt follows the nearest item and clears when it goes away', () => {
  const near = vi.fn()
  const far = vi.fn()
  const removeNear = registerInteractable({ id: 'near', label: 'Near', position: [0, 1, 0], radius: 1, onInteract: near })
  cleanup.push(registerInteractable({ id: 'far', label: 'Far', position: [3, 1, 0], radius: 3.5, onInteract: far }))
  refreshPrompt(0, 0, 0)
  expect(usePlayerState.getState().prompt).toEqual({ id: 'near', label: 'Near' })
  expect(interact()).toBe(true)
  expect(near).toHaveBeenCalledOnce()
  removeNear()
  expect(usePlayerState.getState().prompt).toBeNull()
  expect(interact()).toBe(false)
  refreshPrompt(0, 0, 0)
  expect(usePlayerState.getState().prompt?.id).toBe('far')
  refreshPrompt(50, 0, 0)
  expect(usePlayerState.getState().prompt).toBeNull()
  expect(far).not.toHaveBeenCalled()
})

test('teleport copies its target and stands the player up', () => {
  const to: [number, number, number] = [1, 2, 3]
  teleport(to, 1)
  to[0] = 99
  expect(commands.teleport).toEqual({ position: [1, 2, 3], heading: 1 })
  expect(commands.stand).toBe(true)
  commands.teleport = null
  commands.stand = false
})

test('reduced motion can be forced and handed back', () => {
  setReducedMotion(true)
  expect(prefersReducedMotion()).toBe(true)
  setReducedMotion(null)
  expect(prefersReducedMotion()).toBe(false)
})

test('togglePlayerDance syncs listener, stands up from bench, and dismounts vehicles cleanly', () => {
  const seen: boolean[] = []
  setDanceListener((next) => seen.push(next))
  cleanup.push(() => {
    setDanceListener(null)
    setPlayerDance(false)
    commands.stand = false
    commands.dismount = false
    usePlayerState.setState({ sitting: false, riding: null, runLocked: false })
  })
  usePlayerState.setState({ sitting: true, riding: 'scooter:gate' })
  expect(togglePlayerDance(true)).toBe(true)
  expect(playerStatus.dancing).toBe(true)
  expect(commands.stand).toBe(true)
  expect(commands.dismount).toBe(true)
  expect(togglePlayerDance()).toBe(false)
  expect(playerStatus.dancing).toBe(false)
  expect(seen).toEqual([true, false])
})

test('isInsideOAT matches stage/floor/seating and excludes surrounding asphalt roads', () => {
  expect(isInsideOAT(122, 50)).toBe(true)
  expect(isInsideOAT(122, 62)).toBe(true)
  expect(isInsideOAT(104, 46)).toBe(true)
  expect(isInsideOAT(140, 80)).toBe(true)
  expect(isInsideOAT(150.5, 62)).toBe(false)
  expect(isInsideOAT(122, 40.2)).toBe(false)
  expect(isInsideOAT(103.5, 62)).toBe(false)
  expect(isInsideOAT(140.5, 62)).toBe(false)
  expect(isInsideOAT(0, 0)).toBe(false)
})

test('toggleMobileRun toggles mobileRunActive cleanly, cancels dance, and clears on clearInput', () => {
  cleanup.push(() => { setMobileRun(false); setPlayerDance(false) })
  setPlayerDance(true)
  expect(toggleMobileRun()).toBe(true)
  expect(usePlayerState.getState().mobileRunActive).toBe(true)
  expect(usePlayerState.getState().runLocked).toBe(true)
  expect(playerStatus.dancing).toBe(false)
  clearInput()
  expect(usePlayerState.getState().mobileRunActive).toBe(false)
  expect(toggleMobileRun()).toBe(true)
  expect(togglePlayerDance(true)).toBe(true)
  expect(usePlayerState.getState().mobileRunActive).toBe(false)
})

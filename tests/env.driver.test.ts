import { PerspectiveCamera } from 'three'
import { beforeEach, expect, test, vi } from 'vitest'
import { updateEnv } from '../src/env/driver'
import { createSignal, env, indoor, nightFactor, useEnv, wetDarkening, wetness } from '../src/env/envState'
import { footstep, uiChime } from '../src/env/audio'
import { useGame } from '../src/state/store'

const camera = new PerspectiveCamera()
const run = (seconds: number, clock = false) => {
  for (let t = 0; t < seconds; t += 0.05) updateEnv(0.05, camera, clock)
}

beforeEach(() => {
  useGame.getState().reset()
  useGame.getState().set({ timeSpeed: 1 })
  useEnv.getState().setSeason('spring')
  indoor.current = 0
})

test('the clock advances the store at the store speed, in few writes', () => {
  useGame.getState().setHour(10)
  const writes = vi.fn()
  const stop = useGame.subscribe(writes)
  run(30, true)
  stop()
  expect(useGame.getState().hour).toBeCloseTo(10.5, 1)
  expect(writes.mock.calls.length).toBeLessThan(65)
  expect(env.hour).toBeCloseTo(10.5, 1)
})
test('a paused clock or clock={false} leaves the store alone', () => {
  useGame.getState().setHour(10)
  run(5)
  useGame.getState().set({ timeSpeed: 0 })
  run(5, true)
  expect(useGame.getState().hour).toBe(10)
})
test('the smoothed hour crosses midnight forwards', () => {
  useGame.getState().setHour(23.9); run(4)
  useGame.getState().setHour(0.1)
  updateEnv(0.05, camera, false)
  expect(env.hour > 23.9 || env.hour < 0.1).toBe(true)
  run(4)
  expect(env.hour).toBeCloseTo(0.1, 3)
})
test('night factor and exposure follow the hour', () => {
  useGame.getState().setHour(13); run(4)
  expect(nightFactor.current).toBe(0)
  const day = env.exposure
  useGame.getState().setHour(0); run(4)
  expect(nightFactor.current).toBe(1)
  expect(env.exposure).toBeGreaterThan(day)
  expect(env.lightDirection.distanceTo(env.moonDirection)).toBeLessThan(0.01)
})
test('rain eases in, soaks surfaces, then they dry', () => {
  useGame.getState().setHour(13); run(4)
  const dryLight = env.lightIntensity
  useGame.getState().set({ weather: 'rain' })
  updateEnv(0.05, camera, false)
  expect(env.rain).toBeLessThan(0.1)
  run(60)
  expect(env.rain).toBe(1)
  expect(wetness.current).toBeGreaterThan(0.95)
  expect(wetDarkening.current).toBeCloseTo(0.62, 1)
  expect(env.lightIntensity).toBeLessThan(dryLight * 0.2)
  useGame.getState().set({ weather: 'clear' }); run(20)
  expect(env.rain).toBeLessThan(0.01)
  expect(wetness.current).toBeGreaterThan(0.3)
  run(400)
  expect(wetness.current).toBe(0)
})
test('fog is dense and clears', () => {
  useGame.getState().set({ weather: 'fog' }); run(40)
  expect(env.fogDensity).toBeGreaterThan(0.012)
  useGame.getState().set({ weather: 'clear' }); run(60)
  expect(env.fogDensity).toBeLessThan(0.001)
})
test('the indoor ref shelters the player', () => {
  indoor.current = 1; run(3)
  expect(env.shelter).toBe(1)
  indoor.current = 0; run(3)
  expect(env.shelter).toBe(0)
})
test('signals report small steps rarely and end values always', () => {
  const signal = createSignal(0.5)
  const heard: number[] = []
  const stop = signal.subscribe((v) => heard.push(v))
  signal.publish(0.505); signal.publish(0.6); signal.publish(0.995); signal.publish(1); signal.publish(1)
  stop(); signal.publish(0)
  expect(heard).toEqual([0.5, 0.6, 0.995, 1])
  expect(signal.uniform.value).toBe(0)
})
test('sound calls are harmless before the first gesture', () => {
  expect(() => { footstep('grass'); uiChime('success') }).not.toThrow()
})

import { expect, test } from 'vitest'
import {
  ALUMNI_AVENUE_ANCHOR,
  ALUMNI_TREE_ANCHOR,
  CLOCK_TOWER_HUB,
  CRICKET_FIELD_ANCHOR,
  MAIN_GATE_ANCHOR,
  MECH_GROUNDS_ANCHOR,
  OAT_ANCHOR,
  OFFICIAL_LANDMARKS,
  SW_LAKE,
} from '../src/data/ssnMapLayout'
import { ROOMS } from '../src/world/rooms'
import { CENTRAL_LIBRARY, MAIN_AUDITORIUM } from '../src/world/buildings'
import { TRAVEL, unsure } from '../src/game/data/places'
import { PINS, nearestPin } from '../src/game/ui/mapPins'
import { MAP_H, MAP_W, whereAt } from '../src/game/ui/mapArt'

test('map view uses the official SSN + SNU Chennai 1095x525 bounds', () => {
  expect(MAP_W).toBe(1095)
  expect(MAP_H).toBe(525)
  expect(PINS.length).toBeGreaterThanOrEqual(30)
})

test('every pin on the map owns its own centre and finger margin', () => {
  for (const width of [620, 760, 960, 1080]) {
    const height = (width * MAP_H) / MAP_W
    for (const p of PINS) {
      expect(nearestPin(p.at[0] * width, p.at[1] * height, width, height), `${p.id} at ${width}px`).toBe(p.id)
    }
    for (const p of PINS) {
      for (const [dx, dy] of [[9, 0], [-9, 0], [0, 9], [0, -9]]) {
        expect(nearestPin(p.at[0] * width + dx, p.at[1] * height + dy, width, height), `${p.id} at ${width}px, ${dx} ${dy}`).toBe(p.id)
      }
    }
  }
  expect(nearestPin(2, 2, 760, (760 * MAP_H) / MAP_W)).toBeNull()
})

test('whereAt identifies swapped Clock Tower, Central Library, Alumni Tree, and official SSN zones', () => {
  expect(whereAt(0, 0, 0).name).toMatch(/Fountain/i)
  expect(whereAt(38.9, 0, -65.4)).toEqual({ name: 'Clock Tower Park', guess: false })
  expect(whereAt(CLOCK_TOWER_HUB.center[0], 0, CLOCK_TOWER_HUB.center[1])).toEqual({ name: 'Clock Tower Park', guess: false })
  expect(whereAt(ALUMNI_TREE_ANCHOR.center[0], 0, ALUMNI_TREE_ANCHOR.center[1]).name).toMatch(/Alumni Memories Tree/i)
  expect(whereAt((CENTRAL_LIBRARY.rect.x0 + CENTRAL_LIBRARY.rect.x1) / 2, 2, (CENTRAL_LIBRARY.rect.z0 + CENTRAL_LIBRARY.rect.z1) / 2).name).toMatch(/Central Library/i)
  expect(whereAt(MAIN_GATE_ANCHOR.centroid[0], 0, MAIN_GATE_ANCHOR.centroid[1])).toEqual({ name: 'OMR Main Gate', guess: false })
  expect(whereAt(OFFICIAL_LANDMARKS.it.centroid[0], 0, OFFICIAL_LANDMARKS.it.centroid[1]).name).toMatch(/IT Department/i)
  expect(whereAt(OFFICIAL_LANDMARKS.civil.centroid[0], 0, OFFICIAL_LANDMARKS.civil.centroid[1]).name).toMatch(/Civil & EEE/i)
  expect(whereAt(ALUMNI_AVENUE_ANCHOR.centroid[0], 0, ALUMNI_AVENUE_ANCHOR.centroid[1])).toEqual({ name: 'Alumni Avenue', guess: false })
  expect(whereAt(MECH_GROUNDS_ANCHOR.centroid[0], 0, MECH_GROUNDS_ANCHOR.centroid[1])).toEqual({ name: 'Mech Grounds', guess: false })
  expect(whereAt(OAT_ANCHOR.center[0], 0, OAT_ANCHOR.center[1])).toEqual({ name: 'Open Air Theater', guess: false })
  expect(whereAt(CRICKET_FIELD_ANCHOR.centroid[0], 0, CRICKET_FIELD_ANCHOR.centroid[1])).toEqual({ name: 'SSN Cricket Field', guess: false })
  expect(whereAt(SW_LAKE.centroid[0], 0, SW_LAKE.centroid[1])).toEqual({ name: 'Kalavakkam Lake', guess: false })
  expect(whereAt(OFFICIAL_LANDMARKS.ashwins.centroid[0], 0, OFFICIAL_LANDMARKS.ashwins.centroid[1]).name).toMatch(/Ashwins/i)
  expect(whereAt(OFFICIAL_LANDMARKS.snu.centroid[0], 0, OFFICIAL_LANDMARKS.snu.centroid[1]).name).toMatch(/Shiv Nadar|SNU/i)
  for (const r of ROOMS) expect(whereAt(...r.spawn), r.id).toEqual({ name: r.name, guess: unsure(r) })
  expect(whereAt(MAIN_AUDITORIUM.rect.x0 + 6, 4, MAIN_AUDITORIUM.rect.z0 + 6).name).toBe(MAIN_AUDITORIUM.name)
})

test('fast travel sets visitors down inside the room they picked', () => {
  for (const r of ROOMS) {
    const { p } = TRAVEL.find((t) => t.id === `room:${r.id}`)!
    expect(p[0] > r.x0 && p[0] < r.x1 && p[2] > r.z0 && p[2] < r.z1 && p[1] === r.spawn[1], r.id).toBe(true)
  }
})

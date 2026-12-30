# Building with the kit

A short guide for anyone adding a building, a room or an outdoor area. `docs/ENGINE.md` has the binding rules; the comment at the top of `src/kit/index.ts` lists every material, prop and size.

## Where things plug in

`src/App.tsx` loads one `SceneModule`:

```ts
interface SceneModule {
  default: ComponentType                       // the world, mounted inside Canvas and Physics
  START: { position: P3; heading: number }     // floor level; heading 0 looks north (-z)
  Overlay?: ComponentType                      // DOM over the view: HUD, menus
  resume?: boolean                             // false: neither read nor save the last position
}
```

The campus is `src/world/index.tsx`: grounds and shells at once, then `Interiors.tsx` for the rooms and the game on top. `Stage` already supplies the sky, light, weather, sound, physics, player, touch controls and post effects, and keeps the kit in step with them. A world never calls `setKitNight`, `setKitWet`, `setKitWind` or `setKitSky` itself.

## Rooms load as you come near

`src/world/nearInteriors.ts` lists every interior: which file it is, how near the player must be, which volumes of its building have no floor until it is there (`owns`), and from where any of it can be seen (`seen`). `Interiors.tsx` mounts the nearest missing one first, one at a time, hides what cannot be seen, and drops a room 22 m further out than it loaded.

- **New interior:** a default export with its own colliders, plus one entry in `INTERIORS`. `tests/interiors.test.ts` checks that each room and door belongs to exactly one.
- **Nobody falls.** The world hands `floorReady` to the player through `setFloorCheck`. A traveller, a lift rider or a resumed visit hangs still behind an "Opening the doors" card until the floor is real; a walker is stopped at the door. After 25 seconds, or a failed download, fast travel goes back to the building's front door.
- Go somewhere from game code with `travel(p, heading, back?)` from `src/game/director.ts`, not with `teleport`, so the card and the way back work.
- `outlook(rect, x, y, z)` says whether a building could be seen from inside Blocks A, B or C. The hostel and arena shells use it to skip drawing behind walls.

## One example

A small brick kiosk with an automatic door, two tables and a lamp outside.

```tsx
import { useMemo } from 'react'
import { Batch, BatchMesh, Door, Props, ground, putProp, slab, wall } from '../kit'
import { useZone } from '../stage'
import type { P3 } from '../types'

const AT: P3 = [40, 0, -20]
const at = (x: number, y: number, z: number): P3 => [AT[0] + x, AT[1] + y, AT[2] + z]
const CHAIRS = [-2, 2].map((x) => ({ p: at(x, 0.1, -1.9), r: Math.PI })) // built once, outside the component

export function Kiosk() {
  const { batch, door } = useMemo(() => {
    const batch = new Batch()
    const shell = { y: 0.1, height: 3, material: 'brick', inner: 'plaster' } as const
    ground(batch, 'approach', [[-6, 5], [6, 5], [6, 0], [-6, 0]])
    slab(batch, { x: [-4, 4], z: [-5, 0], y: 0.1, material: 'granite' })
    // The outside is on your right as you walk from -> to: south, east, north, west.
    const front = wall(batch, { ...shell, from: [-4, 0], to: [4, 0], openings: [{ at: 4, width: 1.8, height: 2.3 }] })
    wall(batch, { ...shell, from: [4, 0], to: [4, -5], openings: [{ at: 2.5, width: 2, height: 1.4, sill: 0.9 }] })
    wall(batch, { ...shell, from: [4, -5], to: [-4, -5] })
    wall(batch, { ...shell, from: [-4, -5], to: [-4, 0] })
    slab(batch, { x: [-4.2, 4.2], z: [-5.2, 0.2], y: 3.35, thickness: 0.25, material: 'concrete' })
    for (const x of [-2, 2]) putProp(batch, 'messTable', [x, 0.1, -2.6])
    putProp(batch, 'lampPost', [5, 0, 3], Math.PI / 2)
    return { batch, door: front.openings[0] }
  }, [])

  useZone({ min: at(-4, 0, -5), max: at(4, 3.1, 0) }) // indoors: no rain, softer sound, room light
  return (
    <>
      <BatchMesh batch={batch} position={AT} />
      <Door p={at(...door.p)} width={door.width} height={door.height} />
      <Props kind="messChair" items={CHAIRS} />
    </>
  )
}
```

## Rules that save you trouble

- **Walls have a side.** The outer face is on your right as you walk `from` to `to`.
- **Colliders.** `wall`, `slab`, `stairs`, `railing`, `column` and solid props bring their own. `ground`, `roadStrip` and `court` do not: put a `slab` or `batch.collider(...)` under anything walkable that has no ground below it.
- **Zones** are world-space boxes and must match the walls. Without one, a room keeps outdoor light and rain sound. The smallest zone wins, so give a carpeted room its own: `useZone({ min, max, surface: 'carpet' })`. Surfaces are stone, grass, wood, carpet and gravel. Use `indoor: false` for an outdoor area that only changes footsteps. Polished floors (`granite`, `marble`, `floorTile`, `messFloor`) also take their sheen from the zone: without one they look matt.
- **Room light** is automatic inside an indoor zone. When the player enters, the engine looks round the real room once, spread over about 25 frames, and uses that for soft light, dark corners and mirror images in polished floors. It looks again when the hour, the weather or the room's contents change. Nothing to call, but a few things help it:
  - One zone per room. The room is measured by rays inside the zone, so an L shape or a slightly large box is fine, but a zone smaller than the room leaves a visible line.
  - Give walls, floors, ceilings and columns box colliders: those are what darken the corners. Furniture colliders are ignored.
  - `Standard`, `Physical` and `Lambert` materials get it, also with your own `onBeforeCompile`. `ShaderMaterial` and `Basic` do not.
  - Set `userData.passing = true` on things that come and go or travel through a room (a lift car, a crowd), or they will make it look round again.
  - Low quality has the corners but no mirror images or captured light. Look at both.
- **Lazy parts need their own `<Suspense>`** inside the world. Otherwise loading one interior replaces the whole view with the loading screen.
- **Interaction:** `useInteractable({ id, position, radius, label, onInteract })` from `src/player`. For seats, `onInteract: () => sitAt(seatCentre, heading)`.
- **Size:** doors at least 1.1 m wide, corridors 1.6 m, risers 0.18 m or less. `stairs` and `stairPlan` keep to that.
- **Shared materials:** never change or dispose what `getMaterial` returns. Tint with `color`.
- Anything guessed is marked inferred in the place data.

## Draw calls

The budget is 250 draw calls and 800k triangles with everything visible. Each batch costs one call per material, and roughly one more per material for the shadow pass.

- One batch per building shell and one per interior.
- `putProp` for a handful of pieces; it adds no call unless it brings a new material.
- `<Props>` only when one kind repeats many times across the site.
- `castShadow={false}` on interiors. Those in `INTERIORS` are hidden and unmounted for you.
- `b.quiet(() => ...)` for fine detail that needs no shadow, such as window bars. It is still drawn, but skipped in the shadow pass.
- Trees, and chairs with `plain: true` in `src/kit/props.ts`, have a lighter form for a distance. `<Props>` and the site's `Plants` swap them by themselves; `propBatch(kind, true)` gives it to you.
- Lamp posts and bollards carry their own pool of light on the ground (`lampPool`). Add no real lights.

The test scene breaks this budget from some angles on purpose: it shows one of every prop.

## Checking your work

- `npm run dev`, then open `/?scene=gallery` for every material and prop, and the obstacle course.
- There and on the campus the console has `ru`: `ru.look(from, to)`, `ru.free()`, `ru.teleport(p, heading)`, `ru.report()` for fps, draws and triangles, and `ru.useGame.getState()` with `setHour(21)` and `set({ weather: 'rain', quality: 'low' })`. `ru.world` is the physics world. None of it is in the production build.
- Look at 10:00, 18:30, 21:00, fog and rain, then walk every door and stair with the keyboard (W to walk, Q and R to turn, E to interact).
- `npm test` and `npm run build`.

## Previewing one module
The dev server on port 5183 is shared: never stop, restart or duplicate it. Open
`http://localhost:5183/preview.html?m=interiors/Mess.tsx,world/Academic.tsx&at=-35,0.2,96&h=1.57` to mount any files under
`src/world`, `src/interiors` or `src/game` by their default export, with `window.ru` available. `floor=0` drops the invisible ground.
Use your own headless Chrome (installed in /Applications) with a temporary profile for screenshots and held keys; close it when done.

/**
 * RU campus kit: the only entry builders need. Import everything from 'src/kit'.
 *
 * ## The idea
 * Write geometry into a `Batch`; show it with `<KitBatch>`. Everything of one material becomes one
 * draw call, however many parts you add, and matching cuboid colliders come along.
 *
 * ```tsx
 * import { Door, KitBatch, Props, facade, placeFacade, slab, wall } from '../kit'
 *
 * const chairs = [{ p: [2, 0, 1], r: Math.PI }, { p: [3, 0, 1], color: '#f2701d' }] as const // stable array
 *
 * <KitBatch build={(b) => {
 *   slab(b, { x: [0, 12], z: [0, 8], y: 0, material: 'messFloor' })
 *   wall(b, { from: [0, 8], to: [12, 8], height: 3.6, material: 'brick', inner: 'plaster',
 *             openings: [{ at: 6, width: 1.8, height: 2.3 }, { at: 2, width: 1.5, height: 1.4, sill: 0.9 }] })
 * }} />
 * <Door p={[6, 0, 8]} width={1.8} />
 * <Props kind="messChair" items={chairs} />
 * ```
 * When doors or roofs depend on what a builder returns, make the batch yourself and show it with `<BatchMesh>`:
 * ```tsx
 * const { batch, front } = useMemo(() => {
 *   const batch = new Batch()
 *   const front = placeFacade(batch, { from: [0, 20], to: [30, 20] }, (length) => facade(batch, { length, floors: 3, doors: [{ x: 15 }] }))
 *   slab(batch, { x: [0, 30], z: [0, 19.5], y: front.wallTop, material: 'concrete' })
 *   return { batch, front }
 * }, [])
 * <BatchMesh batch={batch} />
 * {front.worldDoors.map((d, i) => <Door key={i} {...d} />)}
 * ```
 *
 * ## Conventions
 * - Metres; x east, z south, y up. A heading (`ry`, `r`) of 0 faces or climbs towards -z.
 * - Walls and facades: the outer face is on your RIGHT as you walk `from` -> `to`. For a rectangular
 *   shell with corners (x0,z0)-(x1,z1), z1 south: south wall runs x0->x1, east z1->z0, north x1->x0, west z0->z1.
 * - `batch.at(p, heading, () => {...})` moves everything built inside; calls nest.
 * - Colours: any part takes `color`, which multiplies the material. Tints never add draw calls.
 * - Textures are in metres and continue across neighbouring boxes; you never set UVs.
 * - Colliders are cuboids. Pass `collide` to `batch.box`, or use the parts, which add their own unless
 *   told `collide: false`. Ground, roads, courts and hand-made geometry have none: add `batch.collider(...)`.
 *
 * ## What needs what
 * - `<Door>`, and anything with colliders, must be inside `<Physics>`.
 * - The sky/time owner calls `setKitNight(0..1)` and `setKitSky(top, horizon)`; windows, lamps, glass and
 *   water follow. `setKitWind(0..2)` and `setKitWet(0..1, sheltered)` for weather. All are cheap enough to call every frame.
 *
 * ## Materials (`MatKey`)
 * Walls: brick, stone (cream), plaster (white paint, tint it), concrete, jali, timber.
 * Glass: glass (teal facade, glows at night), clearGlass (doors, partitions).
 * Outdoors: road, approach, court, asphalt, grass, earth, hedge, water, acrylic (courts and rubber, tint it), line.
 * Floors: granite (hostel), marble (reception), floorTile (rooms), messFloor, carpet (library), timber.
 * Small things, all tintable: paint, plastic, gloss, fabric, steel, chrome, light (always on), lampGlow (night only), lampPool (light on the ground).
 * Used by props: foliage, books, solar, flag, fanBlade.
 *
 * ## Props (`PropKind`), sizes as width x depth; every seat and front faces -z at r = 0
 * - Trees: neem 7 m, gulmohar and gulmoharBloom 6 m wide, ashoka 7.5 m column, sapling, palm 7 m; shrubPalm, bush, bushYellow, bushWhite.
 * - Outdoors: lampPost (arm towards -z), bollard, bench, bicycle (1.7 m long), car (1.72 x 3.85), solarPanel (1 x 1.7, glass towards -z), dustbin.
 * - Mess and lounge: messTable (1.8 x 0.75), roundTable (1.2), messChair, shellChair, tubChair, sofa, planter.
 * - Hostel, backs or pillow at +z: hostelBed (0.92 x 1.98), hostelDesk (0.9 x 0.55, includes wall cupboard), cupboard (0.95 x 0.58), wheeledChair.
 * - Study: classDesk (1.2 wide, two seats), lectureDesk (1.8 x 0.45), longDesk (3.2 x 1.3), libraryChair, libraryShelf (0.95 x 0.6), auditoriumSeat (0.6 wide).
 * - Ceiling, `p` is the ceiling point: ceilingFan (drops 0.64 m), tubeLight (1.2 m along x), panelLight (0.6 m), pendantDisc.
 * Solid by default, except: messChair, shellChair, libraryChair, wheeledChair, auditoriumSeat, sapling, shrubPalm,
 * the three bushes, solarPanel and ceiling items. Pass `collide` to override.
 *
 * ## Cost guide
 * One draw call per material per batch (`batch.materials.length`), one to three per `<Props>` kind.
 * So: one batch per building shell, one per interior, and one `<Props>` per kind for the whole site.
 * For a single piece of furniture use `putProp(batch, ...)`, which adds no call of its own.
 * Give interiors `castShadow={false}`.
 */

// ---- Batching
/** `new Batch()`: box, quad, pane, jali, tube, geometry, collider, at, tinting; then `.materials`, `.triangles`, `.colliders`. */
export { Batch, metricBox } from './batch'
export type { BoxCollider, BoxOpts, Face, GeoOpts, PlaceOpts } from './batch'
/** `<KitBatch build deps position rotation collide castShadow>`; `<BatchMesh batch>` for a batch you made yourself. */
export { BatchMesh, Colliders, KitBatch, KitClock, useKitClock } from './components'
export type { PlacedProps } from './components'

// ---- Materials
/** `getMaterial(key)` for hand-made meshes (with `metricBox` UVs). MATERIAL_KEYS lists all keys. */
export { MATERIAL_KEYS, disposeKitMaterials, getMaterial, kitUniforms, matInfo, setKitNight, setKitSky, setKitWet, setKitWind } from './materials'
export type { MatKey } from './materials'

// ---- Architecture (functions that write into a batch)
export {
  COURTS, FRAME, beam, ceilingBaffles, column, court, curvedStairs, doorFrame, doorLeaf, ground, hedge, plate, railing,
  roadStrip, slab, stairPlan, stairs, stairwell, subtractRects, wall, windowUnit,
} from './parts'
export type {
  CourtKind, CurvedStairOpts, Hole, Opening, PanelOpts, RailStyle, Rect, SlabOpts, StairInfo, StairOpts, StairwellInfo, StairwellOpts, WallInfo, WallOpts,
} from './parts'

// ---- Whole elevations
/** `facade` (brick grid with jali and glass) and `hostelFacade`; place them with `placeFacade`, which returns `worldDoors` for `<Door>`. */
export { facade, facadeLayout, hostelFacade, hostelLayout, placeFacade } from './facade'
export type { CellKind, FacadeCell, FacadeDoor, FacadeLayout, FacadeOpts, FacadePlacement, HostelColumn, HostelFacadeOpts, HostelLayout } from './facade'

// ---- Props
/** `<Props kind items>` instances many; `putProp(batch, kind, p, r)` bakes one. PROP_KINDS lists all kinds; hover a kind in DEFS (props.ts) for its size and facing. */
export { Props, propColliders, skipFine } from './components'
export type { PropItem } from './components'
export { PROP_KINDS, propBatch, propDef, putProp } from './props'
export type { PropDef, PropKind } from './props'

// ---- Moving parts and text
export { Door, Flagpole, Signboard, textTexture } from './components'
export type { DoorProps, SignboardProps, TextStyle } from './components'
/** Seeded random numbers, for layouts that must look the same on every visit. */
export { rng } from './textures'

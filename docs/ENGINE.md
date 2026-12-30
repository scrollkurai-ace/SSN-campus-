# Engine rules
- Units are metres; x east, z south, y up. Types in `src/types.ts`, persistent state in `src/state/store.ts`.
- Static client only: no backend, analytics, remote assets, CDN fonts or HDRIs. Everything procedural or bundled.
- Reference photos, video frames and satellite tiles never enter the repo or bundle.
- Never set React state per frame: use refs in `useFrame`. No allocation in per-frame loops.
- Performance: target 60 fps laptop, 30+ mid-range Android, under 10 MB first load. Share materials, instance or merge
  repeated geometry, dispose what you create. Budget with everything visible: < 250 draw calls, < 800k triangles.
- Physics: Rapier fixed colliders using simple cuboids. Player capsule 1.7 m tall, 0.3 m radius. Doors >= 1.1 m wide,
  steps <= 0.18 m rise, corridors >= 1.6 m. No invisible walls in walkable space.
- Look: stylised-realistic, warm Chennai coastal daylight, colours in `src/kit`. No official logo.
- Unofficial student project. No real people's names or faces, no room numbers, no security details.
- Saves: both stores use `deviceStorage()` from `src/state/device.ts`. A full disk must not stop the game, and open tabs follow each other.
- Downloads the game can do without go through `lazyPart()` (`src/state/lazyPart.ts`), not `React.lazy`, which takes the view down when a download fails.
- Less motion: styles test `:root[data-calm]`, code tests `useReducedMotion()`. Never `prefers-reduced-motion` alone, as Options can override it.
- Research notes that name people or their videos stay out of this repository.
- Only a maintainer updates the live site.
- Anything invented must be marked inferred, not presented as real.
- Ask in an issue before adding a dependency.

import type { Batch } from '../../kit'
import { RAMPS } from '../../game/data/rides'

/** Painted timber ramps for the scooters. Made up for the game: there are none on the real campus. */
export function buildRamps(b: Batch): void {
  for (const { p, heading, w, len, h } of RAMPS) b.at(p, heading, () => {
    // Rides up towards -z.
    const x = w / 2, low = len / 2, high = -len / 2, slope = Math.atan2(h, len), T = 0.2
    const bands = 6, y = (z: number) => ((low - z) / len) * h
    for (let i = 0; i < bands; i++) {
      const z0 = low - (i / bands) * len, z1 = low - ((i + 1) / bands) * len
      b.quad('paint', [[-x, y(z0), z0], [x, y(z0), z0], [x, y(z1), z1], [-x, y(z1), z1]], { color: i % 2 ? '#26272b' : '#e8b93a' })
    }
    b.quad('timber', [[x, 0, high], [-x, 0, high], [-x, h, high], [x, h, high]], { color: '#b98a5a' })
    b.quad('timber', [[x, 0, low], [x, 0, high], [x, h, high], [x, 0, low]], { color: '#a87a4c' })
    b.quad('timber', [[-x, 0, high], [-x, 0, low], [-x, 0, low], [-x, h, high]], { color: '#a87a4c' })
    b.collider([0, h / 2 - (T / 2) * Math.cos(slope), -(T / 2) * Math.sin(slope)], [w, T, Math.hypot(len, h)], [slope, 0, 0])
    // Solid underneath, so nobody can walk in from the back.
    b.collider([0, h / 2 - 0.12, high + 0.15], [w, h - 0.24, 0.3])
  })
}

import { beam, type Batch } from '../../kit'
import type { P2, P3 } from '../../types'

/** Free-standing sign letters bent from flat bar (no font download, zero extra draw calls). */
interface Glyph { w: number; lines: P2[][] }
const X = 0.64, M = X / 2, R = 0.23
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, n = 8): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]
  })
const ring = (cx: number, cy: number, rx = R, ry = M) => arc(cx, cy, rx, ry, 0, 360, 16)
const stem = (x: number, y0: number, y1: number): P2[] => [[x, y0], [x, y1]]
const arch: P2[] = [[0.06, 0.38], ...arc(0.27, 0.41, 0.21, R, 160, 0, 6), [0.48, 0]]

const GLYPHS: Record<string, Glyph> = {
  a: { w: 0.56, lines: [ring(0.27, M), stem(0.5, 0, X)] },
  c: { w: 0.5, lines: [arc(0.28, M, R, M, 48, 312, 9)] },
  d: { w: 0.56, lines: [ring(0.27, M), stem(0.5, 0, 1)] },
  e: { w: 0.54, lines: [[[0.06, M], [0.5, M], ...arc(0.28, M, R, M, 0, 318, 10).slice(1)]] },
  f: { w: 0.38, lines: [[[0.18, 0], [0.18, 0.82], ...arc(0.3, 0.82, 0.12, 0.14, 180, 35, 5).slice(1)], [[0.04, X], [0.34, X]]] },
  g: { w: 0.56, lines: [ring(0.27, M), [[0.5, X], [0.5, -0.06], ...arc(0.28, -0.06, 0.22, 0.2, 0, -150, 6).slice(1)]] },
  h: { w: 0.54, lines: [stem(0.06, 0, 1), arch] },
  i: { w: 0.14, lines: [stem(0.07, 0, X), stem(0.07, 0.82, 0.94)] },
  l: { w: 0.16, lines: [stem(0.08, 0, 0.98)] },
  m: { w: 0.84, lines: [stem(0.06, 0, X), arch, [[0.48, 0.38], ...arc(0.64, 0.41, 0.16, R, 160, 0, 5), [0.8, 0]]] },
  n: { w: 0.54, lines: [stem(0.06, 0, X), arch] },
  o: { w: 0.56, lines: [ring(0.28, M)] },
  r: { w: 0.36, lines: [stem(0.06, 0, X), arc(0.27, 0.38, 0.21, 0.25, 170, 68, 4)] },
  s: { w: 0.44, lines: [[...arc(0.22, 0.475, 0.16, 0.16, 35, 270, 6), ...arc(0.22, 0.165, 0.17, 0.16, 90, -145, 6).slice(1)]] },
  t: { w: 0.38, lines: [stem(0.17, 0, 0.88), [[0, X], [0.36, X]]] },
  u: { w: 0.54, lines: [[[0.06, X], [0.06, 0.22], ...arc(0.27, 0.22, 0.21, 0.22, 180, 360, 6).slice(1)], stem(0.48, 0, X)] },
  A: { w: 0.74, lines: [[[0.04, 0], [0.37, 0.96], [0.7, 0]], [[0.16, 0.33], [0.58, 0.33]]] },
  C: { w: 0.68, lines: [arc(0.38, 0.48, 0.32, 0.48, 48, 312, 11)] },
  E: { w: 0.54, lines: [[[0.52, 0.96], [0.06, 0.96], [0.06, 0], [0.52, 0]], [[0.06, 0.49], [0.46, 0.49]]] },
  F: { w: 0.52, lines: [[[0.5, 0.96], [0.06, 0.96], [0.06, 0]], [[0.06, 0.49], [0.44, 0.49]]] },
  G: { w: 0.72, lines: [arc(0.38, 0.48, 0.32, 0.48, 42, 330, 12), [[0.66, 0.25], [0.66, 0.46], [0.42, 0.46]]] },
  I: { w: 0.36, lines: [stem(0.18, 0, 0.96), [[0.04, 0.96], [0.32, 0.96]], [[0.04, 0], [0.32, 0]]] },
  L: { w: 0.5, lines: [[[0.06, 0.98], [0.06, 0], [0.5, 0]]] },
  M: { w: 0.84, lines: [[[0.06, 0], [0.06, 0.96], [0.42, 0.24], [0.78, 0.96], [0.78, 0]]] },
  N: { w: 0.68, lines: [[[0.06, 0], [0.06, 0.96], [0.62, 0], [0.62, 0.96]]] },
  O: { w: 0.78, lines: [ring(0.39, 0.48, 0.34, 0.48)] },
  R: { w: 0.62, lines: [stem(0.06, 0, 0.98), [[0.06, 0.96], ...arc(0.32, 0.71, 0.24, 0.25, 90, -90, 7), [0.06, 0.46]], [[0.32, 0.46], [0.58, 0]]] },
  S: { w: 0.62, lines: [[...arc(0.31, 0.72, 0.24, 0.24, 30, 270, 8), ...arc(0.31, 0.24, 0.25, 0.24, 90, -150, 8).slice(1)]] },
  T: { w: 0.64, lines: [[[0.04, 0.96], [0.6, 0.96]], stem(0.32, 0, 0.96)] },
  W: { w: 1, lines: [[[0.03, 0.98], [0.26, 0], [0.5, 0.8], [0.74, 0], [0.97, 0.98]]] },
  '#': { w: 0.66, lines: [[[0.17, 0.04], [0.27, 0.94]], [[0.41, 0.04], [0.51, 0.94]], [[0.04, 0.33], [0.58, 0.33]], [[0.09, 0.65], [0.63, 0.65]]] },
  ' ': { w: 0.3, lines: [] },
}
const GAP = 0.16

/** Length of a word at a given capital height. */
export const wordWidth = (text: string, cap: number) => [...text].reduce((t, k) => t + (GLYPHS[k]?.w ?? 0.3) + GAP, -GAP) * cap

/** Writes a word facing local +z. `p` is the middle of its base line. */
export function word(b: Batch, text: string, p: P3, cap: number, o: { color: string; stroke?: number; depth?: number }): void {
  const s = (o.stroke ?? 0.12) * cap, d = o.depth ?? 0.06
  let x = p[0] - wordWidth(text, cap) / 2
  for (const k of text) {
    const g = GLYPHS[k]
    if (g) {
      for (const line of g.lines) for (let i = 0; i + 1 < line.length; i++) {
        const [a, c] = [line[i], line[i + 1]], l = Math.hypot(c[0] - a[0], c[1] - a[1]), e = ((l < 0.22 ? 0.15 : 0.35) * s) / cap / Math.max(l, 0.001)
        const at = (t: number): P3 => [x + (a[0] + (c[0] - a[0]) * t) * cap, p[1] + (a[1] + (c[1] - a[1]) * t) * cap, p[2]]
        beam(b, 'paint', at(-e), at(1 + e), d, s, { color: o.color })
      }
      x += (g.w + GAP) * cap
    } else {
      x += (0.3 + GAP) * cap
    }
  }
}

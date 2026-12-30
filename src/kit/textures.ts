/**
 * Procedural textures as plain pixels. They are drawn off the main thread (see surfaces.ts), so nothing here may touch
 * the page or three. Nothing runs at import time either.
 */

export type Ctx = CanvasRenderingContext2D

/** Small seeded generator (mulberry32): same seed, same sequence, in [0, 1). */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** In a worker there is no document, and the canvas is an OffscreenCanvas with the same drawing calls. */
function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = typeof document === 'undefined' ? (new OffscreenCanvas(w, h) as unknown as HTMLCanvasElement) : document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d', { willReadFrequently: true }) as Ctx]
}

/** Finished pixels and how to lay them on a surface. */
export interface Raster {
  data: Uint8Array | Uint8ClampedArray
  w: number
  h: number
  /** Rows run from the top, as a canvas gives them. */
  flipY: boolean
  /** Metres one tile covers. */
  tile: [number, number]
  srgb: boolean
  clamp?: boolean
  /** Every level from full size down, when plain averaging will not do. */
  mips?: Uint8Array[]
}

/** hex colour with its brightness multiplied by k. */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16)
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)))
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`
}

let noiseTile: HTMLCanvasElement | undefined
/** Multiplies fine, tileable grain over the canvas. `size` is the grain's repeat in pixels. */
function grain(g: Ctx, w: number, h: number, amount: number, scale = 1) {
  if (!noiseTile) {
    const [c, n] = canvas(256, 256)
    const d = n.createImageData(256, 256)
    const r = rng(7)
    for (let i = 0; i < d.data.length; i += 4) {
      const v = r() * 255
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v
      d.data[i + 3] = 255
    }
    n.putImageData(d, 0, 0)
    noiseTile = c
  }
  const p = g.createPattern(noiseTile, 'repeat')!
  p.setTransform(new DOMMatrix().scale(scale))
  g.save()
  g.globalCompositeOperation = 'overlay'
  g.globalAlpha = amount
  g.fillStyle = p
  g.fillRect(0, 0, w, h)
  g.restore()
}

/** Soft blotches that wrap at the edges. */
function blotches(g: Ctx, w: number, h: number, colors: string[], count: number, rMin: number, rMax: number, alpha: number, r: () => number) {
  g.save()
  g.globalAlpha = alpha
  for (let i = 0; i < count; i++) {
    const x = r() * w, y = r() * h, rad = rMin + r() * (rMax - rMin)
    const col = colors[Math.floor(r() * colors.length)]
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      if (x + ox + rad < 0 || x + ox - rad > w || y + oy + rad < 0 || y + oy - rad > h) continue
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad)
      gr.addColorStop(0, col)
      gr.addColorStop(1, `${col}00`)
      g.fillStyle = gr
      g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2)
    }
  }
  g.restore()
}

/** Fills a rectangle, repeating it across the tile's edges. */
function wrapRect(g: Ctx, W: number, H: number, x: number, y: number, w: number, h: number) {
  for (const ox of [0, -W, W]) for (const oy of [0, -H, H]) {
    if (x + ox + w > 0 && x + ox < W && y + oy + h > 0 && y + oy < H) g.fillRect(x + ox, y + oy, w, h)
  }
}

/** Turns a grey height canvas into a tangent-space normal map. */
function normalFrom(c: HTMLCanvasElement, g: Ctx, strength: number, tileW: number, tileH: number): Raster {
  const { width: w, height: h } = c
  const s = g.getImageData(0, 0, w, h).data
  const out = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) {
    const up = ((y + h - 1) % h) * w, dn = ((y + 1) % h) * w, row = y * w
    for (let x = 0; x < w; x++) {
      const dx = (s[(row + ((x + w - 1) % w)) * 4] - s[(row + ((x + 1) % w)) * 4]) * strength
      const dy = (s[(dn + x) * 4] - s[(up + x) * 4]) * strength
      const l = 127 / Math.sqrt(dx * dx + dy * dy + 65025)
      const o = ((h - 1 - y) * w + x) * 4
      out[o] = 128 + dx * l
      out[o + 1] = 128 + dy * l
      out[o + 2] = 128 + 255 * l
      out[o + 3] = 255
    }
  }
  return { data: out, w, h, flipY: false, tile: [tileW, tileH], srgb: false }
}

/** Canvas with alpha, uploaded with colour bled into clear texels so mipmaps do not fringe dark. */
function cutout(c: HTMLCanvasElement, g: Ctx, tileW: number, tileH: number, fill: [number, number, number]): Raster {
  const { width: w, height: h } = c
  const s = g.getImageData(0, 0, w, h).data
  const out = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4
    const a = s[i + 3]
    const k = a / 255
    // Edge texels are already un-premultiplied by getImageData; only blend the faint ones to the fill.
    for (let j = 0; j < 3; j++) out[o + j] = s[i + j] * k + fill[j] * (1 - k)
    out[o + 3] = a
  }
  return { data: out, w, h, flipY: false, tile: [tileW, tileH], srgb: true }
}

function tile(w: number, h: number, tileW: number, tileH: number, draw: (g: Ctx, w: number, h: number) => void): Raster {
  const [, g] = canvas(w, h)
  draw(g, w, h)
  return { data: g.getImageData(0, 0, w, h).data, w, h, flipY: true, tile: [tileW, tileH], srgb: true }
}

/**
 * Brick tones from -1 (dark, hard-burnt) to 1 (pale), row by row, for a tile that wraps.
 * Runs of similar bricks and odd dark ones stay, but every course, column and neighbourhood averages out to
 * nearly nothing, so from far away the wall has no stripes and its repeat does not show.
 */
export function brickTones(nx: number, ny: number, seed: number): Float32Array {
  const r = rng(seed), t = new Float32Array(nx * ny), at = (x: number, y: number) => ((y + ny) % ny) * nx + ((x + nx) % nx)
  for (let y = 0; y < ny; y++) {
    let last = 0
    for (let x = 0; x < nx; x++) {
      last = last * 0.25 + (r() + r() - 1) * 0.75
      const near = Math.min(t[at(x - 1, y)], t[at(x, y - 1)], t[at(x - 1, y - 1)], t[at(x + 1, y - 1)])
      t[at(x, y)] = r() < 0.09 && near > -0.6 ? -0.9 + r() * 0.2 : last
    }
  }
  for (let pass = 0; pass < 3; pass++) {
    const was = t.slice()
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      let sum = 0
      for (let j = -3; j <= 3; j++) for (let i = -1; i <= 1; i++) sum += was[at(x + i, y + j)]
      t[at(x, y)] -= (sum / 21) * 0.8
    }
    for (let y = 0; y < ny; y++) {
      let sum = 0
      for (let x = 0; x < nx; x++) sum += t[at(x, y)]
      for (let x = 0; x < nx; x++) t[at(x, y)] -= sum / nx
    }
  }
  return t
}

/**
 * Evens out the slow colour differences across a tile, leaving detail finer than a cell alone.
 * Whatever is left of them is what the eye picks up as tiling from a distance.
 */
function level(g: Ctx, w: number, h: number, n: number, amount: number) {
  const img = g.getImageData(0, 0, w, h), d = img.data
  const cell = new Float32Array(n * n * 3), mean = [0, 0, 0], per = (w / n) * (h / n)
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
    const k = (Math.floor((y * n) / h) * n + Math.floor((x * n) / w)) * 3
    for (let j = 0; j < 3; j++) cell[k + j] += d[o + j]
  }
  for (let i = 0; i < cell.length; i++) mean[i % 3] += (cell[i] /= per) / (n * n)
  for (let i = 0; i < cell.length; i++) cell[i] = 1 + amount * (mean[i % 3] / cell[i] - 1)
  for (let y = 0, o = 0; y < h; y++) {
    const v = (y * n) / h - 0.5 + n, y0 = (Math.floor(v) % n) * n, y1 = (Math.floor(v + 1) % n) * n, fy = v % 1
    for (let x = 0; x < w; x++, o += 4) {
      const u = (x * n) / w - 0.5 + n, x0 = Math.floor(u) % n, x1 = Math.floor(u + 1) % n, fx = u % 1
      for (let j = 0; j < 3; j++) {
        const a = cell[(y0 + x0) * 3 + j], b = cell[(y0 + x1) * 3 + j], c = cell[(y1 + x0) * 3 + j], e = cell[(y1 + x1) * 3 + j]
        d[o + j] *= (a + (b - a) * fx) * (1 - fy) + (c + (e - c) * fx) * fy
      }
    }
  }
  g.putImageData(img, 0, 0)
}

/** Opacity at which the foliage material cuts leaves out, and its gain per mipmap level (see swayPatch). */
const LEAF_CUT = 0.42
const LEAF_GAIN = 0.3

/**
 * Mipmaps for cut-out leaves, one RGBA buffer per level of a square atlas made of 2 x 2 cells.
 * Plain averaging turns a feathery spray into a solid paddle a few metres away. Here each cell keeps the share of
 * leaf it has close up, at every size, and stays as ragged as that size allows.
 */
export function leafMips(base: Uint8Array, size: number, fill: readonly [number, number, number]): Uint8Array[] {
  const r = rng(143), levels = [base]
  // Averages are kept apart from the finished levels: sharpening must not feed the next one.
  let avg = new Float32Array(size * size * 4)
  for (let i = 0; i < avg.length; i += 4) {
    const a = base[i + 3] / 255
    for (let j = 0; j < 3; j++) avg[i + j] = base[i + j] * a
    avg[i + 3] = a
  }
  const half = size / 2, cover: number[] = []
  for (let c = 0; c < 4; c++) {
    let n = 0
    for (let y = 0; y < half; y++) for (let x = 0; x < half; x++) if (avg[((y + (c >> 1) * half) * size + x + (c & 1) * half) * 4 + 3] > LEAF_CUT) n++
    cover.push(n / (half * half))
  }
  for (let s = size / 2, lod = 1; s >= 1; s /= 2, lod++) {
    const next = new Float32Array(s * s * 4), out = new Uint8Array(s * s * 4), w = s * 2
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) for (let j = 0; j < 4; j++) {
      const i = (y * 2 * w + x * 2) * 4 + j
      next[(y * s + x) * 4 + j] = (avg[i] + avg[i + 4] + avg[i + w * 4] + avg[i + w * 4 + 4]) / 4
    }
    avg = next
    const cut = LEAF_CUT / (1 + LEAF_GAIN * lod), h = Math.max(1, s / 2)
    for (let c = 0; c < (s > 1 ? 4 : 1); c++) {
      const alpha = new Float32Array(h * h), x0 = (c & 1) * h, y0 = (c >> 1) * h
      for (let k = 0; k < alpha.length; k++) {
        const a = avg[((y0 + Math.floor(k / h)) * s + x0 + (k % h)) * 4 + 3]
        alpha[k] = a <= 0.02 || a >= 0.99 ? a : a + (r() - 0.5) * 0.6
      }
      const sorted = alpha.slice().sort(), edge = sorted[Math.min(sorted.length - 1, Math.floor((1 - cover[c]) * sorted.length))]
      for (let k = 0; k < alpha.length; k++) {
        const o = ((y0 + Math.floor(k / h)) * s + x0 + (k % h)) * 4, a = avg[o + 3]
        // The steep edge keeps leaves solid in the shadow pass, which has the cut but not the gain.
        // Light and shade between leaflets averages away too; put a little back.
        const tone = a >= 0.99 ? 1 : 1 + (r() - 0.5) * 0.3
        for (let j = 0; j < 3; j++) out[o + j] = Math.min(255, (avg[o + j] + fill[j] * Math.max(0, 0.25 - a)) / Math.max(a, 0.25) * tone)
        out[o + 3] = 255 * (a >= 0.99 ? 1 : Math.min(1, Math.max(0, cut + (alpha[k] - edge) * 4)))
      }
    }
    levels.push(out)
  }
  return levels
}

export interface Surface { map: Raster; normalMap?: Raster }

export function brick(): Surface {
  // 230 x 75 mm bricks with their joints: 12 by 36 to a tile of 2.88 x 3.06 m.
  const W = 1024, N = 512, nx = 12, ny = 36, bw = W / nx, bh = W / ny, tw = 2.88, th = 3.06
  const tones = brickTones(nx, ny, 11), dark = [92, 47, 42], mid = [134, 70, 58], pale = [158, 90, 73]
  // Hand-laid: courses are not quite half a brick apart and joints vary a little.
  const lay = (draw: (x: number, y: number, w: number, h: number, tone: number) => void) => {
    const r = rng(13)
    for (let y = 0; y < ny; y++) {
      const shift = (y % 2 ? 0.5 : 0) + (r() - 0.5) * 0.12
      for (let x = 0; x < nx; x++) {
        const l = 1.4 + r() * 1.1, t = 1.4 + r() * 0.8
        draw((x + shift) * bw + l, y * bh + t, bw - l - 1.4 - r() * 1.1, bh - t - 1.4 - r() * 0.8, tones[y * nx + x])
      }
    }
  }
  const map = tile(W, W, tw, th, (g) => {
    const r = rng(12)
    g.fillStyle = '#87736a'
    g.fillRect(0, 0, W, W)
    lay((x, y, w, h, tone) => {
      const to = tone < 0 ? dark : pale, k = Math.min(1, Math.abs(tone)) * 0.85, warm = 1 + (r() - 0.5) * 0.09
      const c = mid.map((v, i) => Math.round((v + (to[i] - v) * k) * (i === 0 ? 1 : warm)))
      g.fillStyle = `rgb(${c})`
      wrapRect(g, W, W, x, y, w, h)
      // Fire marks and a worn lower edge.
      g.fillStyle = `rgba(52,26,24,${0.05 + r() * 0.12})`
      wrapRect(g, W, W, x + r() * w * 0.6, y, w * (0.15 + r() * 0.25), h)
      g.fillStyle = 'rgba(40,20,18,.16)'
      wrapRect(g, W, W, x, y + h - 2, w, 2)
    })
    grain(g, W, W, 0.24)
    level(g, W, W, 6, 0.95)
  })
  const [c, g] = canvas(N, N)
  g.fillStyle = '#343434'
  g.fillRect(0, 0, N, N)
  lay((x, y, w, h, tone) => {
    g.fillStyle = shade('#b0b0b0', 1 + tone * 0.12)
    wrapRect(g, N, N, x / 2, y / 2, w / 2, h / 2)
  })
  grain(g, N, N, 0.25)
  return { map, normalMap: normalFrom(c, g, 0.9, tw, th) }
}

/** Tile size of the jali motif in metres: one large rosette per tile, a second at the tile centre. */
export const JALI_TILE = 0.9

/** Interlocking circles and eight-petal rosettes. Alpha is the screen, clear is the hole. */
export function jali(): Raster {
  const S = 512
  const [c, g] = canvas(S, S)
  const rings: [x: number, y: number, r: number][] = []
  for (const [cx, cy] of [[0, 0], [0.5, 0.5]] as const) {
    rings.push([cx, cy, 0.085], [cx, cy, 0.3535])
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * Math.PI) / 4
      rings.push([cx + Math.cos(a) * 0.19, cy + Math.sin(a) * 0.19, 0.115])
    }
  }
  for (const [cx, cy] of [[0.5, 0], [0, 0.5]] as const) rings.push([cx, cy, 0.075], [cx, cy, 0.17])
  const stroke = (width: number, color: string) => {
    g.lineWidth = width * S
    g.strokeStyle = color
    for (const [x, y, r] of rings) for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) {
      g.beginPath()
      g.arc((x + ox) * S, (y + oy) * S, r * S, 0, Math.PI * 2)
      g.stroke()
    }
  }
  stroke(0.029, '#c4bfb2')
  stroke(0.017, '#ffffff')
  return cutout(c, g, JALI_TILE, JALI_TILE, [196, 191, 178])
}

/** A texture point that is always solid screen, used for jali rims. In tiles, y up. */
export const JALI_SOLID: readonly [number, number] = [0.3535, 0]

export const stone = (): Surface => {
  const map = tile(512, 512, 1.8, 1.8, (g, w, h) => {
    const r = rng(21)
    for (let y = 0; y < 4; y++) for (let x = -1; x < 2; x++) {
      g.fillStyle = shade('#dacfba', 0.94 + r() * 0.1)
      g.fillRect(x * 256 + (y % 2 ? 128 : 0), y * 128, 256, 128)
    }
    blotches(g, w, h, ['#c9b998', '#efe7d8'], 40, 20, 90, 0.25, r)
    g.fillStyle = 'rgba(120,105,85,.55)'
    for (let y = 0; y < 4; y++) {
      g.fillRect(0, y * 128, w, 1.5)
      for (let x = 0; x < 2; x++) g.fillRect(x * 256 + (y % 2 ? 128 : 0), y * 128, 1.5, 128)
    }
    grain(g, w, h, 0.12)
  })
  return { map }
}

export const concrete = () => tile(512, 512, 3, 3, (g, w, h) => {
  const r = rng(31)
  g.fillStyle = '#dedcd7'
  g.fillRect(0, 0, w, h)
  blotches(g, w, h, ['#c6c3bd', '#f2f0ec', '#d0cdc7'], 70, 20, 120, 0.3, r)
  grain(g, w, h, 0.22)
  g.fillStyle = 'rgba(90,88,84,.18)'
  for (let i = 0; i < 90; i++) g.fillRect(r() * w, r() * h, 1.5, 1.5)
})

/** Near-white, very faint texture for paint; tint it. */
export const plaster = () => tile(256, 256, 1.6, 1.6, (g, w, h) => {
  const r = rng(41)
  g.fillStyle = '#fbfbfa'
  g.fillRect(0, 0, w, h)
  blotches(g, w, h, ['#efeeec', '#ffffff'], 24, 20, 90, 0.18, r)
  grain(g, w, h, 0.07)
})

/** Pinkish block paving; v runs along the road, a grey cross-band every 6 m. */
export function road(): Surface {
  const W = 512, H = 1024, px = W / 3, bw = 0.2 * px, bh = 0.1 * px
  const nx = 15, ny = 60
  const hC = canvas(W / 2, H / 2)
  hC[1].fillStyle = '#404040'
  hC[1].fillRect(0, 0, W / 2, H / 2)
  const map = tile(W, H, 3, 6, (g) => {
    const r = rng(51)
    g.fillStyle = '#93837a'
    g.fillRect(0, 0, W, H)
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const band = y >= 1 && y < 5
      g.fillStyle = band ? shade('#7d7a79', 0.92 + r() * 0.16) : shade(r() < 0.18 ? '#b39a8d' : '#c2a698', 0.93 + r() * 0.13)
      const ox = x * bw + (y % 2 ? bw / 2 : 0)
      wrapRect(g, W, H, ox + 0.9, (y * H) / ny + 0.9, bw - 1.8, H / ny - 1.8)
      hC[1].fillStyle = '#c0c0c0'
      wrapRect(hC[1], W / 2, H / 2, ox / 2 + 0.7, (y * H) / ny / 2 + 0.7, bw / 2 - 1.4, bh / 2 - 1.4)
    }
    grain(g, W, H, 0.22)
  })
  return { map, normalMap: normalFrom(hC[0], hC[1], 0.5, 3, 6) }
}

/** Pale approach paving with darker stripes that run along v (north-south on ground()). */
export const approach = () => tile(512, 512, 3, 3, (g, w, h) => {
  const r = rng(61), n = 20, s = w / n
  g.fillStyle = '#a19d98'
  g.fillRect(0, 0, w, h)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const col = x % 10 < 2 ? '#7f7e7f' : '#c8c4bf'
    g.fillStyle = shade(col, 0.95 + r() * 0.1)
    g.fillRect(x * s + 0.7, y * s + 0.7, s - 1.4, s - 1.4)
  }
  grain(g, w, h, 0.18)
})

/** Pale 0.6 m slabs with scattered dark granite rectangles, long side along v. */
export const court = () => tile(1024, 1024, 6, 6, (g, w, h) => {
  const r = rng(71), n = 10, s = w / n
  g.fillStyle = '#9ea2a3'
  g.fillRect(0, 0, w, h)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    g.fillStyle = shade('#cdcfcd', 0.95 + r() * 0.08)
    g.fillRect(x * s + 1, y * s + 1, s - 2, s - 2)
  }
  blotches(g, w, h, ['#b9bcba', '#e2e3e0'], 60, 30, 130, 0.2, r)
  for (const [x, y, len] of [[1, 0, 3], [3, 4, 2], [4, 8, 3], [6, 1, 3], [7, 6, 2], [9, 3, 2], [0, 6, 3], [5, 5, 1], [8, 9, 2]]) {
    g.fillStyle = shade('#565b63', 0.92 + r() * 0.16)
    wrapRect(g, w, h, x * s + 1, y * s + 1, s - 2, len * s - 2)
  }
  grain(g, w, h, 0.2)
})

/**
 * Dry winter turf: short olive and straw blades over dusty soil, thin in places. The tile itself is even at any scale
 * above half a metre; the large green and dry areas come from the material, in world space, so they never repeat.
 */
export const grass = () => tile(1024, 1024, 4, 4, (g, w, h) => {
  const r = rng(81)
  g.fillStyle = '#77714a'
  g.fillRect(0, 0, w, h)
  blotches(g, w, h, ['#675f3f', '#938462', '#6d7043'], 130, 14, 60, 0.45, r)
  grain(g, w, h, 0.3)
  // Worn spots on a jittered grid, so none crowd together. Fewer blades grow there.
  const n = 9, spots: [x: number, y: number, rx: number, ry: number, bare: number][] = []
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const s = 14 + r() * 32
    spots.push([((x + r()) * w) / n, ((y + r()) * h) / n, s, s * (0.6 + r() * 0.7), 0.25 + r() * 0.75])
  }
  const bare = new Float32Array(128 * 128)
  for (const [sx, sy, rx, ry, k] of spots) for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) {
    const cx = Math.floor(sx / 8) + i, cy = Math.floor(sy / 8) + j, d = Math.hypot((cx * 8 - sx) / rx, (cy * 8 - sy) / ry)
    const o = ((cy + 128) % 128) * 128 + ((cx + 128) % 128)
    bare[o] = Math.max(bare[o], k * Math.min(1, Math.max(0, 1.5 - d)))
  }
  // Painted back to front: dark blades first, so light ones lie on top and gaps stay dark.
  const green = ['#6b7245', '#7a8150', '#858a58', '#747b49'], straw = ['#9b9263', '#b0a474', '#a39a6b', '#c0b487', '#8f8559']
  const count = 24000
  g.lineCap = 'round'
  for (let i = 0; i < count; i++) {
    const x = r() * w, y = r() * h, a = r() * Math.PI * 2, thin = bare[(y >> 3) * 128 + (x >> 3)], pick = r()
    if (r() < thin * 0.92) continue
    const l = (5 + r() * 10) * (1 - thin * 0.4), bend = (r() - 0.5) * 6, cols = pick < 0.5 - thin * 0.35 ? green : straw
    g.strokeStyle = shade(cols[Math.floor(r() * cols.length)], 0.66 + 0.44 * (i / count))
    g.lineWidth = 1.1 + r() * 1.1
    const dx = Math.cos(a) * l, dy = Math.sin(a) * l
    for (const ox of [0, -w, w]) for (const oy of [0, -h, h]) {
      if (x + ox < -20 || x + ox > w + 20 || y + oy < -20 || y + oy > h + 20) continue
      g.beginPath()
      g.moveTo(x + ox, y + oy)
      g.quadraticCurveTo(x + ox + dx / 2 - (dy / l) * bend, y + oy + dy / 2 + (dx / l) * bend, x + ox + dx, y + oy + dy)
      g.stroke()
    }
  }
  level(g, w, h, 8, 0.85)
})

export const earth = () => tile(512, 512, 4, 4, (g, w, h) => {
  const r = rng(85)
  g.fillStyle = '#b7a184'
  g.fillRect(0, 0, w, h)
  blotches(g, w, h, ['#a08a6c', '#cbb898', '#94815f'], 80, 15, 110, 0.35, r)
  for (let i = 0; i < 500; i++) {
    g.fillStyle = shade('#a8967c', 0.7 + r() * 0.6)
    g.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2)
  }
  grain(g, w, h, 0.22)
})

export const asphalt = () => tile(512, 512, 3, 3, (g, w, h) => {
  const r = rng(87)
  g.fillStyle = '#5a5b5e'
  g.fillRect(0, 0, w, h)
  blotches(g, w, h, ['#4b4c50', '#6a6a6b'], 40, 30, 130, 0.35, r)
  grain(g, w, h, 0.38)
})

function speckled(g: Ctx, w: number, h: number, base: string, specks: string[], count: number, seed: number) {
  const r = rng(seed)
  g.fillStyle = base
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < count; i++) {
    g.fillStyle = specks[Math.floor(r() * specks.length)]
    g.globalAlpha = 0.35 + r() * 0.5
    const s = 1 + r() * 3
    wrapRect(g, w, h, r() * w, r() * h, s, s * (0.6 + r() * 0.7))
  }
  g.globalAlpha = 1
}

const joints = (g: Ctx, w: number, h: number, n: number, color: string, width = 1.5) => {
  g.fillStyle = color
  for (let i = 0; i < n; i++) {
    g.fillRect((i * w) / n, 0, width, h)
    g.fillRect(0, (i * h) / n, w, width)
  }
}

export const granite = () => tile(512, 512, 1.8, 1.8, (g, w, h) => {
  speckled(g, w, h, '#9b9d9c', ['#6f7273', '#c4c5c2', '#54585a', '#dcdcd8', '#8a8884'], 9000, 91)
  joints(g, w, h, 2, 'rgba(60,62,64,.6)')
})

/** Polished beige-brown stone, as in the reception: big slabs, fine grain, rust-coloured flecks. */
export const marble = () => tile(1024, 1024, 3.6, 3.6, (g, w, h) => {
  const r = rng(95), n = 3, s = w / n
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    g.save()
    g.beginPath()
    g.rect(x * s, y * s, s, s)
    g.clip()
    g.translate(x * s, y * s)
    g.fillStyle = shade('#cdbda6', 0.95 + r() * 0.08)
    g.fillRect(0, 0, s, s)
    // Clouds drawn out along one direction, different in every slab.
    g.save()
    g.translate(s / 2, s / 2)
    g.rotate(r() * Math.PI)
    g.scale(2.4, 1)
    g.translate(-s / 2, -s / 2)
    blotches(g, s, s, ['#b39c82', '#e3d8c6', '#bda68c', '#d9ccb8'], 46, 8, 60, 0.3, r)
    g.restore()
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${r() < 0.75 ? '122,96,74' : '236,226,210'},${0.1 + r() * 0.25})`
      const e = 0.6 + r() * 2
      g.fillRect(r() * s, r() * s, e * 2, e)
    }
    if (r() < 0.75) blotches(g, s, s, ['#8c4f34'], 1 + Math.floor(r() * 3), 8, 26, 0.45, r)
    g.restore()
  }
  grain(g, w, h, 0.14)
  joints(g, w, h, n, 'rgba(95,78,62,.4)', 1.5)
})

/** 0.6 m beige floor tile, as in hostel rooms. */
export const floorTile = () => tile(256, 256, 1.2, 1.2, (g, w, h) => {
  const r = rng(97)
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
    g.fillStyle = shade('#d6cebf', 0.97 + r() * 0.05)
    g.fillRect(x * 128, y * 128, 128, 128)
  }
  grain(g, w, h, 0.08)
  joints(g, w, h, 2, 'rgba(120,110,96,.7)', 1.5)
})

/** Grey herringbone plates. */
export const messFloor = () => tile(512, 512, 1.6, 1.6, (g, w, h) => {
  // A herringbone of 4:1 plates repeats every 8 units in x and y.
  const r = rng(101), u = w / 16
  g.fillStyle = '#54585f'
  g.fillRect(0, 0, w, h)
  for (let k = -2; k < 4; k++) for (let i = -8; i < 24; i++) {
    const x = i + k * 8, y = i
    g.fillStyle = shade('#949aa5', 0.94 + r() * 0.1)
    if (x > -5 && x < 17 && y > -5 && y < 17) g.fillRect(x * u + 1.5, y * u + 1.5, 4 * u - 3, u - 3)
    g.fillStyle = shade('#747a85', 0.94 + r() * 0.1)
    if (x > -5 && x < 17 && y > -5 && y < 17) g.fillRect(x * u + 1.5, (y + 1) * u + 1.5, u - 3, 4 * u - 3)
  }
  grain(g, w, h, 0.14)
})

/** Planks 0.15 m wide running along v. Neutral enough to tint. */
export const timber = () => tile(512, 512, 1.2, 2.4, (g, w, h) => {
  const r = rng(111), n = 8, s = w / n
  for (let i = 0; i < n; i++) {
    const cut = r() * h
    for (const part of [0, 1]) {
      g.save()
      g.beginPath()
      g.rect(i * s, part ? cut : 0, s, part ? h - cut : cut)
      g.clip()
      g.fillStyle = shade('#d3b183', 0.9 + r() * 0.16)
      g.fillRect(i * s, 0, s, h)
      for (let k = 0; k < 26; k++) {
        g.strokeStyle = `rgba(125,82,42,${0.06 + r() * 0.16})`
        g.lineWidth = 0.6 + r() * 1.6
        const x = i * s + r() * s, sway = (r() - 0.5) * 9
        g.beginPath()
        g.moveTo(x, 0)
        g.bezierCurveTo(x + sway, h * 0.3, x - sway, h * 0.7, x, h)
        g.stroke()
      }
      g.restore()
    }
    g.fillStyle = 'rgba(70,45,25,.55)'
    g.fillRect(i * s, 0, 1.2, h)
    g.fillRect(i * s, cut, s, 1.2)
  }
  grain(g, w, h, 0.1)
})

/** Grey carpet with scattered lime squares (0.5 m modules). */
export const carpet = () => tile(512, 512, 5, 5, (g, w, h) => {
  const r = rng(121), n = 10, s = w / n
  const lime = new Set(['1,1', '2,2', '3,2', '4,4', '5,4', '6,5', '8,1', '9,2', '1,6', '2,7', '7,7', '8,8', '4,9', '0,4', '6,0'])
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    g.fillStyle = shade(lime.has(`${x},${y}`) ? '#a9c23a' : '#8f9493', 0.96 + r() * 0.08)
    g.fillRect(x * s, y * s, s + 1, s + 1)
  }
  grain(g, w, h, 0.24)
})

/** Fine weave or acrylic grit: near white, for tinting. */
export const grit = (tileSize: number, amount: number) => () => tile(256, 256, tileSize, tileSize, (g, w, h) => {
  g.fillStyle = '#efefef'
  g.fillRect(0, 0, w, h)
  grain(g, w, h, amount)
})

export const hedge = () => tile(512, 512, 1.4, 1.4, (g, w, h) => {
  const r = rng(131)
  g.fillStyle = '#3d4a22'
  g.fillRect(0, 0, w, h)
  const cols = ['#5f7332', '#7f8a45', '#97a257', '#4f6429', '#b3b878', '#6e8138']
  for (let i = 0; i < 2600; i++) {
    const x = r() * w, y = r() * h, a = r() * Math.PI, l = 6 + r() * 7
    g.fillStyle = shade(cols[Math.floor(r() * cols.length)], 0.75 + (i / 2600) * 0.35)
    for (const ox of [0, -w, w]) for (const oy of [0, -h, h]) {
      if (x + ox < -l || x + ox > w + l || y + oy < -l || y + oy > h + l) continue
      g.beginPath()
      g.ellipse(x + ox, y + oy, l, l * 0.48, a, 0, Math.PI * 2)
      g.fill()
    }
  }
})

/**
 * One 1024 px atlas for every plant, so each species is a single draw call.
 * Cells (u0, v0, u1, v1; v up) are listed in FOLIAGE. In `broad` and `feather` a spray grows from the cell's
 * lower left corner towards its upper right one.
 */
export const FOLIAGE = {
  broad: [0.01, 0.51, 0.49, 0.99],
  feather: [0.51, 0.51, 0.99, 0.99],
  frond: [0.01, 0.01, 0.49, 0.49],
  leaves: [0.52, 0.02, 0.73, 0.48],
  bark: [0.77, 0.02, 0.98, 0.48],
} as const

export function foliage(): Raster {
  const S = 1024
  const [c, g] = canvas(S, S)
  const r = rng(141)
  const leaf = (x: number, y: number, a: number, l: number, w: number, col: string) => {
    g.fillStyle = col
    g.beginPath()
    g.ellipse(x, y, l, w, a, 0, Math.PI * 2)
    g.fill()
  }
  const greens = ['#6d8344', '#5b7038', '#839655', '#4c6030', '#788c4c', '#98a866']
  const pick = () => greens[Math.floor(r() * greens.length)]
  /** Draws inside one 512 px cell with the origin at its lower left corner and the spray's axis along +x. */
  const spray = (left: number, draw: () => void) => {
    g.save()
    g.beginPath()
    g.rect(left + 6, 6, 500, 500)
    g.clip()
    g.translate(left + 10, 502)
    g.rotate(-Math.PI / 4)
    g.lineCap = 'round'
    draw()
    g.restore()
  }
  const line = (x0: number, y0: number, x1: number, y1: number, w: number, col: string) => {
    g.strokeStyle = col
    g.lineWidth = w
    g.beginPath()
    g.moveTo(x0, y0)
    g.lineTo(x1, y1)
    g.stroke()
  }
  /** Where along the axis a leaf starts, which way it points and how long it may be to stay in the cell. */
  const place = (i: number, n: number, reach: number) => {
    const t = (i + r()) / n, side = i % 2 ? 1 : -1, x = 40 + t * 560, a = side * (1.25 - t * 0.95) + (r() - 0.5) * 0.5
    return { x, y: (r() - 0.5) * 24, a, len: reach * (0.75 + r() * 0.5), side }
  }
  /** Shortens a leaf that would run into the cell's edge, where it would end in a straight cut. */
  const fit = (x: number, y: number, a: number, len: number, margin: number) => {
    let l = len
    while (l > 12 && Math.abs(y + Math.sin(a) * l) + margin > Math.min(x + Math.cos(a) * l, 696 - x - Math.cos(a) * l)) l *= 0.92
    return l
  }
  // Pinnate leaves on a twig (top left): neem and every other broad-leaved plant.
  spray(0, () => {
    line(0, 0, 610, 0, 3, '#6d6440')
    const n = 88
    for (let i = 0; i < n; i++) {
      const off = i < 34 ? 80 + r() * 90 : 0, p = place((i * 23) % n, n, 108), k = 0.62 + (i / n) * 0.5, col = pick()
      const x0 = p.x + Math.cos(p.a) * off, y0 = p.y + Math.sin(p.a) * off
      p.len = fit(x0, y0, p.a, p.len + 14, 20) - 14
      if (p.len < 25) continue
      let a = p.a, x = x0, y = y0
      for (let q = 0; q < 8; q++) {
        const step = p.len / 8, nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step
        line(x, y, nx, ny, 1.6, shade('#7d7a44', k))
        const l = 26 * Math.sin(0.55 + (q / 8) * 2)
        for (const s of [-1, 1]) {
          const b = a + s * (1.05 - q * 0.05) + (r() - 0.5) * 0.25
          leaf(nx + (Math.cos(b) * l) / 2, ny + (Math.sin(b) * l) / 2, b, l / 2, 3.2, shade(col, k * (0.88 + r() * 0.24)))
        }
        x = nx
        y = ny
        a += p.side * 0.05
      }
      leaf(x + Math.cos(a) * 11, y + Math.sin(a) * 11, a, 12, 3.2, shade(col, k * 1.05))
    }
  })
  // Twice-divided ferny leaves (top right): gulmohar. Hair-thin combs of tiny leaflets with sky between them.
  spray(512, () => {
    line(0, 0, 470, 0, 4, '#76704a')
    const n = 19
    for (let i = 0; i < n; i++) {
      const p = place((i * 7) % n, n, 215), k = 0.66 + (i / n) * 0.46, col = pick()
      let a = p.a, x = p.x * 0.82, y = p.y * 0.5
      const len = fit(x, y, a, p.len, 34), steps = Math.round(len / 14.5), wide = Math.min(1, len / 150)
      if (len < 60) continue
      for (let q = 0; q < steps; q++) {
        const step = len / steps, t = q / steps, nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step
        line(x, y, nx, ny, 2.2 - t, shade('#8a8a4c', k))
        const l = 50 * wide * Math.sin(0.5 + t * 2.25)
        for (const s of [-1, 1]) {
          const b = a + s * (1.2 - t * 0.45), tone = shade(col, k * (0.9 + r() * 0.22))
          const cx = Math.cos(b), cy = Math.sin(b)
          line(nx, ny, nx + cx * l, ny + cy * l, 1.1, tone)
          g.lineWidth = 1.5
          g.beginPath()
          for (let d = 3; d < l; d += 3.4) for (const e of [-1, 1]) {
            const m = 4 * Math.min(1, (l - d) / 9 + 0.35), px = nx + cx * d, py = ny + cy * d
            g.moveTo(px, py)
            g.lineTo(px + (cx * 0.45 - cy * e) * m, py + (cy * 0.45 + cx * e) * m)
          }
          g.stroke()
        }
        x = nx
        y = ny
        a += p.side * 0.022
      }
    }
  })
  // Palm frond (bottom left): stem along u, base at the left edge.
  g.strokeStyle = '#8b9150'
  g.lineCap = 'round'
  g.lineWidth = 9
  g.beginPath()
  g.moveTo(14, 768)
  g.lineTo(492, 768)
  g.stroke()
  for (let k = 0; k < 36; k++) for (const side of [-1, 1]) {
    const t = k / 35, x = 40 + t * 440, l = 40 + 165 * Math.sin(Math.PI * (0.16 + t * 0.78))
    g.strokeStyle = shade(k % 3 ? '#6f8c3e' : '#8aa550', 0.8 + r() * 0.35)
    g.lineWidth = 5
    g.beginPath()
    g.moveTo(x, 768)
    g.quadraticCurveTo(x + l * 0.35, 768 + side * l * 0.55, x + l * 0.42, 768 + side * l)
    g.stroke()
  }
  // Opaque dense leaves (bottom right, left half) and bark (right half).
  g.save()
  g.beginPath()
  g.rect(512, 512, 256, 512)
  g.clip()
  g.fillStyle = '#3d5222'
  g.fillRect(512, 512, 256, 512)
  for (let i = 0; i < 700; i++) leaf(512 + r() * 256, 512 + r() * 512, r() * 3.14, 11 + r() * 8, 5 + r() * 3, shade(pick(), 0.55 + (i / 700) * 0.45))
  g.restore()
  g.fillStyle = '#8a7760'
  g.fillRect(768, 512, 256, 512)
  for (let i = 0; i < 1100; i++) {
    g.fillStyle = shade('#7a6750', 0.68 + r() * 0.55)
    leaf(768 + r() * 256, 512 + r() * 512, Math.PI / 2 + (r() - 0.5) * 0.25, 8 + r() * 26, 0.8 + r() * 1.8, g.fillStyle)
  }
  const fill = [88, 112, 50] as const, t = cutout(c, g, 1, 1, [...fill])
  return { ...t, clamp: true, mips: leafMips(t.data as Uint8Array, S, fill) }
}

/** Five shelf rows of book spines, 1.8 m by 5 x 0.3 m. Map with bookRow(). */
export const books = () => tile(1024, 512, 1, 1, (g, w, h) => {
  const r = rng(151), rows = 5, rh = h / rows
  const cols = ['#8e2f2f', '#2f4d73', '#d8cfbd', '#3f6b4c', '#c9a24b', '#51405f', '#e8e4da', '#1f2a3a', '#b5532f', '#6f8fa3', '#a83a55', '#efece4']
  g.fillStyle = '#17181a'
  g.fillRect(0, 0, w, h)
  for (let y = 0; y < rows; y++) {
    let x = 2
    while (x < w - 10) {
      if (r() < 0.035) { x += 14 + r() * 40; continue }
      const bw = 7 + r() * 15, bh = rh * (0.68 + r() * 0.26), col = cols[Math.floor(r() * cols.length)], top = (y + 1) * rh - bh
      g.fillStyle = shade(col, 0.8 + r() * 0.3)
      g.fillRect(x, top, bw - 1, bh)
      g.fillStyle = 'rgba(255,255,255,.55)'
      if (r() < 0.6) g.fillRect(x + 1.5, top + bh * (0.15 + r() * 0.2), bw - 4, bh * (0.05 + r() * 0.12))
      g.fillStyle = 'rgba(0,0,0,.3)'
      g.fillRect(x + bw - 2, top, 1, bh)
      x += bw
    }
  }
})

/** One photovoltaic panel, 6 x 10 cells. */
export const solar = () => tile(256, 512, 1, 1, (g, w, h) => {
  g.fillStyle = '#c3c9cf'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#16233f'
  g.fillRect(6, 6, w - 12, h - 12)
  const cw = (w - 16) / 6, ch = (h - 16) / 10
  for (let y = 0; y < 10; y++) for (let x = 0; x < 6; x++) {
    const px = 8 + x * cw, py = 8 + y * ch
    const gr = g.createLinearGradient(px, py, px + cw, py + ch)
    gr.addColorStop(0, '#22407a')
    gr.addColorStop(1, '#182c58')
    g.fillStyle = gr
    g.fillRect(px + 1, py + 1, cw - 2, ch - 2)
    g.fillStyle = 'rgba(190,205,225,.35)'
    g.fillRect(px + cw / 3, py, 1, ch)
    g.fillRect(px + (cw * 2) / 3, py, 1, ch)
  }
})

/** National flag, 3:2, with the 24-spoke navy chakra. */
export function flag(): Raster {
  const t = tile(768, 512, 1, 1, (g, w, h) => {
    g.fillStyle = '#ff9933'
    g.fillRect(0, 0, w, h / 3)
    g.fillStyle = '#ffffff'
    g.fillRect(0, h / 3, w, h / 3)
    g.fillStyle = '#138808'
    g.fillRect(0, (h * 2) / 3, w, h / 3)
    const R = h * 0.1525, cx = w / 2, cy = h / 2
    g.strokeStyle = g.fillStyle = '#000080'
    g.lineWidth = R * 0.12
    g.beginPath()
    g.arc(cx, cy, R * 0.94, 0, Math.PI * 2)
    g.stroke()
    g.beginPath()
    g.arc(cx, cy, R * 0.2, 0, Math.PI * 2)
    g.fill()
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12
      const p = (rad: number, da: number) => [cx + Math.cos(a + da) * rad * R, cy + Math.sin(a + da) * rad * R] as const
      g.beginPath()
      g.moveTo(...p(0.18, 0))
      g.lineTo(...p(0.5, 0.045))
      g.lineTo(...p(0.9, 0))
      g.lineTo(...p(0.5, -0.045))
      g.fill()
      const b = a + Math.PI / 24
      g.beginPath()
      g.arc(cx + Math.cos(b) * R * 0.87, cy + Math.sin(b) * R * 0.87, R * 0.035, 0, Math.PI * 2)
      g.fill()
    }
  })
  return { ...t, clamp: true }
}

/** Everything a kit material can wear, by name. */
export const DRAW = {
  brick, jali, stone, concrete, plaster, road, approach, court, grass, earth, asphalt, granite, marble, floorTile, messFloor, timber, carpet,
  weave: grit(0.5, 0.5), acrylic: grit(0.9, 0.32), hedge, foliage, books, solar, flag,
} satisfies Record<string, () => Raster | Surface>
export type SurfaceName = keyof typeof DRAW
export function drawSurface(name: SurfaceName): Surface {
  const s = DRAW[name]()
  return 'map' in s ? s : { map: s }
}

export { canvas as makeCanvas }

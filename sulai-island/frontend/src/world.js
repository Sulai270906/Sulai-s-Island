// Shared, non-React simulation state read every frame inside useFrame.
// t: time of day, 0 = sunrise, 0.22 = warm mid-morning (default hero angle),
// 0.30 = midday, 0.5 = golden sunset, 0.75 = moonlit night.
export const world = {
  t: 0.22,
  target: 0.22,
  night: 0,
  golden: 0,
  sunDir: [-0.72, 0.52, -0.32],
  quality: 'high', // 'high' | 'balanced' | 'low'
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

export const smooth = (a, b, v) => {
  const x = clamp((v - a) / (b - a), 0, 1)
  return x * x * (3 - 2 * x)
}

export const lerp = (a, b, t) => a + (b - a) * t

export function seeded(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

// Fast deterministic 2D value noise & FBM for terrain, textures, and clouds
function hash2(ix, iy) {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123
  return n - Math.floor(n)
}

export function noise2D(x, y) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash2(ix, iy)
  const b = hash2(ix + 1, iy)
  const c = hash2(ix, iy + 1)
  const d = hash2(ix + 1, iy + 1)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

export function fbm2D(x, y, octaves = 5) {
  let sum = 0
  let amp = 0.5
  let freq = 1
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    sum += noise2D(x * freq, y * freq) * amp
    norm += amp
    freq *= 2.03
    amp *= 0.5
  }
  return sum / norm
}

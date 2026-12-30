import * as THREE from 'three'
import { fbm2D, noise2D, seeded, clamp } from '../world'

const cache = new Map()

function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

// Converts a grayscale height canvas into a tangent-space normal map CanvasTexture
function heightToNormal(heightData, size, strength = 2.0, repeat = 1) {
  const c = makeCanvas(size, size)
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(size, size)
  const d = img.data
  const at = (x, y) => {
    const wx = ((x % size) + size) % size
    const wy = ((y % size) + size) % size
    return heightData[wy * size + wx]
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength
      const nx = -dx
      const ny = -dy
      const nz = 1.0
      const inv = 1.0 / Math.hypot(nx, ny, nz)
      const i = (y * size + x) * 4
      d[i] = Math.round((nx * inv * 0.5 + 0.5) * 255)
      d[i + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255)
      d[i + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255)
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeat, repeat)
  tex.anisotropy = 4
  return tex
}

function makeTex(canvas, isColor = true, repeat = 1, anisotropy = 4) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeat, repeat)
  tex.anisotropy = anisotropy
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function once(key, fn) {
  if (!cache.has(key)) cache.set(key, fn())
  return cache.get(key)
}

/* ---------- 1. Fine White Stucco Plaster (Luxury Villa Walls) ---------- */
export function getStuccoPBR(repeat = 2) {
  return once(`stucco_${repeat}`, () => {
    const size = 256
    const c = makeCanvas(size, size)
    const rc = makeCanvas(size, size)
    const ctx = c.getContext('2d')
    const rctx = rc.getContext('2d')
    const img = ctx.createImageData(size, size)
    const rimg = rctx.createImageData(size, size)
    const h = new Float32Array(size * size)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size
        const v = y / size
        const n = fbm2D(u * 14 + 3.1, v * 14 + 7.2, 4)
        const grain = noise2D(u * 90, v * 90)
        const val = n * 0.65 + grain * 0.35
        h[y * size + x] = val
        const i = (y * size + x) * 4
        const lum = Math.round(232 + (val - 0.5) * 18)
        img.data[i] = clamp(lum + 3, 0, 255)
        img.data[i + 1] = clamp(lum + 1, 0, 255)
        img.data[i + 2] = clamp(lum - 4, 0, 255)
        img.data[i + 3] = 255
        const rough = Math.round(clamp(198 + (val - 0.5) * 45, 160, 240))
        rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = rough
        rimg.data[i + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    rctx.putImageData(rimg, 0, 0)
    return {
      map: makeTex(c, true, repeat),
      normalMap: heightToNormal(h, size, 1.8, repeat),
      roughnessMap: makeTex(rc, false, repeat),
    }
  })
}

/* ---------- 2. Dark Oiled Teak Wood Planks (Dock, Deck, Accents) ---------- */
export function getTeakPBR(variant = 'dark', repeatX = 1, repeatY = 1) {
  return once(`teak_${variant}_${repeatX}_${repeatY}`, () => {
    const size = 512
    const c = makeCanvas(size, size)
    const rc = makeCanvas(size, size)
    const ctx = c.getContext('2d')
    const rctx = rc.getContext('2d')
    const img = ctx.createImageData(size, size)
    const rimg = rctx.createImageData(size, size)
    const h = new Float32Array(size * size)
    const planks = 8
    const r = seeded(variant === 'weathered' ? 42 : variant === 'deck' ? 99 : 19)
    const plankShift = Array.from({ length: planks }, () => (r() - 0.5) * 26)
    const plankSeed = Array.from({ length: planks }, () => r() * 50)

    const base =
      variant === 'weathered'
        ? [132, 102, 74]
        : variant === 'deck'
          ? [144, 96, 56]
          : [96, 58, 34]

    for (let y = 0; y < size; y++) {
      const py = (y / size) * planks
      const idx = Math.floor(py) % planks
      const fy = py - Math.floor(py)
      const seam = fy < 0.045 || fy > 0.955 ? 0 : 1
      const bevel = Math.min(fy, 1 - fy)
      const seamDepth = clamp(bevel / 0.06, 0, 1)

      for (let x = 0; x < size; x++) {
        const u = x / size
        const v = y / size
        const warp = fbm2D(u * 3 + plankSeed[idx], v * 20, 3) * 0.25
        const grain = Math.sin((fy * 14 + warp * 12 + plankSeed[idx]) * Math.PI) * 0.5 + 0.5
        const fine = fbm2D(u * 12 + plankSeed[idx], v * 100, 3)
        const knot = Math.pow(Math.max(0, 1 - Math.hypot((u - 0.35 - (idx % 3) * 0.22) * 5, (fy - 0.5) * 4)), 3)
        const shade = (0.72 + grain * 0.24 + fine * 0.16 - knot * 0.32) * (0.42 + seamDepth * 0.58)
        const hv = (grain * 0.4 + fine * 0.35) * seamDepth
        h[y * size + x] = hv

        const i = (y * size + x) * 4
        const ps = plankShift[idx]
        img.data[i] = clamp(Math.round((base[0] + ps) * shade), 0, 255)
        img.data[i + 1] = clamp(Math.round((base[1] + ps * 0.7) * shade), 0, 255)
        img.data[i + 2] = clamp(Math.round((base[2] + ps * 0.5) * shade), 0, 255)
        img.data[i + 3] = 255

        const rv = variant === 'weathered' ? 215 : 148
        const rr = clamp(Math.round(rv + (0.5 - grain) * 38 + (1 - seam) * 40), 70, 250)
        rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = rr
        rimg.data[i + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    rctx.putImageData(rimg, 0, 0)
    const map = makeTex(c, true, 1)
    map.repeat.set(repeatX, repeatY)
    const normalMap = heightToNormal(h, size, 3.2, 1)
    normalMap.repeat.set(repeatX, repeatY)
    const roughnessMap = makeTex(rc, false, 1)
    roughnessMap.repeat.set(repeatX, repeatY)
    return { map, normalMap, roughnessMap }
  })
}

/* ---------- 3. Flat Terra-Cotta Roof Tile / Plaster Texture ---------- */
export function getTerracottaPBR(repeat = 2) {
  return once(`terracotta_${repeat}`, () => {
    const size = 256
    const c = makeCanvas(size, size)
    const ctx = c.getContext('2d')
    const img = ctx.createImageData(size, size)
    const h = new Float32Array(size * size)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size
        const v = y / size
        const gx = (u * 6) % 1
        const gy = (v * 6) % 1
        const seam = gx < 0.035 || gy < 0.035 ? 0.65 : 1.0
        const n = fbm2D(u * 10 + 1.7, v * 10 + 4.3, 4)
        const speckle = noise2D(u * 60, v * 60)
        h[y * size + x] = (n * 0.6 + speckle * 0.4) * seam
        const i = (y * size + x) * 4
        const k = (0.82 + n * 0.28 + speckle * 0.08) * seam
        img.data[i] = clamp(Math.round(186 * k), 0, 255)
        img.data[i + 1] = clamp(Math.round(108 * k), 0, 255)
        img.data[i + 2] = clamp(Math.round(78 * k), 0, 255)
        img.data[i + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    return {
      map: makeTex(c, true, repeat),
      normalMap: heightToNormal(h, size, 2.5, repeat),
    }
  })
}

/* ---------- 4. Coastal Limestone / Granite Boulder PBR ---------- */
export function getRockPBR(repeat = 2) {
  return once(`rock_${repeat}`, () => {
    const size = 256
    const c = makeCanvas(size, size)
    const rc = makeCanvas(size, size)
    const ctx = c.getContext('2d')
    const rctx = rc.getContext('2d')
    const img = ctx.createImageData(size, size)
    const rimg = rctx.createImageData(size, size)
    const h = new Float32Array(size * size)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size
        const v = y / size
        const strata = fbm2D(u * 5 + 1.2, v * 12 + 2.4, 5)
        const crack = Math.abs(fbm2D(u * 9 + 7.1, v * 9 + 3.2, 4) - 0.5)
        const crevice = clamp(crack * 7, 0.35, 1)
        const micro = noise2D(u * 55, v * 55)
        const val = (strata * 0.65 + micro * 0.35) * crevice
        h[y * size + x] = val
        const i = (y * size + x) * 4
        const base = 112 + val * 68
        img.data[i] = clamp(Math.round(base * 1.03), 0, 255)
        img.data[i + 1] = clamp(Math.round(base * 1.0), 0, 255)
        img.data[i + 2] = clamp(Math.round(base * 0.94), 0, 255)
        img.data[i + 3] = 255
        const rv = clamp(Math.round(205 + (1 - val) * 45), 160, 250)
        rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = rv
        rimg.data[i + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    rctx.putImageData(rimg, 0, 0)
    return {
      map: makeTex(c, true, repeat),
      normalMap: heightToNormal(h, size, 4.5, repeat),
      roughnessMap: makeTex(rc, false, repeat),
    }
  })
}

/* ---------- 5. Palm Bark Rings PBR ---------- */
export function getPalmBarkPBR() {
  return once('palm_bark', () => {
    const size = 256
    const c = makeCanvas(size, size)
    const ctx = c.getContext('2d')
    const img = ctx.createImageData(size, size)
    const h = new Float32Array(size * size)
    for (let y = 0; y < size; y++) {
      const ring = Math.sin((y / size) * Math.PI * 2 * 18) * 0.5 + 0.5
      for (let x = 0; x < size; x++) {
        const u = x / size
        const v = y / size
        const f = fbm2D(u * 14, v * 48, 3)
        const val = ring * 0.58 + f * 0.42
        h[y * size + x] = val
        const i = (y * size + x) * 4
        const s = 0.62 + val * 0.48
        img.data[i] = clamp(Math.round(118 * s), 0, 255)
        img.data[i + 1] = clamp(Math.round(98 * s), 0, 255)
        img.data[i + 2] = clamp(Math.round(74 * s), 0, 255)
        img.data[i + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    return {
      map: makeTex(c, true, 1),
      normalMap: heightToNormal(h, size, 3.6, 1),
    }
  })
}

/* ---------- 6. High-Res Alpha-Cutout Pinnate Palm Frond ---------- */
export function getPalmFrondTexture() {
  return once('palm_frond', () => {
    const w = 256
    const h = 512
    const c = makeCanvas(w, h)
    const ctx = c.getContext('2d')
    ctx.clearRect(0, 0, w, h)

    // Central woody rachis spine (from bottom y=h to tip y=0)
    const gradSpine = ctx.createLinearGradient(0, h, 0, 0)
    gradSpine.addColorStop(0, '#5a6e28')
    gradSpine.addColorStop(0.6, '#6f8e2e')
    gradSpine.addColorStop(1, '#84a534')
    ctx.strokeStyle = gradSpine
    ctx.lineWidth = 7
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(w / 2, h)
    ctx.lineTo(w / 2, 16)
    ctx.stroke()

    const r = seeded(77)
    const pairs = 28
    for (let i = 0; i < pairs; i++) {
      const t = i / (pairs - 1) // 0 at base, 1 at tip
      const py = h - 22 - t * (h - 46)
      const env = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.96)
      const len = (24 + env * 94) * (0.9 + r() * 0.18)
      const lw = 5.5 + env * 4.5
      const tilt = 0.25 + t * 0.58

      for (const side of [-1, 1]) {
        const ang = (Math.PI * 0.5 - tilt) + (r() - 0.5) * 0.12
        const ex = w / 2 + side * Math.sin(ang) * len
        const ey = py - Math.cos(ang) * len * (0.72 + t * 0.55)
        const cpx = w / 2 + side * Math.sin(ang) * len * 0.55
        const cpy = py - Math.cos(ang) * len * 0.25

        const g = ctx.createLinearGradient(w / 2, py, ex, ey)
        const hueShift = r() * 14 - 7
        g.addColorStop(0, `rgb(${Math.round(52 + hueShift)}, ${Math.round(108 + hueShift)}, 34)`)
        g.addColorStop(0.55, `rgb(${Math.round(78 + hueShift)}, ${Math.round(142 + hueShift)}, 44)`)
        g.addColorStop(1, `rgb(${Math.round(112 + hueShift)}, ${Math.round(168 + hueShift)}, 52)`)

        ctx.fillStyle = g
        ctx.beginPath()
        ctx.moveTo(w / 2, py + lw * 0.35)
        ctx.quadraticCurveTo(cpx, cpy + lw * 0.85, ex, ey)
        ctx.quadraticCurveTo(cpx, cpy - lw * 0.55, w / 2, py - lw * 0.35)
        ctx.closePath()
        ctx.fill()

        // crisp central leaflet rib highlight
        ctx.strokeStyle = 'rgba(165, 208, 86, 0.45)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(w / 2, py)
        ctx.quadraticCurveTo(cpx, cpy + 0.5, ex, ey)
        ctx.stroke()
      }
    }

    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  })
}

/* ---------- 7. High-Res Alpha-Cutout Broadleaf Rainforest Canopy Spray ---------- */
export function getBroadleafClusterTexture() {
  return once('broadleaf_cluster', () => {
    const size = 512
    const c = makeCanvas(size, size)
    const ctx = c.getContext('2d')
    ctx.clearRect(0, 0, size, size)

    const r = seeded(313)
    const cx = size / 2
    const cy = size / 2

    // Paint 145 layered individual glossy oval/pointed tropical leaves
    const drawLeaf = (x, y, ang, len, wid, shade) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(ang)
      const g = ctx.createLinearGradient(0, 0, len, 0)
      const r0 = Math.round(28 + shade * 48)
      const g0 = Math.round(68 + shade * 92)
      const b0 = Math.round(32 + shade * 30)
      g.addColorStop(0, `rgb(${r0}, ${g0}, ${b0})`)
      g.addColorStop(0.65, `rgb(${clamp(r0 + 22, 0, 255)}, ${clamp(g0 + 34, 0, 255)}, ${clamp(b0 + 14, 0, 255)})`)
      g.addColorStop(1, `rgb(${clamp(r0 + 40, 0, 255)}, ${clamp(g0 + 48, 0, 255)}, ${clamp(b0 + 20, 0, 255)})`)

      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(len * 0.25, wid, len * 0.72, wid * 0.85, len, 0)
      ctx.bezierCurveTo(len * 0.72, -wid * 0.85, len * 0.25, -wid, 0, 0)
      ctx.closePath()
      ctx.fill()

      // Midrib vein
      ctx.strokeStyle = `rgba(${clamp(r0 + 60, 0, 255)}, ${clamp(g0 + 75, 0, 255)}, ${clamp(b0 + 35, 0, 255)}, 0.4)`
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(2, 0)
      ctx.lineTo(len * 0.9, 0)
      ctx.stroke()
      ctx.restore()
    }

    // Inner darker shadow leaves first
    for (let i = 0; i < 65; i++) {
      const a = r() * Math.PI * 2
      const dist = r() * 145
      const x = cx + Math.cos(a) * dist
      const y = cy + Math.sin(a) * dist
      drawLeaf(x, y, a + (r() - 0.5) * 1.1, 44 + r() * 34, 15 + r() * 12, r() * 0.35)
    }
    // Subtle dark woody twigs connecting cluster
    ctx.strokeStyle = 'rgba(54, 42, 28, 0.75)'
    ctx.lineWidth = 5
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + r() * 0.4
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + Math.cos(a) * 110, cy + Math.sin(a) * 110)
      ctx.stroke()
    }
    // Outer bright sunlit leaves
    for (let i = 0; i < 95; i++) {
      const a = r() * Math.PI * 2
      const dist = 25 + r() * 165
      const x = cx + Math.cos(a) * dist
      const y = cy + Math.sin(a) * dist
      const shade = 0.35 + (dist / 190) * 0.55 + (r() - 0.5) * 0.2
      drawLeaf(x, y, a + (r() - 0.5) * 0.9, 40 + r() * 38, 13 + r() * 13, clamp(shade, 0.15, 1))
    }

    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  })
}

/* ---------- 8. Micro-Detail Sand / Terrain Normal Map ---------- */
export function getSandNormalMap(repeat = 28) {
  return once(`sand_normal_${repeat}`, () => {
    const size = 256
    const h = new Float32Array(size * size)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size
        const v = y / size
        const ripple = Math.sin((u * 8 + fbm2D(u * 4, v * 4, 3) * 0.6) * Math.PI * 2) * 0.28
        const grain = noise2D(u * 80, v * 80) * 0.45 + fbm2D(u * 18, v * 18, 3) * 0.27
        h[y * size + x] = ripple + grain
      }
    }
    return heightToNormal(h, size, 2.2, repeat)
  })
}

/* ---------- 9. Architectural Interior Curtain Wall (Office / Villa Night Glow) ---------- */
export function getOfficeFacadeTextures() {
  return once('office_facade', () => {
    const w = 512
    const h = 512
    const c = makeCanvas(w, h)
    const e = makeCanvas(w, h)
    const ctx = c.getContext('2d')
    const ectx = e.getContext('2d')

    ctx.fillStyle = '#25394c'
    ctx.fillRect(0, 0, w, h)
    ectx.fillStyle = '#000000'
    ectx.fillRect(0, 0, w, h)

    const r = seeded(27)
    const floors = 3
    const bays = 6
    const fh = h / floors
    const bw = w / bays

    for (let f = 0; f < floors; f++) {
      // Concrete/limestone slab edge
      ctx.fillStyle = '#dfe3e2'
      ctx.fillRect(0, f * fh, w, 18)

      for (let b = 0; b < bays; b++) {
        const x = b * bw + 6
        const y = f * fh + 22
        const ww = bw - 12
        const wh = fh - 28

        // Reflective blue-green glass gradient
        const g = ctx.createLinearGradient(x, y, x, y + wh)
        g.addColorStop(0, '#5a8fa8')
        g.addColorStop(0.55, '#335d73')
        g.addColorStop(1, '#1d3948')
        ctx.fillStyle = g
        ctx.fillRect(x, y, ww, wh)

        // Subtle interior ceiling band & desk silhouette
        const lit = r() > 0.28
        if (lit) {
          const eg = ectx.createLinearGradient(x, y, x, y + wh)
          eg.addColorStop(0, 'rgba(255, 226, 178, 0.95)')
          eg.addColorStop(0.5, 'rgba(255, 198, 128, 0.55)')
          eg.addColorStop(1, 'rgba(180, 125, 70, 0.2)')
          ectx.fillStyle = eg
          ectx.fillRect(x + 2, y + 2, ww - 4, wh - 4)

          // Dark ceiling mullions & interior partitions
          ectx.fillStyle = '#000000'
          ectx.fillRect(x, y + wh * 0.62, ww, wh * 0.14)
        }

        // Aluminum mullion
        ctx.strokeStyle = '#1b242c'
        ctx.lineWidth = 4
        ctx.strokeRect(x, y, ww, wh)
      }
    }

    const map = makeTex(c, true, 1)
    const emissiveMap = makeTex(e, true, 1)
    return { map, emissiveMap }
  })
}

/* ---------- 10. Soft Volumetric Cloud Puff Sprite Texture ---------- */
export function getCloudPuffTexture() {
  return once('cloud_puff', () => {
    const size = 256
    const c = makeCanvas(size, size)
    const ctx = c.getContext('2d')
    const img = ctx.createImageData(size, size)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x / size) * 2 - 1
        const ny = (y / size) * 2 - 1
        const dist = Math.hypot(nx, ny * 1.15)
        const n = fbm2D((nx + 1.5) * 2.8, (ny + 1.5) * 2.8, 5)
        const radial = clamp(1 - dist * 1.05, 0, 1)
        const alpha = clamp((radial * 0.85 + (n - 0.38) * 0.72) * radial * 1.85, 0, 1)
        // Bright sunlit top-left, soft cool blue-grey underside
        const light = clamp(0.62 - ny * 0.36 - nx * 0.16 + (n - 0.5) * 0.28, 0.38, 1.0)
        const i = (y * size + x) * 4
        img.data[i] = clamp(Math.round(255 * light + (1 - light) * 185), 0, 255)
        img.data[i + 1] = clamp(Math.round(252 * light + (1 - light) * 204), 0, 255)
        img.data[i + 2] = clamp(Math.round(246 * light + (1 - light) * 228), 0, 255)
        img.data[i + 3] = Math.round(alpha * 255)
      }
    }
    ctx.putImageData(img, 0, 0)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  })
}

/* ---------- 11. Mosaic Pool Tile Texture (Infinity Pool) ---------- */
export function getPoolTileTexture() {
  return once('pool_tile', () => {
    const size = 128
    const c = makeCanvas(size, size)
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#2faec0'
    ctx.fillRect(0, 0, size, size)
    const r = seeded(55)
    const tiles = 8
    const s = size / tiles
    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        const v = Math.floor(r() * 30 - 15)
        ctx.fillStyle = `rgb(${clamp(42 + v, 0, 255)}, ${clamp(168 + v, 0, 255)}, ${clamp(192 + v, 0, 255)})`
        ctx.fillRect(x * s + 1, y * s + 1, s - 2, s - 2)
      }
    }
    return makeTex(c, true, 3)
  })
}

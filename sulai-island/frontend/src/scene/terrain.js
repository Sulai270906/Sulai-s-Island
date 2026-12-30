import * as THREE from 'three'
import { clamp, fbm2D, smooth, lerp } from '../world'

// Shared world dimensions for exact terrain <-> ocean heightmap parity
export const TERRAIN_SIZE = 220
export const TERRAIN_HALF = TERRAIN_SIZE / 2
export const HEIGHTMAP_RES = 256

// Landmark architectural placements & flat pad radii
export const LANDMARKS = {
  villa: { x: 11.5, z: 9.2, r: 5.2, fade: 3.4, targetH: 4.3 },      // About Me — Luxury Bluff Villa
  skills: { x: -0.5, z: -2.0, r: 4.4, fade: 4.0, targetH: 10.6 },   // Skills — Ridge Tech Observatory
  travel: { x: -16.8, z: 7.4, r: 4.0, fade: 3.2, targetH: 2.1 },    // Projects[0] — Lagoon Aviation Pavilion
  employee: { x: -11.5, z: -10.8, r: 3.8, fade: 3.4, targetH: 5.4 },// Projects[1] — Executive Atrium
  nutrilink: { x: 13.8, z: -8.6, r: 3.8, fade: 3.2, targetH: 4.1 }, // Projects[2] — Botanical Conservatory
  dockShore: { x: 1.8, z: 11.8 },                                   // Contact — Wooden Dock anchored firmly in beach sand
  dockEnd: { x: 1.8, z: 25.2 },
  yacht: { x: 6.2, z: 21.4 },
  seaplane: { x: -21.8, z: 13.6 },
  islet: { x: 37.8, z: 2.2, r: 5.5 },                               // Journey — Connected East Islet
  bridgeStart: { x: 22.8, z: 2.3 },
  bridgeEnd: { x: 32.0, z: 2.2 },
}

// Compute raw organic island terrain height BEFORE building pad flattening
function rawIslandHeight(x, z) {
  // Subtle organic coastline warp using FBM
  const warpX = (fbm2D(x * 0.032 + 4.1, z * 0.032 + 1.9, 4) - 0.5) * 9.5
  const warpZ = (fbm2D(x * 0.032 + 9.2, z * 0.032 + 6.4, 4) - 0.5) * 8.5
  const wx = x + warpX
  const wz = z + warpZ

  // Main elliptical island body (wider E-W, softly curved)
  const dMain = Math.hypot(wx / 25.5, (wz + 1.5) / 18.8)

  // Carve a graceful crescent lagoon bay on the south-central coast
  const bayDist = Math.hypot((x - 1.5) / 14.0, (z - 19.5) / 10.5)
  const bayCarve = smooth(1.15, 0.25, bayDist) * 0.42

  // Gently sweeping south-east villa bluff promontory
  const bluffDist = Math.hypot((x - 13.0) / 11.5, (z - 9.0) / 8.5)
  const bluffLift = smooth(1.2, 0.15, bluffDist) * 0.34

  // Gentle western cove headland
  const westDist = Math.hypot((x + 17.5) / 10.0, (z - 7.0) / 8.0)
  const westLift = smooth(1.1, 0.2, westDist) * 0.22

  // Combined main island mask (0 = deep water, > 0.48 = above sea level)
  let mainMask = 1.0 - dMain - bayCarve + bluffLift + westLift

  // East coral islet (Journey: Internship & Certifications)
  const dIslet = Math.hypot((wx - 37.5) / 9.2, (wz - 2.2) / 7.8)
  const isletMask = 1.0 - dIslet

  // Shallow coral reef shelf extending generously around both islands for luminous turquoise shallows
  const reefNoise = fbm2D(x * 0.05 + 15.3, z * 0.05 + 8.7, 4)
  const reefMain = Math.hypot((wx - 0.5) / 46.0, (wz - 5.5) / 36.0)
  const reefIslet = Math.hypot((wx - 37.8) / 18.0, (wz - 2.2) / 15.0)
  const shelf = Math.max(smooth(1.18, 0.36, reefMain), smooth(1.12, 0.32, reefIslet))

  // Combined terrain elevation
  let h = -13.5 + shelf * 10.6 + (reefNoise - 0.5) * 1.25

  // Underwater coral sand ripples & bommies in lagoon
  const lagBommie = fbm2D(x * 0.12 + 2.5, z * 0.12 + 7.1, 3)
  if (shelf > 0.25 && mainMask < 0.16 && isletMask < 0.16) {
    h += smooth(0.58, 0.80, lagBommie) * 1.15
  }

  // Smooth beach slope rising gently out of the shallow lagoon
  if (mainMask > -0.3) {
    const t = smooth(-0.28, 0.22, mainMask)
    const hillNoise = fbm2D(x * 0.065 + 2.1, z * 0.065 + 4.8, 5)
    const peak = smooth(0.20, 0.92, mainMask)
    const beachH = lerp(-2.4, 2.15, t)
    const interiorH = peak * 10.6 + (hillNoise - 0.48) * 3.8 * smooth(0.14, 0.55, mainMask)
    // Gentle dune undulations along the southern curved beach
    const duneBand = smooth(0.05, 0.22, mainMask) * smooth(0.45, 0.22, mainMask)
    const dunes = duneBand * Math.sin(x * 0.28 + z * 0.22) * 0.42
    h = Math.max(h, beachH + interiorH + dunes)
  }

  // Sculpt elevated villa bluff overlooking the crescent beach
  const vBluff = smooth(10.5, 4.0, Math.hypot(x - 11.5, z - 9.2))
  h = lerp(h, Math.max(h, 4.25), vBluff * 0.75)

  // East islet smooth low tropical dome
  if (isletMask > -0.25) {
    const ti = smooth(-0.22, 0.25, isletMask)
    const pi = smooth(0.15, 0.85, isletMask)
    const iNoise = fbm2D(x * 0.11 + 12.1, z * 0.11 + 3.4, 4)
    const iH = lerp(-2.4, 1.45, ti) + pi * 2.1 + (iNoise - 0.5) * 0.7 * ti
    h = Math.max(h, iH)
  }

  // Gently sloped luminous white-sand lagoon beneath the wooden dock & moored yacht (-1.6m to -3.6m)
  const dockZone = Math.hypot((x - 3.8) / 11.5, (z - 22.0) / 10.5)
  const dockClear = smooth(1.0, 0.22, dockZone)
  const desiredLagoon = lerp(-1.2, -3.5, smooth(13.5, 27.0, z))
  if (z > 13.0) {
    h = lerp(h, Math.min(h, desiredLagoon), dockClear * 0.82)
  }

  // Carve a sparkling turquoise swimming channel between the main island & east coral islet
  const chDist = Math.hypot((x - 27.4) / 4.2, (z - 2.3) / 11.5)
  const chMask = smooth(1.0, 0.22, chDist)
  h = lerp(h, Math.min(h, -2.35), chMask * 0.85)

  // Luminous shallow cove water for the moored seaplane (-2.1m)
  const planeZone = Math.hypot((x + 22.0) / 6.5, (z - 13.8) / 6.0)
  h = lerp(h, lerp(h, -2.15, 0.75), smooth(1.0, 0.25, planeZone))

  // Gentle drop-off around the outer edges of the terrain mesh
  const edge = Math.hypot(x / (TERRAIN_HALF - 4), z / (TERRAIN_HALF - 4))
  h = lerp(h, -15.5, smooth(0.68, 1.0, edge))

  return h
}

// Smoothly flatten building pads so architecture sits naturally with zero floating
export function getIslandHeight(x, z) {
  let h = rawIslandHeight(x, z)

  const pads = [LANDMARKS.villa, LANDMARKS.skills, LANDMARKS.travel, LANDMARKS.employee, LANDMARKS.nutrilink]
  for (const p of pads) {
    const d = Math.hypot(x - p.x, z - p.z)
    if (d < p.r + p.fade) {
      const w = smooth(p.r + p.fade, p.r, d)
      h = lerp(h, p.targetH, w)
    }
  }

  // Slight gentle leveling for east islet crown
  const dI = Math.hypot(x - LANDMARKS.islet.x, z - LANDMARKS.islet.z)
  if (dI < 7.0) {
    h = lerp(h, 2.35, smooth(7.0, 3.6, dI) * 0.85)
  }

  return h
}

// Approximate terrain normal via finite differences
export function getTerrainNormal(x, z) {
  const e = 0.6
  const hx = getIslandHeight(x + e, z) - getIslandHeight(x - e, z)
  const hz = getIslandHeight(x, z + e) - getIslandHeight(x, z - e)
  return new THREE.Vector3(-hx, 2 * e, -hz).normalize()
}

// Bake exact heightmap into a Float-like RGBA DataTexture for the Ocean GLSL shader
// Encodes height range [-16, +18] into the Red channel (and slope proxy into Green)
let cachedHeightData = null

export function getTerrainHeightmapTexture() {
  if (cachedHeightData) return cachedHeightData

  const res = HEIGHTMAP_RES
  const data = new Uint8Array(res * res * 4)
  for (let iy = 0; iy < res; iy++) {
    const z = (iy / (res - 1) - 0.5) * TERRAIN_SIZE
    for (let ix = 0; ix < res; ix++) {
      const x = (ix / (res - 1) - 0.5) * TERRAIN_SIZE
      const h = getIslandHeight(x, z)
      const idx = (iy * res + ix) * 4
      // Linearly filter-safe dual-range height encoding (ZERO wrap-around contour ridges!)
      // R: coarse full height [-16, +18]
      // G: fine shallow shoreline/lagoon range [-4.5, +2.5] (~2.7cm precision)
      const coarse = clamp((h + 16.0) / 34.0, 0, 1)
      const fine = clamp((h + 4.5) / 7.0, 0, 1)
      data[idx] = Math.round(coarse * 255)
      data[idx + 1] = Math.round(fine * 255)
      // B: coral reef / seabed darkness variation
      const reef = fbm2D(x * 0.14 + 3.7, z * 0.14 + 8.1, 4)
      data[idx + 2] = Math.round(clamp(reef, 0, 1) * 255)
      data[idx + 3] = 255
    }
  }
  const tex = new THREE.DataTexture(data, res, res, THREE.RGBAFormat)
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.wrapS = THREE.ClampToEdgeWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.needsUpdate = true
  cachedHeightData = tex
  return tex
}

// High-resolution procedural albedo + roughness splat map painted straight from the island heightmap
let cachedTerrainMaps = null

export function getTerrainMaps() {
  if (cachedTerrainMaps) return cachedTerrainMaps

  const size = 1024
  const ac = document.createElement('canvas')
  ac.width = ac.height = size
  const rc = document.createElement('canvas')
  rc.width = rc.height = size

  const actx = ac.getContext('2d')
  const rctx = rc.getContext('2d')
  const aImg = actx.createImageData(size, size)
  const rImg = rctx.createImageData(size, size)

  // Palette (sRGB) matching aerial tropical island photography
  const deepSeabed = [18, 72, 92]
  const coralSandWet = [194, 184, 160]
  const coralSandDry = [242, 236, 222]      // powder-white coral sand
  const sandReefPatch = [72, 134, 128]      // submerged dark teal coral reef patches
  const duneGrass = [126, 138, 86]          // coastal olive-sage dune grass
  const rainforestLow = [48, 92, 46]        // lush emerald/olive forest floor
  const rainforestHigh = [36, 74, 42]       // deep rainforest loam
  const cliffRock = [126, 118, 108]         // warm weathered coastal limestone

  const mixC = (a, b, t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ]

  for (let iy = 0; iy < size; iy++) {
    const z = (iy / (size - 1) - 0.5) * TERRAIN_SIZE
    for (let ix = 0; ix < size; ix++) {
      const x = (ix / (size - 1) - 0.5) * TERRAIN_SIZE
      const h = getIslandHeight(x, z)
      const nrm = getTerrainNormal(x, z)
      const slope = 1.0 - nrm.y // 0 flat, 1 vertical cliff
      const n1 = fbm2D(x * 0.16 + 5.1, z * 0.16 + 2.7, 4)
      const n2 = fbm2D(x * 0.45 + 1.4, z * 0.45 + 9.2, 3)

      let col
      let rough = 0.88

      if (h < -0.15) {
        // Submerged crystal-clear coral sand seabed + teal coral reef patches
        const depthT = smooth(-0.2, -9.5, h)
        const patch = smooth(0.54, 0.72, n1) * smooth(-0.5, -1.5, h)
        col = mixC(coralSandDry, deepSeabed, depthT)
        col = mixC(col, sandReefPatch, patch * 0.62)
        rough = 0.78
      } else if (h < 1.95) {
        // Wet shoreline sand -> powder-white coral sand beach
        const wetT = smooth(-0.15, 0.48, h)
        const drySand = [
          coralSandDry[0] + (n2 - 0.5) * 14,
          coralSandDry[1] + (n2 - 0.5) * 12,
          coralSandDry[2] + (n2 - 0.5) * 10,
        ]
        col = mixC(coralSandWet, drySand, wetT)
        rough = lerp(0.18, 0.91, wetT) // wet glistening waterline -> matte powder sand
      } else {
        // Transition from warm beach sand -> coastal olive grass -> rich rainforest floor
        const grassT = smooth(1.65, 3.05, h + (n1 - 0.5) * 0.9)
        const forestT = smooth(2.8, 6.2, h + (n1 - 0.5) * 1.4)
        col = mixC(coralSandDry, duneGrass, grassT)
        const richForest = mixC(rainforestLow, rainforestHigh, clamp(n1 * 0.8 + n2 * 0.3, 0, 1))
        col = mixC(col, richForest, forestT)
        rough = lerp(0.91, 0.94, grassT)
      }

      // Expose weathered limestone rock on steeper bluff/hillside slopes
      const rockT = smooth(0.24, 0.46, slope + (n1 - 0.5) * 0.08) * smooth(0.15, 1.1, h)
      const rockTint = [
        cliffRock[0] * (0.85 + n2 * 0.3),
        cliffRock[1] * (0.85 + n2 * 0.3),
        cliffRock[2] * (0.85 + n2 * 0.3),
      ]
      col = mixC(col, rockTint, rockT)
      rough = lerp(rough, 0.82, rockT)

      // Subtle architectural limestone gravel / stone terrace around landmark pads
      for (const lp of [LANDMARKS.villa, LANDMARKS.skills, LANDMARKS.travel, LANDMARKS.employee]) {
        const d = Math.hypot(x - lp.x, z - lp.z)
        if (d < lp.r * 0.92) {
          const t = smooth(lp.r * 0.92, lp.r * 0.62, d)
          col = mixC(col, [214, 210, 198], t * 0.45)
          rough = lerp(rough, 0.78, t * 0.45)
        }
      }

      const idx = (iy * size + ix) * 4
      aImg.data[idx] = clamp(Math.round(col[0]), 0, 255)
      aImg.data[idx + 1] = clamp(Math.round(col[1]), 0, 255)
      aImg.data[idx + 2] = clamp(Math.round(col[2]), 0, 255)
      aImg.data[idx + 3] = 255

      const rv = clamp(Math.round(rough * 255), 20, 250)
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv
      rImg.data[idx + 3] = 255
    }
  }

  actx.putImageData(aImg, 0, 0)
  rctx.putImageData(rImg, 0, 0)

  const map = new THREE.CanvasTexture(ac)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  map.needsUpdate = true

  const roughnessMap = new THREE.CanvasTexture(rc)
  roughnessMap.anisotropy = 4
  roughnessMap.needsUpdate = true

  cachedTerrainMaps = { map, roughnessMap }
  return cachedTerrainMaps
}

// Build high-resolution displaced island & seabed mesh geometry
export function buildTerrainGeometry(segments = 210) {
  const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, segments, segments)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    pos.setY(i, getIslandHeight(x, z))
  }
  geo.computeVertexNormals()
  return geo
}

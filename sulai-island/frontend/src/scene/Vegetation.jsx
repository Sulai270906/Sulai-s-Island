import React, { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { getIslandHeight, getTerrainNormal, LANDMARKS } from './terrain'
import { getBroadleafClusterTexture, getPalmBarkPBR, getPalmFrondTexture, getRockPBR } from './textures'
import { seeded } from '../world'

/* ---------- Exclude vegetation from architectural footprints & dock path ---------- */
const KEEP_CLEAR = [
  [LANDMARKS.villa.x, LANDMARKS.villa.z, 5.6],
  [LANDMARKS.skills.x, LANDMARKS.skills.z, 4.9],
  [LANDMARKS.travel.x, LANDMARKS.travel.z, 4.5],
  [LANDMARKS.employee.x, LANDMARKS.employee.z, 4.4],
  [LANDMARKS.nutrilink.x, LANDMARKS.nutrilink.z, 4.2],
  [LANDMARKS.islet.x, LANDMARKS.islet.z, 3.3],
  [LANDMARKS.dockShore.x, LANDMARKS.dockShore.z, 3.2],
  [27.5, 2.3, 4.0], // bridge corridor
]

function isClear(x, z, pad = 0) {
  return !KEEP_CLEAR.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + pad)
}

/* ---------- Build Curved Tapered Palm Trunk Geometry ---------- */
function buildPalmTrunkGeo() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.3, 0),
    new THREE.Vector3(0.28, 1.5, 0.08),
    new THREE.Vector3(0.75, 3.4, 0.22),
    new THREE.Vector3(1.18, 5.1, 0.30),
  ])
  const geo = new THREE.TubeGeometry(curve, 12, 0.16, 7, false)
  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  const v = new THREE.Vector3()
  const cPt = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    const t = uv.getX(i)
    curve.getPointAt(Math.min(1, Math.max(0, t)), cPt)
    v.fromBufferAttribute(pos, i).sub(cPt)
    // Taper smoothly from wider flared root base to slender crown neck
    const taper = t < 0.12 ? 1.45 - t * 3.0 : 1.08 - t * 0.56
    v.multiplyScalar(taper).add(cPt)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

/* ---------- Build Drooping Crown of 15 Arched Pinnate Palm Fronds ---------- */
function buildPalmCrownGeo() {
  const top = new THREE.Vector3(1.18, 5.1, 0.30)
  const parts = []
  const r = seeded(404)

  const rings = [
    { count: 6, pitch: 0.28, droop: 1.9, len: 3.1, width: 1.35, offset: 0 },
    { count: 5, pitch: -0.05, droop: 1.65, len: 2.95, width: 1.25, offset: 0.58 },
    { count: 4, pitch: -0.45, droop: 1.25, len: 2.4, width: 1.05, offset: 0.28 },
  ]

  for (const ring of rings) {
    for (let i = 0; i < ring.count; i++) {
      const ang = (i / ring.count) * Math.PI * 2 + ring.offset + (r() - 0.5) * 0.22
      const g = new THREE.PlaneGeometry(ring.width, ring.len, 2, 6)
      // Shift bottom of plane (base of frond) to origin, extend along +Z
      g.translate(0, ring.len * 0.5, 0)
      const pos = g.attributes.position
      for (let k = 0; k < pos.count; k++) {
        const px = pos.getX(k)
        const py = pos.getY(k)
        const s = py / ring.len // 0 base -> 1 tip
        // Subtle V-fold along midrib for realistic 3D frond volume + natural parabolic droop
        const vFold = Math.abs(px) * 0.24
        const z = py * (0.94 - s * 0.14)
        const y = Math.sin(s * Math.PI * 0.65) * 0.55 - s * s * ring.droop + vFold - s * ring.pitch * 1.4
        pos.setXYZ(k, px, y, z)
      }
      g.rotateY(ang)
      g.translate(top.x, top.y, top.z)
      g.computeVertexNormals()
      parts.push(g)
    }
  }
  return mergeGeometries(parts, false)
}

/* ---------- Build Broadleaf Rainforest Canopy Tree (Trunk + Intersecting Leaf Sprays) ---------- */
function buildBroadleafTrunkGeo() {
  const parts = []
  const main = new THREE.CylinderGeometry(0.14, 0.28, 3.2, 6)
  main.translate(0, 1.4, 0)
  parts.push(main)

  // Three diverging upper branches
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3
    const br = new THREE.CylinderGeometry(0.06, 0.12, 1.8, 5)
    br.translate(0, 0.9, 0)
    br.rotateZ(0.45)
    br.rotateY(a)
    br.translate(0, 2.35, 0)
    parts.push(br)
  }
  return mergeGeometries(parts, false)
}

function buildBroadleafCrownGeo() {
  const parts = []
  const r = seeded(505)
  // 10 layered softly cupped alpha-cutout botanical leaf-spray cards forming a natural billowing crown
  const layouts = [
    { x: 0, y: 4.5, z: 0, rx: -Math.PI * 0.42, ry: 0.2, s: 3.4 },
    { x: 0.9, y: 4.1, z: 0.6, rx: -0.95, ry: 0.8, s: 2.9 },
    { x: -1.0, y: 4.0, z: 0.5, rx: -1.0, ry: -1.1, s: 3.0 },
    { x: 0.4, y: 3.9, z: -1.0, rx: -0.9, ry: 2.4, s: 2.95 },
    { x: -0.6, y: 3.85, z: -0.8, rx: -1.05, ry: -2.2, s: 2.85 },
    { x: 0.0, y: 3.6, z: 0.0, rx: 0.15, ry: 0.4, s: 3.1 },
    { x: 0.0, y: 3.65, z: 0.0, rx: -0.1, ry: 1.9, s: 3.0 },
    { x: 1.2, y: 3.35, z: -0.2, rx: -0.75, ry: 1.5, s: 2.55 },
    { x: -1.2, y: 3.4, z: -0.1, rx: -0.8, ry: -1.5, s: 2.6 },
    { x: 0.1, y: 4.85, z: 0.1, rx: -Math.PI * 0.48, ry: 1.1, s: 2.7 },
  ]
  for (const l of layouts) {
    const g = new THREE.PlaneGeometry(l.s, l.s, 2, 2)
    // Gentle dome cupping so cards catch sunlight smoothly from every angle
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i)
      const py = pos.getY(i)
      const d = Math.hypot(px, py) / (l.s * 0.72)
      pos.setZ(i, -d * d * 0.42)
    }
    g.rotateX(l.rx)
    g.rotateY(l.ry + (r() - 0.5) * 0.25)
    g.translate(l.x, l.y, l.z)
    g.computeVertexNormals()
    parts.push(g)
  }
  return mergeGeometries(parts, false)
}

/* ---------- Build Coastal Sea Grape Shrub Cluster ---------- */
function buildShrubGeo() {
  const parts = []
  for (let i = 0; i < 4; i++) {
    const g = new THREE.PlaneGeometry(1.7, 1.5, 2, 2)
    const pos = g.attributes.position
    for (let k = 0; k < pos.count; k++) {
      const px = pos.getX(k)
      const py = pos.getY(k)
      pos.setZ(k, -Math.hypot(px, py) * 0.22)
    }
    g.rotateX(-0.92 + (i % 2) * 0.22)
    g.rotateY((i / 4) * Math.PI * 2 + 0.3)
    g.translate(Math.cos(i * 1.5) * 0.25, 0.58, Math.sin(i * 1.5) * 0.25)
    g.computeVertexNormals()
    parts.push(g)
  }
  return mergeGeometries(parts, false)
}

/* ---------- Build Organic Coastal Limestone Boulder ---------- */
function buildBoulderGeo(seed = 1) {
  const g = new THREE.IcosahedronGeometry(1, 2)
  const pos = g.attributes.position
  const r = seeded(seed)
  const p = [r() * 6, r() * 6, r() * 6]
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const k = 1 + 0.22 * Math.sin(x * 2.4 + p[0]) + 0.18 * Math.cos(y * 3.1 + p[1]) + 0.15 * Math.sin(z * 2.7 + p[2])
    pos.setXYZ(i, x * k * 1.15, y * k * 0.68, z * k * 0.95)
  }
  g.computeVertexNormals()
  return g
}

/* ---------- Patch Material with Smooth GPU Wind Sway ---------- */
function attachWindShader(mat, uniformTime, amp = 0.22, speed = 1.35) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uniformTime
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float hFactor = smoothstep(0.5, 5.2, position.y);
        float phase = 0.0;
        #ifdef USE_INSTANCING
          phase = instanceMatrix[3].x * 0.21 + instanceMatrix[3].z * 0.17;
        #endif
        float gust = sin(uWindTime * ${speed.toFixed(2)} + phase) * 0.7 + sin(uWindTime * ${(speed * 1.8).toFixed(2)} + phase * 2.1) * 0.3;
        transformed.x += gust * ${amp.toFixed(3)} * hFactor;
        transformed.z += cos(uWindTime * ${(speed * 0.85).toFixed(2)} + phase) * ${(amp * 0.65).toFixed(3)} * hFactor;`,
      )
  }
}

export default function Vegetation({ quality = 'high' }) {
  const windTime = useMemo(() => ({ value: 0 }), [])

  const palmTrunkGeo = useMemo(() => buildPalmTrunkGeo(), [])
  const palmCrownGeo = useMemo(() => buildPalmCrownGeo(), [])
  const canopyTrunkGeo = useMemo(() => buildBroadleafTrunkGeo(), [])
  const canopyCrownGeo = useMemo(() => buildBroadleafCrownGeo(), [])
  const shrubGeo = useMemo(() => buildShrubGeo(), [])
  const boulderGeo = useMemo(() => buildBoulderGeo(17), [])
  const coralGeo = useMemo(() => buildBoulderGeo(91), [])

  const barkPBR = useMemo(() => getPalmBarkPBR(), [])
  const frondTex = useMemo(() => getPalmFrondTexture(), [])
  const leafTex = useMemo(() => getBroadleafClusterTexture(), [])
  const rockPBR = useMemo(() => getRockPBR(2), [])

  const frondMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      map: frondTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.62,
      metalness: 0.0,
    })
    attachWindShader(m, windTime, 0.22, 1.45)
    return m
  }, [frondTex, windTime])

  const leafMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      map: leafTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.76,
      metalness: 0.0,
    })
    attachWindShader(m, windTime, 0.14, 1.05)
    return m
  }, [leafTex, windTime])

  const shrubMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      map: leafTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.0,
    })
    attachWindShader(m, windTime, 0.08, 1.25)
    return m
  }, [leafTex, windTime])

  useFrame(({ clock }) => {
    windTime.value = clock.elapsedTime
  })

  // Scatter coconut palms, rainforest canopy trees, sea grape shrubs, coastal boulders, and corals
  const placements = useMemo(() => {
    const r = seeded(2026)
    const palms = []
    const canopy = []
    const shrubs = []
    const boulders = []
    const corals = []

    const maxPalms = quality === 'low' ? 42 : quality === 'balanced' ? 68 : 92
    const maxCanopy = quality === 'low' ? 95 : quality === 'balanced' ? 165 : 230
    const maxShrubs = quality === 'low' ? 50 : quality === 'balanced' ? 90 : 130

    // 1. Coconut palms ringing the curved white-sand beaches, bluff edges, and east islet
    let tries = 0
    while (palms.length < maxPalms && tries < 2600) {
      tries++
      const onIslet = r() < 0.18
      const x = onIslet ? LANDMARKS.islet.x + (r() - 0.5) * 18 : (r() - 0.5) * 58
      const z = onIslet ? LANDMARKS.islet.z + (r() - 0.5) * 16 : (r() - 0.5) * 44
      const h = getIslandHeight(x, z)
      if (h < 1.15 || h > 5.8) continue
      const nrm = getTerrainNormal(x, z)
      if (nrm.y < 0.76) continue
      if (!isClear(x, z, 0.3)) continue
      if (palms.some((p) => Math.hypot(x - p.x, z - p.z) < 2.2)) continue

      palms.push({
        x, y: h - 0.12, z,
        ry: r() * Math.PI * 2,
        s: 0.78 + r() * 0.56,
        tilt: (r() - 0.5) * 0.22,
        hue: r(),
      })
    }

    // Hero palms framing the luxury villa bluff & wooden dock beach naturally
    const heroPalms = [
      { x: 6.2, z: 12.2, ry: 2.3, s: 1.15, tilt: 0.14 },
      { x: -1.8, z: 12.6, ry: -0.9, s: 1.08, tilt: 0.18 },
      { x: 16.5, z: 12.0, ry: 0.7, s: 1.18, tilt: 0.12 },
      { x: -7.5, z: 11.4, ry: -1.4, s: 1.12, tilt: 0.15 },
      { x: 22.8, z: 4.9, ry: 0.4, s: 1.05, tilt: 0.12 },
      { x: 32.8, z: 4.6, ry: 2.8, s: 1.08, tilt: 0.12 },
    ]
    heroPalms.forEach((hp, i) => {
      const h = getIslandHeight(hp.x, hp.z)
      if (h > 0.5) palms.push({ ...hp, y: h - 0.15, hue: (i * 0.27) % 1 })
    })

    // 2. Dense tropical broadleaf rainforest canopy trees across the central hill
    tries = 0
    while (canopy.length < maxCanopy && tries < 5000) {
      tries++
      const onIslet = r() < 0.08
      const x = onIslet ? LANDMARKS.islet.x + (r() - 0.5) * 14 : (r() - 0.5) * 52
      const z = onIslet ? LANDMARKS.islet.z + (r() - 0.5) * 12 : (r() - 0.5) * 38
      const h = getIslandHeight(x, z)
      if (h < 2.85) continue
      if (!isClear(x, z, 0.2)) continue
      const minD = h > 6.5 ? 2.1 : 2.5
      if (canopy.some((t) => Math.hypot(x - t.x, z - t.z) < minD)) continue

      canopy.push({
        x, y: h - 0.18, z,
        ry: r() * Math.PI * 2,
        sx: 0.85 + r() * 0.65,
        sy: 0.78 + r() * 0.72,
        colorIdx: Math.floor(r() * 6),
      })
    }

    // 3. Coastal sea grape shrubs & rainforest undergrowth along dune line & edges
    tries = 0
    while (shrubs.length < maxShrubs && tries < 3200) {
      tries++
      const onIslet = r() < 0.14
      const x = onIslet ? LANDMARKS.islet.x + (r() - 0.5) * 16 : (r() - 0.5) * 56
      const z = onIslet ? LANDMARKS.islet.z + (r() - 0.5) * 14 : (r() - 0.5) * 42
      const h = getIslandHeight(x, z)
      if (h < 1.5 || h > 9.5) continue
      if (!isClear(x, z, -0.3)) continue
      if (shrubs.some((s) => Math.hypot(x - s.x, z - s.z) < 1.8)) continue
      shrubs.push({
        x, y: h - 0.12, z,
        ry: r() * Math.PI * 2,
        s: 0.68 + r() * 0.68,
        colorIdx: Math.floor(r() * 4),
      })
    }

    // 4. Weathered coastal limestone boulders along headlands, bluff foot & cove edges
    tries = 0
    while (boulders.length < 48 && tries < 1800) {
      tries++
      const onIslet = r() < 0.22
      const x = onIslet ? LANDMARKS.islet.x + (r() - 0.5) * 20 : (r() - 0.5) * 62
      const z = onIslet ? LANDMARKS.islet.z + (r() - 0.5) * 16 : (r() - 0.5) * 46
      const h = getIslandHeight(x, z)
      if (h < -0.55 || h > 2.2) continue
      // Keep central crescent swimming beach pristine powder-white sand
      if (Math.hypot(x - 2.0, z - 14.0) < 9.5) continue
      if (Math.hypot(x - 6.4, z - 24.4) < 5.5) continue
      if (boulders.some((b) => Math.hypot(x - b.x, z - b.z) < 2.2)) continue
      boulders.push({
        x, y: h - 0.1, z,
        rx: r() * 0.5, ry: r() * Math.PI * 2, rz: r() * 0.5,
        sx: 0.7 + r() * 1.45,
        sy: 0.55 + r() * 0.9,
        sz: 0.7 + r() * 1.35,
      })
    }

    // 5. Submerged coral reef bommies & formations visible beneath the turquoise lagoon!
    tries = 0
    while (corals.length < 62 && tries < 2200) {
      tries++
      const x = (r() - 0.5) * 92 + 5
      const z = (r() - 0.5) * 70 + 6
      const h = getIslandHeight(x, z)
      if (h > -0.65 || h < -4.2) continue
      if (corals.some((c) => Math.hypot(x - c.x, z - c.z) < 2.1)) continue
      corals.push({
        x, y: h + 0.05, z,
        ry: r() * Math.PI * 2,
        sx: 0.65 + r() * 1.25,
        sy: 0.35 + r() * 0.62,
        sz: 0.65 + r() * 1.15,
        colorIdx: Math.floor(r() * 4),
      })
    }

    return { palms, canopy, shrubs, boulders, corals }
  }, [quality])

  const palmTrunkRef = useRef()
  const palmCrownRef = useRef()
  const canopyTrunkRef = useRef()
  const canopyCrownRef = useRef()
  const shrubRef = useRef()
  const boulderRef = useRef()
  const coralRef = useRef()

  useEffect(() => {
    const dummy = new THREE.Object3D()
    const col = new THREE.Color()

    const palmTints = ['#94b56a', '#a3c474', '#86a962', '#adcd7c']
    placements.palms.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z)
      dummy.rotation.set(p.tilt, p.ry, p.tilt * 0.5)
      dummy.scale.setScalar(p.s)
      dummy.updateMatrix()
      palmTrunkRef.current.setMatrixAt(i, dummy.matrix)
      palmCrownRef.current.setMatrixAt(i, dummy.matrix)
      col.set(palmTints[Math.floor(p.hue * palmTints.length) % palmTints.length])
      palmCrownRef.current.setColorAt(i, col)
    })
    palmTrunkRef.current.instanceMatrix.needsUpdate = true
    palmCrownRef.current.instanceMatrix.needsUpdate = true
    if (palmCrownRef.current.instanceColor) palmCrownRef.current.instanceColor.needsUpdate = true

    const canopyPalette = ['#316e43', '#3e7f48', '#528c45', '#2a6250', '#608642', '#265c3b']
    placements.canopy.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z)
      dummy.rotation.set(0, t.ry, 0)
      dummy.scale.set(t.sx, t.sy, t.sx)
      dummy.updateMatrix()
      canopyTrunkRef.current.setMatrixAt(i, dummy.matrix)
      canopyCrownRef.current.setMatrixAt(i, dummy.matrix)
      col.set(canopyPalette[t.colorIdx % canopyPalette.length])
      canopyCrownRef.current.setColorAt(i, col)
    })
    canopyTrunkRef.current.instanceMatrix.needsUpdate = true
    canopyCrownRef.current.instanceMatrix.needsUpdate = true
    if (canopyCrownRef.current.instanceColor) canopyCrownRef.current.instanceColor.needsUpdate = true

    const shrubPalette = ['#5e8747', '#4a7a42', '#6f914e', '#3c6f46']
    placements.shrubs.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z)
      dummy.rotation.set(0, s.ry, 0)
      dummy.scale.set(s.s, s.s * 0.85, s.s)
      dummy.updateMatrix()
      shrubRef.current.setMatrixAt(i, dummy.matrix)
      col.set(shrubPalette[s.colorIdx % shrubPalette.length])
      shrubRef.current.setColorAt(i, col)
    })
    shrubRef.current.instanceMatrix.needsUpdate = true
    if (shrubRef.current.instanceColor) shrubRef.current.instanceColor.needsUpdate = true

    placements.boulders.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z)
      dummy.rotation.set(b.rx, b.ry, b.rz)
      dummy.scale.set(b.sx, b.sy, b.sz)
      dummy.updateMatrix()
      boulderRef.current.setMatrixAt(i, dummy.matrix)
    })
    boulderRef.current.instanceMatrix.needsUpdate = true

    const coralPalette = ['#2d6b66', '#4a7a6a', '#6e6a56', '#2c5864']
    placements.corals.forEach((c, i) => {
      dummy.position.set(c.x, c.y, c.z)
      dummy.rotation.set(0, c.ry, 0)
      dummy.scale.set(c.sx, c.sy, c.sz)
      dummy.updateMatrix()
      coralRef.current.setMatrixAt(i, dummy.matrix)
      col.set(coralPalette[c.colorIdx % coralPalette.length])
      coralRef.current.setColorAt(i, col)
    })
    coralRef.current.instanceMatrix.needsUpdate = true
    if (coralRef.current.instanceColor) coralRef.current.instanceColor.needsUpdate = true
  }, [placements])

  return (
    <group>
      {/* Coconut Palms */}
      <instancedMesh
        ref={palmTrunkRef}
        args={[palmTrunkGeo, null, placements.palms.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={barkPBR.map}
          normalMap={barkPBR.normalMap}
          normalScale={[0.9, 0.9]}
          roughness={0.92}
        />
      </instancedMesh>
      <instancedMesh
        ref={palmCrownRef}
        args={[palmCrownGeo, frondMat, placements.palms.length]}
        castShadow
        receiveShadow
      />

      {/* Dense Rainforest Broadleaf Canopy Trees */}
      <instancedMesh
        ref={canopyTrunkRef}
        args={[canopyTrunkGeo, null, placements.canopy.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#594533" roughness={0.94} />
      </instancedMesh>
      <instancedMesh
        ref={canopyCrownRef}
        args={[canopyCrownGeo, leafMat, placements.canopy.length]}
        castShadow
        receiveShadow
      />

      {/* Coastal Sea Grape Shrubs */}
      <instancedMesh
        ref={shrubRef}
        args={[shrubGeo, shrubMat, placements.shrubs.length]}
        castShadow
        receiveShadow
      />

      {/* Coastal Limestone Boulders */}
      <instancedMesh
        ref={boulderRef}
        args={[boulderGeo, null, placements.boulders.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={rockPBR.map}
          normalMap={rockPBR.normalMap}
          roughnessMap={rockPBR.roughnessMap}
          roughness={0.9}
        />
      </instancedMesh>

      {/* Underwater Coral Formations & Reef Mounds */}
      <instancedMesh
        ref={coralRef}
        args={[coralGeo, null, placements.corals.length]}
        receiveShadow
      >
        <meshStandardMaterial roughness={0.92} />
      </instancedMesh>
    </group>
  )
}

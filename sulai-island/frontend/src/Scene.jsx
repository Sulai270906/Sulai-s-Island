import React, { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import SkyAtmosphere from './scene/SkyAtmosphere'
import Ocean from './scene/Ocean'
import Vegetation from './scene/Vegetation'
import Architecture from './scene/Architecture'
import Wildlife from './scene/Wildlife'
import { buildTerrainGeometry, getTerrainMaps } from './scene/terrain'
import { getSandNormalMap } from './scene/textures'

/* ---------- Cinematic Camera Views ---------- */
export const VIEWS = {
  home:      { pos: [18, 28, 54], target: [2, 2.5, 4] },
  about:     { pos: [19.5, 10.2, 22.5], target: [11.5, 5.8, 9.2] },
  contact:   { pos: [14.8, 7.6, 31.0], target: [3.8, 1.5, 19.6] },
  skills:    { pos: [12.0, 19.5, 13.5], target: [-0.5, 13.2, -2.0] },
  projects:  { pos: [-2.0, 32.0, 36.0], target: [-4.5, 4.5, -2.0] },
  travel:    { pos: [-26.5, 9.8, 22.5], target: [-17.6, 3.2, 8.6] },
  employee:  { pos: [-20.5, 12.8, 2.0], target: [-11.5, 7.6, -10.8] },
  nutrilink: { pos: [23.0, 11.2, 3.0], target: [13.8, 5.4, -8.6] },
  journey:   { pos: [37.0, 13.5, 20.5], target: [35.5, 2.8, 2.2] },
}

const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)

/* ---------- Smooth Cinematic Camera Rig ---------- */
function CameraRig({ view, resetTick, onIntroDone }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)
  const anim = useRef(null)
  const started = useRef(false)
  const introRef = useRef(true)

  useEffect(() => {
    if (!controls) return
    const onStart = () => {
      // Allow users to interrupt any camera fly-to immediately after the intro
      if (!introRef.current) anim.current = null
    }
    controls.addEventListener('start', onStart)
    return () => controls.removeEventListener('start', onStart)
  }, [controls])

  useEffect(() => {
    if (!controls) return
    const v = VIEWS[view] || VIEWS.home
    const intro = !started.current
    if (intro) {
      started.current = true
      controls.enabled = false
      controls.target.set(0, 1.5, 2)
    }
    anim.current = {
      fromP: camera.position.clone(),
      toP: new THREE.Vector3(...v.pos),
      fromT: controls.target.clone(),
      toT: new THREE.Vector3(...v.target),
      start: performance.now(),
      dur: intro ? 3800 : 1550,
      intro,
    }
  }, [view, resetTick, controls, camera])

  useFrame(() => {
    const a = anim.current
    if (!a || !controls) return
    const p = Math.min(1, (performance.now() - a.start) / a.dur)
    const e = ease(p)
    camera.position.lerpVectors(a.fromP, a.toP, e)
    if (a.intro) {
      const ang = (1 - e) * 0.42
      const x = camera.position.x
      const z = camera.position.z
      camera.position.x = x * Math.cos(ang) - z * Math.sin(ang)
      camera.position.z = x * Math.sin(ang) + z * Math.cos(ang)
    }
    controls.target.lerpVectors(a.fromT, a.toT, e)
    controls.update()
    if (p >= 1) {
      anim.current = null
      if (a.intro) {
        introRef.current = false
        controls.enabled = true
        onIntroDone?.()
      }
    }
  })

  return null
}

/* ---------- Island Terrain & Submerged Seabed Mesh ---------- */
function IslandTerrain({ quality }) {
  const segments = quality === 'low' ? 128 : quality === 'balanced' ? 168 : 210
  const geo = useMemo(() => buildTerrainGeometry(segments), [segments])
  const { map, roughnessMap } = useMemo(() => getTerrainMaps(), [])
  const normalMap = useMemo(() => getSandNormalMap(34), [])

  useEffect(() => {
    return () => geo.dispose()
  }, [geo])

  return (
    <mesh geometry={geo} receiveShadow castShadow={quality === 'high'}>
      <meshStandardMaterial
        map={map}
        roughnessMap={roughnessMap}
        normalMap={normalMap}
        normalScale={[0.48, 0.48]}
        roughness={1.0}
        metalness={0.0}
      />
    </mesh>
  )
}

/* ---------- Full World Composition ---------- */
function World({ quality, showLabels, onSelect }) {
  return (
    <>
      <SkyAtmosphere quality={quality} />
      <IslandTerrain quality={quality} />
      <Ocean segments={quality === 'low' ? 96 : quality === 'balanced' ? 144 : 188} />
      <Vegetation quality={quality} />
      <Architecture showLabels={showLabels} onSelect={onSelect} />
      <Wildlife quality={quality} />
    </>
  )
}

export default function IslandCanvas({ view, resetTick, quality, showLabels, onSelect, onIntroDone, onReady }) {
  const dpr = quality === 'low' ? [1, 1.25] : quality === 'balanced' ? [1, 1.5] : [1, 2]

  return (
    <Canvas
      shadows={quality !== 'low'}
      dpr={dpr}
      camera={{ position: [34, 58, 86], fov: 40, near: 0.3, far: 650 }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.06,
      }}
      onCreated={({ gl }) => {
        gl.shadowMap.type = THREE.PCFSoftShadowMap
        onReady?.()
      }}
      onPointerMissed={() => {
        document.body.style.cursor = ''
      }}
    >
      <OrbitControls
        makeDefault
        enableZoom
        enablePan
        enableDamping
        dampingFactor={0.065}
        rotateSpeed={0.55}
        zoomSpeed={0.78}
        panSpeed={0.6}
        minDistance={9}
        maxDistance={130}
        minPolarAngle={0.18}
        maxPolarAngle={Math.PI * 0.465}
      />
      <CameraRig view={view} resetTick={resetTick} onIntroDone={onIntroDone} />
      <World quality={quality} showLabels={showLabels} onSelect={onSelect} />
    </Canvas>
  )
}

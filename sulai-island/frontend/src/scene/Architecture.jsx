import React, { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { getIslandHeight, LANDMARKS } from './terrain'
import {
  getOfficeFacadeTextures,
  getPoolTileTexture,
  getRockPBR,
  getStuccoPBR,
  getTeakPBR,
  getTerracottaPBR,
} from './textures'
import { orbitSkills, projects, journey } from '../data'
import { world } from '../world'
import { blip } from '../audio'

/* ---------- Animated Water Surface Shader for the Rooftop Infinity Pool ---------- */
const POOL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`
const POOL_FRAG = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform float uNight;
varying vec2 vUv;
varying vec3 vWorldPos;

void main() {
  float r1 = sin(vUv.x * 28.0 + uTime * 2.2) * cos(vUv.y * 22.0 - uTime * 1.6);
  float r2 = sin((vUv.x + vUv.y) * 34.0 - uTime * 2.7);
  vec3 N = normalize(vec3((r1 + r2) * 0.08, 1.0, (r1 - r2) * 0.08));
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSunDir);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 140.0) * 2.2 * (1.0 - uNight * 0.85);
  float fres = 0.08 + 0.92 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0);
  vec3 poolCol = mix(vec3(0.08, 0.72, 0.84), vec3(0.04, 0.25, 0.42), uNight * 0.72);
  vec3 skyCol = mix(vec3(0.68, 0.88, 0.98), vec3(0.10, 0.16, 0.30), uNight);
  vec3 col = mix(poolCol, skyCol, fres * 0.65) + vec3(1.0, 0.96, 0.86) * spec;
  gl_FragColor = vec4(col, 0.84);
}
`

/* ---------- Reusable Interactive Destination Wrapper ---------- */
function DestinationPin({ position, label, subtitle, labelY = 5, ring = 3.2, showLabels, onClick, children }) {
  const [hov, setHov] = useState(false)
  const ringRef = useRef()

  useFrame((_, dt) => {
    if (!ringRef.current) return
    const targetOp = hov ? 0.82 : 0.0
    ringRef.current.material.opacity += (targetOp - ringRef.current.material.opacity) * (1 - Math.pow(0.0008, dt))
    const targetS = hov ? 1.04 : 0.96
    ringRef.current.scale.x += (targetS - ringRef.current.scale.x) * 0.14
    ringRef.current.scale.y += (targetS - ringRef.current.scale.y) * 0.14
  })

  return (
    <group position={position}>
      <mesh ref={ringRef} rotation-x={-Math.PI / 2} position-y={0.2}>
        <ringGeometry args={[ring * 0.9, ring, 64]} />
        <meshBasicMaterial color="#7de6d2" transparent opacity={0} depthWrite={false} />
      </mesh>
      <group
        onPointerOver={(e) => {
          e.stopPropagation()
          setHov(true)
          document.body.style.cursor = 'pointer'
          blip('hover')
        }}
        onPointerOut={() => {
          setHov(false)
          document.body.style.cursor = ''
        }}
        onClick={(e) => {
          e.stopPropagation()
          blip('click')
          onClick()
        }}
      >
        {children}
        {(showLabels || hov) && (
          <Html position={[0, labelY, 0]} center distanceFactor={58} zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
            <div className={'pin' + (hov ? ' on' : '')}>
              <span className="pin-dot" />
              <span className="pin-text">
                <strong>{label}</strong>
                {subtitle && <small>{subtitle}</small>}
              </span>
            </div>
          </Html>
        )}
      </group>
    </group>
  )
}

/* ---------- 1. Modern Luxury Bluff Villa (About Me) ---------- */
function LuxuryVilla({ showLabels, onClick }) {
  const stucco = useMemo(() => getStuccoPBR(2), [])
  const teak = useMemo(() => getTeakPBR('dark', 2, 1), [])
  const deckTeak = useMemo(() => getTeakPBR('deck', 3, 2), [])
  const terracotta = useMemo(() => getTerracottaPBR(3), [])
  const rock = useMemo(() => getRockPBR(2), [])
  const poolTile = useMemo(() => getPoolTileTexture(), [])

  const poolMatRef = useRef()
  const interiorLightRef = useRef()

  const poolUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.72, 0.52, -0.32).normalize() },
      uNight: { value: 0 },
    }),
    [],
  )

  useFrame(({ clock }) => {
    if (poolMatRef.current) {
      poolMatRef.current.uniforms.uTime.value = clock.elapsedTime
      poolMatRef.current.uniforms.uSunDir.value.set(world.sunDir[0], world.sunDir[1], world.sunDir[2]).normalize()
      poolMatRef.current.uniforms.uNight.value = world.night
    }
    if (interiorLightRef.current) {
      interiorLightRef.current.emissiveIntensity = 0.25 + world.night * 1.65 + world.golden * 0.55
    }
  })

  const baseH = getIslandHeight(LANDMARKS.villa.x, LANDMARKS.villa.z)

  return (
    <DestinationPin
      position={[LANDMARKS.villa.x, baseH, LANDMARKS.villa.z]}
      label="About"
      subtitle="Cliffside Villa"
      labelY={5.8}
      ring={4.8}
      showLabels={showLabels}
      onClick={onClick}
    >
      <group rotation-y={-0.32}>
        {/* Limestone retaining foundation anchored solidly into the bluff */}
        <mesh position={[0, -0.65, 0]} castShadow receiveShadow>
          <boxGeometry args={[8.4, 1.5, 6.2]} />
          <meshStandardMaterial map={rock.map} normalMap={rock.normalMap} roughnessMap={rock.roughnessMap} roughness={0.88} />
        </mesh>

        {/* Ground-level oiled teak sun deck terrace */}
        <mesh position={[0, 0.14, 0.35]} castShadow receiveShadow>
          <boxGeometry args={[8.0, 0.18, 5.8]} />
          <meshStandardMaterial map={deckTeak.map} normalMap={deckTeak.normalMap} roughnessMap={deckTeak.roughnessMap} roughness={0.62} />
        </mesh>

        {/* Warm interior living pavilion glow box (visible through floor-to-ceiling glass) */}
        <mesh position={[-0.4, 1.15, -0.45]}>
          <boxGeometry args={[5.4, 1.75, 2.7]} />
          <meshStandardMaterial
            ref={interiorLightRef}
            color="#e7d9c2"
            emissive="#ffcf8c"
            emissiveIntensity={0.25}
            roughness={0.85}
          />
        </mesh>

        {/* White stucco ground-floor architectural walls */}
        <mesh position={[-0.4, 1.15, -1.9]} castShadow receiveShadow>
          <boxGeometry args={[6.2, 1.95, 0.36]} />
          <meshStandardMaterial map={stucco.map} normalMap={stucco.normalMap} roughnessMap={stucco.roughnessMap} roughness={0.84} />
        </mesh>
        <mesh position={[-3.35, 1.15, -0.45]} castShadow receiveShadow>
          <boxGeometry args={[0.36, 1.95, 3.2]} />
          <meshStandardMaterial map={stucco.map} normalMap={stucco.normalMap} roughnessMap={stucco.roughnessMap} roughness={0.84} />
        </mesh>
        <mesh position={[2.55, 1.15, -0.65]} castShadow receiveShadow>
          <boxGeometry args={[0.36, 1.95, 2.8]} />
          <meshStandardMaterial map={stucco.map} normalMap={stucco.normalMap} roughnessMap={stucco.roughnessMap} roughness={0.84} />
        </mesh>

        {/* Dark teak vertical louver privacy screen */}
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i} position={[2.85 + i * 0.16, 1.15, -0.4]} castShadow>
            <boxGeometry args={[0.07, 1.92, 2.1]} />
            <meshStandardMaterial map={teak.map} normalMap={teak.normalMap} roughness={0.58} />
          </mesh>
        ))}

        {/* Floor-to-ceiling low-iron glass facades reflecting ocean & sky */}
        <mesh position={[-0.4, 1.15, 0.96]}>
          <boxGeometry args={[5.8, 1.88, 0.08]} />
          <meshPhysicalMaterial
            color="#8bc0d6"
            roughness={0.05}
            metalness={0.22}
            clearcoat={1}
            clearcoatRoughness={0.05}
            envMapIntensity={1.65}
            transparent
            opacity={0.48}
            reflectivity={1}
          />
        </mesh>
        {/* Anodized dark aluminum mullions */}
        {[-2.4, -0.9, 0.6, 2.1].map((mx, i) => (
          <mesh key={i} position={[mx, 1.15, 1.0]}>
            <boxGeometry args={[0.06, 1.9, 0.1]} />
            <meshStandardMaterial color="#1f252b" metalness={0.65} roughness={0.38} />
          </mesh>
        ))}

        {/* Cantilevered white stucco upper slab with warm teak soffit */}
        <mesh position={[0.1, 2.22, -0.15]} castShadow receiveShadow>
          <boxGeometry args={[7.4, 0.28, 4.9]} />
          <meshStandardMaterial map={stucco.map} normalMap={stucco.normalMap} roughness={0.82} />
        </mesh>
        <mesh position={[0.1, 2.06, 0.95]}>
          <boxGeometry args={[7.2, 0.06, 2.6]} />
          <meshStandardMaterial map={teak.map} normalMap={teak.normalMap} roughness={0.55} />
        </mesh>

        {/* Upper bedroom suite volume */}
        <mesh position={[-1.35, 3.05, -0.6]} castShadow receiveShadow>
          <boxGeometry args={[3.9, 1.5, 2.8]} />
          <meshStandardMaterial map={stucco.map} normalMap={stucco.normalMap} roughness={0.82} />
        </mesh>
        <mesh position={[-1.35, 3.05, 0.84]}>
          <boxGeometry args={[3.35, 1.32, 0.07]} />
          <meshPhysicalMaterial color="#8ebbd1" roughness={0.05} metalness={0.12} reflectivity={0.95} transparent opacity={0.82} />
        </mesh>

        {/* Flat terra-cotta rooftop with clean architectural parapet */}
        <mesh position={[-1.35, 3.86, -0.6]} castShadow receiveShadow>
          <boxGeometry args={[4.25, 0.18, 3.25]} />
          <meshStandardMaterial map={terracotta.map} normalMap={terracotta.normalMap} roughness={0.78} />
        </mesh>

        {/* Rooftop / Terrace Infinity Pool overlooking the turquoise lagoon */}
        <group position={[1.95, 2.42, 0.35]}>
          {/* Terracotta coping border */}
          <mesh position={[0, -0.05, 0]} castShadow receiveShadow>
            <boxGeometry args={[3.2, 0.32, 3.25]} />
            <meshStandardMaterial map={terracotta.map} normalMap={terracotta.normalMap} roughness={0.72} />
          </mesh>
          {/* Submerged cyan mosaic pool bed */}
          <mesh position={[0, 0.04, 0]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[2.75, 2.85]} />
            <meshStandardMaterial map={poolTile} roughness={0.25} />
          </mesh>
          {/* Animated reflective infinity pool water surface */}
          <mesh position={[0, 0.11, 0]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[2.8, 2.9]} />
            <shaderMaterial ref={poolMatRef} uniforms={poolUniforms} vertexShader={POOL_VERT} fragmentShader={POOL_FRAG} transparent />
          </mesh>
          {/* Glass infinity-edge balustrade */}
          <mesh position={[0, 0.36, 1.62]}>
            <boxGeometry args={[3.1, 0.45, 0.05]} />
            <meshPhysicalMaterial color="#b8e4f5" roughness={0.05} transparent opacity={0.38} reflectivity={0.9} />
          </mesh>
        </group>

        {/* Glass safety balustrade along upper roof terrace */}
        <mesh position={[-1.35, 2.55, 2.24]}>
          <boxGeometry args={[3.9, 0.42, 0.05]} />
          <meshPhysicalMaterial color="#b8e4f5" roughness={0.05} transparent opacity={0.34} reflectivity={0.95} />
        </mesh>

        {/* Slim structural white stucco & dark steel columns supporting cantilevered overhangs */}
        {[[-3.25, 2.02], [2.4, 2.02], [3.35, 1.85]].map(([cx, cz], i) => (
          <mesh key={i} position={[cx, 1.12, cz]} castShadow>
            <cylinderGeometry args={[0.075, 0.075, 2.1, 10]} />
            <meshStandardMaterial color="#252c33" metalness={0.62} roughness={0.38} />
          </mesh>
        ))}

        {/* Stone planters with sculpted tropical foliage flanking the pool deck */}
        {[[-3.3, 2.55], [3.2, 2.6]].map(([px, pz], i) => (
          <group key={i} position={[px, 0.34, pz]}>
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[0.36, 0.28, 0.42, 12]} />
              <meshStandardMaterial color="#dad6cc" roughness={0.84} />
            </mesh>
            <mesh position={[0, 0.44, 0]} castShadow>
              <dodecahedronGeometry args={[0.42, 1]} />
              <meshStandardMaterial color={i === 0 ? '#3a7f48' : '#4a8e4c'} roughness={0.78} />
            </mesh>
          </group>
        ))}

        {/* Teak pergola slats over lower deck */}
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} position={[-2.2 + i * 0.42, 2.15, 2.0]} castShadow>
            <boxGeometry args={[0.1, 0.08, 1.6]} />
            <meshStandardMaterial map={teak.map} roughness={0.6} />
          </mesh>
        ))}

        {/* Two minimalist poolside sun loungers with crisp white linen cushions */}
        {[-2.1, -1.2].map((lx, i) => (
          <group key={i} position={[lx, 0.32, 2.1]}>
            <mesh castShadow>
              <boxGeometry args={[0.55, 0.12, 1.35]} />
              <meshStandardMaterial map={teak.map} roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.1, 0]} castShadow>
              <boxGeometry args={[0.48, 0.08, 1.25]} />
              <meshStandardMaterial color="#f5f3ee" roughness={0.92} />
            </mesh>
          </group>
        ))}

        {/* Teak steps leading gently down toward the white coral sand path */}
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[-0.6, -0.02 - i * 0.18, 3.35 + i * 0.36]} receiveShadow castShadow>
            <boxGeometry args={[2.0, 0.12, 0.42]} />
            <meshStandardMaterial map={deckTeak.map} normalMap={deckTeak.normalMap} roughness={0.7} />
          </mesh>
        ))}
      </group>
    </DestinationPin>
  )
}

/* ---------- 2. Wooden Dock, Signal Beacon & White Luxury Motor Yacht (Contact) ---------- */
function LuxuryYacht({ position }) {
  const ref = useRef()
  const deckTeak = useMemo(() => getTeakPBR('deck', 2, 1), [])
  const nightGlowRef = useRef()

  const hullGeo = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(-1.15, -3.5)
    shape.lineTo(1.15, -3.5)
    shape.quadraticCurveTo(1.38, 0.4, 1.05, 2.3)
    shape.quadraticCurveTo(0.45, 3.7, 0.0, 4.15)
    shape.quadraticCurveTo(-0.45, 3.7, -1.05, 2.3)
    shape.quadraticCurveTo(-1.38, 0.4, -1.15, -3.5)
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: 1.05,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.1,
      bevelSegments: 3,
    })
    g.rotateX(Math.PI / 2)
    g.translate(0, 0.85, 0)
    g.computeVertexNormals()
    return g
  }, [])

  const stripeGeo = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(-1.27, -3.62)
    shape.lineTo(1.27, -3.62)
    shape.quadraticCurveTo(1.50, 0.4, 1.17, 2.38)
    shape.quadraticCurveTo(0.52, 3.82, 0.0, 4.27)
    shape.quadraticCurveTo(-0.52, 3.82, -1.17, 2.38)
    shape.quadraticCurveTo(-1.50, 0.4, -1.27, -3.62)
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false })
    g.rotateX(Math.PI / 2)
    g.translate(0, 0.19, 0)
    g.computeVertexNormals()
    return g
  }, [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    ref.current.position.y = position[1] + Math.sin(t * 1.1) * 0.08
    ref.current.rotation.z = Math.sin(t * 0.85) * 0.028
    ref.current.rotation.x = Math.cos(t * 0.72) * 0.016
    if (nightGlowRef.current) {
      nightGlowRef.current.emissiveIntensity = 0.25 + world.night * 1.5
    }
  })

  return (
    <group ref={ref} position={position} rotation-y={-0.18}>
      {/* Sculpted glossy white fiberglass hull */}
      <mesh geometry={hullGeo} castShadow receiveShadow>
        <meshPhysicalMaterial color="#f6f8fa" roughness={0.14} metalness={0.05} clearcoat={1} clearcoatRoughness={0.08} />
      </mesh>
      {/* Form-fitting dark navy waterline boot stripe matching tapered bow */}
      <mesh geometry={stripeGeo}>
        <meshStandardMaterial color="#16293d" roughness={0.28} />
      </mesh>
      {/* Warm teak aft swim platform & foredeck walkway */}
      <mesh position={[0, 0.24, -3.65]} castShadow receiveShadow>
        <boxGeometry args={[2.22, 0.12, 0.95]} />
        <meshStandardMaterial map={deckTeak.map} normalMap={deckTeak.normalMap} roughness={0.58} />
      </mesh>
      <mesh position={[0, 0.94, 1.9]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.06, 2.3]} />
        <meshStandardMaterial map={deckTeak.map} normalMap={deckTeak.normalMap} roughness={0.58} />
      </mesh>
      {/* Sunbed cushion on foredeck */}
      <mesh position={[0, 1.02, 2.05]} castShadow>
        <boxGeometry args={[1.15, 0.12, 1.45]} />
        <meshStandardMaterial color="#ebe6dc" roughness={0.85} />
      </mesh>

      {/* Main salon superstructure */}
      <mesh position={[0, 1.32, -0.45]} castShadow receiveShadow>
        <boxGeometry args={[1.95, 0.82, 3.65]} />
        <meshPhysicalMaterial color="#f8fafc" roughness={0.12} clearcoat={0.95} clearcoatRoughness={0.09} />
      </mesh>
      {/* Wrap-around dark tinted glass windshield & cabin windows */}
      <mesh position={[0, 1.36, -0.22]}>
        <boxGeometry args={[2.0, 0.44, 2.85]} />
        <meshPhysicalMaterial
          ref={nightGlowRef}
          color="#132535"
          emissive="#ffcf8c"
          emissiveIntensity={0.25}
          roughness={0.06}
          metalness={0.25}
          reflectivity={1}
        />
      </mesh>
      {/* Angled helm front glass */}
      <mesh position={[0, 1.42, 1.42]} rotation-x={-0.62}>
        <boxGeometry args={[1.82, 0.65, 0.08]} />
        <meshPhysicalMaterial color="#0f2030" roughness={0.04} metalness={0.3} reflectivity={1} />
      </mesh>

      {/* Flybridge upper deck & bimini radar arch */}
      <mesh position={[0, 1.82, -0.65]} castShadow receiveShadow>
        <boxGeometry args={[1.86, 0.18, 2.95]} />
        <meshPhysicalMaterial color="#f7f9fb" roughness={0.14} clearcoat={0.9} />
      </mesh>
      {/* Flybridge sofa seating */}
      <mesh position={[0, 1.98, -1.25]}>
        <boxGeometry args={[1.4, 0.22, 1.1]} />
        <meshStandardMaterial color="#f0ece3" roughness={0.85} />
      </mesh>
      {/* Sleek swept radar arch */}
      <mesh position={[0, 2.28, -0.55]} rotation-x={0.28} castShadow>
        <boxGeometry args={[1.76, 0.72, 0.16]} />
        <meshPhysicalMaterial color="#f6f8fa" roughness={0.16} clearcoat={0.9} />
      </mesh>
      {/* Satcom dome */}
      <mesh position={[0, 2.75, -0.65]} castShadow>
        <sphereGeometry args={[0.22, 14, 10]} />
        <meshPhysicalMaterial color="#ffffff" roughness={0.12} clearcoat={1} />
      </mesh>

      {/* Stainless steel bow railings */}
      {[-0.85, 0.85].map((rx, i) => (
        <mesh key={i} position={[rx, 1.12, 2.1]} rotation-y={rx > 0 ? 0.16 : -0.16}>
          <cylinderGeometry args={[0.022, 0.022, 2.5, 6]} />
          <meshStandardMaterial color="#d8e0e8" metalness={0.9} roughness={0.18} />
        </mesh>
      ))}

      {/* Subtle port (red) & starboard (green) navigation lights */}
      <mesh position={[-0.98, 1.62, 0.9]}>
        <sphereGeometry args={[0.06, 8, 8]} />
        <meshStandardMaterial color="#ff5252" emissive="#ff3b3b" emissiveIntensity={1.6} />
      </mesh>
      <mesh position={[0.98, 1.62, 0.9]}>
        <sphereGeometry args={[0.06, 8, 8]} />
        <meshStandardMaterial color="#38e58c" emissive="#22cc77" emissiveIntensity={1.6} />
      </mesh>

      {/* Open-array radar scanner bar on top of flybridge arch */}
      <mesh position={[0, 2.74, -0.35]} castShadow>
        <boxGeometry args={[0.95, 0.08, 0.14]} />
        <meshStandardMaterial color="#d9e0e6" roughness={0.3} metalness={0.45} />
      </mesh>

      {/* Fenders hanging along port side facing the dock */}
      {[-1.5, 0.2, 1.7].map((fz, i) => (
        <mesh key={i} position={[-1.24, 0.42, fz]}>
          <capsuleGeometry args={[0.09, 0.28, 4, 8]} />
          <meshStandardMaterial color="#1f2833" roughness={0.62} />
        </mesh>
      ))}
    </group>
  )
}

function DockAndYacht({ showLabels, onClick }) {
  const weatheredTeak = useMemo(() => getTeakPBR('weathered', 1, 6), [])
  const darkTeak = useMemo(() => getTeakPBR('dark', 1, 1), [])
  const lampRef = useRef()
  const beamRef = useRef()
  const lightRef = useRef()

  const startZ = LANDMARKS.dockShore.z
  const endZ = LANDMARKS.dockEnd.z
  const length = endZ - startZ
  const midZ = (startZ + endZ) * 0.5
  const dockX = LANDMARKS.dockShore.x

  const mooringLines = useMemo(() => {
    return [[-1.8, 2.8], [3.6, 1.1]].map(([dz, yz]) => {
      const pts = [
        new THREE.Vector3(0.95, 0.85, dz),
        new THREE.Vector3(2.1, 0.55, (dz + yz) * 0.5),
        new THREE.Vector3(LANDMARKS.yacht.x - dockX - 1.1, 0.88, yz),
      ]
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.028, 5, false)
    })
  }, [dockX])

  useFrame((_, dt) => {
    if (lampRef.current) lampRef.current.emissiveIntensity = 0.5 + world.night * 3.8
    if (lightRef.current) lightRef.current.intensity = world.night * 16 + world.golden * 5
    if (beamRef.current) {
      beamRef.current.rotation.y += dt * 0.85
      beamRef.current.visible = world.night > 0.15 || world.golden > 0.35
    }
  })

  return (
    <DestinationPin
      position={[dockX, 0, midZ]}
      label="Contact"
      subtitle="Harbor Dock & Yacht"
      labelY={5.6}
      ring={4.8}
      showLabels={showLabels}
      onClick={onClick}
    >
      {/* Main wooden teak pier extending into the crystal-clear lagoon */}
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.15, 0.16, length]} />
        <meshStandardMaterial
          map={weatheredTeak.map}
          normalMap={weatheredTeak.normalMap}
          roughnessMap={weatheredTeak.roughnessMap}
          roughness={0.86}
        />
      </mesh>
      {/* Side stringer beams */}
      {[-0.95, 0.95].map((sx, i) => (
        <mesh key={i} position={[sx, 0.56, 0]} castShadow>
          <boxGeometry args={[0.16, 0.24, length]} />
          <meshStandardMaterial map={darkTeak.map} roughness={0.85} />
        </mesh>
      ))}
      {/* T-shaped end mooring platform */}
      <mesh position={[0.45, 0.72, length * 0.5 - 1.1]} castShadow receiveShadow>
        <boxGeometry args={[4.4, 0.16, 2.6]} />
        <meshStandardMaterial map={weatheredTeak.map} normalMap={weatheredTeak.normalMap} roughness={0.86} />
      </mesh>

      {/* Cylindrical wooden marine pilings anchored deep into the sandy coral seabed */}
      {Array.from({ length: 7 }, (_, i) => {
        const pz = -length * 0.46 + (i / 6) * (length * 0.92)
        return [-0.95, 0.95].map((px) => (
          <mesh key={`${i}_${px}`} position={[px, -2.15, pz]} castShadow receiveShadow>
            <cylinderGeometry args={[0.12, 0.14, 5.8, 8]} />
            <meshStandardMaterial color="#594737" roughness={0.94} />
          </mesh>
        ))
      })}

      {/* Warm coastal bollard lanterns along the dock */}
      {[-5.0, -1.0, 3.0, 6.2].map((bz, i) => (
        <group key={i} position={[-0.88, 1.05, bz]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.06, 0.07, 0.55, 8]} />
            <meshStandardMaterial color="#2a2d32" metalness={0.6} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.1, 8]} />
            <meshStandardMaterial color="#fff0c8" emissive="#ffc86e" emissiveIntensity={1.2} />
          </mesh>
        </group>
      ))}

      {/* Catenary mooring lines tying dock bollards to the moored yacht */}
      {mooringLines.map((geo, i) => (
        <mesh key={i} geometry={geo}>
          <meshStandardMaterial color="#cfc4b0" roughness={0.92} />
        </mesh>
      ))}

      {/* Minimalist teak-and-glass Harbor Signal Beacon at dock head (echoes Contact lighthouse!) */}
      <group position={[-0.95, 0.8, length * 0.5 - 1.1]}>
        <mesh position={[0, 1.4, 0]} castShadow>
          <cylinderGeometry args={[0.32, 0.42, 2.8, 12]} />
          <meshStandardMaterial color="#f2efe9" roughness={0.72} />
        </mesh>
        <mesh position={[0, 2.95, 0]}>
          <cylinderGeometry args={[0.26, 0.26, 0.48, 12]} />
          <meshStandardMaterial ref={lampRef} color="#fff2c9" emissive="#ffd98a" emissiveIntensity={0.5} />
        </mesh>
        <mesh position={[0, 3.32, 0]} castShadow>
          <coneGeometry args={[0.42, 0.36, 12]} />
          <meshStandardMaterial color="#2c4456" roughness={0.5} metalness={0.35} />
        </mesh>
        <pointLight ref={lightRef} position={[0, 3.0, 0]} color="#ffd585" distance={22} intensity={0} />
        <group ref={beamRef} position={[0, 2.95, 0]}>
          <mesh position={[4.2, 0, 0]} rotation-z={Math.PI / 2}>
            <coneGeometry args={[1.4, 8.5, 16, 1, true]} />
            <meshBasicMaterial color="#ffe8b0" transparent opacity={0.14} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
          </mesh>
        </group>
      </group>

      {/* Moored White Luxury Motor Yacht gently bobbing beside the dock */}
      <LuxuryYacht position={[LANDMARKS.yacht.x - dockX, 0.08, LANDMARKS.yacht.z - midZ]} />
    </DestinationPin>
  )
}

/* ---------- 3. Island Tech Observatory (Skills) ---------- */
function OrbitToken({ label, radius, angle, y, i }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    ref.current.position.y = y + Math.sin(clock.elapsedTime * 1.15 + i * 0.9) * 0.18
  })
  return (
    <group position={[Math.cos(angle) * radius, y, Math.sin(angle) * radius]} ref={ref}>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.28, 0.28, 0.07, 16]} />
        <meshPhysicalMaterial
          color="#7ae3d5"
          emissive="#45b8cf"
          emissiveIntensity={0.45}
          roughness={0.15}
          metalness={0.35}
          transparent
          opacity={0.85}
        />
      </mesh>
      <Html center distanceFactor={36} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <div className="skill-chip">{label}</div>
      </Html>
    </group>
  )
}

function SkillObservatory({ showLabels, onClick }) {
  const stucco = useMemo(() => getStuccoPBR(2), [])
  const teak = useMemo(() => getTeakPBR('dark', 2, 1), [])
  const innerRef = useRef()
  const outerRef = useRef()
  const beaconRef = useRef()

  useFrame(({ clock }, dt) => {
    if (innerRef.current) innerRef.current.rotation.y += dt * 0.18
    if (outerRef.current) outerRef.current.rotation.y -= dt * 0.12
    if (beaconRef.current) beaconRef.current.emissiveIntensity = 0.8 + Math.sin(clock.elapsedTime * 2) * 0.35 + world.night * 1.6
  })

  const baseH = getIslandHeight(LANDMARKS.skills.x, LANDMARKS.skills.z)

  return (
    <DestinationPin
      position={[LANDMARKS.skills.x, baseH, LANDMARKS.skills.z]}
      label="Skills"
      subtitle="Ridge Tech Observatory"
      labelY={7.4}
      ring={4.0}
      showLabels={showLabels}
      onClick={onClick}
    >
      {/* Stepped architectural stone terrace */}
      <mesh position={[0, -0.35, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[3.7, 4.1, 1.0, 32]} />
        <meshStandardMaterial color="#d8d5cc" roughness={0.84} />
      </mesh>
      {/* Circular floor-to-ceiling panoramic glass drum with anodized vertical mullions */}
      <mesh position={[0, 1.15, 0]} castShadow>
        <cylinderGeometry args={[2.55, 2.55, 2.1, 32]} />
        <meshPhysicalMaterial
          color="#6cb3c9"
          roughness={0.05}
          metalness={0.2}
          reflectivity={1}
          transparent
          opacity={0.78}
        />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * 2.58, 1.15, Math.sin(a) * 2.58]} rotation-y={-a}>
            <boxGeometry args={[0.08, 2.12, 0.08]} />
            <meshStandardMaterial color="#202a33" metalness={0.7} roughness={0.35} />
          </mesh>
        )
      })}
      {/* Subtle glowing interior core ring */}
      <mesh position={[0, 1.15, 0]}>
        <cylinderGeometry args={[1.4, 1.4, 1.8, 24]} />
        <meshStandardMaterial color="#2a3e4f" emissive="#4ed1c5" emissiveIntensity={0.35} roughness={0.45} />
      </mesh>
      {/* Cantilevered floating roof canopy with teak soffit */}
      <mesh position={[0, 2.38, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[3.65, 3.25, 0.28, 36]} />
        <meshStandardMaterial map={stucco.map} normalMap={stucco.normalMap} roughness={0.78} />
      </mesh>
      <mesh position={[0, 2.22, 0]}>
        <cylinderGeometry args={[3.45, 3.15, 0.06, 36]} />
        <meshStandardMaterial map={teak.map} roughness={0.58} />
      </mesh>
      {/* Rooftop solar array & brushed titanium comms mast */}
      <mesh position={[0, 2.6, 0]} castShadow>
        <cylinderGeometry args={[1.55, 1.75, 0.28, 24]} />
        <meshStandardMaterial color="#1f2d3c" metalness={0.75} roughness={0.25} />
      </mesh>
      <mesh position={[0, 4.15, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.12, 3.1, 12]} />
        <meshStandardMaterial color="#cbd5df" metalness={0.85} roughness={0.2} />
      </mesh>
      <mesh position={[0, 5.75, 0]}>
        <sphereGeometry args={[0.24, 16, 12]} />
        <meshStandardMaterial ref={beaconRef} color="#a6fff2" emissive="#4ed6c5" emissiveIntensity={1.2} />
      </mesh>

      {/* Orbiting architectural skill tokens (only revealed softly when labels are active) */}
      {showLabels && (
        <>
          <group ref={innerRef}>
            {orbitSkills.slice(0, 6).map((s, i) => (
              <OrbitToken key={s} label={s} i={i} radius={4.6} angle={(i / 6) * Math.PI * 2} y={3.4 + (i % 2) * 0.45} />
            ))}
          </group>
          <group ref={outerRef}>
            {orbitSkills.slice(6).map((s, i) => (
              <OrbitToken key={s} label={s} i={i + 6} radius={6.2} angle={(i / 6) * Math.PI * 2 + 0.52} y={4.8 + (i % 2) * 0.45} />
            ))}
          </group>
        </>
      )}
    </DestinationPin>
  )
}

/* ---------- 4. Travel Booking Portal — Aviation Concierge Pavilion + Seaplane ---------- */
function MooredSeaplane({ position }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    ref.current.position.y = position[1] + Math.sin(t * 1.25 + 1.2) * 0.08
    ref.current.rotation.z = Math.sin(t * 0.9 + 0.5) * 0.03
  })
  return (
    <group ref={ref} position={position} rotation-y={0.85} scale={0.9}>
      {/* Dual pontoons */}
      {[-0.55, 0.55].map((px, i) => (
        <mesh key={i} position={[px, 0.08, 0]} rotation-x={Math.PI / 2} castShadow>
          <capsuleGeometry args={[0.14, 2.2, 4, 8]} />
          <meshStandardMaterial color="#e8eef2" roughness={0.35} />
        </mesh>
      ))}
      {/* Fuselage */}
      <mesh position={[0, 0.65, -0.1]} rotation-x={Math.PI / 2} castShadow>
        <capsuleGeometry args={[0.34, 2.0, 6, 12]} />
        <meshPhysicalMaterial color="#ffffff" roughness={0.18} clearcoat={0.9} />
      </mesh>
      {/* Accent stripe */}
      <mesh position={[0, 0.65, -0.1]}>
        <boxGeometry args={[0.7, 0.12, 1.8]} />
        <meshStandardMaterial color="#0e86a8" roughness={0.35} />
      </mesh>
      {/* High wing */}
      <mesh position={[0, 1.02, 0.1]} castShadow>
        <boxGeometry args={[4.4, 0.08, 0.72]} />
        <meshPhysicalMaterial color="#f5f8fa" roughness={0.22} clearcoat={0.8} />
      </mesh>
      {/* Tail fin */}
      <mesh position={[0, 1.05, -1.35]} castShadow>
        <boxGeometry args={[0.08, 0.85, 0.55]} />
        <meshStandardMaterial color="#0e86a8" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.82, -1.35]}>
        <boxGeometry args={[1.45, 0.06, 0.36]} />
        <meshStandardMaterial color="#f5f8fa" roughness={0.28} />
      </mesh>
      {/* Cockpit windshield & nose propeller spinner */}
      <mesh position={[0, 0.78, 0.68]}>
        <boxGeometry args={[0.56, 0.24, 0.42]} />
        <meshPhysicalMaterial color="#122636" roughness={0.05} metalness={0.3} reflectivity={1} />
      </mesh>
      <mesh position={[0, 0.65, 1.32]} rotation-x={Math.PI / 2}>
        <coneGeometry args={[0.14, 0.32, 10]} />
        <meshStandardMaterial color="#233342" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.65, 1.38]}>
        <cylinderGeometry args={[0.42, 0.42, 0.02, 16]} />
        <meshStandardMaterial color="#dce6ed" transparent opacity={0.38} roughness={0.2} />
      </mesh>
    </group>
  )
}

function TravelPavilion({ showLabels, onClick }) {
  const stucco = useMemo(() => getStuccoPBR(2), [])
  const teak = useMemo(() => getTeakPBR('deck', 2, 1), [])
  const baseH = getIslandHeight(LANDMARKS.travel.x, LANDMARKS.travel.z)

  return (
    <DestinationPin
      position={[LANDMARKS.travel.x, baseH, LANDMARKS.travel.z]}
      label={projects[0].name}
      subtitle="Cove Aviation Pavilion"
      labelY={5.6}
      ring={3.8}
      showLabels={showLabels}
      onClick={onClick}
    >
      <group rotation-y={0.45}>
        <mesh position={[0, -0.4, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.0, 1.0, 4.0]} />
          <meshStandardMaterial map={teak.map} normalMap={teak.normalMap} roughness={0.72} />
        </mesh>
        <mesh position={[-0.35, 0.95, 0]} castShadow>
          <boxGeometry args={[4.6, 1.7, 2.7]} />
          <meshPhysicalMaterial color="#7cb4c9" roughness={0.06} metalness={0.18} reflectivity={0.95} transparent opacity={0.82} />
        </mesh>
        {/* Sweeping white airfoil canopy roof + angled steel V-columns */}
        <mesh position={[0, 2.02, 0.1]} rotation-z={0.04} castShadow receiveShadow>
          <boxGeometry args={[6.2, 0.24, 3.85]} />
          <meshStandardMaterial map={stucco.map} roughness={0.78} />
        </mesh>
        {[-2.4, 0.6].map((vx, i) => (
          <mesh key={i} position={[vx, 1.05, 1.75]} rotation-z={i === 0 ? 0.14 : -0.14} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 1.9, 8]} />
            <meshStandardMaterial color="#27323d" metalness={0.72} roughness={0.35} />
          </mesh>
        ))}
        {/* Small coastal control tower */}
        <mesh position={[2.2, 1.9, -0.6]} castShadow>
          <cylinderGeometry args={[0.42, 0.56, 3.2, 16]} />
          <meshStandardMaterial map={stucco.map} roughness={0.8} />
        </mesh>
        <mesh position={[2.2, 3.72, -0.6]} castShadow>
          <cylinderGeometry args={[0.76, 0.5, 0.65, 16]} />
          <meshPhysicalMaterial color="#7abed4" roughness={0.05} metalness={0.22} reflectivity={1} />
        </mesh>
        <mesh position={[2.2, 4.14, -0.6]} castShadow>
          <cylinderGeometry args={[0.88, 0.88, 0.14, 16]} />
          <meshStandardMaterial color="#2c3e4f" roughness={0.5} />
        </mesh>
      </group>
    </DestinationPin>
  )
}

/* ---------- 5. Employee Portal — Cliffside Executive Atrium ---------- */
function ExecutiveAtrium({ showLabels, onClick }) {
  const facade = useMemo(() => getOfficeFacadeTextures(), [])
  const stucco = useMemo(() => getStuccoPBR(2), [])
  const teak = useMemo(() => getTeakPBR('dark', 2, 1), [])
  const matRef = useRef()

  useFrame(() => {
    if (matRef.current) matRef.current.emissiveIntensity = world.night * 1.4 + world.golden * 0.45
  })

  const baseH = getIslandHeight(LANDMARKS.employee.x, LANDMARKS.employee.z)

  return (
    <DestinationPin
      position={[LANDMARKS.employee.x, baseH, LANDMARKS.employee.z]}
      label={projects[1].name}
      subtitle="Executive Atrium"
      labelY={7.2}
      ring={3.8}
      showLabels={showLabels}
      onClick={onClick}
    >
      <group rotation-y={0.22}>
        {/* Limestone plinth */}
        <mesh position={[0, -0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.4, 1.3, 4.6]} />
          <meshStandardMaterial color="#d9d6cd" roughness={0.85} />
        </mesh>
        {/* 3-story reflective curtain wall volume */}
        <mesh position={[0, 2.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.9, 4.9, 3.2]} />
          <meshStandardMaterial
            ref={matRef}
            map={facade.map}
            emissiveMap={facade.emissiveMap}
            emissive="#ffd699"
            emissiveIntensity={0}
            roughness={0.22}
            metalness={0.35}
          />
        </mesh>
        {/* White limestone architectural side fins */}
        {[-2.05, 2.05].map((fx, i) => (
          <mesh key={i} position={[fx, 2.55, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.26, 5.15, 3.48]} />
            <meshStandardMaterial map={stucco.map} roughness={0.82} />
          </mesh>
        ))}
        {/* Horizontal teak sun-breaker canopies */}
        {[1.65, 3.3, 4.95].map((y, i) => (
          <mesh key={i} position={[0, y, 0.25]} castShadow>
            <boxGeometry args={[4.45, 0.14, 3.9]} />
            <meshStandardMaterial map={teak.map} roughness={0.58} />
          </mesh>
        ))}
        {/* Rooftop sky-garden glass parapet */}
        <mesh position={[0, 5.26, 1.6]}>
          <boxGeometry args={[4.1, 0.48, 0.06]} />
          <meshPhysicalMaterial color="#b8e4f5" roughness={0.05} transparent opacity={0.38} reflectivity={0.95} />
        </mesh>
        {/* Architectural lobby entrance canopy */}
        <mesh position={[0, 1.18, 2.15]} castShadow>
          <boxGeometry args={[2.1, 0.1, 1.1]} />
          <meshStandardMaterial color="#202a33" metalness={0.65} roughness={0.35} />
        </mesh>
      </group>
    </DestinationPin>
  )
}

/* ---------- 6. NutriLink — Botanical Hydroponic Conservatory Dome ---------- */
function BotanicalConservatory({ showLabels, onClick }) {
  const glowRef = useRef()
  useFrame(() => {
    if (glowRef.current) glowRef.current.emissiveIntensity = 0.2 + world.night * 1.15
  })
  const baseH = getIslandHeight(LANDMARKS.nutrilink.x, LANDMARKS.nutrilink.z)

  return (
    <DestinationPin
      position={[LANDMARKS.nutrilink.x, baseH, LANDMARKS.nutrilink.z]}
      label={projects[2].name}
      subtitle="Botanical Conservatory"
      labelY={5.4}
      ring={3.8}
      showLabels={showLabels}
      onClick={onClick}
    >
      {/* Stone base plinth */}
      <mesh position={[0, -0.35, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[3.3, 3.6, 1.0, 32]} />
        <meshStandardMaterial color="#dfd9ce" roughness={0.84} />
      </mesh>
      {/* Teak entry portal vestibule facing the villa garden */}
      <mesh position={[0, 0.42, 3.05]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 1.05, 1.15]} />
        <meshPhysicalMaterial color="#96d4c4" roughness={0.08} transparent opacity={0.52} reflectivity={0.95} />
      </mesh>
      <mesh position={[0, 1.0, 3.12]} castShadow>
        <boxGeometry args={[1.95, 0.12, 1.45]} />
        <meshStandardMaterial color="#59422e" roughness={0.65} />
      </mesh>
      {/* Architectural glass geodesic dome */}
      <mesh position={[0, 0.16, 0]}>
        <sphereGeometry args={[2.95, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        <meshPhysicalMaterial
          color="#a8dfd0"
          roughness={0.08}
          metalness={0.12}
          reflectivity={0.95}
          transparent
          opacity={0.46}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* Crisp structural steel wireframe rib overlay */}
      <mesh position={[0, 0.16, 0]}>
        <icosahedronGeometry args={[2.98, 2]} />
        <meshStandardMaterial color="#2c4440" wireframe metalness={0.6} roughness={0.4} />
      </mesh>
      {/* Lush interior botanical terraces & soft grow light */}
      {[[-0.85, 0.45], [0.75, 0.55], [0.0, -0.8], [-0.4, -0.25], [0.9, -0.35]].map(([x, z], i) => (
        <group key={i} position={[x, 0.25, z]}>
          <mesh position={[0, 0.55 + (i % 2) * 0.25, 0]} castShadow>
            <dodecahedronGeometry args={[0.52 + (i % 3) * 0.08, 1]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#3a8c56' : '#58a862'} roughness={0.82} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.85, 0]}>
        <torusGeometry args={[1.15, 0.06, 8, 32]} />
        <meshStandardMaterial ref={glowRef} color="#d4ffe2" emissive="#8cf2b8" emissiveIntensity={0.2} />
      </mesh>
    </DestinationPin>
  )
}

/* ---------- 7. Arched Teak Bridge + Connected East Coral Islet (Journey) ---------- */
function BridgeAndIslet({ showLabels, onSelect }) {
  const weatheredTeak = useMemo(() => getTeakPBR('weathered', 1, 1), [])
  const sx = LANDMARKS.bridgeStart.x
  const sz = LANDMARKS.bridgeStart.z
  const ex = LANDMARKS.bridgeEnd.x
  const ez = LANDMARKS.bridgeEnd.z
  const hStart = useMemo(() => Math.max(0.75, getIslandHeight(sx, sz) + 0.15), [sx, sz])
  const hEnd = useMemo(() => Math.max(0.75, getIslandHeight(ex, ez) + 0.15), [ex, ez])

  const bridgePoint = (u) => {
    const x = sx + (ex - sx) * u
    const z = sz + (ez - sz) * u
    const base = hStart + (hEnd - hStart) * u
    const y = base + Math.sin(u * Math.PI) * 1.45
    return new THREE.Vector3(x, y, z)
  }

  const cableGeos = useMemo(() => {
    return [-0.72, 0.72].map((off) => {
      const pts = Array.from({ length: 16 }, (_, i) => {
        const p = bridgePoint(i / 15)
        p.z += off
        p.y += 0.85
        return p
      })
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.032, 6, false)
    })
  }, [])

  const isletH = getIslandHeight(LANDMARKS.islet.x, LANDMARKS.islet.z)
  const spots = [[-2.0, 0.8], [0.2, -1.9], [2.1, 0.9]]
  const tints = ['#4ec9e6', '#5ad6ad', '#7eb4f5']
  const crystalRefs = useRef([])

  useFrame(({ clock }) => {
    crystalRefs.current.forEach((m, i) => {
      if (!m) return
      m.rotation.y = clock.elapsedTime * 0.65 + i
      m.position.y = 1.75 + Math.sin(clock.elapsedTime * 1.3 + i * 1.4) * 0.14
    })
  })

  return (
    <group>
      {/* Arched teak boardwalk planks */}
      {Array.from({ length: 18 }, (_, i) => {
        const u = (i + 0.5) / 18
        const p = bridgePoint(u)
        return (
          <mesh key={i} position={[p.x, p.y, p.z]} castShadow receiveShadow>
            <boxGeometry args={[0.36, 0.1, 1.55]} />
            <meshStandardMaterial map={weatheredTeak.map} normalMap={weatheredTeak.normalMap} roughness={0.85} />
          </mesh>
        )
      })}
      {/* Posts & underwater pilings */}
      {[0, 0.25, 0.5, 0.75, 1].map((u, i) => {
        const p = bridgePoint(u)
        return [-0.72, 0.72].map((off) => (
          <group key={`${i}_${off}`}>
            <mesh position={[p.x, p.y + 0.45, p.z + off]} castShadow>
              <cylinderGeometry args={[0.055, 0.06, 0.95, 8]} />
              <meshStandardMaterial color="#594737" roughness={0.9} />
            </mesh>
            <mesh position={[p.x, p.y * 0.5 - 2.0, p.z + off]}>
              <cylinderGeometry args={[0.08, 0.095, p.y + 4.4, 8]} />
              <meshStandardMaterial color="#4a3c2f" roughness={0.95} />
            </mesh>
          </group>
        ))
      })}
      {/* Brushed stainless handrail cables */}
      {cableGeos.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color="#cdd8e0" metalness={0.85} roughness={0.22} />
        </mesh>
      ))}

      {/* Journey East Islet Milestones */}
      <group position={[LANDMARKS.islet.x, isletH, LANDMARKS.islet.z]}>
        {journey.map((j, i) => (
          <DestinationPin
            key={j.id}
            position={[spots[i][0], 0, spots[i][1]]}
            label={j.org}
            subtitle={i === 0 ? 'Internship' : 'Certification'}
            labelY={3.6}
            ring={1.4}
            showLabels={showLabels}
            onClick={() => onSelect({ type: 'journey', id: j.id })}
          >
            <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.62, 0.78, 1.0, 16]} />
              <meshStandardMaterial color="#e5e0d6" roughness={0.78} />
            </mesh>
            <mesh ref={(el) => (crystalRefs.current[i] = el)} position={[0, 1.75, 0]} castShadow>
              <octahedronGeometry args={[0.56]} />
              <meshPhysicalMaterial
                color={tints[i]}
                emissive={tints[i]}
                emissiveIntensity={0.35}
                roughness={0.1}
                metalness={0.15}
                clearcoat={1}
                transparent
                opacity={0.9}
              />
            </mesh>
          </DestinationPin>
        ))}
      </group>
    </group>
  )
}

export default function Architecture({ showLabels, onSelect }) {
  return (
    <group>
      <LuxuryVilla showLabels={showLabels} onClick={() => onSelect({ type: 'about' })} />
      <DockAndYacht showLabels={showLabels} onClick={() => onSelect({ type: 'contact' })} />
      <SkillObservatory showLabels={showLabels} onClick={() => onSelect({ type: 'skills' })} />
      <TravelPavilion showLabels={showLabels} onClick={() => onSelect({ type: 'project', id: 'travel' })} />
      <MooredSeaplane position={[LANDMARKS.seaplane.x, 0.05, LANDMARKS.seaplane.z]} />
      <ExecutiveAtrium showLabels={showLabels} onClick={() => onSelect({ type: 'project', id: 'employee' })} />
      <BotanicalConservatory showLabels={showLabels} onClick={() => onSelect({ type: 'project', id: 'nutrilink' })} />
      <BridgeAndIslet showLabels={showLabels} onSelect={onSelect} />
    </group>
  )
}

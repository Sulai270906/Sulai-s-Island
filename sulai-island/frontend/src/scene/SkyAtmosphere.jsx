import React, { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { world, smooth, seeded } from '../world'
import { getCloudPuffTexture } from './textures'

/* ---------- Physical Atmospheric Scattering Sky Dome ---------- */
const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vDir = normalize(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

const SKY_FRAG = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform float uGolden;
uniform float uNight;
uniform float uTime;

varying vec3 vDir;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = r * p * 2.03;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 dir = normalize(vDir);
  vec3 sun = normalize(uSunDir);
  float y = clamp(dir.y, -1.0, 1.0);

  // Smooth Rayleigh-style vertical gradient
  vec3 col = mix(uHorizon, uZenith, pow(max(y, 0.0), 0.52));
  if (y < 0.0) {
    col = mix(uHorizon, uGround, smoothstep(0.0, -0.25, y));
  }

  // Mie forward scattering atmospheric glow around the sun
  float sunCos = max(dot(dir, sun), 0.0);
  vec3 mieCol = mix(vec3(1.0, 0.94, 0.82), vec3(1.0, 0.62, 0.34), uGolden);
  float mie = pow(sunCos, 9.0) * 0.38 + pow(sunCos, 96.0) * 0.7;
  float sunDisc = smoothstep(0.9985, 0.9996, sunCos) * 4.2;
  float sunVis = smoothstep(-0.08, 0.14, sun.y);
  col += mieCol * (mie + sunDisc) * sunVis;

  // Soft horizon atmospheric warmth in golden hour
  float horizonBand = exp(-abs(y) * 9.0);
  col += vec3(1.0, 0.56, 0.30) * horizonBand * uGolden * 0.32 * (0.4 + 0.6 * sunCos);

  // Soft distant high-altitude cumulus horizon wisps painted right into the sky dome
  if (y > 0.025) {
    vec2 cuv = dir.xz / (y + 0.22) * 1.15 + vec2(uTime * 0.005, -uTime * 0.002);
    float c1 = fbm(cuv);
    float c2 = fbm(cuv * 2.2 + 7.4);
    float clouds = smoothstep(0.47, 0.78, c1 * 0.75 + c2 * 0.25);
    float cloudFade = smoothstep(0.025, 0.16, y) * smoothstep(0.95, 0.42, y);
    float cloudLit = smoothstep(0.32, 0.85, c1 + dot(dir, sun) * 0.25);
    vec3 cDark = mix(vec3(0.68, 0.77, 0.86), vec3(0.14, 0.20, 0.36), uNight);
    vec3 cBright = mix(vec3(1.0, 0.98, 0.95), vec3(1.0, 0.80, 0.62), uGolden);
    cBright = mix(cBright, vec3(0.28, 0.36, 0.56), uNight);
    vec3 cCol = mix(cDark, cBright, cloudLit);
    col = mix(col, cCol, clouds * cloudFade * mix(0.72, 0.25, uNight));
  }

  // Subtle moonlight glow at night
  float moonCos = max(dot(dir, -sun), 0.0);
  float moonDisc = smoothstep(0.9988, 0.9997, moonCos) * 2.6;
  float moonHalo = pow(moonCos, 32.0) * 0.35;
  col += vec3(0.78, 0.86, 1.0) * (moonDisc + moonHalo) * uNight;

  gl_FragColor = vec4(col, 1.0);
}
`

/* ---------- Subtle Crepuscular Volumetric God Rays ---------- */
const GODRAY_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewDir;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`
const GODRAY_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform vec3 uColor;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewDir;

void main() {
  float xFade = pow(max(sin(vUv.x * 3.14159265), 0.0), 1.9);
  float yFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.62, vUv.y);
  // Smoothly fade edge-on rays so zero flat-plane seams appear while orbiting
  float viewFade = pow(abs(dot(normalize(vNormalW), normalize(vViewDir))), 1.45);
  float shimmer = 0.75 + 0.25 * sin(vUv.x * 9.0 + uTime * 0.25);
  float a = xFade * yFade * viewFade * shimmer * uIntensity;
  gl_FragColor = vec4(uColor, a);
}
`

function GodRays({ quality }) {
  const refs = useRef([])
  const mats = useRef([])
  const shafts = useMemo(
    () => [
      { pos: [-16, 22, -4], rot: [0.12, 0.25, -0.58], size: [16, 54], alpha: 0.065 },
      { pos: [-8, 25, 2], rot: [0.08, 0.15, -0.54], size: [22, 60], alpha: 0.055 },
      { pos: [2, 23, -6], rot: [0.1, 0.3, -0.60], size: [14, 52], alpha: 0.048 },
      { pos: [-22, 20, 8], rot: [0.05, 0.1, -0.55], size: [18, 50], alpha: 0.042 },
    ],
    [],
  )

  useFrame(({ clock }) => {
    if (quality === 'low') return
    const dayFade = (1 - world.night) * (0.85 + world.golden * 0.55)
    mats.current.forEach((m, i) => {
      if (!m) return
      m.uniforms.uTime.value = clock.elapsedTime + i * 2.1
      m.uniforms.uIntensity.value = shafts[i].alpha * dayFade
    })
  })

  if (quality === 'low') return null

  return (
    <group>
      {shafts.map((s, i) => (
        <mesh
          key={i}
          ref={(el) => (refs.current[i] = el)}
          position={s.pos}
          rotation={s.rot}
          renderOrder={12}
        >
          <planeGeometry args={s.size} />
          <shaderMaterial
            ref={(el) => (mats.current[i] = el)}
            uniforms={{
              uTime: { value: 0 },
              uIntensity: { value: s.alpha },
              uColor: { value: new THREE.Color('#fff1cc') },
            }}
            vertexShader={GODRAY_VERT}
            fragmentShader={GODRAY_FRAG}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  )
}

/* ---------- Soft Drifting Cumulus Cloud Banks ---------- */
function VolumetricClouds({ quality }) {
  const puffTex = useMemo(() => getCloudPuffTexture(), [])
  const groupRefs = useRef([])
  const sharedMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: puffTex,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        fog: false,
        color: '#fffdf8',
      }),
    [puffTex],
  )
  const puffGeo = useMemo(() => new THREE.PlaneGeometry(1, 1), [])

  useEffect(() => {
    return () => {
      sharedMat.dispose()
      puffGeo.dispose()
    }
  }, [sharedMat, puffGeo])

  const clusters = useMemo(() => {
    const r = seeded(88)
    const count = quality === 'low' ? 7 : quality === 'balanced' ? 12 : 16
    const list = []
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (r() - 0.5) * 0.5
      const rad = 60 + r() * 115
      const x = Math.cos(ang) * rad
      const z = Math.sin(ang) * rad - 24
      const y = 36 + r() * 24
      const s = 18 + r() * 20
      const puffs = Array.from({ length: 5 }, (_, j) => ({
        ox: (j - 2) * s * 0.42 + (r() - 0.5) * s * 0.28,
        oy: (r() - 0.35) * s * 0.22,
        oz: (r() - 0.5) * s * 0.38,
        sc: s * (0.72 + r() * 0.52),
      }))
      list.push({ x, y, z, speed: 0.45 + r() * 0.55, puffs })
    }
    return list
  }, [quality])

  const dayTint = useMemo(() => new THREE.Color('#fffcf7'), [])
  const goldTint = useMemo(() => new THREE.Color('#ffd3a8'), [])
  const nightTint = useMemo(() => new THREE.Color('#324264'), [])

  useFrame(({ camera }, dt) => {
    sharedMat.color.copy(dayTint).lerp(goldTint, world.golden).lerp(nightTint, world.night * 0.85)
    sharedMat.opacity = 0.62 - world.night * 0.34
    groupRefs.current.forEach((g, i) => {
      if (!g) return
      g.position.x += clusters[i].speed * dt
      if (g.position.x > 195) g.position.x = -195
      g.children.forEach((m) => m.quaternion.copy(camera.quaternion))
    })
  })

  return (
    <group>
      {clusters.map((c, i) => (
        <group key={i} ref={(el) => (groupRefs.current[i] = el)} position={[c.x, c.y, c.z]}>
          {c.puffs.map((p, j) => (
            <mesh
              key={j}
              geometry={puffGeo}
              material={sharedMat}
              position={[p.ox, p.oy, p.oz]}
              scale={[p.sc, p.sc * 0.52, 1]}
            />
          ))}
        </group>
      ))}
    </group>
  )
}

/* ---------- Live Environment Map Generator for Physical IBL Reflections ---------- */
function SkyEnvironment({ skyMatRef }) {
  const { gl, scene } = useThree()
  const pmrem = useMemo(() => new THREE.PMREMGenerator(gl), [gl])
  const envScene = useMemo(() => new THREE.Scene(), [])
  const envSphere = useMemo(() => {
    const geo = new THREE.SphereGeometry(20, 24, 16)
    const mat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(-0.72, 0.52, -0.32).normalize() },
        uZenith: { value: new THREE.Color('#1d6fb8') },
        uHorizon: { value: new THREE.Color('#bfe3f5') },
        uGround: { value: new THREE.Color('#1c5d72') },
        uGolden: { value: 0 },
        uNight: { value: 0 },
        uTime: { value: 0 },
      },
    })
    return new THREE.Mesh(geo, mat)
  }, [])
  const rtRef = useRef(null)
  const lastBucket = useRef(-99)

  useEffect(() => {
    pmrem.compileEquirectangularShader()
    envScene.add(envSphere)
    return () => {
      if (rtRef.current) rtRef.current.dispose()
      pmrem.dispose()
    }
  }, [pmrem, envScene, envSphere])

  useFrame(() => {
    // Re-bake IBL cubemap smoothly whenever the sun time-of-day shifts significantly
    const bucket = Math.round((((world.t % 1) + 1) % 1) * 48)
    if (bucket === lastBucket.current || !skyMatRef.current) return
    lastBucket.current = bucket

    const src = skyMatRef.current.uniforms
    const dst = envSphere.material.uniforms
    dst.uSunDir.value.copy(src.uSunDir.value)
    dst.uZenith.value.copy(src.uZenith.value)
    dst.uHorizon.value.copy(src.uHorizon.value)
    dst.uGround.value.copy(src.uGround.value)
    dst.uGolden.value = src.uGolden.value
    dst.uNight.value = src.uNight.value

    const next = pmrem.fromScene(envScene, 0.03)
    if (rtRef.current) rtRef.current.dispose()
    rtRef.current = next
    scene.environment = next.texture
  })

  return null
}

/* ---------- Main Sky, Sun, Moon, Stars & Lighting ---------- */
export default function SkyAtmosphere({ quality = 'high' }) {
  const scene = useThree((s) => s.scene)
  const sunRef = useRef()
  const fillRef = useRef()
  const hemiRef = useRef()
  const skyMatRef = useRef()
  const starMatRef = useRef()

  const fog = useMemo(() => new THREE.FogExp2('#c3e4f4', 0.0028), [])

  const skyUniforms = useMemo(
    () => ({
      uSunDir: { value: new THREE.Vector3(-0.72, 0.52, -0.32).normalize() },
      uZenith: { value: new THREE.Color('#1d6fb8') },
      uHorizon: { value: new THREE.Color('#bfe3f5') },
      uGround: { value: new THREE.Color('#145066') },
      uGolden: { value: 0 },
      uNight: { value: 0 },
      uTime: { value: 0 },
    }),
    [],
  )

  const stars = useMemo(() => {
    const r = seeded(111)
    const count = 900
    const arr = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const th = r() * Math.PI * 2
      const ph = Math.acos(r() * 0.92 + 0.06)
      const R = 360
      arr[i * 3] = R * Math.sin(ph) * Math.cos(th)
      arr[i * 3 + 1] = R * Math.cos(ph)
      arr[i * 3 + 2] = R * Math.sin(ph) * Math.sin(th)
    }
    return arr
  }, [])

  const dayZenith = useMemo(() => new THREE.Color('#1a68b2'), [])
  const dayHorizon = useMemo(() => new THREE.Color('#bee3f4'), [])
  const dayGround = useMemo(() => new THREE.Color('#1b6376'), [])
  const goldZenith = useMemo(() => new THREE.Color('#3b5188'), [])
  const goldHorizon = useMemo(() => new THREE.Color('#f7bc8b'), [])
  const nightZenith = useMemo(() => new THREE.Color('#071128'), [])
  const nightHorizon = useMemo(() => new THREE.Color('#182a4d'), [])
  const warmSun = useMemo(() => new THREE.Color('#ffaa62'), [])
  const brightSun = useMemo(() => new THREE.Color('#fff2d6'), [])
  const hemiDay = useMemo(() => new THREE.Color('#c8ebff'), [])
  const hemiNight = useMemo(() => new THREE.Color('#304678'), [])

  useEffect(() => {
    scene.fog = fog
    return () => {
      scene.fog = null
    }
  }, [scene, fog])

  useFrame(({ clock }) => {
    world.t += (world.target - world.t) * 0.065
    const t = ((world.t % 1) + 1) % 1

    // Orient arc so t=0.22 places warm directional sunlight cleanly in the upper-left sky
    const a = t * Math.PI * 2
    const elev = Math.sin(a)
    const sx = -Math.cos(a) * 0.92 - 0.15
    const sy = elev
    const sz = -0.34 - Math.cos(a) * 0.12

    const len = Math.hypot(sx, sy, sz) || 1
    world.sunDir[0] = sx / len
    world.sunDir[1] = sy / len
    world.sunDir[2] = sz / len

    const night = smooth(0.14, -0.18, elev)
    const golden = smooth(0.45, 0.06, Math.abs(elev - 0.05)) * (1 - night * 0.85)
    world.night = night
    world.golden = golden

    const su = skyMatRef.current.uniforms
    su.uTime.value = clock.elapsedTime
    su.uSunDir.value.set(world.sunDir[0], world.sunDir[1], world.sunDir[2])
    su.uGolden.value = golden
    su.uNight.value = night
    su.uZenith.value.copy(dayZenith).lerp(goldZenith, golden).lerp(nightZenith, night)
    su.uHorizon.value.copy(dayHorizon).lerp(goldHorizon, golden).lerp(nightHorizon, night)
    su.uGround.value.copy(dayGround).lerp(nightZenith, night * 0.8)

    fog.color.copy(su.uHorizon.value)
    fog.density = 0.0024 + golden * 0.0008 + night * 0.0006

    // Warm directional sunlight from upper-left
    if (sunRef.current) {
      sunRef.current.position.set(world.sunDir[0] * 95, Math.max(world.sunDir[1], 0.05) * 95, world.sunDir[2] * 95)
      sunRef.current.intensity = smooth(-0.04, 0.34, elev) * 3.1 + night * 0.0
      sunRef.current.color.copy(brightSun).lerp(warmSun, golden * 0.9)
    }

    // Soft cool sky bounce fill / moonlight
    if (fillRef.current) {
      fillRef.current.position.set(-world.sunDir[0] * 70, Math.max(-world.sunDir[1], 0.35) * 70, 50)
      fillRef.current.intensity = 0.45 * (1 - night) + 0.72 * night
    }

    if (hemiRef.current) {
      hemiRef.current.color.copy(hemiDay).lerp(hemiNight, night)
      hemiRef.current.intensity = 0.42 + 0.58 * (1 - night)
    }

    if (starMatRef.current) {
      starMatRef.current.opacity = smooth(0.25, 0.9, night) * 0.95
    }
  })

  const shadowSize = quality === 'low' ? 1024 : 2048

  return (
    <>
      <mesh renderOrder={-10}>
        <sphereGeometry args={[420, 48, 32]} />
        <shaderMaterial
          ref={skyMatRef}
          uniforms={skyUniforms}
          vertexShader={SKY_VERT}
          fragmentShader={SKY_FRAG}
          side={THREE.BackSide}
          depthWrite={false}
          fog={false}
        />
      </mesh>

      <SkyEnvironment skyMatRef={skyMatRef} />

      <hemisphereLight ref={hemiRef} color="#c8ebff" groundColor="#4b6b58" intensity={0.95} />

      <directionalLight
        ref={sunRef}
        castShadow={quality !== 'low'}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-52}
        shadow-camera-right={52}
        shadow-camera-top={48}
        shadow-camera-bottom={-48}
        shadow-camera-near={10}
        shadow-camera-far={210}
        shadow-bias={-0.00035}
        shadow-normalBias={0.04}
      />

      <directionalLight ref={fillRef} color="#9bc0f0" intensity={0.45} />

      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={stars.length / 3} array={stars} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial
          ref={starMatRef}
          color="#eef4ff"
          size={1.6}
          sizeAttenuation={false}
          transparent
          opacity={0}
          depthWrite={false}
          fog={false}
        />
      </points>

      <VolumetricClouds quality={quality} />
      <GodRays quality={quality} />
    </>
  )
}

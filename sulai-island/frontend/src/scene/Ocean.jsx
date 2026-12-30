import React, { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getTerrainHeightmapTexture, TERRAIN_SIZE, LANDMARKS } from './terrain'
import { world } from '../world'

const OCEAN_VERT = /* glsl */ `
uniform float uTime;
uniform sampler2D uHeightmap;
uniform float uTerrainSize;

varying vec3 vWorldPos;
varying float vDepth;
varying float vWaveHeight;

float decodeHeight(vec4 enc) {
  float hCoarse = enc.r * 34.0 - 16.0;
  float hFine = enc.g * 7.0 - 4.5;
  // Blend seamlessly to high-precision shallow range near coastline & lagoon (no bilinear wrap ridges)
  float shallowBlend = smoothstep(-5.2, -4.0, hCoarse) * smoothstep(3.2, 2.0, hCoarse);
  return mix(hCoarse, hFine, shallowBlend);
}

float sampleTerrainH(vec2 xz) {
  vec2 uv = xz / uTerrainSize + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return -15.5;
  return decodeHeight(texture2D(uHeightmap, uv));
}

vec3 gerstner(vec2 pos, vec2 dir, float steep, float wavelength, float speed, float t) {
  float k = 6.283185 / wavelength;
  float c = sqrt(9.8 / k) * speed;
  vec2 d = normalize(dir);
  float f = k * (dot(d, pos) - c * t);
  float a = steep / k;
  return vec3(d.x * a * cos(f), a * sin(f), d.y * a * cos(f));
}

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float terrainH = sampleTerrainH(wp.xz);
  float depth = max(0.0, -terrainH);
  float shoreAtten = smoothstep(0.0, 3.8, depth);

  vec3 wave = vec3(0.0);
  wave += gerstner(wp.xz, vec2(0.82, 0.57), 0.085, 22.0, 0.72, uTime);
  wave += gerstner(wp.xz, vec2(-0.35, 0.93), 0.065, 13.5, 0.85, uTime);
  wave += gerstner(wp.xz, vec2(0.6, -0.78), 0.045, 8.2, 0.95, uTime);
  wave += gerstner(wp.xz, vec2(-0.88, -0.46), 0.032, 4.9, 1.1, uTime);

  // Fade wave displacement far toward the horizon to keep the horizon crisp
  float distFade = 1.0 - smoothstep(140.0, 360.0, length(wp.xz));
  wp.y += wave.y * (0.28 + 0.72 * shoreAtten) * distFade;
  wp.xz += wave.xz * 0.35 * shoreAtten * distFade;

  vWorldPos = wp.xyz;
  vDepth = -terrainH;
  vWaveHeight = wave.y;

  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

const OCEAN_FRAG = /* glsl */ `
uniform float uTime;
uniform sampler2D uHeightmap;
uniform float uTerrainSize;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uFogColor;
uniform float uNight;
uniform float uGolden;
uniform vec2 uYachtPos;
uniform vec2 uSeaplanePos;
uniform vec2 uDockStart;
uniform vec2 uDockEnd;

varying vec3 vWorldPos;
varying float vDepth;
varying float vWaveHeight;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.07;
    a *= 0.5;
  }
  return v;
}

// High-frequency scrolling water height for crisp capillary wave normals
float rippleHeight(vec2 p, float t) {
  float h = 0.0;
  h += fbm(p * 0.24 + vec2(t * 0.22, -t * 0.14)) * 0.55;
  h += fbm(p * 0.58 + vec2(-t * 0.28, t * 0.19) + 13.7) * 0.28;
  h += fbm(p * 1.45 + vec2(t * 0.42, t * 0.31) + 27.1) * 0.12;
  return h;
}

vec3 calcWaterNormal(vec2 p, float t, float strength) {
  float e = 0.18;
  float hc = rippleHeight(p, t);
  float hx = rippleHeight(p + vec2(e, 0.0), t);
  float hz = rippleHeight(p + vec2(0.0, e), t);
  return normalize(vec3((hc - hx) * strength, 1.0, (hc - hz) * strength));
}

// Animated underwater caustic web
float caustics(vec2 p, float t) {
  vec2 p1 = p * 0.68 + vec2(t * 0.18, -t * 0.12);
  vec2 p2 = p * 0.92 + vec2(-t * 0.15, t * 0.21) + 5.2;
  float c1 = abs(noise(p1 * 2.4) - 0.5);
  float c2 = abs(noise(p2 * 2.1) - 0.5);
  float net = pow(clamp(1.0 - min(c1, c2) * 5.2, 0.0, 1.0), 2.4);
  return net;
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  vec2 xz = vWorldPos.xz;
  float camDist = length(cameraPosition - vWorldPos);

  // Sample smooth dual-range heightmap & coral reef density
  vec2 hUv = xz / uTerrainSize + 0.5;
  float depth = 15.5;
  float reefMask = 0.0;
  if (hUv.x >= 0.0 && hUv.x <= 1.0 && hUv.y >= 0.0 && hUv.y <= 1.0) {
    vec4 enc = texture2D(uHeightmap, hUv);
    float hCoarse = enc.r * 34.0 - 16.0;
    float hFine = enc.g * 7.0 - 4.5;
    float shallowBlend = smoothstep(-5.2, -4.0, hCoarse) * smoothstep(3.2, 2.0, hCoarse);
    float th = mix(hCoarse, hFine, shallowBlend);
    depth = -th;
    reefMask = enc.b;
  }

  // Discard pixels well inside the dry terrain (small margin lets foam hug beach)
  if (depth < -0.22) discard;

  float posDepth = max(0.0, depth);
  float normalStrength = mix(1.55, 0.55, smoothstep(35.0, 260.0, camDist));
  vec3 N = calcWaterNormal(xz, uTime, normalStrength);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSunDir);

  // Physical Schlick Fresnel
  float NoV = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = 0.028 + 0.972 * pow(1.0 - NoV, 5.0);

  // Optical Beer-Lambert water color transition:
  // crystal aquamarine shallow -> vibrant tropical turquoise -> deep sapphire offshore
  vec3 shallowCol = vec3(0.14, 0.80, 0.78);
  vec3 midLagoon  = vec3(0.04, 0.50, 0.64);
  vec3 deepOcean  = vec3(0.015, 0.13, 0.30);

  // Dim ocean absorption naturally at sunset / night
  float dayLit = mix(1.0, 0.18, uNight);
  shallowCol *= dayLit;
  midLagoon  *= dayLit;
  deepOcean  *= dayLit;

  vec3 trans = mix(shallowCol, midLagoon, smoothstep(0.3, 3.8, posDepth));
  trans = mix(trans, deepOcean, smoothstep(3.2, 11.5, posDepth));

  // Refracted coral sand seabed & dark teal reef formations visible through shallow water
  float refrAmt = clamp(posDepth * 0.25, 0.0, 0.9);
  vec2 refrUv = clamp(hUv + N.xz * 0.008 * refrAmt, 0.0, 1.0);
  float reefAtRefr = texture2D(uHeightmap, refrUv).b;
  float coralPatch = smoothstep(0.50, 0.74, reefAtRefr) * smoothstep(0.4, 2.2, posDepth) * smoothstep(8.5, 3.0, posDepth);

  vec3 coralSandBed = vec3(0.86, 0.83, 0.74) * dayLit;
  vec3 coralRockBed = vec3(0.11, 0.30, 0.30) * dayLit;
  vec3 seabed = mix(coralSandBed, coralRockBed, coralPatch * 0.82);

  // Animated bright sunlight caustics dancing on shallow coral sand
  float cVal = caustics(xz + N.xz * 0.65, uTime);
  float cMask = smoothstep(6.2, 0.4, posDepth) * smoothstep(0.05, 0.55, posDepth) * (1.0 - coralPatch * 0.45);
  seabed += uSunColor * cVal * cMask * 0.42 * (1.0 - uNight * 0.85);

  // Beer-Lambert clarity blend between visible seabed and water column
  float clarity = exp(-posDepth * 0.34);
  vec3 waterBody = mix(trans, seabed, clarity * 0.78);

  // Subsurface scattering (glowing cyan crests backlit by the sun)
  float sss = pow(clamp(dot(V, -L + N * 0.45), 0.0, 1.0), 3.0) * smoothstep(-0.2, 0.4, vWaveHeight + 0.15);
  waterBody += vec3(0.06, 0.42, 0.42) * sss * (0.65 + 0.5 * uGolden) * (1.0 - uNight);

  // Sky + soft cumulus cloud reflection
  vec3 R = reflect(-V, N);
  float ry = clamp(R.y, 0.0, 1.0);
  vec3 reflSky = mix(uSkyHorizon, uSkyZenith, pow(ry, 0.55));
  vec2 cloudUv = R.xz / (max(ry, 0.08) + 0.22) * 0.32 + vec2(uTime * 0.008, uTime * 0.004);
  float cloudRefl = smoothstep(0.50, 0.78, fbm(cloudUv)) * smoothstep(0.0, 0.25, ry);
  reflSky = mix(reflSky, mix(vec3(1.0, 0.99, 0.96), vec3(1.0, 0.78, 0.62), uGolden), cloudRefl * 0.45 * (1.0 - uNight * 0.85));

  // Crisp GGX-inspired solar specular sparkle + broad golden sun sheen
  vec3 H = normalize(L + V);
  float NoH = max(dot(N, H), 0.0);
  float specSharp = pow(NoH, 420.0) * 3.4;
  float specBroad = pow(NoH, 48.0) * 0.42;
  vec3 sunGlint = uSunColor * (specSharp + specBroad) * smoothstep(-0.05, 0.18, L.y);

  vec3 color = mix(waterBody, reflSky, clamp(fresnel * 0.82, 0.04, 0.88));
  color += sunGlint;

  // Animated lacy shoreline surf foam synchronized with wave phase
  float foamNoise = fbm(xz * 0.62 + vec2(uTime * 0.16, -uTime * 0.12));
  float fineFoam = fbm(xz * 2.1 - vec2(uTime * 0.25, uTime * 0.18));
  float waveBand = sin(posDepth * 5.8 - uTime * 2.1 + foamNoise * 3.4) * 0.5 + 0.5;
  float outerSurf = smoothstep(2.4, 0.18, posDepth) * smoothstep(0.68, 0.96, waveBand + fineFoam * 0.24 - 0.16);
  float shoreLip = smoothstep(0.62, 0.02, posDepth) * smoothstep(0.26, 0.72, foamNoise + fineFoam * 0.35);

  // Subtle white waterline wake around the moored yacht (aligned to -0.18 rad hull), seaplane, and wooden dock
  vec2 ydRaw = (xz - uYachtPos);
  float cy = cos(0.18), sy = sin(0.18);
  vec2 yd = vec2(ydRaw.x * cy - ydRaw.y * sy, ydRaw.x * sy + ydRaw.y * cy);
  float yachtDist = length(vec2(yd.x / 1.85, yd.y / 4.65));
  float yachtFoam = smoothstep(1.22, 0.80, yachtDist) * smoothstep(0.45, 0.78, yachtDist) * (0.45 + 0.55 * fineFoam);
  float planeDist = length((xz - uSeaplanePos) / vec2(2.6, 2.2));
  float planeFoam = smoothstep(1.15, 0.72, planeDist) * smoothstep(0.42, 0.72, planeDist) * (0.35 + 0.65 * fineFoam);
  float dockDist = sdSegment(xz, uDockStart, uDockEnd);
  float dockFoam = smoothstep(1.35, 0.65, dockDist) * smoothstep(0.58, 0.85, foamNoise) * 0.35 * smoothstep(0.2, 1.0, posDepth);

  float foam = clamp(shoreLip * 0.92 + outerSurf * 0.68 + yachtFoam * 0.5 + planeFoam * 0.38 + dockFoam, 0.0, 1.0);
  vec3 foamCol = mix(vec3(0.96, 0.98, 1.0), vec3(0.42, 0.52, 0.66), uNight * 0.75);
  color = mix(color, foamCol, foam * 0.86);

  // Alpha feathers seamlessly onto the wet shoreline sand
  float alpha = smoothstep(-0.18, 0.24, depth);
  alpha = clamp(max(alpha, foam * 0.85), 0.0, 1.0);

  // Atmospheric distance haze blending smoothly into the ocean horizon
  float fogAmt = smoothstep(78.0, 340.0, camDist);
  color = mix(color, uFogColor, fogAmt * 0.92);

  gl_FragColor = vec4(color, alpha);
}
`

export default function Ocean({ segments = 192 }) {
  const matRef = useRef()
  const heightmap = useMemo(() => getTerrainHeightmapTexture(), [])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uHeightmap: { value: heightmap },
      uTerrainSize: { value: TERRAIN_SIZE },
      uSunDir: { value: new THREE.Vector3(-0.72, 0.52, -0.32).normalize() },
      uSunColor: { value: new THREE.Color('#fff1d2') },
      uSkyZenith: { value: new THREE.Color('#1d6fb8') },
      uSkyHorizon: { value: new THREE.Color('#b6dff2') },
      uFogColor: { value: new THREE.Color('#b6dff2') },
      uNight: { value: 0 },
      uGolden: { value: 0 },
      uYachtPos: { value: new THREE.Vector2(LANDMARKS.yacht.x, LANDMARKS.yacht.z) },
      uSeaplanePos: { value: new THREE.Vector2(LANDMARKS.seaplane.x, LANDMARKS.seaplane.z) },
      uDockStart: { value: new THREE.Vector2(LANDMARKS.dockShore.x, LANDMARKS.dockShore.z) },
      uDockEnd: { value: new THREE.Vector2(LANDMARKS.dockEnd.x, LANDMARKS.dockEnd.z) },
    }),
    [heightmap],
  )

  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(760, 760, segments, segments)
    g.rotateX(-Math.PI / 2)
    return g
  }, [segments])

  const dayZenith = useMemo(() => new THREE.Color('#1c6ab5'), [])
  const dayHorizon = useMemo(() => new THREE.Color('#bae2f4'), [])
  const goldZenith = useMemo(() => new THREE.Color('#3b558c'), [])
  const goldHorizon = useMemo(() => new THREE.Color('#f4ba8c'), [])
  const nightZenith = useMemo(() => new THREE.Color('#09142c'), [])
  const nightHorizon = useMemo(() => new THREE.Color('#1c2f54'), [])
  const sunWarm = useMemo(() => new THREE.Color('#ffae6b'), [])
  const sunDay = useMemo(() => new THREE.Color('#fff3da'), [])
  const moonTint = useMemo(() => new THREE.Color('#a4c0ff'), [])

  useFrame(({ clock }) => {
    const m = matRef.current
    if (!m) return
    m.uniforms.uTime.value = clock.elapsedTime
    m.uniforms.uSunDir.value.set(world.sunDir[0], world.sunDir[1], world.sunDir[2]).normalize()
    m.uniforms.uNight.value = world.night
    m.uniforms.uGolden.value = world.golden

    const z = m.uniforms.uSkyZenith.value
    const h = m.uniforms.uSkyHorizon.value
    z.copy(dayZenith).lerp(goldZenith, world.golden).lerp(nightZenith, world.night)
    h.copy(dayHorizon).lerp(goldHorizon, world.golden).lerp(nightHorizon, world.night)
    m.uniforms.uFogColor.value.copy(h)

    const sc = m.uniforms.uSunColor.value
    sc.copy(sunDay).lerp(sunWarm, world.golden).lerp(moonTint, world.night)
  })

  return (
    <mesh geometry={geo} position={[0, 0, 0]} renderOrder={1}>
      <shaderMaterial
        ref={matRef}
        uniforms={uniforms}
        vertexShader={OCEAN_VERT}
        fragmentShader={OCEAN_FRAG}
        transparent
        depthWrite={true}
      />
    </mesh>
  )
}

import React, { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { seeded } from '../world'

/* ---------- Gently Soaring Coastal Seabirds over the Lagoon ---------- */
function Seabird({ radius, height, speed, phase, dir }) {
  const g = useRef()
  const leftWing = useRef()
  const rightWing = useRef()

  useFrame(({ clock }) => {
    const t = clock.elapsedTime * speed + phase
    const ang = t * dir
    const x = Math.cos(ang) * radius + 4
    const z = Math.sin(ang) * (radius * 0.72) + 8
    const y = height + Math.sin(t * 2.1) * 0.65
    g.current.position.set(x, y, z)
    g.current.rotation.y = -ang + (dir > 0 ? Math.PI : 0)
    g.current.rotation.z = dir * 0.14
    const flap = Math.sin(clock.elapsedTime * 5.2 + phase * 3.0)
    const glide = Math.sin(clock.elapsedTime * 0.7 + phase) > 0.1 ? 1 : 0.18
    const wingAngle = flap * 0.42 * glide
    leftWing.current.rotation.z = wingAngle
    rightWing.current.rotation.z = -wingAngle
  })

  return (
    <group ref={g} scale={0.55}>
      <mesh rotation-x={Math.PI / 2}>
        <capsuleGeometry args={[0.08, 0.34, 4, 6]} />
        <meshStandardMaterial color="#f5f8fc" roughness={0.7} />
      </mesh>
      <group ref={leftWing}>
        <mesh position={[-0.42, 0.02, 0]} rotation-y={-0.12}>
          <boxGeometry args={[0.84, 0.025, 0.18]} />
          <meshStandardMaterial color="#ffffff" roughness={0.65} />
        </mesh>
      </group>
      <group ref={rightWing}>
        <mesh position={[0.42, 0.02, 0]} rotation-y={0.12}>
          <boxGeometry args={[0.84, 0.025, 0.18]} />
          <meshStandardMaterial color="#ffffff" roughness={0.65} />
        </mesh>
      </group>
    </group>
  )
}

export default function Wildlife({ quality = 'high' }) {
  const birds = useMemo(() => {
    const r = seeded(303)
    const count = quality === 'low' ? 3 : 6
    return Array.from({ length: count }, (_, i) => ({
      radius: 18 + r() * 18,
      height: 14 + r() * 11,
      speed: 0.11 + r() * 0.07,
      phase: (i / count) * Math.PI * 2,
      dir: i % 2 === 0 ? 1 : -1,
    }))
  }, [quality])

  return (
    <group>
      {birds.map((b, i) => (
        <Seabird key={i} {...b} />
      ))}
    </group>
  )
}

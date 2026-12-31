import { Component, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import LAND from '../data/land.json'
import { buildDots, isCoast, latLngToVec, project } from './geo'
import { reducedMotion } from './hooks'

// react-three-fiber still builds the deprecated Clock; keep that one notice out of the console.
THREE.setConsoleFunction((type, message, ...rest) => {
  if (!String(message).includes('Clock')) console[type](message, ...rest)
})

const lineGeometry = (points) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3))

function useWorld() {
  return useMemo(() => {
    const coast = []
    for (const ring of LAND)
      for (let i = 0; i + 3 < ring.length; i += 2) {
        const [x1, y1, x2, y2] = [ring[i] / 10, ring[i + 1] / 10, ring[i + 2] / 10, ring[i + 3] / 10]
        if (isCoast(x1, y1, x2, y2)) coast.push(...latLngToVec(y1, x1, 1.003), ...latLngToVec(y2, x2, 1.003))
      }
    const grid = []
    for (let lat = -60; lat <= 60; lat += 30)
      for (let lng = -180; lng < 180; lng += 4) grid.push(...latLngToVec(lat, lng, 1.001), ...latLngToVec(lat, lng + 4, 1.001))
    for (let lng = -180; lng < 180; lng += 30)
      for (let lat = -88; lat < 88; lat += 4) grid.push(...latLngToVec(lat, lng, 1.001), ...latLngToVec(lat + 4, lng, 1.001))
    return { coast: lineGeometry(coast), grid: lineGeometry(grid), dots: lineGeometry(buildDots(LAND)) }
  }, [])
}

/** Round, constant-size-in-world points that fade out towards the far side. */
const dotMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { size: { value: 1 } },
    vertexShader: `uniform float size; varying float facing;
      void main() { vec4 p = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normalize(position));
        facing = dot(n, normalize(-p.xyz));
        gl_Position = projectionMatrix * p; gl_PointSize = size / -p.z * (.55 + .45 * max(facing, 0.)); }`,
    fragmentShader: `varying float facing;
      void main() { float d = length(gl_PointCoord - .5); if (d > .5 || facing < .02) discard;
        gl_FragColor = vec4(mix(vec3(.34,.25,.10), vec3(.93,.74,.36), facing), smoothstep(.5,.36,d) * (.35 + .65 * facing)); }`,
  })
const haloMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 n; varying vec3 v; void main() { vec4 p = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec3 n; varying vec3 v; void main() { float f = pow(clamp(dot(-n, v) * 2.1, 0., 1.), 3.); gl_FragColor = vec4(.89,.69,.30, f * .2); }`,
  })

function Planet({ places, active, onLabels, drag }) {
  const world = useWorld()
  const dots = useMemo(() => dotMaterial(), [])
  const halo = useMemo(() => haloMaterial(), [])
  const group = useRef(null)
  const ring = useRef(null)
  const pose = useRef(null)
  const cloud = useRef(null)
  useEffect(() => () => [world.coast, world.grid, world.dots, dots, halo].forEach((x) => x.dispose()), [world, dots, halo])

  useFrame(({ clock, camera, size, gl }, dt) => {
    const [yaw, pitch] = drag.current.target
    const still = reducedMotion()
    if (!pose.current) pose.current = still ? [yaw, pitch] : [yaw - 70, pitch * 0.3]
    const k = still ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * (drag.current.held ? 18 : 2.6))
    const turn = drag.current.held || drag.current.free ? yaw - pose.current[0] : ((yaw - pose.current[0] + 540) % 360 + 360) % 360 - 180
    pose.current[0] += turn * k
    pose.current[1] += (pitch - pose.current[1]) * k
    const g = group.current
    g.rotation.set(THREE.MathUtils.degToRad(pose.current[1]), THREE.MathUtils.degToRad(pose.current[0]), 0)
    g.updateMatrixWorld()
    // Keep the globe inside the shorter side of the stage.
    const fit = Math.min(1, size.width / size.height)
    const z = 1.2 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * fit)
    if (Math.abs(camera.position.z - z) > 1e-4) camera.position.z = z
    camera.updateMatrixWorld()
    cloud.current.material.uniforms.size.value = (gl.domElement.height * 0.0085) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    if (ring.current) {
      const t = still ? 0.4 : (clock.elapsedTime * 0.55) % 1
      ring.current.scale.setScalar(1 + t * 2.4)
      ring.current.material.opacity = 0.9 * (1 - t)
    }
    const v = new THREE.Vector3()
    onLabels(
      places.map((p) => {
        v.fromArray(latLngToVec(p.lat, p.lng, 1.01)).applyMatrix4(g.matrixWorld)
        const front = v.dot(camera.position.clone().sub(v)) > 0.05
        v.project(camera)
        return [((v.x + 1) / 2) * size.width, ((1 - v.y) / 2) * size.height, front]
      }),
    )
  })

  const pin = latLngToVec(active.lat, active.lng, 1.012)
  const out = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...pin).normalize())
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[-3, 3, 4]} intensity={2.4} color="#ffe6b8" />
      <mesh scale={1.17} material={halo}><sphereGeometry args={[1, 64, 48]} /></mesh>
      <group ref={group}>
        <mesh><sphereGeometry args={[0.997, 96, 64]} /><meshStandardMaterial color="#14161c" roughness={0.62} metalness={0.45} /></mesh>
        <lineSegments geometry={world.grid}><lineBasicMaterial color="#8a7340" transparent opacity={0.16} /></lineSegments>
        <points ref={cloud} geometry={world.dots} material={dots} />
        <lineSegments geometry={world.coast}><lineBasicMaterial color="#e3b04b" transparent opacity={0.75} /></lineSegments>
        {places.map((p) => (
          <mesh key={p.key} position={latLngToVec(p.lat, p.lng, 1.008)}>
            <sphereGeometry args={[p.key === active.key ? 0.017 : 0.01, 16, 12]} />
            <meshBasicMaterial color={p.key === active.key ? '#ffffff' : '#7fd8c0'} />
          </mesh>
        ))}
        <mesh ref={ring} position={pin} quaternion={out}><ringGeometry args={[0.024, 0.029, 48]} /><meshBasicMaterial color="#ffffff" transparent side={THREE.DoubleSide} depthWrite={false} /></mesh>
      </group>
    </>
  )
}

/** Same data without WebGL. */
function FlatMap({ places, active, onPick }) {
  const d = LAND.map((r) => {
    let s = ''
    for (let i = 0; i < r.length; i += 2) s += `${i ? 'L' : 'M'}${project(r[i + 1] / 10, r[i] / 10).join(' ')}`
    return `${s}Z`
  }).join('')
  return (
    <div className="flatmap">
      <svg viewBox="0 0 360 180" role="img" aria-label={`World map. ${active.label}`}>
        <path d={d} fillRule="evenodd" />
        {places.map((p) => {
          const [x, y] = project(p.lat, p.lng)
          return <circle key={p.key} cx={x} cy={y} r={p.key === active.key ? 3 : 1.6} className={p.key === active.key ? 'is-on' : ''} onClick={() => onPick(p)} />
        })}
      </svg>
    </div>
  )
}

class Fallback extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

const webgl = () => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return Boolean(gl)
  } catch {
    return false
  }
}

export default function Globe({ places, active, onPick }) {
  const [supported] = useState(webgl)
  const labels = useRef([])
  const drag = useRef({ target: [-active.lng - 90, active.lat], held: false, free: false, x: 0, y: 0 })
  // Fly to a place whenever the target changes.
  useEffect(() => {
    drag.current.target = [-active.lng - 90, active.lat]
    drag.current.free = false
  }, [active])
  const [visible, setVisible] = useState(() => !document.hidden)
  useEffect(() => {
    const f = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])
  // Names give way to the selected one, then to earlier ones, instead of piling up.
  const place = (spots) => {
    const taken = []
    const order = spots.map((_, i) => i).sort((a, b) => (places[b].key === active.key) - (places[a].key === active.key) || a - b)
    for (const i of order) {
      const el = labels.current[i]
      if (!el) continue
      const [x, y, front] = spots[i]
      const [w, h] = [places[i].city.length * 8 + 22, 30]
      const free = front && taken.every(([a, b, c]) => x + w < a || a + c < x || Math.abs(y - b) > h)
      if (free) taken.push([x, y, w])
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      el.style.visibility = free ? 'visible' : 'hidden'
    }
  }
  const down = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    Object.assign(drag.current, { held: true, free: true, x: e.clientX, y: e.clientY })
  }
  const move = (e) => {
    const d = drag.current
    if (!d.held) return
    d.target = [d.target[0] + (e.clientX - d.x) * 0.32, Math.max(-85, Math.min(85, d.target[1] + (e.clientY - d.y) * 0.32))]
    Object.assign(d, { x: e.clientX, y: e.clientY })
  }
  const up = () => (drag.current.held = false)
  const flat = <FlatMap places={places} active={active} onPick={onPick} />
  if (!supported) return flat
  return (
    <Fallback fallback={flat}>
      <div className="globe" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <Canvas dpr={[1, 2]} camera={{ fov: 32, position: [0, 0, 4], near: 0.1, far: 20 }} frameloop={visible ? 'always' : 'never'} aria-label={`Globe turned to ${active.city}`} role="img">
          <Planet places={places} active={active} onLabels={place} drag={drag} />
        </Canvas>
        <div className="globe__labels">
          {places.map((p, i) => (
            <button
              key={p.key}
              type="button"
              ref={(el) => {
                labels.current[i] = el
              }}
              className={`pin ${p.key === active.key ? 'is-on' : ''}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onPick(p)}
            >
              {p.city}
            </button>
          ))}
        </div>
      </div>
    </Fallback>
  )
}

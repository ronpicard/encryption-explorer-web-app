import { useCallback, useEffect, useRef, useState } from 'react'
import { BAD_BASIS, GOOD_BASIS, LWE, lweDecrypt, lweEncrypt, lweKeygen, nearestPoint, roundToLattice, solveLinear } from '../crypto/lattice'
import { reducedMotion, useCanvas, usePlayer, useSticky } from '../ui/hooks'
import { Caption, Icon, Range, Segmented, Transport } from '../ui/parts'

const { q } = LWE
const Num = ({ v, kind, on, hide, signed }) => (
  <span className={`num num--${kind} ${on === false ? 'is-off' : ''}`} style={{ '--v': signed ? 0 : v / q }}>
    {hide ? '' : signed && v > 0 ? `+${v}` : v}
  </span>
)

function Dial({ raw, show, bit }) {
  const a = (raw / q) * 360
  const arc = (from, to, r) => {
    const pt = (t) => [150 + r * Math.sin((t * Math.PI) / 180), 150 - r * Math.cos((t * Math.PI) / 180)]
    const [s, e] = [pt(from), pt(to)]
    return `M${s}A${r} ${r} 0 0 1 ${e}`
  }
  return (
    <svg className="dial" viewBox="0 0 300 300" role="img" aria-label={show ? `v minus u times s is ${raw}, which reads as bit ${bit}` : 'Decryption dial'}>
      <path d={arc(-88, 88, 128)} className={`dial__zone ${show && bit === 0 ? 'is-on' : ''}`} />
      <path d={arc(92, 268, 128)} className={`dial__zone ${show && bit === 1 ? 'is-on' : ''}`} />
      <circle cx="150" cy="150" r="108" className="dial__ticks" pathLength={q} />
      <text x="150" y="70" className="dial__t">0</text>
      <text x="150" y="232" className="dial__t">1</text>
      <text x="150" y="98" className="dial__s">near 0</text>
      <text x="150" y="204" className="dial__s">near {Math.floor(q / 2)}</text>
      <g style={{ transform: `rotate(${show ? a : 90}deg)`, opacity: show ? 1 : 0.2 }} className="dial__needle">
        <path d="M150 158L146 150 150 44 154 150z" />
      </g>
      <circle cx="150" cy="150" r="24" className="dial__hub" />
      <text x="150" y="150" className="dial__v">{show ? raw : '?'}</text>
    </svg>
  )
}

function Machine() {
  const [noise, setNoise] = useSticky('pqc.noise', 2)
  const [bit, setBit] = useSticky('pqc.bit', 1)
  const [seed, setSeed] = useSticky('pqc.seed', 5)
  const key = lweKeygen(noise, seed)
  const ct = lweEncrypt(key, bit, seed)
  const { raw, bit: got } = lweDecrypt(key.s, ct)
  const cracked = noise === 0 ? solveLinear(key.A, key.b) : null
  const player = usePlayer(5, { ms: 2600, resetKey: `${seed}${bit}`, start: 0 })
  const s = player.i
  const picked = (i) => (s >= 3 ? ct.r[i] === 1 : undefined)
  const total = key.e.reduce((t, e, i) => t + e * ct.r[i], 0)
  return (
    <>
      <div className="bench bench--lwe">
        <div className="lwe">
          <div className="mat mat--A"><h3>A <small>public, random</small></h3>
            <div className="mat__g" style={{ '--n': 4 }}>{key.A.map((row, i) => row.map((v, j) => <Num key={`${i}${j}`} v={v} kind="pub" on={picked(i)} />))}</div>
          </div>
          <span className="lwe__op">·</span>
          <div className="mat"><h3>s <small>secret</small></h3>
            <div className="mat__g" style={{ '--n': 1 }}>{key.s.map((v, i) => <Num key={i} v={v} kind="key" />)}</div>
          </div>
          <span className="lwe__op">+</span>
          <div className={`mat ${s < 1 ? 'is-wait' : ''}`}><h3>e <small>noise</small></h3>
            <div className="mat__g" style={{ '--n': 1 }}>{key.e.map((v, i) => <Num key={i} v={v} kind="noise" signed hide={s < 1} on={picked(i)} />)}</div>
          </div>
          <span className="lwe__op">=</span>
          <div className={`mat ${s < 2 ? 'is-wait' : ''}`}><h3>b <small>public</small></h3>
            <div className="mat__g" style={{ '--n': 1 }}>{key.b.map((v, i) => <Num key={i} v={v} kind="pub" hide={s < 2} on={picked(i)} />)}</div>
          </div>
        </div>
        <div className={`lwe__ct ${s < 3 ? 'is-wait' : ''}`}>
          <h3>Ciphertext <small>sum of the lit rows{bit ? `, plus ${Math.floor(q / 2)} because the bit is 1` : ''}</small></h3>
          <div className="lwe__uv">
            <b>u</b>{ct.u.map((v, i) => <Num key={i} v={v} kind="ct" hide={s < 3} />)}
            <b>v</b><Num v={ct.v} kind="ct" hide={s < 3} />
          </div>
        </div>
        <Dial raw={raw} bit={got} show={s >= 4} />
        <div className="lwe__foot">
          {cracked && s >= 2 ? (
            <p className="alert"><b>No noise, no security.</b> Ordinary linear algebra on the public A and b gives s = {cracked.join(', ')}.</p>
          ) : s >= 4 ? (
            <p className={`alert ${got === bit ? 'alert--ok' : ''}`}>
              {got === bit ? <><b>Bit {got} received.</b> The noise added up to {total}, too small to matter.</> : <><b>Wrong bit.</b> The noise added up to {total}, enough to push the needle across the line.</>}
            </p>
          ) : null}
          <Caption live={!player.playing}>
            {[
              `Pick a random public grid A and a secret column s. All arithmetic wraps at ${q}.`,
              'Pick a small random error for every row.',
              'Publish A and b = A·s + e. The errors hide s.',
              'To send a bit, add up a random handful of public rows. The errors come along.',
              'Only the owner of s can compute v − u·s. What remains is the bit plus a little noise.',
            ][s]}
          </Caption>
        </div>
      </div>
      <div className="dock">
        <Segmented label="Bit to send" value={bit} onChange={setBit} options={[[0, 'Send 0'], [1, 'Send 1']]} />
        <Range label="Noise" value={noise} display={noise ? `±${noise}` : 'none'} min={0} max={24} onChange={(e) => setNoise(Number(e.target.value))} />
        <button type="button" className="btn btn--icon" aria-label="New keys" title="New keys" onClick={() => setSeed(seed + 1)}><Icon name="shuffle" size={18} /></button>
        <Transport player={player} label="Step" />
      </div>
    </>
  )
}

const SCALE = 1.0
function Attack() {
  const [which, setWhich] = useSticky('pqc.basis', 'bad')
  const [target, setTarget] = useState([1.35, 0.72])
  const [auto, setAuto] = useState(() => !reducedMotion())
  const basis = which === 'good' ? GOOD_BASIS : BAD_BASIS
  const near = nearestPoint(target)
  const guess = roundToLattice(basis, target)
  const hit = Math.hypot(guess[0] - near[0], guess[1] - near[1]) < 1e-6
  const box = useRef([1, 1, 1])
  useEffect(() => {
    if (!auto) return undefined
    let raf
    let t = 0
    let last = 0
    const tick = (now) => {
      raf = requestAnimationFrame(tick)
      const dt = last ? Math.min(50, now - last) : 0
      last = now
      t += dt / 1000
      setTarget([1.35 + 1.5 * Math.sin(t * 0.33), 0.72 + 1.15 * Math.sin(t * 0.47 + 0.4) - 0.4])
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [auto])
  const draw = useCallback(
    (ctx, w, h) => {
      const u = Math.min(w, h) / 7.2 / SCALE
      box.current = [w, h, u]
      const P = ([x, y]) => [w / 2 + x * u, h / 2 - y * u]
      const [a, b] = basis
      // The cell that Babai rounding searches: everything in it goes to the same point.
      const corner = (i, j) => P([guess[0] + i * a[0] + j * b[0], guess[1] + i * a[1] + j * b[1]])
      ctx.beginPath()
      for (const [i, j] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) ctx.lineTo(...corner(i, j))
      ctx.closePath()
      ctx.fillStyle = hit ? 'rgba(127,216,192,.13)' : 'rgba(255,125,102,.12)'
      ctx.strokeStyle = hit ? 'rgba(127,216,192,.6)' : 'rgba(255,125,102,.6)'
      ctx.fill()
      ctx.stroke()
      const [g1, g2] = GOOD_BASIS
      const N = Math.ceil(Math.max(w, h) / u) + 2
      for (let i = -N; i <= N; i++)
        for (let j = -N; j <= N; j++) {
          const [x, y] = P([i * g1[0] + j * g2[0], i * g1[1] + j * g2[1]])
          if (x < -9 || y < -9 || x > w + 9 || y > h + 9) continue
          const d = Math.hypot(x - w / 2, y - h / 2) / Math.hypot(w, h)
          ctx.globalAlpha = 1 - d * 1.1
          ctx.fillStyle = '#e3b04b'
          ctx.beginPath()
          ctx.arc(x, y, 3.4, 0, 7)
          ctx.fill()
        }
      ctx.globalAlpha = 1
      const arrow = (v, name) => {
        const [x0, y0] = P([0, 0])
        const [x1, y1] = P(v)
        const t = Math.atan2(y1 - y0, x1 - x0)
        ctx.strokeStyle = ctx.fillStyle = '#b79cff'
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.lineTo(x1 - 8 * Math.cos(t), y1 - 8 * Math.sin(t))
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x1 - 13 * Math.cos(t - 0.4), y1 - 13 * Math.sin(t - 0.4))
        ctx.lineTo(x1 - 13 * Math.cos(t + 0.4), y1 - 13 * Math.sin(t + 0.4))
        ctx.fill()
        ctx.font = '600 14px Inter, sans-serif'
        ctx.fillText(name, x1 + 9, y1 - 7)
      }
      arrow(a, 'a')
      arrow(b, 'b')
      const [tx, ty] = P(target)
      const link = (to, color, dash) => {
        ctx.strokeStyle = color
        ctx.lineWidth = 2
        ctx.setLineDash(dash)
        ctx.beginPath()
        ctx.moveTo(tx, ty)
        ctx.lineTo(...P(to))
        ctx.stroke()
        ctx.setLineDash([])
        ctx.beginPath()
        ctx.arc(...P(to), 9, 0, 7)
        ctx.stroke()
      }
      if (!hit) link(guess, '#ff7d66', [5, 5])
      link(near, '#7fd8c0', [])
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(tx, ty, 7, 0, 7)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,.35)'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(tx, ty, 15, 0, 7)
      ctx.stroke()
    },
    [basis, target, guess, near, hit],
  )
  const ref = useCanvas(draw)
  const clamp = ([x, y]) => {
    const [w, h, u] = box.current
    return [Math.max(-w / u / 2, Math.min(w / u / 2, x)), Math.max(-h / u / 2, Math.min(h / u / 2, y))]
  }
  const move = (e) => {
    if (e.type === 'pointermove' && !e.buttons) return
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture?.(e.pointerId)
    const r = e.currentTarget.getBoundingClientRect()
    const [w, h, u] = box.current
    setAuto(false)
    setTarget(clamp([(e.clientX - r.left - w / 2) / u, (h / 2 - e.clientY + r.top) / u]))
  }
  const nudge = (e) => {
    const by = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]
    if (!by) return
    e.preventDefault()
    setAuto(false)
    setTarget((t) => clamp([t[0] + by[0], t[1] + by[1]]))
  }
  return (
    <>
      <div className="bench bench--lattice">
        <canvas
          ref={ref}
          tabIndex={0}
          role="application"
          aria-label={`Lattice. White target; the ${which === 'good' ? 'private' : 'public'} basis ${hit ? 'finds' : 'misses'} the nearest point. Drag or use arrow keys to move the target.`}
          onPointerDown={move}
          onPointerMove={move}
          onKeyDown={nudge}
        />
        <div className={`latticebox ${hit ? 'is-hit' : 'is-miss'}`}>
          <b>{hit ? 'Nearest point found' : 'Wrong point'}</b>
          <span>{which === 'good' ? 'Short, square arrows: rounding works.' : 'Long, slanted arrows: rounding goes astray.'}</span>
        </div>
        <Caption live={false}>
          Drag the white dot. The message is the grid point closest to it. Both pairs of arrows describe the <em>same</em> grid, but only the private pair finds the point reliably. In two dimensions anyone can fix a bad pair; in the hundreds used by real schemes, nobody knows how. ML-KEM is a relative of this picture, not a copy of it.
        </Caption>
      </div>
      <div className="dock">
        <Segmented label="Basis" value={which} onChange={setWhich} options={[['bad', 'Public arrows'], ['good', 'Private arrows']]} />
        <button type="button" className="btn" aria-pressed={auto} onClick={() => setAuto(!auto)}>{auto ? 'Stop drifting' : 'Let it drift'}</button>
      </div>
    </>
  )
}

export default function Pqc({ view }) {
  return view === 'attack' ? <Attack /> : <Machine />
}

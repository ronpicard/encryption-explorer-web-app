import { useCallback, useMemo } from 'react'
import { PRIMES, makeKey, periodFactor, powMod, powTrace, trialDivision } from '../crypto/rsa'
import { useCanvas, usePlayer, useSticky } from '../ui/hooks'
import { Caption, Range, Segmented, Transport } from '../ui/parts'

const R = 270
const point = (v, n, r = R) => {
  const a = (v / n) * 2 * Math.PI - Math.PI / 2
  return [300 + r * Math.cos(a), 300 + r * Math.sin(a)]
}
const orbit = (start, times, n) => {
  let v = start
  let d = `M${point(v, n).map((x) => x.toFixed(1))}`
  for (let i = 1; i < times; i++) {
    v = (v * start) % n
    d += `L${point(v, n).map((x) => x.toFixed(1))}`
  }
  return d
}

function PrimePicker({ label, value, other, onChange }) {
  return (
    <label className="field field--short">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {PRIMES.filter((x) => x !== other).map((x) => <option key={x}>{x}</option>)}
      </select>
    </label>
  )
}

function Machine() {
  const [p, setP] = useSticky('rsa.p', 17)
  const [q, setQ] = useSticky('rsa.q', 23)
  const [wanted, setM] = useSticky('rsa.m', 42)
  const { n, phi, e, d } = makeKey(p, q)
  const m = Math.min(wanted, n - 1)
  const c = powMod(m, e, n)
  const back = powMod(c, d, n)
  const ops = powTrace(c, d, n).steps
  const multiplies = ops.length - 1 + ops.filter((s) => s.used).length - 1
  const player = usePlayer(7, { ms: 1900, resetKey: `${p},${q},${m}` })
  const s = player.i
  const enc = useMemo(() => orbit(m, e, n), [m, e, n])
  const dec = useMemo(() => orbit(c, d, n), [c, d, n])
  const steps = [
    ['Pick two primes', <>p = <b className="c-key">{p}</b>, q = <b className="c-key">{q}</b></>, 'private'],
    ['Multiply', <>n = {p} × {q} = <b className="c-cipher">{n}</b></>, 'public'],
    ['Count', <>φ = {p - 1} × {q - 1} = <b className="c-key">{phi}</b></>, 'private'],
    ['Choose e', <>e = <b className="c-cipher">{e}</b>, sharing no factor with {phi}</>, 'public'],
    ['Find d', <>{e} × <b className="c-key">{d}</b> = {(e * d - 1) / phi} × {phi} + 1</>, 'private'],
    ['Encrypt', <><b className="c-plain">{m}</b><sup>{e}</sup> mod {n} = <b className="c-cipher">{c}</b></>, 'public'],
    ['Decrypt', <><b className="c-cipher">{c}</b><sup>{d}</sup> mod {n} = <b className="c-plain">{back}</b></>, 'private'],
  ]
  const [mx, my] = point(m, n)
  const [cx, cy] = point(c, n)
  const mark = (v, cls, name) => {
    const [x, y] = point(v, n, R - 30)
    return <text x={x} y={y} className={`ring__t ${cls}`}>{name}</text>
  }
  return (
    <>
      <div className="bench bench--rsa">
        <svg className="ring" viewBox="0 0 600 600" role="img" aria-label={`Clock with ${n} hours. Message ${m} jumps to ${c}, and the private key brings it back.`}>
          <defs>
            <radialGradient id="ringGlow"><stop offset="0" stopColor="#e3b04b" stopOpacity=".1" /><stop offset="1" stopColor="#e3b04b" stopOpacity="0" /></radialGradient>
            <radialGradient id="ringMid"><stop offset=".55" stopColor="#0b0a08" stopOpacity=".94" /><stop offset="1" stopColor="#0b0a08" stopOpacity="0" /></radialGradient>
          </defs>
          <circle cx="300" cy="300" r="290" fill="url(#ringGlow)" />
          <circle cx="300" cy="300" r={R + 12} className="ring__rim" />
          <circle cx="300" cy="300" r={R + 6} className="ring__ticks" pathLength={n} style={{ strokeDasharray: '.32 .68', opacity: s ? 1 : 0.15 }} transform="rotate(-90 300 300)" />
          {s >= 6 ? <path key={`d${dec}`} d={dec} className="ring__dec" pathLength="1" style={{ '--o': Math.max(0.16, Math.min(0.8, 40 / d)) }} /> : null}
          {s >= 5 ? <path key={`e${enc}`} d={enc} className="ring__enc" pathLength="1" /> : null}
          <circle cx="300" cy="300" r="125" fill="url(#ringMid)" />
          {s >= 1 ? (
            <text x="300" y="300" className="ring__n">
              <tspan x="300" className="ring__small" dy="-26">modulo n</tspan>
              <tspan x="300" dy="44">{n}</tspan>
            </text>
          ) : (
            <text x="300" y="300" className="ring__n">{p} × {q}</text>
          )}
          {s >= 5 ? (
            <>
              <circle cx={cx} cy={cy} r="11" className="ring__c" />
              {c !== m ? mark(c, 'c-cipher', c) : null}
            </>
          ) : null}
          {s >= 1 ? (
            <>
              <circle cx={mx} cy={my} r="11" className="ring__m" />
              {mark(m, 'c-plain', m)}
            </>
          ) : null}
        </svg>
        <div className="readout">
          <ol className="ledger">
            {steps.map(([name, body, who], i) => (
              <li key={name} className={`${i === s ? 'is-now' : ''} ${i > s ? 'is-todo' : ''}`}>
                <button type="button" onClick={() => player.go(i)} aria-current={i === s ? 'step' : undefined}>
                  <span>{name}</span>
                  <span className="ledger__body">{i <= s ? body : '…'}</span>
                  <small className={`tag tag--${who}`}>{who}</small>
                </button>
              </li>
            ))}
          </ol>
          <Caption live={!player.playing}>
            {s < 5
              ? 'The ring is a clock with n hours. All RSA arithmetic goes round and round it.'
              : s === 5
                ? `Multiply ${m} by itself ${e} times around the clock. Anyone can do this.`
                : `${d} hops lead home, but only if you know d. By squaring, a computer needs just ${multiplies} multiplications.`}
          </Caption>
        </div>
      </div>
      <div className="dock">
        <PrimePicker label="p" value={p} other={q} onChange={setP} />
        <PrimePicker label="q" value={q} other={p} onChange={setQ} />
        <Range label="Message" value={m} min={2} max={n - 1} onChange={(ev) => setM(Number(ev.target.value))} />
        <Transport player={player} label="Step" />
      </div>
    </>
  )
}

const RECORDS = [
  ['RSA-129', 426, '1994'],
  ['RSA-155', 512, '1999'],
  ['RSA-768', 768, '2009'],
  ['RSA-250', 829, '2020'],
  ['RSA-896', 896, '2026'],
]

function Divide({ n }) {
  const tries = useMemo(() => trialDivision(n), [n])
  const player = usePlayer(tries.length, { ms: 620, resetKey: String(n) })
  const { d, remainder } = tries[player.i]
  const draw = useCallback(
    (ctx, w, h) => {
      // n dots in rows of d. Lay it on its side so narrow rectangles still fill the space.
      const long = Math.ceil(n / d)
      const wide = w >= h
      const [cols, rows] = wide ? [long, d] : [d, long]
      const u = Math.min(w / cols, h / rows, 26)
      const [ox, oy] = [(w - cols * u) / 2, (h - rows * u) / 2]
      const r = Math.max(0.55, u * 0.34)
      for (let i = 0; i < n; i++) {
        const a = Math.floor(i / d)
        const b = i % d
        const extra = remainder && a === long - 1
        ctx.fillStyle = remainder ? (extra ? '#ff7d66' : '#7a6230') : '#7fd8c0'
        const [x, y] = wide ? [a, b] : [b, a]
        ctx.beginPath()
        ctx.arc(ox + (x + 0.5) * u, oy + (y + 0.5) * u, r, 0, 7)
        ctx.fill()
      }
    },
    [n, d, remainder],
  )
  const ref = useCanvas(draw)
  return (
    <>
      <div className="bench bench--factor">
        <div className="verdict verdict--row">
          <span>{n} ÷ <b className="c-key">{d}</b></span>
          <span>{remainder ? <>leaves <b className="c-attack">{remainder}</b></> : <b className="c-plain">= {n / d} exactly</b>}</span>
        </div>
        <canvas ref={ref} className="dots" role="img" aria-label={`${n} dots in rows of ${d}, ${remainder ? `${remainder} left over` : 'a perfect rectangle'}`} />
        <div className="records">
          <h3>Largest RSA numbers factored in public</h3>
          <div className="records__plot">
            {RECORDS.map(([name, bits, year]) => (
              <div key={name} title={name}><i style={{ height: `${(bits / 2048) * 100}%` }} /><b>{bits}</b><small>{year}</small></div>
            ))}
            <div className="is-goal"><i style={{ height: '100%' }} /><b>2048</b><small>in use</small></div>
          </div>
        </div>
        <Caption live={!player.playing}>
          {remainder
            ? `Arrange n dots in rows of ${d}. The leftovers say ${d} is not a factor.`
            : `A perfect rectangle: ${n} = ${d} × ${n / d}. Now φ and the private key follow at once. Real n has over 600 digits.`}
        </Caption>
      </div>
      <div className="dock"><Transport player={player} label="Divisor" /></div>
    </>
  )
}

function Shor({ n }) {
  const f = useMemo(() => periodFactor(n), [n])
  const player = usePlayer(4, { ms: 2600, resetKey: String(n) })
  const s = player.i
  const cycles = f.r > 60 ? 2.2 : f.r > 20 ? 3.2 : 5
  const count = Math.ceil(f.r * cycles)
  const X = (i) => 10 + (i / count) * 980
  const Y = (v) => 270 - (v / n) * 250
  const path = Array.from({ length: count + 1 }, (_, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(f.seq[i % f.r]).toFixed(1)}`).join('')
  return (
    <>
      <div className="bench bench--shor">
        <svg viewBox="0 0 1000 310" preserveAspectRatio="none" className="wave" role="img" aria-label={`Powers of ${f.a} modulo ${n} repeat every ${f.r} steps`}>
          {s >= 1
            ? Array.from({ length: Math.ceil(cycles) }, (_, i) => (
                <rect key={i} x={X(i * f.r)} width={Math.max(0, Math.min(X(count), X((i + 1) * f.r)) - X(i * f.r))} y="0" height="280" className={i % 2 ? 'wave__odd' : 'wave__even'} />
              ))
            : null}
          <path d={path} pathLength="1" className="wave__line" />
          {s >= 1 ? <path d={`M${X(0)} 295H${X(f.r)}M${X(0)} 288v14M${X(f.r)} 288v14`} className="wave__span" /> : null}
        </svg>
        <ol className="ledger ledger--flat">
          {[
            ['Raise', <>Powers of <b>{f.a}</b> modulo {n}: {f.seq.slice(0, 5).join(', ')}…</>],
            ['Period', <>They repeat every <b className="c-key">{f.r}</b> steps</>],
            ['Halve', <>{f.a}<sup>{f.r / 2}</sup> mod {n} = <b>{f.half}</b></>],
            ['Factor', <>gcd({f.half} − 1, {n}) and gcd({f.half} + 1, {n}) = <b className="c-plain">{f.factors.join(', ')}</b></>],
          ].map(([name, body], i) => (
            <li key={name} className={`${i === s ? 'is-now' : ''} ${i > s ? 'is-todo' : ''}`}>
              <button type="button" onClick={() => player.go(i)}>
                <span>{name}</span>
                <span className="ledger__body">{i <= s ? body : '…'}</span>
              </button>
            </li>
          ))}
        </ol>
        <Caption live={!player.playing}>
          Finding the period is the hard part. This page counts it out step by step. A large quantum computer could find it efficiently with Shor’s algorithm, even for 2048-bit n. None exists yet.
        </Caption>
      </div>
      <div className="dock"><Transport player={player} label="Step" /></div>
    </>
  )
}

function Attack() {
  const [p] = useSticky('rsa.p', 17)
  const [q] = useSticky('rsa.q', 23)
  const [tab, setTab] = useSticky('rsa.attack', 'divide')
  return (
    <>
      <div className="subnav">
        <Segmented label="Factoring method" value={tab} onChange={setTab} options={[['divide', 'Trial division'], ['shor', 'Shor’s idea']]} />
      </div>
      {tab === 'divide' ? <Divide n={p * q} /> : <Shor n={p * q} />}
    </>
  )
}

export default function Rsa({ view }) {
  return view === 'attack' ? <Attack /> : <Machine />
}

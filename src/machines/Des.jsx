import { useCallback, useEffect, useRef, useState } from 'react'
import { bitsToHex, desEncrypt, desKeySearch, desTrace } from '../crypto/des'
import { useCanvas, usePlayer, useSticky } from '../ui/hooks'
import { Caption, Icon, MessageField, Range, Transport } from '../ui/parts'

const cleanHex = (s, n) => s.toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, n)
const padHex = (s, n) => s.padEnd(n, '0')
const flipFirst = (h) => (parseInt(h[0], 16) ^ 8).toString(16).toUpperCase() + h.slice(1)

const Lamps = ({ bits, other }) => (
  <div className="lamps">
    {bits.map((b, i) => (
      <i key={i} className={`${b ? 'is-1' : ''} ${other && other[i] !== b ? 'is-diff' : ''}`} />
    ))}
  </div>
)

/** Every round's 64 bits as one row: the block dissolving, or a single changed bit spreading. */
function Curtain({ trace, other, upto }) {
  const draw = useCallback(
    (ctx, w, h) => {
      const rows = 17
      const gap = 8
      const cw = (w - gap - 22) / 64
      const rh = h / rows
      ctx.font = '10px ui-monospace, monospace'
      ctx.textBaseline = 'middle'
      for (let r = 0; r < rows; r++) {
        const { L, R } = trace.rounds[r]
        const o = other?.rounds[r]
        ctx.fillStyle = r <= upto ? '#8d93a1' : '#4a4e58'
        ctx.fillText(String(r), 0, r * rh + rh / 2)
        for (let i = 0; i < 64; i++) {
          const b = i < 32 ? L[i] : R[i - 32]
          const diff = o && b !== (i < 32 ? o.L[i] : o.R[i - 32])
          ctx.fillStyle = r > upto ? '#111318' : other ? (diff ? '#ff7d66' : b ? '#5a4a28' : '#17181c') : b ? '#e3b04b' : '#1d1e22'
          ctx.fillRect(22 + i * cw + (i > 31 ? gap : 0), r * rh + 1.5, Math.max(1, cw - 1), rh - 3)
        }
      }
    },
    [trace, other, upto],
  )
  const ref = useCanvas(draw)
  return <canvas ref={ref} className="curtain" role="img" aria-label={`Block after each round, up to round ${upto}`} />
}

const PHASES = ['Scramble', 'XOR', 'Swap']

function Machine() {
  const [plain, setPlain] = useSticky('des.plain', '0123456789ABCDEF')
  const [key, setKey] = useSticky('des.key', '133457799BBCDFF1')
  const [flip, setFlip] = useSticky('des.flip', false)
  const [p, k] = [padHex(plain, 16), padHex(key, 16)]
  const trace = desTrace(p, k)
  const twin = flip ? desTrace(flipFirst(p), k) : null
  const player = usePlayer(50, { ms: 900, resetKey: `${p}${k}` })
  const s = player.i
  const round = s === 0 ? 0 : Math.min(16, Math.ceil(s / 3))
  const phase = s === 0 || s === 49 ? null : (s - 1) % 3
  const finished = s >= 48 ? 16 : round - (phase === 2 || round === 0 ? 0 : 1)
  const before = (t) => t.rounds[Math.max(0, round - 1)]
  const after = (t) => t.rounds[round]
  // Values shown on the left and right positions at this moment.
  const sides = (t) => {
    if (s === 0 || phase === 2 || s === 49) return [after(t).L, after(t).R]
    if (phase === 0) return [before(t).L, before(t).R]
    return [after(t).R, before(t).R]
  }
  const [left, right] = sides(trace)
  const [left2, right2] = twin ? sides(twin) : [null, null]
  const swaps = s === 0 ? 0 : phase === 2 || s === 49 ? round : round - 1
  const aLeft = swaps % 2 === 0
  const f = round ? trace.rounds[round].f : null
  const diff = twin ? [...left, ...right].filter((b, i) => b !== [...left2, ...right2][i]).length : 0
  const block = (id, isLeft) => (
    <div key={id} className={`half ${isLeft ? 'half--l' : 'half--r'} ${phase === 1 && isLeft ? 'is-hit' : ''} ${phase === 0 && !isLeft ? 'is-src' : ''}`}>
      <span>{isLeft ? 'L' : 'R'}<code>{bitsToHex(isLeft ? left : right)}</code></span>
      <Lamps bits={isLeft ? left : right} other={isLeft ? left2 : right2} />
    </div>
  )
  return (
    <>
      <div className="bench bench--des">
        <div className="fields">
          <MessageField label="Block (16 hex digits)" value={plain} onChange={(v) => setPlain(cleanHex(v, 16))} max={16} />
          <MessageField label="Key (16 hex digits)" value={key} onChange={(v) => setKey(cleanHex(v, 16))} max={16} />
        </div>
        <div className={`feistel phase-${phase ?? 'none'}`}>
          <div className="feistel__round">
            <b>{s === 49 ? 'Done' : round === 0 ? 'Start' : `Round ${round}`}</b>
            <span>{s === 49 ? 'last swap undone' : phase === null ? 'after the first shuffle' : PHASES[phase]}</span>
          </div>
          {block('a', aLeft)}
          {block('b', !aLeft)}
          <svg className="feistel__wires" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path className="w-f" d="M82 22V74H66" />
            <path className="w-x" d="M34 74H18V22" />
            <path className="w-s" d="M34 24C46 24 54 24 66 24" />
          </svg>
          <div className="fbox">
            <div className="fbox__key"><small>K{round || 1}</small><code>{bitsToHex(trace.rounds[round || 1].key)}</code></div>
            <div className="fbox__s">
              {(f ?? trace.rounds[1].f).boxes.map((b, i) => (
                <div key={i} style={{ '--d': `${i * 45}ms` }}>
                  <small>{b.input}</small>
                  <i>S{i + 1}</i>
                  <b>{phase === null ? '·' : b.output.toString(16).toUpperCase()}</b>
                </div>
              ))}
            </div>
            <div className="fbox__out"><small>F out</small><code>{f && phase !== null ? bitsToHex(f.out) : '········'}</code></div>
          </div>
        </div>
        <div className="curtainbox">
          <h3>{flip ? 'Bits changed by flipping one input bit' : 'The block after every round'}</h3>
          <Curtain trace={trace} other={twin} upto={finished} />
          <p className="curtainbox__foot">
            {flip ? <><b className="c-attack">{diff}</b> of 64 bits differ</> : <>Ciphertext <code className="c-cipher">{s === 49 ? trace.output : '················'}</code></>}
          </p>
        </div>
        <Caption live={!player.playing}>
          {s === 0
            ? 'The 64 bits are shuffled, then split into two halves.'
            : s === 49
              ? `Undo the last swap, shuffle back, and out comes ${trace.output}.`
              : phase === 0
                ? 'A copy of R is widened to 48 bits, XORed with the round key and squeezed through eight S-boxes.'
                : phase === 1
                  ? 'That output is XORed into L. R itself has not changed, which is what makes the round reversible.'
                  : 'The halves cross over, so the untouched half is scrambled next.'}
        </Caption>
      </div>
      <div className="dock">
        <button type="button" className="btn" aria-pressed={flip} onClick={() => setFlip(!flip)}>
          Flip 1 bit
        </button>
        <Transport player={player} label="Step" />
      </div>
    </>
  )
}

const HISTORY = [
  ['1997', 'DESCHALL volunteers', 96 * 24, '96 days'],
  ['1998', 'EFF Deep Crack', 56, '56 hours'],
  ['1999', 'Deep Crack + distributed.net', 22.25, '22 h 15 min'],
  ['2006', 'COPACOBANA, about $10,000', 9 * 24, 'under 9 days avg'],
]
const human = (seconds) => {
  const y = seconds / 31557600
  if (y >= 1) return `${y >= 1000 ? Math.round(y / 100) * 100 : Math.round(y)}`.replace(/\B(?=(\d{3})+$)/g, ',') + ' years'
  return seconds > 86400 ? `${Math.round(seconds / 86400)} days` : `${Math.round(seconds / 3600)} hours`
}

function Attack() {
  const [bits, setBits] = useSticky('des.bits', 20)
  const [stored] = useSticky('des.key', '133457799BBCDFF1')
  const [storedPlain] = useSticky('des.plain', '0123456789ABCDEF')
  const [key, plain] = [padHex(stored, 16), padHex(storedPlain, 16)]
  const [run, setRun] = useState({ tested: 0, total: 2 ** 20, candidate: '', found: null, rate: 0 })
  const [job, setJob] = useState(0)
  const frame = useRef(0)
  useEffect(() => {
    const search = desKeySearch({ plain, cipher: desEncrypt(plain, key), key, bits })
    let spent = 0
    let batch = 400
    const tick = () => {
      if (document.hidden) {
        frame.current = requestAnimationFrame(tick)
        return
      }
      const t0 = performance.now()
      const r = search(batch)
      const dt = Math.max(0.05, performance.now() - t0)
      spent += dt
      batch = Math.max(100, Math.min(60000, Math.round((batch * 9) / dt))) // about 9 ms of work a frame
      setRun({ ...r, rate: (r.tested / spent) * 1000 })
      if (!r.found && !r.done) frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame.current)
  }, [plain, key, bits, job])
  const share = run.tested / 2 ** bits
  return (
    <>
      <div className="bench bench--search">
        <div className="vault">
          <small>{run.found ? 'Key found' : 'Trying key'}</small>
          <code className={run.found ? 'c-plain' : 'c-key'}>{run.found ?? run.candidate}</code>
          <div className="vault__bar"><i style={{ transform: `scaleX(${Math.min(1, share)})` }} /></div>
          <div className="vault__stats">
            <span><b>{run.tested.toLocaleString('en')}</b> of {(2 ** bits).toLocaleString('en')} keys</span>
            <span><b>{Math.round(run.rate).toLocaleString('en')}</b> keys a second</span>
          </div>
        </div>
        <div className="scale">
          <h3>Now all 56 bits</h3>
          <p>
            Your browser is really running DES. At this speed the full key space would take{' '}
            <b className="c-attack">{run.rate ? human(2 ** 56 / run.rate) : '…'}</b>. Each extra key bit doubles that. Purpose-built machines were quicker:
          </p>
          <ul className="history">
            {HISTORY.map(([year, who, hours, text]) => (
              <li key={year}>
                <span>{year}</span>
                <div><i style={{ width: `${(Math.log10(hours) / Math.log10(2400)) * 100}%` }} /><em>{who}</em></div>
                <b>{text}</b>
              </li>
            ))}
          </ul>
          <small className="muted">Bar lengths are logarithmic.</small>
        </div>
        <Caption live={false}>
          A demo search: {56 - bits} of the 56 key bits are given away and the last {bits} are hunted for by brute force.
        </Caption>
      </div>
      <div className="dock">
        <Range label="Unknown bits" value={bits} min={12} max={24} onChange={(e) => setBits(Number(e.target.value))} />
        <button type="button" className="btn btn--gold" onClick={() => setJob(job + 1)}>
          <Icon name="restart" size={18} /> Search again
        </button>
      </div>
    </>
  )
}

export default function Des({ view }) {
  return view === 'attack' ? <Attack /> : <Machine />
}

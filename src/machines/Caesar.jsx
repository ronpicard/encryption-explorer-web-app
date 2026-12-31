import { useMemo, useRef, useState } from 'react'
import { ALPHABET, caesar, caesarCandidates, idx, isLetter, mod } from '../crypto/classical'
import { usePlayer, useSticky } from '../ui/hooks'
import { Caption, MessageField, Segmented, Stepper, Transport } from '../ui/parts'

const STEP = 360 / 26
const DEFAULT = 'MEET ME BY THE RIVER GATE'

function Wheel({ turn, setTurn, reading, decrypt }) {
  const ref = useRef(null)
  const drag = useRef(null)
  const [dragging, setDragging] = useState(false)
  const angleOf = (e) => {
    const r = ref.current.getBoundingClientRect()
    return (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI
  }
  const down = (e) => {
    if (e.button) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    drag.current = { angle: angleOf(e), turn }
    setDragging(true)
  }
  const move = (e) => {
    if (!drag.current) return
    const a = angleOf(e)
    const delta = mod(a - drag.current.angle + 180, 360) - 180
    drag.current = { angle: a, turn: drag.current.turn - delta / STEP }
    setTurn(drag.current.turn)
  }
  const up = () => {
    if (!drag.current) return
    setTurn(Math.round(drag.current.turn))
    drag.current = null
    setDragging(false)
  }
  const shift = mod(Math.round(turn), 26)
  const key = (e) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    if (!by) return
    e.preventDefault()
    setTurn(Math.round(turn) + by)
  }
  return (
    <div className="wheel" ref={ref}>
      <div className="wheel__bezel" />
      <div className="wheel__outer">
        {[...ALPHABET].map((c, i) => (
          <span key={c} style={{ '--a': `${i * STEP}deg` }} className={reading === i ? 'is-on' : ''}>
            {c}
          </span>
        ))}
      </div>
      <div className="wheel__metal" />
      <div
        className={`wheel__inner ${dragging ? 'is-dragging' : ''}`}
        style={{ transform: `rotate(${-turn * STEP}deg)` }}
        role="slider"
        tabIndex={0}
        aria-label="Cipher ring. Drag to turn"
        aria-valuemin={0}
        aria-valuemax={25}
        aria-valuenow={shift}
        aria-valuetext={`Shift ${shift}: A becomes ${ALPHABET[shift]}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
      >
        {[...ALPHABET].map((c, i) => (
          <span key={c} style={{ '--a': `${i * STEP}deg` }} className={reading !== null && mod(reading + shift, 26) === i ? 'is-on' : ''}>
            {c}
          </span>
        ))}
        <i className="wheel__notch" />
      </div>
      {reading !== null ? (
        <div className={`wheel__slot ${decrypt ? 'is-inward' : ''}`} style={{ '--a': `${reading * STEP}deg` }} />
      ) : null}
      <div className="wheel__hub">
        <small>shift</small>
        <b>{shift}</b>
      </div>
    </div>
  )
}

export function Tape({ rows, active, onPick }) {
  // Words stay together when the tape wraps.
  const words = [[]]
  for (let i = 0; i < rows[0].text.length; i++)
    if (rows[0].text[i] === ' ') words.push([])
    else words[words.length - 1].push(i)
  return (
    <div className="tape" aria-hidden="true">
      {words.map((word, k) => (
        <span key={k} className="tape__word">
          {word.map((i) => (
            <span key={i} className={`tape__col ${i === active ? 'is-on' : ''} ${active !== undefined && i > active ? 'is-todo' : ''}`} onClick={() => onPick?.(i)}>
              {rows.map((r) => <span key={r.kind} className={`cell cell--${r.kind}`}>{r.text[i] ?? ''}</span>)}
            </span>
          ))}
        </span>
      ))}
    </div>
  )
}

function Machine() {
  const [text, setText] = useSticky('caesar.text', DEFAULT)
  const [turn, setTurn] = useSticky('caesar.turn', 3)
  const [mode, setMode] = useSticky('caesar.mode', 'encrypt')
  const decrypt = mode === 'decrypt'
  const shift = mod(Math.round(turn), 26)
  const out = caesar(text, decrypt ? -shift : shift)
  const player = usePlayer(Math.max(1, text.length), { ms: 620, resetKey: `${text}${mode}` })
  const ch = text[player.i] ?? ' '
  const p = isLetter(ch) ? idx(ch) : null
  // The wheel is always read at the plaintext letter's position.
  const reading = p === null ? null : decrypt ? mod(p - shift, 26) : p
  return (
    <>
      <div className="bench bench--caesar">
        <Wheel turn={turn} setTurn={setTurn} reading={reading} decrypt={decrypt} />
        <div className="readout">
          <MessageField label={decrypt ? 'Ciphertext' : 'Message'} value={text} onChange={setText} max={32} />
          <Tape
            active={player.i}
            onPick={player.go}
            rows={
              decrypt
                ? [{ kind: 'cipher', text }, { kind: 'plain', text: out }]
                : [{ kind: 'plain', text }, { kind: 'cipher', text: out }]
            }
          />
          <p className="sr-only">Result: {out}</p>
          <div className="equation" aria-hidden="true">
            {p === null ? (
              <span className="muted">Spaces pass through</span>
            ) : (
              <>
                <b className={decrypt ? 'c-cipher' : 'c-plain'}>{ch}</b>
                <span>
                  {p} {decrypt ? '−' : '+'} <em className="c-key">{shift}</em>
                  {(decrypt ? p - shift < 0 : p + shift > 25) ? ` ${decrypt ? '+' : '−'} 26` : ''} = {mod(p + (decrypt ? -shift : shift), 26)}
                </span>
                <b className={decrypt ? 'c-plain' : 'c-cipher'}>{out[player.i]}</b>
              </>
            )}
          </div>
          <Caption live={false}>
            Drag the inner ring. {decrypt ? 'Read from the inner ring out.' : 'Find a letter on the outer ring and read the one inside it.'}
          </Caption>
        </div>
      </div>
      <div className="dock">
        <Stepper label="Shift" value={shift} onStep={(d) => setTurn(Math.round(turn) + d)} />
        <Segmented label="Direction" value={mode} onChange={setMode} options={[['encrypt', 'Encrypt'], ['decrypt', 'Decrypt']]} />
        <Transport player={player} label="Letter" />
      </div>
    </>
  )
}

function Attack() {
  const [text] = useSticky('caesar.text', DEFAULT)
  const [turn] = useSticky('caesar.turn', 3)
  const cipher = caesar(text, Math.round(turn))
  const rows = useMemo(() => caesarCandidates(cipher), [cipher])
  const player = usePlayer(26, { ms: 170, resetKey: cipher })
  const seen = rows.slice(0, player.i + 1)
  const usable = seen.filter((r) => Number.isFinite(r.score))
  const best = usable.length ? usable.reduce((a, b) => (b.score < a.score ? b : a)) : null
  const likeness = (s) => (Number.isFinite(s) ? Math.max(3, Math.min(100, 1700 / (s + 14))) : 0)
  return (
    <>
      <div className="bench bench--tries">
        <div className="verdict">
          <div>
            <small>Intercepted</small>
            <code className="c-cipher">{cipher}</code>
          </div>
          <div>
            <small>{player.i === 25 ? 'Best of 26' : `Best after ${player.i + 1}`}</small>
            <code className="c-plain">{best ? best.text : '…'}</code>
          </div>
        </div>
        <ol className="tries" start={0}>
          {rows.map((r) => (
            <li
              key={r.shift}
              className={`${r.shift > player.i ? 'is-todo' : ''} ${best?.shift === r.shift ? 'is-best' : ''} ${r.shift === player.i ? 'is-now' : ''}`}
            >
              <span className="tries__k">{r.shift}</span>
              <span className="tries__t">{r.text}</span>
              <span className="tries__bar" aria-label={`English likeness ${Math.round(likeness(r.score))} of 100`} role="img">
                <i style={{ transform: `scaleX(${r.shift > player.i ? 0 : likeness(r.score) / 100})` }} />
              </span>
            </li>
          ))}
        </ol>
        <Caption live={!player.playing}>
          The bar shows how closely the letter counts match English (chi-squared test). Short messages can fool it.
        </Caption>
      </div>
      <div className="dock">
        <Transport player={player} label="Shift tried" />
      </div>
    </>
  )
}

export default function Caesar({ view }) {
  return view === 'attack' ? <Attack /> : <Machine />
}

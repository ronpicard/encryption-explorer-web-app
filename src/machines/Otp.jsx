import { useCallback, useEffect, useMemo, useState } from 'react'
import { cribAt, looksLikeText, seededRandom } from '../crypto/classical'
import { reducedMotion, useCanvas, usePlayer, useSticky } from '../ui/hooks'
import { Caption, Icon, IconButton, MessageField, Range, Segmented, Transport } from '../ui/parts'

const MAX = 10
const encode = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255)
const show = (b) => String.fromCharCode(...Array.from(b, (x) => (x >= 32 && x < 127 ? x : 183)))
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(' ')
const randomBytes = (n) => {
  const b = new Uint8Array(n)
  // getRandomValues accepts 65,536 bytes at a time.
  for (let i = 0; i < n; i += 65536) crypto.getRandomValues(b.subarray(i, i + 65536))
  return b
}

const BitRow = ({ bytes, kind, label, active, done = Infinity, onFlip }) => (
  <div className={`bits bits--${kind}`}>
    <span className="bits__label">{label}</span>
    <div className="bits__cols">
      {Array.from(bytes, (byte, i) => (
        <div key={i} className={`bits__byte ${i === active ? 'is-on' : ''} ${i > done ? 'is-todo' : ''}`}>
          {[7, 6, 5, 4, 3, 2, 1, 0].map((b) => {
            const on = (byte >> b) & 1
            return onFlip ? (
              <button key={b} type="button" className={on ? 'is-1' : ''} aria-label={`Pad byte ${i + 1}, bit ${b}: ${on}. Flip`} onClick={() => onFlip(i, b)}>
                {on}
              </button>
            ) : (
              <i key={b} className={on ? 'is-1' : ''}>{on}</i>
            )
          })}
        </div>
      ))}
    </div>
  </div>
)

const DECOYS = ['GO AT DAWN', 'BUY BREAD.', 'ALL IS OK.', 'COME HOME', 'WAIT HERE', 'STAND BY', 'NO ENEMY', 'RETREAT', 'ALL WELL', 'PARLEY', 'DO NOT', 'PEACE', 'WAIT.', 'STOP', 'HOLD', 'YES', 'RUN', 'NO', 'GO', 'Y', 'N', '?']

function Machine() {
  const [text, setText] = useSticky('otp.text', 'ATTACK 6AM')
  const [pad, setPad] = useSticky('otp.pad', null)
  const [fresh] = useState(() => randomBytes(MAX))
  const full = pad ?? fresh
  const msg = encode(text)
  const key = full.slice(0, msg.length)
  const cipher = msg.map((b, i) => b ^ key[i])
  const player = usePlayer(Math.max(1, msg.length), { ms: 900, resetKey: `${text}${full}` })
  const at = player.i
  const decoys = DECOYS.filter((d) => d.length <= msg.length && d !== text).slice(0, 3).map((d) => d.padEnd(msg.length, ' '))
  return (
    <>
      <div className="bench bench--otp">
        <MessageField label="Message (up to 10 characters)" value={text} onChange={setText} max={MAX} />
        <div className="xor">
          <div className="xor__chars c-plain" aria-hidden="true">
            {[...text].map((c, i) => <span key={i} className={i === at ? 'is-on' : ''}>{c}</span>)}
          </div>
          <BitRow bytes={msg} kind="plain" label="Message" active={at} />
          <div className="xor__op" aria-hidden="true">⊕</div>
          <BitRow
            bytes={key}
            kind="key"
            label="Pad"
            active={at}
            onFlip={(i, b) => setPad(full.map((v, j) => (j === i ? v ^ (1 << b) : v)))}
          />
          <div className="xor__op" aria-hidden="true">=</div>
          <BitRow bytes={cipher} kind="cipher" label="Sent" active={at} done={at} />
        </div>
        <p className="sr-only">Ciphertext bytes: {hex(cipher)}</p>
        <div className="decoys">
          <h3>What the eavesdropper learns: nothing</h3>
          <p>Some pad turns this same ciphertext into <em>any</em> message of this length.</p>
          <ul>
            {decoys.slice(0, 3).map((d) => (
              <li key={d}>
                <b className="c-plain">{d}</b>
                <code className="c-key">{hex(cipher.map((b, i) => b ^ d.charCodeAt(i)))}</code>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="dock">
        <button type="button" className="btn" onClick={() => setPad(randomBytes(MAX))}>
          <Icon name="shuffle" size={18} /> New pad
        </button>
        <Transport player={player} label="Character" />
      </div>
    </>
  )
}

const W = 144
const H = 96
/** One-bit pictures, drawn once from simple shapes. */
function picture(which) {
  const out = new Uint8Array(W * H)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let v
      if (which === 0) {
        // A key: ring, shaft and teeth.
        const d = Math.hypot(x - 38, y - 48)
        const shaft = x > 58 && x < 128 && Math.abs(y - 48) < 6
        const teeth = ((x > 98 && x < 107) || (x > 116 && x < 128)) && y >= 48 && y < 72
        v = (d < 26 && d > 13) || shaft || teeth
      } else {
        // A crescent moon over waves.
        const moon = Math.hypot(x - 72, y - 34) < 25 && Math.hypot(x - 83, y - 28) > 21
        const wave = y > 64 && Math.abs(((y - 64) % 11) - 5 - 2.6 * Math.sin(x / 5.5)) < 2
        v = moon || wave
      }
      out[y * W + x] = v ? 1 : 0
    }
  return out
}

function BitImage({ data, color, label, big }) {
  const draw = useCallback(
    (ctx, w, h) => {
      const off = document.createElement('canvas')
      off.width = W
      off.height = H
      const o = off.getContext('2d')
      const img = o.createImageData(W, H)
      data.forEach((v, i) => {
        const c = v === 2 ? [20, 22, 27] : v ? color : [11, 12, 15]
        img.data.set([...c, 255], i * 4)
      })
      o.putImageData(img, 0, 0)
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(off, 0, 0, w, h)
    },
    [data, color],
  )
  const ref = useCanvas(draw)
  return (
    <figure className={`bitimg ${big ? 'bitimg--big' : ''}`}>
      <canvas ref={ref} role="img" aria-label={label} />
      <figcaption>{label}</figcaption>
    </figure>
  )
}

const MINT = [127, 216, 192]
const GOLD = [227, 176, 75]
const CORAL = [255, 125, 102]

function Pictures() {
  const [reuse, setReuse] = useState(true)
  const [offset, setOffset] = useState(() => (reducedMotion() ? 0 : 60))
  const [sweeping, setSweeping] = useState(() => !reducedMotion())
  const d = useMemo(() => {
    const [p1, p2] = [picture(0), picture(1)]
    const bits = () => randomBytes(W * H).map((b) => b & 1)
    const k = bits()
    const k2 = bits()
    return { p1, p2, k, c1: p1.map((b, i) => b ^ k[i]), same: p2.map((b, i) => b ^ k[i]), other: p2.map((b, i) => b ^ k2[i]) }
  }, [])
  useEffect(() => {
    if (!sweeping) return undefined
    const t = setInterval(() => {
      if (document.hidden) return
      setOffset((o) => Math.max(0, o - 2))
    }, 60)
    return () => clearInterval(t)
  }, [sweeping])
  if (sweeping && offset === 0) setSweeping(false)
  const c2 = reuse ? d.same : d.other
  const overlay = useMemo(
    () => d.c1.map((b, i) => ((i % W) - offset < 0 || (i % W) - offset >= W ? 2 : b ^ c2[i - offset])),
    [d, c2, offset],
  )
  return (
    <>
      <div className="bench bench--twotime">
        <div className="twotime__in">
          <BitImage data={d.p1} color={MINT} label="Picture 1" />
          <BitImage data={d.c1} color={GOLD} label="Encrypted 1" />
          <BitImage data={d.p2} color={MINT} label="Picture 2" />
          <BitImage data={c2} color={GOLD} label="Encrypted 2" />
        </div>
        <BitImage big data={overlay} color={CORAL} label="Encrypted 1 ⊕ Encrypted 2" />
        <Caption live={!sweeping}>
          {!reuse
            ? 'Two different pads: slide as you like, there is only noise.'
            : offset === 0
              ? 'Lined up, the shared pad cancels. Both pictures appear, and nobody needed the pad.'
              : 'Each sheet alone is pure noise. Slide one over the other until they line up.'}
        </Caption>
      </div>
      <div className="dock">
        <Segmented label="Pads" value={reuse} onChange={setReuse} options={[[true, 'Same pad twice'], [false, 'Fresh pads']]} />
        <Range
          label="Slide sheet 2"
          value={-offset}
          display={offset === 0 ? 'aligned' : `${offset} px off`}
          min={-60}
          max={60}
          onChange={(e) => {
            setSweeping(false)
            setOffset(-Number(e.target.value))
          }}
        />
        <button
          type="button"
          className="btn"
          onClick={() => {
            setOffset(60)
            setSweeping(true)
          }}
        >
          Replay
        </button>
      </div>
    </>
  )
}

const M1 = 'MEET THE SHIP AT THE NORTH PIER'
const M2 = 'THE MONEY IS UNDER THE OLD TREE'

function Words() {
  const [crib, setCrib] = useState('THE ')
  const [at, setAt] = useState(0)
  const x = useMemo(() => {
    const rand = seededRandom(99)
    const pad = Uint8Array.from(M1, () => rand() * 256)
    const [a, b] = [encode(M1), encode(M2)]
    return a.map((v, i) => v ^ pad[i] ^ (b[i] ^ pad[i]))
  }, [])
  const c = encode(crib)
  const lastAt = Math.max(0, x.length - c.length)
  const pos = Math.min(at, lastAt)
  const tries = Array.from({ length: lastAt + 1 }, (_, o) => cribAt(x, c, o))
  const reads = c.length ? show(tries[pos]) : ''
  const good = c.length > 0 && looksLikeText(tries[pos])
  return (
    <>
      <div className="bench bench--crib">
        <MessageField label="Guess a word (a crib)" value={crib} onChange={setCrib} max={12} />
        <div className="crib" role="img" aria-label={`Guess at position ${pos + 1} gives ${reads}`}>
          <div className="crib__row">
            {Array.from(x, (v, i) => <span key={i} className="cell cell--mix">{v.toString(16).padStart(2, '0')}</span>)}
          </div>
          <div className="crib__row">
            {Array.from(x, (_, i) => (
              <span key={i} className={`cell ${i >= pos && i < pos + c.length ? 'cell--key' : 'cell--void'}`}>{crib[i - pos] ?? ''}</span>
            ))}
          </div>
          <div className="crib__row">
            {Array.from(x, (_, i) => (
              <span key={i} className={`cell ${i >= pos && i < pos + c.length ? (good ? 'cell--plain' : 'cell--bad') : 'cell--void'}`}>{reads[i - pos] ?? ''}</span>
            ))}
          </div>
        </div>
        <div className="hits">
          <h3>Positions where the result is readable</h3>
          <div>
            {c.length
              ? tries.map((t, o) =>
                  looksLikeText(t) ? (
                    <button key={o} type="button" className={`chip ${o === pos ? 'is-on' : ''}`} onClick={() => setAt(o)}>
                      {o + 1}: <b>{show(t)}</b>
                    </button>
                  ) : null,
                )
              : 'Type a guess first.'}
          </div>
        </div>
        <Caption>
          Top row: the two ciphertexts XORed. If your guess is in one message, the bottom row spells the same place in the other. Try MEET, SHIP or MONEY.
        </Caption>
      </div>
      <div className="dock">
        <IconButton icon="prev" label="Slide left" disabled={pos === 0} onClick={() => setAt(pos - 1)} />
        <Range label="Position" value={pos} display={pos + 1} min={0} max={lastAt} onChange={(e) => setAt(Number(e.target.value))} />
        <IconButton icon="next" label="Slide right" disabled={pos === lastAt} onClick={() => setAt(pos + 1)} />
      </div>
    </>
  )
}

function Attack() {
  const [tab, setTab] = useSticky('otp.attack', 'pictures')
  return (
    <>
      <div className="subnav">
        <Segmented label="Two-time pad" value={tab} onChange={setTab} options={[['pictures', 'Slide two pictures'], ['words', 'Guess a word']]} />
      </div>
      {tab === 'pictures' ? <Pictures /> : <Words />}
    </>
  )
}

export default function Otp({ view }) {
  return view === 'attack' ? <Attack /> : <Machine />
}

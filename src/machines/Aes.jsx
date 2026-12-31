import { useCallback, useMemo, useState } from 'react'
import { SBOX, aesTrace, bitDiff, bytesToHex, ctr, ecb, gmul, hexToBytes } from '../crypto/aes'
import { useCanvas, usePlayer, useSticky } from '../ui/hooks'
import { Caption, MessageField, Transport } from '../ui/parts'

const h2 = (b) => b.toString(16).padStart(2, '0')
const cleanHex = (s) => s.toLowerCase().replace(/[^0-9a-f]/g, '').slice(0, 32)
const PLAIN = '3243f6a8885a308d313198a2e0370734'
const KEY = '2b7e151628aed2a6abf7158809cf4f3c'
const OPS = ['SubBytes', 'ShiftRows', 'MixColumns', 'AddRoundKey']
const WHY = {
  Input: 'Sixteen bytes fill the grid column by column. Tap a byte to see how it is made.',
  SubBytes: 'Every byte is swapped using a fixed table, the S-box. This is the only non-linear step.',
  ShiftRows: 'Row 1 stays, rows 2 to 4 slide left by 1, 2 and 3. Columns get broken up.',
  MixColumns: 'Each column is blended, so every byte in it depends on all four.',
  AddRoundKey: 'The round key is XORed in. Without the key, none of this can be undone.',
}
/** After ShiftRows the byte at position from(i) sits at i. */
const from = (i) => (i + 4 * (i % 4)) % 16

/** Where each tile sits at every step, so the same tile physically slides along its row. */
function tilePaths(steps) {
  let at = [...Array(16).keys()]
  return steps.map(({ op }) => {
    if (op === 'ShiftRows') {
      const to = []
      for (let i = 0; i < 16; i++) to[from(i)] = i
      at = at.map((pos) => to[pos])
    }
    return at
  })
}

function Explain({ op, i, prev, now, keyByte }) {
  if (!prev) return <>Byte {i + 1} of the input: <b>{h2(now[i])}</b></>
  if (op === 'SubBytes') return <>S-box[<b>{h2(prev[i])}</b>] = <b className="c-cipher">{h2(SBOX[prev[i]])}</b></>
  if (op === 'ShiftRows')
    return i % 4 === 0 ? <>Row 1 stays where it is, so <b>{h2(now[i])}</b> does not move. Pick a byte in another row.</> : <>Row {(i % 4) + 1} slides left {i % 4}: <b>{h2(prev[from(i)])}</b> moves from column {Math.floor(from(i) / 4) + 1} to {Math.floor(i / 4) + 1}</>
  if (op === 'MixColumns') {
    const c = i - (i % 4)
    const m = [2, 3, 1, 1]
    const parts = [0, 1, 2, 3].map((k) => [m[k], prev[c + ((i + k) % 4)]])
    return <>{parts.map(([a, b], k) => <span key={k}>{k ? ' ⊕ ' : ''}{a}·<b>{h2(b)}</b></span>)} = <b className="c-cipher">{h2(parts.reduce((t, [a, b]) => t ^ gmul(b, a), 0))}</b></>
  }
  return <><b>{h2(prev[i])}</b> ⊕ key <b className="c-key">{h2(keyByte)}</b> = <b className="c-cipher">{h2(now[i])}</b></>
}

function Machine() {
  const [plain, setPlain] = useSticky('aes.plain', PLAIN)
  const [key, setKey] = useSticky('aes.key', KEY)
  const [flip, setFlip] = useSticky('aes.flip', false)
  const [pick, setPick] = useState(0)
  const [p, k] = [plain.padEnd(32, '0'), key.padEnd(32, '0')]
  const { trace, twin, paths, spread } = useMemo(() => {
    const input = hexToBytes(p)
    const other = Uint8Array.from(input)
    other[0] ^= 1
    const a = aesTrace(input, hexToBytes(k))
    const b = aesTrace(other, hexToBytes(k))
    const ends = a.steps.map((s, i) => [s, i]).filter(([s]) => s.op === 'AddRoundKey')
    return { trace: a, twin: b, paths: tilePaths(a.steps), spread: ends.map(([, i]) => ({ i, bits: bitDiff(a.steps[i].state, b.steps[i].state) })) }
  }, [p, k])
  const player = usePlayer(41, { ms: 1250, resetKey: `${p}${k}` })
  const s = player.i
  const { op, round, state } = trace.steps[s]
  const prev = s ? trace.steps[s - 1].state : null
  const other = twin.steps[s].state
  const roundKey = trace.keys[op === 'AddRoundKey' || s === 0 ? round : Math.max(round, 0)]
  const stepIn = (o) => trace.steps.findIndex((x) => x.round === round && x.op === o)
  return (
    <>
      <div className="bench bench--aes">
        <div className="fields">
          <MessageField label="Block (32 hex digits)" value={plain} onChange={(v) => setPlain(cleanHex(v))} max={32} className="lower" />
          <MessageField label="Key (32 hex digits)" value={key} onChange={(v) => setKey(cleanHex(v))} max={32} className="lower" />
        </div>
        <div className={`aes op-${op}`}>
          <div className="aes__state">
            <h3>State {s === 40 ? <em>= ciphertext</em> : null}</h3>
            <div className="grid16" key={`${p}${k}`}>
              {paths[s].map((pos, tile) => {
                const v = state[pos]
                const [r, c] = [pos % 4, Math.floor(pos / 4)]
                return (
                  <button
                    type="button"
                    key={tile}
                    className={`byte ${v > 150 ? 'is-light' : ''} ${flip && other[pos] !== v ? 'is-diff' : ''} ${pick === pos ? 'is-picked' : ''}`}
                    style={{ '--v': v / 255, '--r': r, '--c': c, '--d': `${(c * 4 + r) * 18}ms` }}
                    aria-label={`Row ${r + 1}, column ${c + 1}: ${h2(v)}`}
                    aria-pressed={pick === pos}
                    onClick={() => setPick(pos)}
                  >
                    <span key={`${s}`}>{h2(v)}</span>
                  </button>
                )
              })}
            </div>
          </div>
          <div className="aes__xor" aria-hidden="true">⊕</div>
          <div className="aes__key">
            <h3>Round key {round}</h3>
            <div className="grid16 grid16--key">
              {[...roundKey].map((v, i) => (
                <span key={i} className={`byte ${pick === i ? 'is-picked' : ''}`} style={{ '--v': v / 255, '--r': i % 4, '--c': Math.floor(i / 4), '--d': `${i * 14}ms` }}>
                  <span>{h2(v)}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="aes__side">
          <div className="opline" role="group" aria-label={`Steps of round ${round}`}>
            {OPS.map((o) => {
              const at = stepIn(o)
              return (
                <button key={o} type="button" disabled={at < 0} className={o === op ? 'is-on' : ''} aria-current={o === op ? 'step' : undefined} onClick={() => player.go(at)}>
                  {o}
                </button>
              )
            })}
          </div>
          <div className="rounds" role="group" aria-label="Rounds">
            {spread.map(({ i, bits }, r) => (
              <button key={r} type="button" className={`${r === round ? 'is-on' : ''} ${i <= s ? 'is-done' : ''}`} aria-label={`Round ${r}${flip ? `: ${bits} bits differ` : ''}`} onClick={() => player.go(i)}>
                <span className="rounds__plot">{flip ? <i style={{ height: `${(bits / 90) * 100}%` }} /> : null}</span>
                {flip ? <small>{bits}</small> : null}
                <b>{r}</b>
              </button>
            ))}
          </div>
          <p className="explain">
            <Explain op={op} i={pick} prev={prev} now={state} keyByte={roundKey[pick]} />
          </p>
          <Caption live={!player.playing}>
            {flip ? <><b className="c-attack">{bitDiff(state, other)} of 128</b> bits now differ because one input bit was flipped. </> : null}
            {s === 40 ? `Finished: ${bytesToHex(trace.output)}` : WHY[op]}
          </Caption>
        </div>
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

const SIZE = 128
/** A flat-coloured drawing, 4 bits of grey per pixel spread over whole bytes. */
function drawing() {
  const out = new Uint8Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const dx = x - 64
      let v = 36
      const shackle = Math.hypot(dx, y - 50)
      if (y < 58 && shackle < 30 && shackle > 19) v = 190
      if (Math.abs(dx) < 40 && y >= 54 && y < 108) v = 226
      if (Math.hypot(dx, y - 75) < 8 || (Math.abs(dx) < 4 && y > 74 && y < 94)) v = 36
      out[y * SIZE + x] = v
    }
  return out
}
/** Each 16-byte block covers a 4×4 tile, so tiles of flat colour are identical blocks. */
const tileIndex = Array.from({ length: SIZE * SIZE }, (_, i) => {
  const block = Math.floor(i / 16)
  const per = SIZE / 4
  const [bx, by] = [block % per, Math.floor(block / per)]
  return (by * 4 + Math.floor((i % 16) / 4)) * SIZE + bx * 4 + (i % 4)
})

function GreyImage({ data, label, note, tone }) {
  const draw = useCallback(
    (ctx, w, h) => {
      const off = document.createElement('canvas')
      off.width = off.height = SIZE
      const o = off.getContext('2d')
      const img = o.createImageData(SIZE, SIZE)
      data.forEach((v, i) => img.data.set([v * tone[0], v * tone[1], v * tone[2], 255], tileIndex[i] * 4))
      o.putImageData(img, 0, 0)
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(off, 0, 0, w, h)
    },
    [data, tone],
  )
  const ref = useCanvas(draw)
  return (
    <figure className="grey">
      <canvas ref={ref} role="img" aria-label={`${label}. ${note}`} />
      <figcaption><b>{label}</b>{note}</figcaption>
    </figure>
  )
}
const TONES = { plain: [0.62, 1, 0.9], gold: [1, 0.8, 0.4] }

function Attack() {
  const [seed, setSeed] = useState(0)
  const [stored] = useSticky('aes.key', KEY)
  const { image, e, c, repeats } = useMemo(() => {
    const key = hexToBytes(stored.padEnd(32, '0'))
    key[15] ^= seed
    const px = drawing()
    const blocks = Uint8Array.from(tileIndex, (at) => px[at])
    const enc = ecb(blocks, key)
    const unique = new Set()
    for (let i = 0; i < enc.length; i += 16) unique.add(bytesToHex(enc.subarray(i, i + 16)))
    const nonce = new Uint8Array(16)
    crypto.getRandomValues(nonce.subarray(0, 12))
    return { image: blocks, e: enc, c: ctr(blocks, key, nonce), repeats: enc.length / 16 - unique.size }
  }, [stored, seed])
  return (
    <>
      <div className="bench bench--modes">
        <div className="modes">
          <GreyImage data={image} tone={TONES.plain} label="Original" note="1,024 blocks of 16 pixels" />
          <GreyImage data={e} tone={TONES.gold} label="ECB mode" note={`${repeats} blocks repeat an earlier one`} />
          <GreyImage data={c} tone={TONES.gold} label="CTR mode" note="Every block looks different" />
        </div>
        <div className="exponents">
          <h3>Breaking AES-128 itself</h3>
          {[
            ['Try every key', 128, '2¹²⁸'],
            ['Best published attack', 126.1, '2¹²⁶'],
            ['Grover, ideal quantum computer', 64, '2⁶⁴ in sequence'],
            ['DES, for comparison', 56, '2⁵⁶'],
          ].map(([name, bits, text]) => (
            <div key={name}><span>{name}</span><i style={{ '--w': bits / 128 }} /><b>{text}</b></div>
          ))}
          <small className="muted">Bars show the exponent. Each step to the right doubles the work.</small>
        </div>
        <Caption live={false}>
          Same cipher, same key. ECB encrypts equal blocks to equal blocks, so the picture shows through. Nobody breaks AES; they find it used like this.
        </Caption>
      </div>
      <div className="dock">
        <button type="button" className="btn" onClick={() => setSeed((seed + 1) % 256)}>Try another key</button>
      </div>
    </>
  )
}

export default function Aes({ view }) {
  return view === 'attack' ? <Attack /> : <Machine />
}

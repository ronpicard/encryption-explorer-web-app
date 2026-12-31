import { useMemo, useState } from 'react'
import {
  caesarEncrypt,
  feistelToyHalf,
  modPow,
  substEncrypt,
  vigenereEncrypt,
  xorBytes,
} from './codeRunners'
import { aesTrace, bytesToHex, hexToBytes } from './crypto/aes'
import { lweDecrypt, lweEncrypt, lweKeygen } from './crypto/lattice'

export function LiveCodeRunner({ topicId }) {
  switch (topicId) {
    case 'caesar':
      return <RunCaesar />
    case 'substitution':
      return <RunSubst />
    case 'vigenere':
      return <RunVigenere />
    case 'otp':
      return <RunXor />
    case 'des':
      return <RunFeistel />
    case 'aes':
      return <RunAes />
    case 'rsa':
      return <RunRsa />
    case 'pqc':
      return <RunPqc />
    default:
      return null
  }
}

function Out({ children }) {
  return (
    <div className="live-out">
      <span className="live-out__label">Result</span>
      <output className="live-out__value">{children}</output>
    </div>
  )
}

function RunCaesar() {
  const [text, setText] = useState('HELLO')
  const [shift, setShift] = useState(3)
  const result = useMemo(() => caesarEncrypt(text, shift), [text, shift])
  const displayText = text.toUpperCase()
  const hasLetter = /[A-Z]/.test(displayText)
  return (
    <div className="live-panel">
      <p className="live-hint">The same function as in the program below.</p>
      <label className="live-field">
        Letters (A–Z)
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={32} />
      </label>
      <label className="live-field">
        Shift (0–25)
        <input
          type="number"
          min={0}
          max={25}
          value={shift}
          onChange={(e) => setShift(Number(e.target.value) || 0)}
        />
      </label>
      <Out>
        {hasLetter ? (
          <code>
            caesarEncrypt(&quot;{displayText}&quot;, {shift}) → &quot;{result}&quot;
          </code>
        ) : (
          <>
            Add at least one A–Z letter to see the formula; spaces and digits pass through unchanged:{' '}
            <code>&quot;{result}&quot;</code>
          </>
        )}
      </Out>
    </div>
  )
}

function RunSubst() {
  const [text, setText] = useState('ATTACK')
  const result = useMemo(() => substEncrypt(text), [text])
  return (
    <div className="live-panel">
      <p className="live-hint">Uses the fixed QWERTY… substitution alphabet from the program.</p>
      <label className="live-field">
        Plaintext
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={40} />
      </label>
      <Out>
        <code>substEncrypt(&quot;{text.toUpperCase()}&quot;) → &quot;{result}&quot;</code>
      </Out>
    </div>
  )
}

function RunVigenere() {
  const [text, setText] = useState('SECRET')
  const [key, setKey] = useState('KEY')
  const result = useMemo(() => vigenereEncrypt(text, key), [text, key])
  return (
    <div className="live-panel">
      <label className="live-field">
        Message
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={40} />
      </label>
      <label className="live-field">
        Key (letters only)
        <input value={key} onChange={(e) => setKey(e.target.value)} maxLength={16} />
      </label>
      <Out>
        <code>vigenere(&quot;{text.toUpperCase()}&quot;, &quot;{key.toUpperCase()}&quot;) → &quot;{result}&quot;</code>
      </Out>
    </div>
  )
}

function RunXor() {
  const [a, setA] = useState(180)
  const [b, setB] = useState(90)
  const result = useMemo(() => {
    const msg = new Uint8Array([a & 0xff])
    const pad = new Uint8Array([b & 0xff])
    return xorBytes(msg, pad)[0]
  }, [a, b])
  return (
    <div className="live-panel">
      <p className="live-hint">One byte each: cipher = message XOR pad (same rule).</p>
      <label className="live-field">
        Message byte (0–255)
        <input type="range" min={0} max={255} value={a} onChange={(e) => setA(Number(e.target.value))} />
        <span className="live-num">{a}</span>
      </label>
      <label className="live-field">
        Pad byte (0–255)
        <input type="range" min={0} max={255} value={b} onChange={(e) => setB(Number(e.target.value))} />
        <span className="live-num">{b}</span>
      </label>
      <Out>
        <code>
          {a} XOR {b} = {result} (0x{result.toString(16).padStart(2, '0')})
        </code>
      </Out>
    </div>
  )
}

function RunFeistel() {
  const [L, setL] = useState(9)
  const [R, setR] = useState(12)
  const { Lp, Rp, f } = useMemo(() => feistelToyHalf(L, R), [L, R])
  return (
    <div className="live-panel">
      <p className="live-hint">
        Toy F(R) = (R×7+3) mod 16. New L = R, New R = L XOR F(R). This is the Feistel pattern, not DES itself.
      </p>
      <label className="live-field">
        L (0–15)
        <input type="range" min={0} max={15} value={L} onChange={(e) => setL(Number(e.target.value))} />
        <span className="live-num">{L}</span>
      </label>
      <label className="live-field">
        R (0–15)
        <input type="range" min={0} max={15} value={R} onChange={(e) => setR(Number(e.target.value))} />
        <span className="live-num">{R}</span>
      </label>
      <Out>
        <code>
          F(R)={f} → L&apos;={Lp}, R&apos;={Rp}
        </code>
      </Out>
    </div>
  )
}

function RunAes() {
  const [block, setBlock] = useState('00112233445566778899aabbccddeeff')
  const [key, setKey] = useState('000102030405060708090a0b0c0d0e0f')
  const ok = [block, key].every((h) => /^[0-9a-f]{32}$/i.test(h))
  return (
    <div className="live-panel">
      <p className="live-hint">One block of real AES-128. The preset is the FIPS 197 example.</p>
      <label className="live-field">
        Block (32 hex digits)
        <input value={block} onChange={(e) => setBlock(e.target.value.trim())} maxLength={32} spellCheck="false" />
      </label>
      <label className="live-field">
        Key (32 hex digits)
        <input value={key} onChange={(e) => setKey(e.target.value.trim())} maxLength={32} spellCheck="false" />
      </label>
      <Out>
        {ok ? (
          <code>aes128(block, key) → {bytesToHex(aesTrace(hexToBytes(block), hexToBytes(key)).output)}</code>
        ) : (
          'Both fields need exactly 32 hex digits (0–9, a–f).'
        )}
      </Out>
    </div>
  )
}

function RunRsa() {
  const n = 323
  const e = 7
  const d = 247
  const [m, setM] = useState(10)
  const c = useMemo(() => modPow(m, e, BigInt(n)), [m])
  const back = useMemo(() => modPow(c, d, BigInt(n)), [c])
  return (
    <div className="live-panel">
      <p className="live-hint">The same toy key as in the program: n = 323, e = 7, d = 247.</p>
      <label className="live-field">
        m (2–322)
        <input type="range" min={2} max={322} value={m} onChange={(ev) => setM(Number(ev.target.value))} />
        <span className="live-num">{m}</span>
      </label>
      <Out>
        <code>
          c = modPow(m, e, n) = {c} → modPow(c, d, n) = {back}
        </code>
      </Out>
    </div>
  )
}

function RunPqc() {
  const [noise, setNoise] = useState(2)
  const results = useMemo(
    () =>
      Array.from({ length: 200 }, (_, i) => {
        const key = lweKeygen(noise, i + 1)
        return lweDecrypt(key.s, lweEncrypt(key, i % 2, i + 1)).bit === i % 2
      }),
    [noise],
  )
  const right = results.filter(Boolean).length
  return (
    <div className="live-panel">
      <p className="live-hint">Sends 200 bits with fresh toy keys. More noise hides the secret better, until decryption fails.</p>
      <label className="live-field">
        Noise (0–24)
        <input type="range" min={0} max={24} value={noise} onChange={(e) => setNoise(Number(e.target.value))} />
        <span className="live-num">{noise}</span>
      </label>
      <Out>
        <code>{right} of 200 bits arrive correctly</code>
      </Out>
    </div>
  )
}

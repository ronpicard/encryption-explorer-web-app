import { useMemo, useState } from 'react'
import {
  ALPHABET, ENGLISH, breakSubstitution, idx, invertKey, isLetter, isPermutation, keywordAlphabet, letterCounts,
  shuffledAlphabet, substitute, swapKey,
} from '../crypto/classical'
import { INTERCEPTS } from '../crypto/samples'
import { SAMPLE_ALPHABET } from '../codeRunners'
import { usePlayer, useSticky } from '../ui/hooks'
import { Caption, Icon, MessageField, Segmented, Transport } from '../ui/parts'
import { Tape } from './Caesar'

const WIRES_W = 1040
const x = (i) => 20 + i * 40

function Machine() {
  const [text, setText] = useSticky('sub.text', 'TRUST NO ONE AT COURT')
  const [key, setKey] = useSticky('sub.key', SAMPLE_ALPHABET)
  const [picked, setPicked] = useState(null)
  const [word, setWord] = useState('')
  const player = usePlayer(Math.max(1, text.length), { ms: 750, resetKey: text })
  const out = substitute(text, key)
  const ch = text[player.i] ?? ' '
  const on = isLetter(ch) ? idx(ch) : null
  const pick = (i) => {
    if (picked === null) return setPicked(i)
    if (picked !== i) setKey(swapKey(key, picked, i))
    setPicked(null)
  }
  const tile = (i) => (
    <button
      type="button"
      key={i}
      className={`plug ${i === on ? 'is-on' : ''} ${i === picked ? 'is-picked' : ''}`}
      aria-label={`${ALPHABET[i]} becomes ${key[i]}. ${picked === null ? 'Pick to swap' : 'Swap with the picked letter'}`}
      aria-pressed={i === picked}
      onClick={() => pick(i)}
    >
      <span className="c-plain">{ALPHABET[i]}</span>
      <span className="c-cipher">{key[i]}</span>
    </button>
  )
  return (
    <>
      <div className="bench bench--sub">
        <div className="loom">
          <svg viewBox={`0 0 ${WIRES_W} 300`} preserveAspectRatio="none" aria-hidden="true">
            {[...key].map((c, i) => {
              const j = idx(c)
              return (
                <path
                  key={i}
                  d={`M${x(i)} 0C${x(i)} 150 ${x(j)} 150 ${x(j)} 300`}
                  className={`${i === on ? 'is-on' : ''} ${i === picked ? 'is-picked' : ''}`}
                  style={{ '--h': `${i / 25}` }}
                />
              )
            })}
          </svg>
          <div className="loom__row">
            {[...ALPHABET].map((c, i) => (
              <span key={c} className={`c-plain ${i === on ? 'is-on' : ''}`}>{c}</span>
            ))}
          </div>
          <div className="loom__row loom__row--end">
            {[...ALPHABET].map((c, i) => (
              <span key={c} className={`c-cipher ${on !== null && idx(key[on]) === i ? 'is-on' : ''}`}>{c}</span>
            ))}
          </div>
        </div>
        <div className="plugs" role="group" aria-label="Key. Pick two letters to swap them">
          {[...ALPHABET].map((_, i) => tile(i))}
        </div>
        <div className="readout readout--wide">
          <MessageField label="Message" value={text} onChange={setText} max={32} />
          <Tape
            active={player.i}
            onPick={player.go}
            rows={[{ kind: 'plain', text }, { kind: 'cipher', text: out }]}
          />
          <p className="sr-only">Result: {out}</p>
        </div>
        <Caption live={false}>
          {picked === null ? 'Pick two tiles to swap their wires. Each letter always takes the same wire.' : `Now pick a second letter to swap with ${ALPHABET[picked]}.`}
        </Caption>
      </div>
      <div className="dock">
        <button type="button" className="btn" onClick={() => setKey(shuffledAlphabet())}>
          <Icon name="shuffle" size={18} /> Shuffle key
        </button>
        <MessageField
          label="Keyword"
          value={word}
          max={16}
          placeholder="ZEBRA"
          onChange={(w) => {
            setWord(w)
            const k = keywordAlphabet(w)
            if (isPermutation(k)) setKey(k)
          }}
        />
        <Transport player={player} label="Letter" />
      </div>
    </>
  )
}

const ORDER = [...ALPHABET].sort((a, b) => ENGLISH[idx(b)] - ENGLISH[idx(a)])

function Attack() {
  const [key] = useSticky('sub.key', SAMPLE_ALPHABET)
  const [which, setWhich] = useSticky('sub.sample', 0)
  const plain = INTERCEPTS[which].text
  const cipher = substitute(plain, key)
  const solved = useMemo(() => breakSubstitution(cipher), [cipher])
  const { steps } = solved
  const player = usePlayer(steps.length, { ms: 300, resetKey: cipher })
  const step = steps[player.i]
  const guess = substitute(cipher, step.key)
  const counts = letterCounts(cipher)
  const total = counts.reduce((a, b) => a + b, 0)
  const sorted = [...ALPHABET].sort((a, b) => counts[idx(b)] - counts[idx(a)] || (a < b ? -1 : 1))
  const real = invertKey(key)
  const used = sorted.filter((c) => counts[idx(c)])
  const right = used.filter((c) => step.key[idx(c)] === real[idx(c)]).length
  const max = Math.max(...counts) / total
  return (
    <>
      <div className="bench bench--freq">
        <div className="bars" role="img" aria-label={`Letter counts of the ciphertext. Most common: ${sorted.slice(0, 3).join(', ')}`}>
          {sorted.map((c, i) => {
            const good = counts[idx(c)] > 0 && step.key[idx(c)] === real[idx(c)]
            return (
              <div key={c} className={`bars__col ${good ? 'is-right' : ''} ${step.swap?.includes(c) ? 'is-swap' : ''}`}>
                <div className="bars__plot">
                  <i className="bars__ref" style={{ height: `${(ENGLISH[idx(ORDER[i])] / 100 / Math.max(max, 0.127)) * 100}%` }} />
                  <i className="bars__bar" style={{ height: `${(counts[idx(c)] / total / Math.max(max, 0.127)) * 100}%` }} />
                </div>
                <b className="c-cipher">{c}</b>
                <b className="bars__guess">{step.key[idx(c)]}</b>
              </div>
            )
          })}
        </div>
        <div className="legend">
          <span><i className="dot dot--cipher" />Ciphertext letters by count</span>
          <span><i className="dot dot--line" />Expected in English</span>
          <span><b className="c-plain">Bottom row</b> current guess</span>
          <span className="legend__score">
            {right}/{used.length} letters right
          </span>
        </div>
        <div className="decode" aria-label="Current decryption">
          {[...guess].map((c, i) => (
            <span key={i} className={!isLetter(c) ? 'is-punct' : c === plain[i] ? 'is-right' : ''}>
              {c}
            </span>
          ))}
        </div>
        <Caption live={!player.playing}>
          {player.i === 0
            ? 'First guess: match the most common letter to E, the next to T, and so on.'
            : player.i === player.last
              ? `Solved in ${player.last} improving swaps, without ever seeing the key.`
              : `Swap ${step.swap.join(' and ')}: the three-letter groups now look more like English.`}
        </Caption>
      </div>
      <div className="dock">
        <Segmented label="Message" value={which} onChange={setWhich} options={INTERCEPTS.map((s, i) => [i, s.name])} />
        <Transport player={player} label="Swap" />
      </div>
    </>
  )
}

export default function Substitution({ view }) {
  return view === 'attack' ? <Attack /> : <Machine />
}

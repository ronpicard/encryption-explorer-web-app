import { memo, useMemo } from 'react'
import { ALPHABET, breakVigenere, chr, idx, isLetter, onlyLetters, vigenere } from '../crypto/classical'
import { INTERCEPTS } from '../crypto/samples'
import { usePlayer, useSticky } from '../ui/hooks'
import { Caption, MessageField, Segmented, Transport } from '../ui/parts'
import { Tape } from './Caesar'

const S = 20
const Letters = memo(function Letters() {
  return (
    <g>
      {[...ALPHABET].map((r, y) => (
        <g key={r}>
          <text x={S / 2} y={(y + 1) * S + S / 2} className="tab-key">{r}</text>
          <text x={(y + 1) * S + S / 2} y={S / 2} className="tab-plain">{r}</text>
          {[...ALPHABET].map((c, x) => (
            <text key={c} x={(x + 1) * S + S / 2} y={(y + 1) * S + S / 2} className={(x + y) % 26 === 0 ? 'tab-a' : ''}>
              {chr(x + y)}
            </text>
          ))}
        </g>
      ))}
    </g>
  )
})

function Machine() {
  const [text, setText] = useSticky('vig.text', 'THE BRIDGE FALLS AT NOON')
  const [key, setKey] = useSticky('vig.key', 'LEMON')
  const k = onlyLetters(key)
  const out = vigenere(text, key)
  const player = usePlayer(Math.max(1, text.length), { ms: 900, resetKey: `${text}|${k}` })
  const keys = useMemo(() => {
    let n = 0
    return [...text].map((c) => (isLetter(c) ? (k ? k[n++ % k.length] : 'A') : ' ')).join('')
  }, [text, k])
  // On a space, rest on the letter just handled.
  let at = player.i
  while (at > 0 && !isLetter(text[at] ?? ' ')) at--
  const p = isLetter(text[at] ?? ' ') ? idx(text[at]) : 0
  const kk = isLetter(keys[at] ?? ' ') ? idx(keys[at]) : 0
  return (
    <>
      <div className="bench bench--vig">
        <svg className="tableau" viewBox="-2 -2 544 544" role="img" aria-label={`Vigenère table. Column ${ALPHABET[p]}, row ${ALPHABET[kk]}, meet at ${chr(p + kk)}`}>
          <rect x={S} y={S} width={26 * S} height={26 * S} rx="4" className="tab-bg" />
          <g style={{ transform: `translateX(${(p + 1) * S}px)` }} className="slide">
            <rect width={S} height={(kk + 2) * S} rx="4" className="tab-col" />
          </g>
          <g style={{ transform: `translateY(${(kk + 1) * S}px)` }} className="slide">
            <rect width={(p + 2) * S} height={S} rx="4" className="tab-row" />
          </g>
          <Letters />
          <g style={{ transform: `translate(${(p + 1.5) * S}px, ${(kk + 1.5) * S}px)` }} className="slide">
            <circle r="21" className="tab-hit" />
            <text className="tab-hit-t">{chr(p + kk)}</text>
          </g>
        </svg>
        <div className="readout">
          <div className="fields">
            <MessageField label="Message" value={text} onChange={setText} max={32} />
            <MessageField label="Keyword" value={key} onChange={setKey} max={12} />
          </div>
          <Tape
            active={player.i}
            onPick={player.go}
            rows={[{ kind: 'plain', text }, { kind: 'key', text: keys }, { kind: 'cipher', text: out }]}
          />
          <p className="sr-only">Result: {out}</p>
          <div className="equation" aria-hidden="true">
            <b className="c-plain">{ALPHABET[p]}</b>
            <span>
              {p} + <em className="c-key">{kk}</em>
              {p + kk > 25 ? ' − 26' : ''} = {(p + kk) % 26}
            </span>
            <b className="c-cipher">{chr(p + kk)}</b>
          </div>
          <Caption live={false}>
            Column from the <b className="c-plain">message</b>, row from the <b className="c-key">keyword</b>. {k ? `The keyword starts again every ${k.length} letters.` : 'With no keyword nothing is encrypted.'}
          </Caption>
        </div>
      </div>
      <div className="dock">
        <Transport player={player} label="Letter" />
      </div>
    </>
  )
}

function Attack() {
  const [stored] = useSticky('vig.key', 'LEMON')
  const key = onlyLetters(stored) || 'LEMON'
  const [which, setWhich] = useSticky('vig.sample', 0)
  const plain = INTERCEPTS[which].text
  const cipher = vigenere(plain, key)
  const r = useMemo(() => breakVigenere(cipher), [cipher])
  const phase1 = r.periods.length
  const player = usePlayer(phase1 + r.period + 1, { ms: 520, resetKey: cipher })
  const tested = Math.min(player.i + 1, phase1)
  const solved = Math.max(0, Math.min(r.period, player.i - phase1 + 1))
  const partial = useMemo(() => {
    let n = 0
    return [...cipher].map((c, i) => {
      if (!isLetter(c)) return { c, cls: 'is-punct' }
      const col = n++ % r.period
      return col < solved ? { c: r.text[i], cls: r.text[i] === plain[i] ? 'is-right' : '' } : { c, cls: 'is-locked' }
    })
  }, [cipher, plain, r, solved])
  const done = player.i === player.last
  return (
    <>
      <div className="bench bench--vigx">
        <section>
          <h3>1. How long is the keyword?</h3>
          <div className="ioc" role="img" aria-label={`Index of coincidence by period. Chosen period ${r.period}`}>
            {r.periods.map((p) => (
              <div key={p.period} className={`ioc__col ${p.period <= tested ? '' : 'is-todo'} ${p.period === r.period && tested === phase1 ? 'is-best' : ''}`}>
                <div><i style={{ height: `${Math.min(100, (Math.max(0, p.ioc - 0.03) / 0.045) * 100)}%` }} /></div>
                <b>{p.period}</b>
              </div>
            ))}
            <span className="ioc__line" style={{ bottom: `calc(24px + (100% - 24px) * ${(0.066 - 0.03) / 0.045})` }}>English 0.066</span>
            <span className="ioc__line ioc__line--low" style={{ bottom: `calc(24px + (100% - 24px) * ${(0.0385 - 0.03) / 0.045})` }}>random 0.038</span>
          </div>
        </section>
        <section>
          <h3>2. Solve each column as a Caesar cipher</h3>
          <div className="cols">
            {r.columns.map((c, i) => (
              <div key={i} className={`cols__col ${i < solved ? 'is-open' : ''}`}>
                <b className="cols__key">{i < solved ? c.letter : '?'}</b>
                <div className="cols__fit" aria-hidden="true">
                  {c.scores.map((s, j) => (
                    <i key={j} className={j === c.shift ? 'is-best' : ''} style={{ width: `${i < solved ? Math.min(100, 2400 / (s + 20)) : 0}%` }} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
        <div className="decode">
          {partial.map((x, i) => (
            <span key={i} className={x.cls}>{x.c}</span>
          ))}
        </div>
        <Caption live={!player.playing}>
          {player.i < phase1
            ? `Split the text into ${tested} column${tested > 1 ? 's' : ''} and ask: do letters repeat as often as in English?`
            : done
              ? `Keyword found: ${r.key}. ${r.key === key ? 'The whole message opens.' : 'Long keywords leave short columns, so some letters may be wrong.'}`
              : `Period ${r.period}. Column ${solved} fits English best when shifted back by ${r.columns[solved - 1].shift}, so its key letter is ${r.columns[solved - 1].letter}.`}
        </Caption>
      </div>
      <div className="dock">
        <Segmented label="Message" value={which} onChange={setWhich} options={INTERCEPTS.map((s, i) => [i, s.name])} />
        <Transport player={player} label="Step" />
      </div>
    </>
  )
}

export default function Vigenere({ view }) {
  return view === 'attack' ? <Attack /> : <Machine />
}

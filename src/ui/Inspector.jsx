import { useId, useRef } from 'react'
import { DISCLAIMER, EFFECTIVENESS_MAX } from '../cryptoTopics'
import { CodeLab } from './CodeLab'
import { Icon, Rich } from './parts'

const TABS = [
  ['story', 'Story'],
  ['maths', 'Maths'],
  ['code', 'Code'],
  ['security', 'Security'],
]

export function Strength({ topic }) {
  const { effectivenessRank: rank, effectivenessLabel: label } = topic
  return (
    <div
      className="strength"
      role="meter"
      aria-label="Encryption strength"
      aria-valuemin={1}
      aria-valuemax={EFFECTIVENESS_MAX}
      aria-valuenow={rank}
      aria-valuetext={`${rank} of ${EFFECTIVENESS_MAX}: ${label}`}
    >
      <span className="strength__pips" aria-hidden="true">
        {Array.from({ length: EFFECTIVENESS_MAX }, (_, i) => <i key={i} className={i < rank ? 'is-on' : ''} />)}
      </span>
      <span>{label}</span>
    </div>
  )
}

const Story = ({ topic, onGlobe }) => (
  <>
    <p className="lead">{topic.summary}</p>
    <dl className="facts">
      <dt>Who</dt>
      <dd><Rich text={topic.invention.who} /></dd>
      <dt>Where</dt>
      <dd>
        <Rich text={topic.invention.where} />{' '}
        <button type="button" className="link" onClick={onGlobe}><Icon name="globe" size={16} /> Fly there</button>
      </dd>
      <dt>When</dt>
      <dd>{topic.invention.when}</dd>
    </dl>
    <p><Rich text={topic.invention.narrative} /></p>
    <h3>Used for</h3>
    <p>{topic.usedFor}</p>
    <h3>What came next</h3>
    <p>{topic.replacedBy}</p>
  </>
)

const Maths = ({ topic }) => (
  <>
    <p className="lead">{topic.math.summary}</p>
    <ul className="formulas">
      {topic.math.formulas.map((f) => <li key={f}><code>{f}</code></li>)}
    </ul>
    <h3>How to build it</h3>
    <ol className="steps">
      {topic.implementationSteps.map((s) => <li key={s}><Rich text={s} /></li>)}
    </ol>
  </>
)

const Security = ({ topic, onAttack }) => (
  <>
    <div className="timebox">
      <small>Time to break</small>
      <b>{topic.timeToBreak}</b>
      <Strength topic={topic} />
    </div>
    <h3>Weak points</h3>
    <p>{topic.flaws}</p>
    <h3>Ordinary computers</h3>
    <p><Rich text={topic.classicalBreak} /></p>
    <h3>Quantum computers</h3>
    <p><Rich text={topic.quantumBreak} /></p>
    <button type="button" className="btn btn--gold" onClick={onAttack}><Icon name="attack" size={18} /> Break it yourself</button>
    <p className="fine">{DISCLAIMER}</p>
  </>
)

export function Inspector({ topic, tab, setTab, onGlobe, onAttack }) {
  const id = useId()
  const refs = useRef({})
  const onKeyDown = (e) => {
    const at = TABS.findIndex(([t]) => t === tab)
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: TABS.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    const next = TABS[(to + TABS.length) % TABS.length][0]
    setTab(next)
    refs.current[next]?.focus()
  }
  return (
    <aside className="inspector" aria-label={`About ${topic.title}`}>
      <div className="tabs" role="tablist" aria-label="Topic details" onKeyDown={onKeyDown}>
        {TABS.map(([t, name]) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`${id}-${t}`}
            ref={(el) => {
              refs.current[t] = el
            }}
            aria-selected={t === tab}
            aria-controls={`${id}-panel`}
            tabIndex={t === tab ? 0 : -1}
            onClick={() => setTab(t)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="panel" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${tab}`} key={`${topic.id}${tab}`} tabIndex={0}>
        {tab === 'story' ? <Story topic={topic} onGlobe={onGlobe} /> : null}
        {tab === 'maths' ? <Maths topic={topic} /> : null}
        {tab === 'code' ? <CodeLab topic={topic} /> : null}
        {tab === 'security' ? <Security topic={topic} onAttack={onAttack} /> : null}
      </div>
    </aside>
  )
}

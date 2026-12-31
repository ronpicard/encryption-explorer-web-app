import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { GLOSSARY, TOPICS, sortTopics } from './cryptoTopics'
import { Inspector } from './ui/Inspector'
import { Rail } from './ui/Rail'
import { useKeys } from './ui/hooks'
import { IconButton, Segmented } from './ui/parts'
import Caesar from './machines/Caesar'

const Globe = lazy(() => import('./ui/Globe'))
const MACHINES = {
  caesar: Caesar,
  substitution: lazy(() => import('./machines/Substitution')),
  vigenere: lazy(() => import('./machines/Vigenere')),
  otp: lazy(() => import('./machines/Otp')),
  des: lazy(() => import('./machines/Des')),
  rsa: lazy(() => import('./machines/Rsa')),
  aes: lazy(() => import('./machines/Aes')),
  pqc: lazy(() => import('./machines/Pqc')),
}
const VIEWS = [
  ['machine', 'Machine', 'machine'],
  ['attack', 'Break it', 'attack'],
  ['globe', 'Globe', 'globe'],
]
const PLACES = TOPICS.flatMap((t) =>
  [t.origin, ...(t.also ?? [])].map((p, i) => ({ ...p, key: `${t.id}${i}`, topic: t.id })),
)

/** Link format: #aes or #aes/attack */
function readHash() {
  const [id, view] = location.hash.slice(1).split('/')
  return {
    id: TOPICS.some((t) => t.id === id) ? id : TOPICS[0].id,
    view: VIEWS.some(([v]) => v === view) ? view : 'machine',
  }
}

function GlobeStage({ topic, onTopic }) {
  const own = PLACES.filter((p) => p.topic === topic.id)
  const [picked, setPicked] = useState(null)
  const active = own.find((p) => p.key === picked) ?? own[0]
  // One pin per city: the current topic's own places win over others nearby.
  const places = useMemo(() => {
    const near = (a, b) => Math.hypot(a.lat - b.lat, a.lng - b.lng) < 1.2
    const out = PLACES.filter((p) => p.topic === topic.id)
    for (const p of PLACES) if (!out.some((o) => near(o, p))) out.push(p)
    return out
  }, [topic.id])
  const pick = (p) => {
    setPicked(p.key)
    if (p.topic !== topic.id) onTopic(p.topic)
  }
  return (
    <>
      <div className="bench bench--globe">
        <Suspense fallback={<p className="loading">Loading the globe…</p>}>
          <Globe places={places} active={active} onPick={pick} />
        </Suspense>
        <p className="placecard" aria-live="polite">{active.label}</p>
      </div>
      <div className="dock">
        {own.length > 1 ? (
          <Segmented label="Place" value={active.key} onChange={setPicked} options={own.map((p) => [p.key, p.city])} />
        ) : (
          <span className="muted">Drag to turn the globe. Pick a pin to jump to its cipher.</span>
        )}
      </div>
    </>
  )
}

function Help({ open, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (open && !d.open) d.showModal?.()
    if (!open && d.open) d.close?.()
  }, [open])
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="help-title">
      <div className="help">
        <header>
          <h2 id="help-title">Guide</h2>
          <IconButton icon="close" label="Close" onClick={onClose} />
        </header>
        <p>Follow the rail from ancient Rome to the post-quantum age. At each stop, work the machine, then break it.</p>
        <h3>Colours</h3>
        <ul className="key">
          <li><i className="dot dot--plain" /><b className="c-plain">Plaintext</b> the readable message</li>
          <li><i className="dot dot--cipher" /><b className="c-cipher">Ciphertext</b> what an eavesdropper sees</li>
          <li><i className="dot dot--key" /><b className="c-key">Key</b> what must stay secret</li>
          <li><i className="dot dot--attack" /><b className="c-attack">Difference or failure</b></li>
        </ul>
        <h3>Two families</h3>
        <p><b>Symmetric</b> (round stops). {GLOSSARY.symmetric}</p>
        <p><b>Asymmetric</b> (diamond stops). {GLOSSARY.asymmetric}</p>
        <h3>Keyboard</h3>
        <dl className="keys">
          <dt><kbd>1</kbd>–<kbd>8</kbd></dt><dd>Choose a cipher</dd>
          <dt><kbd>[</kbd> <kbd>]</kbd></dt><dd>Previous or next stop</dd>
          <dt><kbd>M</kbd> <kbd>B</kbd> <kbd>G</kbd></dt><dd>Machine, Break it, Globe</dd>
          <dt><kbd>Space</kbd></dt><dd>Play or pause</dd>
          <dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>Step back or forward</dd>
          <dt><kbd>R</kbd></dt><dd>Restart</dd>
        </dl>
        <p className="fine">For learning only. Protect real data with Web Crypto or another well-reviewed library. Facts checked December 2026. Coastlines: Natural Earth.</p>
      </div>
    </dialog>
  )
}

export default function App() {
  const [{ id, view }, setPlace] = useState(readHash)
  const [sortMode, setSortMode] = useState('timeline')
  const [tab, setTab] = useState('story')
  const [help, setHelp] = useState(false)
  const topics = useMemo(() => sortTopics(TOPICS, sortMode), [sortMode])
  const topic = TOPICS.find((t) => t.id === id)
  const at = topics.indexOf(topic)
  const Machine = MACHINES[id]
  const go = (nextId, nextView = view === 'globe' ? 'globe' : 'machine') => setPlace({ id: nextId, view: nextView })
  const setView = (v) => setPlace({ id, view: v })

  useEffect(() => {
    try {
      history.replaceState(null, '', `#${id}${view === 'machine' ? '' : `/${view}`}`)
    } catch {
      // Some sandboxed embeds forbid it; the link just stays as it was.
    }
    document.title = `${topic.title} · Encryption Explorer`
  }, [id, view, topic.title])
  useEffect(() => {
    const onHash = () => setPlace(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useKeys((e) => {
    const k = e.key.toLowerCase()
    if (k >= '1' && k <= '8') go(topics[Number(k) - 1].id)
    else if (k === '[' && at > 0) go(topics[at - 1].id)
    else if (k === ']' && at < topics.length - 1) go(topics[at + 1].id)
    else if (k === 'm') setView('machine')
    else if (k === 'b') setView('attack')
    else if (k === 'g') setView('globe')
    else if (k === '?') setHelp(true)
  })

  // On phones the stage sits above the details, so bring it back into view.
  const stage = useRef(null)
  const show = (v) => {
    setView(v)
    if (stage.current.getBoundingClientRect().top < 0) window.scrollTo?.({ top: 0 })
  }

  return (
    <div className="app">
      <header className="top">
        <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" /><circle cx="16" cy="16" r="7.5" /><path d="M16 2.5v6M27.7 9.3l-5.2 3M27.7 22.7l-5.2-3M16 29.5v-6M4.3 22.7l5.2-3M4.3 9.3l5.2 3" />
        </svg>
        <h1>Encryption Explorer</h1>
        <Segmented label="Order" value={sortMode} onChange={setSortMode} options={[['timeline', 'By time'], ['effectiveness', 'By strength']]} />
        <IconButton icon="help" label="Guide and shortcuts (?)" onClick={() => setHelp(true)} />
      </header>
      <Rail topics={topics} all={TOPICS} active={id} onPick={go} sortMode={sortMode} />
      <main className="stage" ref={stage}>
        <div className="stage__head">
          <div className="stage__title">
            <h2>{topic.title}</h2>
            <p>
              <span className="stage__era">{topic.timeline}</span>
              <span>{topic.kind === 'asymmetric' ? 'Asymmetric' : 'Symmetric'}</span>
              <span className="stage__hook">{topic.hook}</span>
            </p>
          </div>
          <Segmented label="View" value={view} onChange={setView} options={VIEWS} className="seg--views" />
        </div>
        <div className="stage__body" key={view === 'globe' ? 'globe' : `${id}${view}`}>
          {view === 'globe' ? (
            <GlobeStage topic={topic} onTopic={(t) => go(t, 'globe')} />
          ) : (
            <Suspense fallback={<div className="bench"><p className="loading">Setting up the machine…</p></div>}>
              <Machine view={view} />
            </Suspense>
          )}
        </div>
      </main>
      <Inspector topic={topic} tab={tab} setTab={setTab} onGlobe={() => show('globe')} onAttack={() => show('attack')} />
      <Help open={help} onClose={() => setHelp(false)} />
    </div>
  )
}

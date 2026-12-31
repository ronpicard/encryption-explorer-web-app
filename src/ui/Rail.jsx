import { useEffect, useRef } from 'react'
import { reducedMotion } from './hooks'

/** The journey: one stop per cipher. Stops slide to new places when the order changes. */
export function Rail({ topics, all, active, onPick, sortMode }) {
  const scroller = useRef(null)
  const at = topics.findIndex((t) => t.id === active)
  useEffect(() => {
    // Scroll only the rail itself, never the page around it.
    const el = scroller.current
    const stop = el?.querySelector('[aria-current]')
    if (!stop || el.scrollWidth <= el.clientWidth) return
    const w = el.scrollWidth / topics.length
    el.scrollTo?.({ left: (at + 0.5) * w - el.clientWidth / 2, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }, [active, at, topics.length])
  return (
    <nav className="rail" aria-label="Ciphers" ref={scroller}>
      <ol style={{ '--n': topics.length }}>
        <li className="rail__line" aria-hidden="true"><i style={{ transform: `scaleX(${at / (topics.length - 1)})` }} /></li>
        {all.map((t) => {
          const i = topics.indexOf(t)
          return (
            <li key={t.id} style={{ '--i': i }} className={`rail__stop ${i < at ? 'is-past' : ''}`}>
              <button type="button" aria-current={t.id === active ? 'page' : undefined} onClick={() => onPick(t.id)}>
                <span className={`rail__dot rail__dot--${t.kind}`} />
                <span className="rail__name">{t.short}</span>
                <span className="rail__era">{sortMode === 'timeline' ? t.timeline : t.effectivenessLabel}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

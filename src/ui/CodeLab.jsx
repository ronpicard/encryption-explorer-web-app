import { useEffect, useRef, useState } from 'react'
import { createSandbox } from '../sandbox'
import { LiveCodeRunner } from '../LiveCodeRunner'
import { useSticky } from './hooks'
import { Icon } from './parts'

const NOTE = {
  timeout: 'Stopped after 2 seconds. The program may contain an endless loop.',
  done: 'Finished with no output. Use console.log to print something.',
}

/** Editable program, run in an isolated worker with a deadline (see sandbox.js). */
export function CodeLab({ topic }) {
  const [code, setCode] = useSticky(`code.${topic.id}`, topic.code)
  const [result, setResult] = useState(null)
  const [running, setRunning] = useState(false)
  const box = useRef(null)
  const gutter = useRef(null)
  useEffect(() => () => box.current?.destroy(), [])

  const run = async () => {
    box.current ??= createSandbox()
    setRunning(true)
    const r = await box.current.run(code)
    if (r.status === 'cancelled') return
    setResult(r)
    setRunning(false)
  }
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      run()
    }
  }
  return (
    <div className="codelab">
      <h3>{topic.codeTitle}</h3>
      <div className="editor">
        <pre aria-hidden="true" ref={gutter}>{code.split('\n').map((_, i) => i + 1).join('\n')}</pre>
        <textarea
          aria-label="JavaScript program. Edit it, then run"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={onKeyDown}
          onScroll={(e) => {
            gutter.current.scrollTop = e.target.scrollTop
          }}
          spellCheck="false"
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
        />
      </div>
      <div className="codelab__bar">
        <button type="button" className="btn btn--gold" onClick={run} disabled={running}>
          <Icon name="play" size={18} /> {running ? 'Running…' : 'Run'}
        </button>
        <button type="button" className="btn" onClick={() => { setCode(topic.code); setResult(null) }} disabled={code === topic.code && !result}>
          Reset
        </button>
        <small className="muted">Runs locally, with no network access</small>
      </div>
      <div className="console" role="log" aria-label="Program output">
        {!result ? <span className="muted">Output appears here.</span> : null}
        {result?.lines.map((l, i) => <div key={i} className={`is-${l.kind}`}>{l.text}</div>)}
        {result && (result.status === 'timeout' || !result.lines.length) ? <div className="is-error">{NOTE[result.status]}</div> : null}
      </div>
      <details className="quick">
        <summary>Try values without code</summary>
        <LiveCodeRunner topicId={topic.id} />
      </details>
    </div>
  )
}

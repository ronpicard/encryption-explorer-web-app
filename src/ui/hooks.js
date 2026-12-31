import { useCallback, useEffect, useRef, useState } from 'react'

export const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

const memory = new Map()

/** useState that survives switching between machines (in memory only). */
export function useSticky(key, initial) {
  const [value, setValue] = useState(() => (memory.has(key) ? memory.get(key) : initial))
  useEffect(() => {
    memory.set(key, value)
  }, [key, value])
  return [value, setValue]
}

/**
 * Plays through `count` recorded steps. Every step can be revisited, so stepping back is exact.
 * Changing `resetKey` starts again from `start`.
 */
export function usePlayer(count, { ms = 800, resetKey = '', start = 0, auto = true, loop = false } = {}) {
  const [state, setState] = useState(() => ({ i: start, playing: auto && !reducedMotion(), key: resetKey }))
  const [speed, setSpeed] = useSticky('speed', 1)
  const last = count - 1
  let current = state
  if (state.key !== resetKey) {
    current = { i: Math.min(start, last), playing: auto && !reducedMotion(), key: resetKey }
    setState(current)
  }
  const i = Math.min(current.i, last)
  const { playing } = current

  useEffect(() => {
    if (!playing) return undefined
    let timer
    const arm = () => {
      clearTimeout(timer)
      if (document.hidden) return
      timer = setTimeout(
        () =>
          setState((s) => {
            if (s.i < last) return { ...s, i: s.i + 1, playing: loop || s.i + 1 < last }
            return loop ? { ...s, i: 0 } : { ...s, playing: false }
          }),
        (i === last ? 2200 : ms) / speed,
      )
    }
    arm()
    document.addEventListener('visibilitychange', arm)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', arm)
    }
  }, [playing, i, speed, ms, last, loop])

  const go = useCallback((to) => setState((s) => ({ ...s, i: Math.max(0, Math.min(last, to)), playing: false })), [last])
  return {
    i,
    last,
    playing,
    speed,
    setSpeed,
    go,
    next: () => go(i + 1),
    prev: () => go(i - 1),
    restart: () => setState((s) => ({ ...s, i: 0, playing: true })),
    toggle: () => setState((s) => ({ ...s, i: !playing && i >= last ? 0 : s.i, playing: !playing })),
    pause: () => setState((s) => ({ ...s, playing: false })),
  }
}

/** Page-wide shortcut that stays quiet while the visitor types or drives another control. */
export function useKeys(handler) {
  const ref = useRef(handler)
  useEffect(() => {
    ref.current = handler
  })
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      if (document.querySelector('dialog[open]')) return
      const el = e.target
      if (el.closest?.('input:not([type=range]), textarea, select, [contenteditable]')) return
      const arrows = e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End'
      if (arrows && el.closest?.('input, [role=slider], [role=tab], [role=radio]')) return
      if ((e.key === ' ' || e.key === 'Enter') && el.closest?.('button, a, summary')) return
      ref.current(e)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

/** Canvas that redraws on data change and resize, at device resolution (capped at 2x). */
export function useCanvas(draw) {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return undefined
    const paint = () => {
      const { clientWidth: w, clientHeight: h } = canvas
      if (!w || !h) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const [pw, ph] = [Math.round(w * dpr), Math.round(h * dpr)]
      if (canvas.width !== pw || canvas.height !== ph) [canvas.width, canvas.height] = [pw, ph]
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      draw(ctx, w, h)
    }
    paint()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(paint)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [draw])
  return ref
}

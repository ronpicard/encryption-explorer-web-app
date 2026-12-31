import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSandbox, format, MAX_LINES, sandboxDocument } from './sandbox'

afterEach(() => vi.useRealTimers())
const reply = (frame, data) => window.dispatchEvent(new MessageEvent('message', { source: frame.contentWindow, data }))

describe('sandbox', () => {
  it('prints values readably', () => {
    expect(format('a')).toBe('a')
    expect(format([1, 'a', 2n, null])).toBe('[1, "a", 2n, null]')
    expect(format({ a: new Uint8Array([1, 2]) })).toBe('{ a: [1, 2] }')
    const loop = {}
    loop.self = loop
    expect(format(loop)).toContain('…')
  })
  it('isolates the frame and blocks the network', () => {
    const box = createSandbox()
    const frame = document.querySelector('iframe')
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts')
    expect(sandboxDocument()).toContain("default-src 'none'")
    expect(sandboxDocument()).not.toContain('connect-src')
    box.destroy()
    expect(document.querySelector('iframe')).toBeNull()
  })
  it('collects output, caps it and ignores strangers', async () => {
    const box = createSandbox()
    const frame = document.querySelector('iframe')
    const result = box.run('x')
    window.dispatchEvent(new MessageEvent('message', { source: window, data: { id: 1, kind: 'log', text: 'fake' } }))
    for (let i = 0; i < MAX_LINES + 50; i++) reply(frame, { id: 1, kind: 'log', text: i })
    reply(frame, { id: 1, kind: 'done' })
    const { status, lines } = await result
    expect(status).toBe('done')
    expect(lines).toHaveLength(MAX_LINES + 1)
    expect(lines[0]).toEqual({ kind: 'log', text: '0' })
    box.destroy()
  })
  it('gives up on a frame that never answers, and cancels an older run', async () => {
    vi.useFakeTimers()
    const box = createSandbox()
    const first = box.run('a')
    const second = box.run('b')
    expect((await first).status).toBe('cancelled')
    vi.advanceTimersByTime(4000)
    expect((await second).status).toBe('timeout')
    box.destroy()
  })
})

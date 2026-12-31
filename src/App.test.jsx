import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { TOPICS } from './cryptoTopics'

const seg = (name) => screen.getByRole('button', { name })
beforeEach(() => {
  history.replaceState(null, '', '#')
  HTMLCanvasElement.prototype.getContext = () => null
  HTMLDialogElement.prototype.showModal ??= vi.fn()
  HTMLDialogElement.prototype.close ??= vi.fn()
  globalThis.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
  }
})
afterEach(cleanup)

describe('App', () => {
  it('opens every machine and every attack', async () => {
    const { container } = render(<App />)
    const stops = container.querySelectorAll('.rail__stop button')
    expect(stops).toHaveLength(TOPICS.length)
    for (const stop of stops) {
      fireEvent.click(stop)
      for (const view of ['Machine', 'Break it']) {
        fireEvent.click(seg(view))
        await waitFor(() => expect(container.querySelector('.bench')).toBeTruthy())
        await waitFor(() => expect(container.querySelector('.dock')).toBeTruthy())
        expect(container.textContent).not.toMatch(/NaN|undefined/)
      }
    }
  })
  it('follows links and keys, but not while typing', async () => {
    history.replaceState(null, '', '#aes/attack')
    const { container } = render(<App />)
    expect(screen.getByRole('heading', { level: 2, name: /AES/ })).toBeTruthy()
    expect(seg('Break it').getAttribute('aria-pressed')).toBe('true')
    fireEvent.keyDown(window, { key: '1' })
    fireEvent.keyDown(window, { key: 'm' })
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: /Caesar/ })).toBeTruthy())
    const input = await waitFor(() => {
      const el = container.querySelector('.stage input:not([type=range])')
      expect(el).toBeTruthy()
      return el
    })
    fireEvent.keyDown(input, { key: '5', bubbles: true })
    expect(screen.getByRole('heading', { level: 2, name: /Caesar/ })).toBeTruthy()
  })
  it('reorders the rail by strength', () => {
    const { container } = render(<App />)
    const order = () => [...container.querySelectorAll('.rail__stop')].map((el) => [+el.style.getPropertyValue('--i'), el.querySelector('.rail__name').textContent]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
    expect(order()[0]).toBe('Caesar')
    fireEvent.click(seg('By strength'))
    expect(order()[0]).toBe('One-time pad')
    expect(order().at(-1)).toBe('Caesar')
  })
})

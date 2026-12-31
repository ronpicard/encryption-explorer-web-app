// @vitest-environment node
import { createContext, runInContext } from 'node:vm'
import { webcrypto } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { EXPECTED, SNIPPETS } from './snippets.js'
import { format } from './sandbox.js'

describe('sample programs', () => {
  for (const [id, code] of Object.entries(SNIPPETS))
    it(`${id} runs as shown and prints the documented result`, () => {
      const lines = []
      const console = { log: (...a) => lines.push(a.map((v) => format(v)).join(' ')) }
      runInContext(code, createContext({ console, TextEncoder, TextDecoder, crypto: webcrypto }), { timeout: 2000 })
      const out = lines.join('\n')
      for (const want of EXPECTED[id]) expect(out).toContain(want)
    })
})

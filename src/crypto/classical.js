/** Classical ciphers and the statistics that break them. DOM-free. */
import { TRIGRAMS } from '../data/trigrams.js'

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** Relative frequency of A…Z in English text (percent). */
export const ENGLISH = [
  8.17, 1.49, 2.78, 4.25, 12.7, 2.23, 2.02, 6.09, 6.97, 0.15, 0.77, 4.03, 2.41, 6.75, 7.51, 1.93, 0.1, 5.99, 6.33, 9.06,
  2.76, 0.98, 2.36, 0.15, 1.97, 0.07,
]

export const mod = (a, n) => ((a % n) + n) % n
export const idx = (ch) => ch.charCodeAt(0) - 65
export const chr = (i) => ALPHABET[mod(i, 26)]
export const isLetter = (ch) => ch >= 'A' && ch <= 'Z'
export const onlyLetters = (text) => String(text).toUpperCase().replace(/[^A-Z]/g, '')

const mapLetters = (text, fn) => {
  let n = 0
  return [...String(text).toUpperCase()].map((c) => (isLetter(c) ? fn(c, n++) : c)).join('')
}

export const caesar = (text, shift) => mapLetters(text, (c) => chr(idx(c) + shift))

export const substitute = (text, key) => mapLetters(text, (c) => key[idx(c)])

export function invertKey(key) {
  const out = Array(26)
  for (let i = 0; i < 26; i++) out[idx(key[i])] = ALPHABET[i]
  return out.join('')
}

export const isPermutation = (key) => key.length === 26 && new Set(key).size === 26 && [...key].every(isLetter)

/** Keyword alphabet: keyword without repeats, then the unused letters. */
export const keywordAlphabet = (word) => [...new Set(onlyLetters(word) + ALPHABET)].join('')

export function shuffledAlphabet(rand = Math.random) {
  const a = [...ALPHABET]
  for (let i = 25; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.join('')
}

export function swapKey(key, i, j) {
  const a = [...key]
  ;[a[i], a[j]] = [a[j], a[i]]
  return a.join('')
}

/** direction +1 encrypts, -1 decrypts. The key advances on letters only. */
export function vigenere(text, key, direction = 1) {
  const k = onlyLetters(key)
  if (!k) return String(text).toUpperCase()
  return mapLetters(text, (c, n) => chr(idx(c) + direction * idx(k[n % k.length])))
}

export function letterCounts(text) {
  const c = Array(26).fill(0)
  for (const ch of onlyLetters(text)) c[idx(ch)]++
  return c
}

/** Chi-squared distance from English: lower is more English-like. */
export function chiSquared(text) {
  const c = letterCounts(text)
  const n = c.reduce((a, b) => a + b, 0)
  if (!n) return Infinity
  return c.reduce((s, o, i) => {
    const e = (ENGLISH[i] / 100) * n
    return s + (o - e) ** 2 / e
  }, 0)
}

/** Every Caesar decryption (shift 0…25) with its score. */
export const caesarCandidates = (cipher) =>
  Array.from({ length: 26 }, (_, shift) => {
    const text = caesar(cipher, -shift)
    return { shift, text, score: chiSquared(text) }
  })

/** Chance that two random letters of the text match: about 0.066 for English, 0.038 for uniform noise. */
export function indexOfCoincidence(text) {
  const c = letterCounts(text)
  const n = c.reduce((a, b) => a + b, 0)
  return n < 2 ? 0 : c.reduce((s, x) => s + x * (x - 1), 0) / (n * (n - 1))
}

export const columnsOf = (text, period) => {
  const cols = Array(period).fill('')
  ;[...onlyLetters(text)].forEach((c, i) => (cols[i % period] += c))
  return cols
}

export const averageIoC = (text, period) =>
  columnsOf(text, period).reduce((s, c) => s + indexOfCoincidence(c), 0) / period

/** Full Vigenère break: score periods, pick the first strong peak, solve every column as a Caesar cipher. */
export function breakVigenere(cipher, maxPeriod = 12) {
  const periods = Array.from({ length: maxPeriod }, (_, i) => ({ period: i + 1, ioc: averageIoC(cipher, i + 1) }))
  const top = Math.max(...periods.map((p) => p.ioc))
  const period = periods.find((p) => p.ioc >= 0.0385 + (top - 0.0385) * 0.72).period
  const columns = columnsOf(cipher, period).map((text) => {
    const scores = caesarCandidates(text).map((c) => c.score)
    const shift = scores.indexOf(Math.min(...scores))
    return { text, scores, shift, letter: ALPHABET[shift] }
  })
  const key = columns.map((c) => c.letter).join('')
  return { periods, period, columns, key, text: vigenere(cipher, key, -1) }
}

const TRI = Float32Array.from(TRIGRAMS, (c) => (c.charCodeAt(0) - 48) / 7.5 - 7.5)

/** Mean log10 trigram probability: higher is more English-like. */
export function trigramScore(ints, map) {
  let s = 0
  const n = ints.length - 2
  for (let i = 0; i < n; i++) s += TRI[map[ints[i]] * 676 + map[ints[i + 1]] * 26 + map[ints[i + 2]]]
  return n > 0 ? s / n : -Infinity
}

export function seededRandom(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Break a substitution cipher without the key: start from the letter-frequency guess,
 * then hill-climb by swapping letters whenever the trigram score improves.
 * Returns every improvement so the search can be replayed. `key` maps cipher letter -> plain letter.
 */
export function breakSubstitution(cipher, { restarts = 14, seed = 7 } = {}) {
  const ints = [...onlyLetters(cipher)].map(idx)
  const counts = letterCounts(cipher)
  const byCount = [...Array(26).keys()].sort((a, b) => counts[b] - counts[a] || a - b)
  const byEnglish = [...Array(26).keys()].sort((a, b) => ENGLISH[b] - ENGLISH[a])
  const start = Array(26)
  byCount.forEach((c, r) => (start[c] = byEnglish[r]))
  const rand = seededRandom(seed)
  const toKey = (m) => m.map((i) => ALPHABET[i]).join('')
  let best = null
  for (let r = 0; r < restarts; r++) {
    const map = [...start]
    for (let k = 0; k < (r ? 6 : 0); k++) {
      const i = Math.floor(rand() * 26)
      const j = Math.floor(rand() * 26)
      ;[map[i], map[j]] = [map[j], map[i]]
    }
    let score = trigramScore(ints, map)
    const steps = [{ key: toKey(map), score, swap: null }]
    let improved = true
    while (improved) {
      improved = false
      for (let gap = 1; gap < 26; gap++)
        for (let a = 0; a + gap < 26; a++) {
          const i = byCount[a]
          const j = byCount[a + gap]
          ;[map[i], map[j]] = [map[j], map[i]]
          const s = trigramScore(ints, map)
          if (s > score + 1e-9) {
            score = s
            improved = true
            steps.push({ key: toKey(map), score, swap: [ALPHABET[i], ALPHABET[j]] })
          } else [map[i], map[j]] = [map[j], map[i]]
        }
    }
    if (!best || score > best.score) best = { score, steps, restart: r }
  }
  return { ...best, key: best.steps.at(-1).key, text: substitute(cipher, best.steps.at(-1).key) }
}

/** XOR a guessed word (crib) against c1⊕c2 at one offset. Readable output suggests the guess is right. */
export function cribAt(xored, crib, offset) {
  return Uint8Array.from(crib, (c, i) => xored[offset + i] ^ c)
}

export const looksLikeText = (bytes) => bytes.every((b) => b === 32 || (b >= 65 && b <= 90))

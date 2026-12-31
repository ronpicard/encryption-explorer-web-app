/** The functions behind the sample snippets, with input validation. Pure and local-only. */
import { caesar, substitute, vigenere } from './crypto/classical.js'

export const SAMPLE_ALPHABET = 'QWERTYUIOPASDFGHJKLZXCVBNM'

export function caesarEncrypt(text, shift) {
  const n = Number(shift)
  return caesar(text, Number.isFinite(n) ? Math.trunc(n) : 0)
}

export const substEncrypt = (text, key = SAMPLE_ALPHABET) => substitute(text, key)

export const vigenereEncrypt = (text, key) => vigenere(text, key)

export function xorBytes(msg, pad) {
  if (!(msg instanceof Uint8Array) || !(pad instanceof Uint8Array)) {
    throw new TypeError('xorBytes: msg and pad must be Uint8Array')
  }
  if (msg.length !== pad.length) {
    throw new Error(`xorBytes: length mismatch (msg=${msg.length}, pad=${pad.length})`)
  }
  return Uint8Array.from(msg, (b, i) => b ^ pad[i])
}

/** Toy Feistel half: F(R) = (R * 7 + 3) % 16. Not real DES, shows L' = R, R' = L ⊕ F(R). */
export function feistelToyHalf(L, R) {
  const left = Number(L)
  const right = Number(R)
  if (!Number.isFinite(left) || !Number.isFinite(right)) {
    throw new Error('feistelToyHalf: L and R must be finite numbers')
  }
  const Ln = left & 0xf
  const Rn = right & 0xf
  const f = (Rn * 7 + 3) % 16
  return { Lp: Rn, Rp: Ln ^ f, f }
}

export function modPow(a, exp, m) {
  const mod = BigInt(m)
  if (mod <= 0n) throw new Error('modPow: modulus must be a positive integer')
  let e = BigInt(exp)
  if (e < 0n) throw new Error('modPow: exponent must be non-negative')
  let r = 1n % mod
  let b = ((BigInt(a) % mod) + mod) % mod
  while (e > 0n) {
    if (e & 1n) r = (r * b) % mod
    b = (b * b) % mod
    e >>= 1n
  }
  return Number(r)
}

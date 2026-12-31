// @vitest-environment node
import { Buffer } from 'node:buffer'
import { createCipheriv } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import * as C from './classical.js'
import { desDecrypt, desEncrypt, desKeySearch, desSubkeys, desTrace, bitsToHex, hexToBits, SBOX as DES_SBOX } from './des.js'
import * as A from './aes.js'
import * as R from './rsa.js'
import * as L from './lattice.js'
import { INTERCEPTS } from './samples.js'

const rand = C.seededRandom(42)
const randomHex = (bytes) =>
  Array.from({ length: bytes }, () => Math.floor(rand() * 256).toString(16).padStart(2, '0')).join('').toUpperCase()
const openssl = (name, key, data, iv = null) => {
  const c = createCipheriv(name, Buffer.from(key, 'hex'), iv && Buffer.from(iv, 'hex')).setAutoPadding(false)
  return Buffer.concat([c.update(Buffer.from(data, 'hex')), c.final()]).toString('hex')
}

describe('classical ciphers', () => {
  it('matches the well-known Vigenère vector and round-trips', () => {
    expect(C.vigenere('ATTACKATDAWN', 'LEMON')).toBe('LXFOPVEFRNHR')
    expect(C.vigenere(C.vigenere('Attack at dawn!', 'Lemon'), 'LEMON', -1)).toBe('ATTACK AT DAWN!')
  })
  it('Caesar with key k is Vigenère with a one-letter key', () => {
    for (let k = 0; k < 26; k++) expect(C.caesar('THE QUICK FOX', k)).toBe(C.vigenere('THE QUICK FOX', C.chr(k)))
  })
  it('keeps substitution keys valid and invertible', () => {
    const key = C.shuffledAlphabet(rand)
    expect(C.isPermutation(key)).toBe(true)
    expect(C.isPermutation(C.swapKey(key, 3, 9))).toBe(true)
    expect(C.keywordAlphabet('Zebras')).toBe('ZEBRASCDFGHIJKLMNOPQTUVWXY')
    expect(C.substitute(C.substitute('HELLO WORLD', key), C.invertKey(key))).toBe('HELLO WORLD')
  })
  it('separates English from noise with the index of coincidence', () => {
    expect(C.indexOfCoincidence(INTERCEPTS[0].text)).toBeGreaterThan(0.06)
    const noise = Array.from({ length: 4000 }, () => C.chr(Math.floor(rand() * 26))).join('')
    expect(C.indexOfCoincidence(noise)).toBeLessThan(0.042)
  })
})

describe('classical attacks work on every preset', () => {
  for (const { name, text } of INTERCEPTS) {
    it(`finds every Caesar shift: ${name}`, () => {
      for (let k = 0; k < 26; k++) {
        const best = C.caesarCandidates(C.caesar(text, k)).sort((a, b) => a.score - b.score)[0]
        expect(best.shift).toBe(k)
      }
    })
    it(`recovers Vigenère keys: ${name}`, () => {
      for (const key of ['LEMON', 'KEY', 'CIPHER', 'ROME', 'BABBAGE']) {
        const r = C.breakVigenere(C.vigenere(text, key))
        expect(r.key).toBe(key)
        expect(r.text).toBe(text)
      }
    })
    it(`solves random substitutions: ${name}`, () => {
      for (let t = 0; t < 4; t++) {
        const r = C.breakSubstitution(C.substitute(text, C.shuffledAlphabet(rand)))
        const same = [...r.text].filter((c, i) => c === text[i]).length / text.length
        expect(same).toBeGreaterThan(0.97)
        for (let i = 1; i < r.steps.length; i++) expect(r.steps[i].score).toBeGreaterThan(r.steps[i - 1].score)
      }
    })
  }
  it('drags a crib to the right place', () => {
    const b = (s) => new TextEncoder().encode(s)
    const x = b('THE BRIDGE').map((v, i) => v ^ b('SEND BREAD')[i])
    expect(new TextDecoder().decode(C.cribAt(x, b('SEND '), 0))).toBe('THE B')
  })
})

describe('DES', () => {
  it('passes published vectors', () => {
    expect(desEncrypt('0123456789ABCDEF', '133457799BBCDFF1')).toBe('85E813540F0AB405')
    expect(desEncrypt('0000000000000000', '0000000000000000')).toBe('8CA64DE9C1B123A7')
    expect(bitsToHex(desSubkeys(hexToBits('133457799BBCDFF1'))[0])).toBe('1B02EFFC7072')
  })
  it('agrees with OpenSSL on random blocks (triple DES with equal keys is DES)', () => {
    for (let i = 0; i < 40; i++) {
      const k = randomHex(8)
      const p = randomHex(8)
      const c = desEncrypt(p, k)
      expect(c).toBe(openssl('des-ede3', k + k + k, p).toUpperCase())
      expect(desDecrypt(c, k)).toBe(p)
    }
  })
  it('has S-box rows that are permutations of 0…15', () => {
    for (const box of DES_SBOX) for (let r = 0; r < 4; r++) expect(new Set(box.slice(r * 16, r * 16 + 16)).size).toBe(16)
  })
  it('follows L(i) = R(i-1) and R(i) = L(i-1) xor F', () => {
    const { rounds } = desTrace('0123456789ABCDEF', '133457799BBCDFF1')
    expect(rounds).toHaveLength(17)
    for (let i = 1; i <= 16; i++) {
      expect(rounds[i].L).toEqual(rounds[i - 1].R)
      expect(rounds[i].R).toEqual(rounds[i - 1].L.map((b, j) => b ^ rounds[i].f.out[j]))
    }
  })
  it('key search finds the hidden key and visits every key at most once', () => {
    const key = '133457799BBCDFF1'
    const run = desKeySearch({ plain: '0123456789ABCDEF', cipher: '85E813540F0AB405', key, bits: 10 })
    let r
    do r = run(100)
    while (!r.found && !r.done)
    expect(r.found).toBe(key)
    expect(r.tested).toBeLessThanOrEqual(1024)
  })
})

describe('AES', () => {
  const b = A.hexToBytes
  const enc = (p, k) => A.bytesToHex(A.aesTrace(b(p), b(k)).output)
  it('passes the FIPS 197 vectors (appendices B and C.1)', () => {
    expect(enc('3243f6a8885a308d313198a2e0370734', '2b7e151628aed2a6abf7158809cf4f3c')).toBe('3925841d02dc09fbdc118597196a0b32')
    expect(enc('00112233445566778899aabbccddeeff', '000102030405060708090a0b0c0d0e0f')).toBe('69c4e0d86a7b0430d8cdb78070b4c55a')
  })
  it('matches the intermediate states printed in Appendix B, round 1', () => {
    const { steps, keys } = A.aesTrace(b('3243f6a8885a308d313198a2e0370734'), b('2b7e151628aed2a6abf7158809cf4f3c'))
    expect(steps).toHaveLength(41)
    expect(steps.slice(1, 6).map((s) => A.bytesToHex(s.state))).toEqual([
      '193de3bea0f4e22b9ac68d2ae9f84808',
      'd42711aee0bf98f1b8b45de51e415230',
      'd4bf5d30e0b452aeb84111f11e2798e5',
      '046681e5e0cb199a48f8d37a2806264c',
      'a49c7ff2689f352b6b5bea43026a5049',
    ])
    expect(A.bytesToHex(keys[10])).toBe('d014f9a8c9ee2589e13f0cc8b6630ca6')
  })
  it('knows the S-box corners and the MixColumns example', () => {
    expect([A.SBOX[0], A.SBOX[0x53], A.SBOX[0xff]]).toEqual([0x63, 0xed, 0x16])
    expect(A.bytesToHex(A.mixColumns(b('db135345'.repeat(4))))).toBe('8e4da1bc'.repeat(4))
  })
  it('ECB and CTR agree with OpenSSL', () => {
    const k = randomHex(16)
    const d = randomHex(64)
    const iv = 'f'.repeat(32) // forces the counter to wrap
    expect(A.bytesToHex(A.ecb(b(d), b(k)))).toBe(openssl('aes-128-ecb', k, d))
    expect(A.bytesToHex(A.ctr(b(d), b(k), b(iv)))).toBe(openssl('aes-128-ctr', k, d, iv))
  })
  it('spreads one flipped bit over about half the block', () => {
    const p = b('3243f6a8885a308d313198a2e0370734')
    const q = Uint8Array.from(p)
    q[0] ^= 1
    const k = b('2b7e151628aed2a6abf7158809cf4f3c')
    const one = A.aesTrace(p, k).steps
    const two = A.aesTrace(q, k).steps
    expect(A.bitDiff(one[1].state, two[1].state)).toBe(1)
    const afterTwoRounds = one.findIndex((s) => s.round === 2 && s.op === 'AddRoundKey')
    expect(one[afterTwoRounds].state.every((x, i) => x !== two[afterTwoRounds].state[i])).toBe(true)
    expect(A.bitDiff(one[40].state, two[40].state)).toBeGreaterThan(40)
  })
})

describe('RSA', () => {
  it('builds the classic toy key', () => {
    expect(R.makeKey(17, 19)).toMatchObject({ n: 323, phi: 288, e: 5, d: 173 })
    expect(R.modInverse(7, 288)).toBe(247)
    expect(() => R.modInverse(6, 288)).toThrow()
  })
  it('decrypts every message, including those that share a factor with n', () => {
    for (const [p, q] of [[11, 13], [17, 19], [23, 41]]) {
      const k = R.makeKey(p, q)
      for (let m = 0; m < k.n; m++) expect(R.powMod(R.powMod(m, k.e, k.n), k.d, k.n)).toBe(m)
    }
  })
  it('has a usable key for every pair of offered primes, and both attacks factor it', () => {
    for (const p of R.PRIMES)
      for (const q of R.PRIMES) {
        if (p >= q) continue
        const k = R.makeKey(p, q)
        expect((k.e * k.d) % k.phi).toBe(1)
        expect(R.trialDivision(k.n).at(-1)).toEqual({ d: p, remainder: 0 })
        const shor = R.periodFactor(k.n)
        expect(shor.factors).toEqual([p, q])
        expect(R.powMod(shor.a, shor.r, k.n)).toBe(1)
      }
  })
})

describe('lattices', () => {
  it('always decrypts while the noise total stays below q/4', () => {
    for (let seed = 1; seed < 200; seed++) {
      const k = L.lweKeygen(3, seed)
      for (const bit of [0, 1]) expect(L.lweDecrypt(k.s, L.lweEncrypt(k, bit, seed * 7)).bit).toBe(bit)
    }
  })
  it('sometimes fails when there is too much noise', () => {
    let wrong = 0
    for (let seed = 1; seed < 200; seed++) {
      const k = L.lweKeygen(24, seed)
      if (L.lweDecrypt(k.s, L.lweEncrypt(k, 1, seed)).bit !== 1) wrong++
    }
    expect(wrong).toBeGreaterThan(20)
  })
  it('gives up the secret to linear algebra only when there is no noise', () => {
    for (let seed = 1; seed < 40; seed++) {
      const clean = L.lweKeygen(0, seed)
      expect(L.solveLinear(clean.A, clean.b)).toEqual(clean.s)
      const noisy = L.lweKeygen(3, seed)
      expect(L.solveLinear(noisy.A, noisy.b)).not.toEqual(noisy.s)
    }
  })
  it('uses two bases of the same lattice, and the short one rounds better', () => {
    const det = ([a, b]) => a[0] * b[1] - a[1] * b[0]
    expect(det(L.BAD_BASIS)).toBeCloseTo(det(L.GOOD_BASIS), 9)
    let good = 0
    let bad = 0
    for (let i = 0; i < 400; i++) {
      const t = [rand() * 8 - 4, rand() * 8 - 4]
      const near = L.nearestPoint(t)
      const hit = (basis) => Math.hypot(...L.roundToLattice(basis, t).map((x, j) => x - near[j])) < 1e-6
      good += hit(L.GOOD_BASIS)
      bad += hit(L.BAD_BASIS)
    }
    expect(good).toBeGreaterThan(360)
    expect(bad).toBeLessThan(200)
  })
})

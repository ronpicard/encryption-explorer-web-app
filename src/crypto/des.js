/** Real DES (FIPS 46-3) on one 64-bit block, exposing every round. DOM-free. Never use DES for real data. */
/* prettier-ignore */
const IP = [58,50,42,34,26,18,10,2,60,52,44,36,28,20,12,4,62,54,46,38,30,22,14,6,64,56,48,40,32,24,16,8,57,49,41,33,25,17,9,1,59,51,43,35,27,19,11,3,61,53,45,37,29,21,13,5,63,55,47,39,31,23,15,7]
/* prettier-ignore */
const E = [32,1,2,3,4,5,4,5,6,7,8,9,8,9,10,11,12,13,12,13,14,15,16,17,16,17,18,19,20,21,20,21,22,23,24,25,24,25,26,27,28,29,28,29,30,31,32,1]
/* prettier-ignore */
const P = [16,7,20,21,29,12,28,17,1,15,23,26,5,18,31,10,2,8,24,14,32,27,3,9,19,13,30,6,22,11,4,25]
/* prettier-ignore */
const PC1 = [57,49,41,33,25,17,9,1,58,50,42,34,26,18,10,2,59,51,43,35,27,19,11,3,60,52,44,36,63,55,47,39,31,23,15,7,62,54,46,38,30,22,14,6,61,53,45,37,29,21,13,5,28,20,12,4]
/* prettier-ignore */
const PC2 = [14,17,11,24,1,5,3,28,15,6,21,10,23,19,12,4,26,8,16,7,27,20,13,2,41,52,31,37,47,55,30,40,51,45,33,48,44,49,39,56,34,53,46,42,50,36,29,32]
const SHIFTS = [1, 1, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 1]
/* prettier-ignore */
export const SBOX = [
  [14,4,13,1,2,15,11,8,3,10,6,12,5,9,0,7,0,15,7,4,14,2,13,1,10,6,12,11,9,5,3,8,4,1,14,8,13,6,2,11,15,12,9,7,3,10,5,0,15,12,8,2,4,9,1,7,5,11,3,14,10,0,6,13],
  [15,1,8,14,6,11,3,4,9,7,2,13,12,0,5,10,3,13,4,7,15,2,8,14,12,0,1,10,6,9,11,5,0,14,7,11,10,4,13,1,5,8,12,6,9,3,2,15,13,8,10,1,3,15,4,2,11,6,7,12,0,5,14,9],
  [10,0,9,14,6,3,15,5,1,13,12,7,11,4,2,8,13,7,0,9,3,4,6,10,2,8,5,14,12,11,15,1,13,6,4,9,8,15,3,0,11,1,2,12,5,10,14,7,1,10,13,0,6,9,8,7,4,15,14,3,11,5,2,12],
  [7,13,14,3,0,6,9,10,1,2,8,5,11,12,4,15,13,8,11,5,6,15,0,3,4,7,2,12,1,10,14,9,10,6,9,0,12,11,7,13,15,1,3,14,5,2,8,4,3,15,0,6,10,1,13,8,9,4,5,11,12,7,2,14],
  [2,12,4,1,7,10,11,6,8,5,3,15,13,0,14,9,14,11,2,12,4,7,13,1,5,0,15,10,3,9,8,6,4,2,1,11,10,13,7,8,15,9,12,5,6,3,0,14,11,8,12,7,1,14,2,13,6,15,0,9,10,4,5,3],
  [12,1,10,15,9,2,6,8,0,13,3,4,14,7,5,11,10,15,4,2,7,12,9,5,6,1,13,14,0,11,3,8,9,14,15,5,2,8,12,3,7,0,4,10,1,13,11,6,4,3,2,12,9,5,15,10,11,14,1,7,6,0,8,13],
  [4,11,2,14,15,0,8,13,3,12,9,7,5,10,6,1,13,0,11,7,4,9,1,10,14,3,5,12,2,15,8,6,1,4,11,13,12,3,7,14,10,15,6,8,0,5,9,2,6,11,13,8,1,4,10,7,9,5,0,15,14,2,3,12],
  [13,2,8,4,6,15,11,1,10,9,3,14,5,0,12,7,1,15,13,8,10,3,7,4,12,5,6,11,0,14,9,2,7,11,4,1,9,12,14,2,0,6,10,13,15,3,5,8,2,1,14,7,4,10,8,13,15,12,9,0,3,5,6,11],
]

export const hexToBits = (hex) => [...hex].flatMap((h) => [3, 2, 1, 0].map((s) => (parseInt(h, 16) >> s) & 1))
export function bitsToHex(bits) {
  let out = ''
  for (let i = 0; i < bits.length; i += 4)
    out += ((bits[i] << 3) | (bits[i + 1] << 2) | (bits[i + 2] << 1) | bits[i + 3]).toString(16)
  return out.toUpperCase()
}
const permute = (bits, table) => table.map((i) => bits[i - 1])
const xor = (a, b) => a.map((x, i) => x ^ b[i])
const IP_INV = IP.reduce((inv, from, i) => ((inv[from - 1] = i + 1), inv), Array(64))

export function desSubkeys(keyBits) {
  let cd = permute(keyBits, PC1)
  return SHIFTS.map((s) => {
    const rot = (h) => [...h.slice(s), ...h.slice(0, s)]
    cd = [...rot(cd.slice(0, 28)), ...rot(cd.slice(28))]
    return permute(cd, PC2)
  })
}

export function desF(R, subkey) {
  const expanded = permute(R, E)
  const mixed = xor(expanded, subkey)
  const sOut = []
  const boxes = SBOX.map((box, i) => {
    const b = mixed.slice(i * 6, i * 6 + 6)
    const v = box[(b[0] * 2 + b[5]) * 16 + (b[1] * 8 + b[2] * 4 + b[3] * 2 + b[4])]
    sOut.push((v >> 3) & 1, (v >> 2) & 1, (v >> 1) & 1, v & 1)
    return { input: b.join(''), output: v }
  })
  return { expanded, mixed, boxes, out: permute(sOut, P) }
}

/** Trace all 16 rounds. rounds[0] is the state after the initial permutation. */
export function desTrace(blockHex, keyHex, decrypt = false) {
  const keys = desSubkeys(hexToBits(keyHex))
  if (decrypt) keys.reverse()
  const ip = permute(hexToBits(blockHex), IP)
  let L = ip.slice(0, 32)
  let R = ip.slice(32)
  const rounds = [{ L, R }]
  for (const key of keys) {
    const f = desF(R, key)
    const next = { L: R, R: xor(L, f.out), key, f }
    rounds.push(next)
    L = next.L
    R = next.R
  }
  // The last swap is undone before the final permutation, so decryption is the same machine.
  return { rounds, output: bitsToHex(permute([...R, ...L], IP_INV)) }
}

export const desEncrypt = (block, key) => desTrace(block, key).output
export const desDecrypt = (block, key) => desTrace(block, key, true).output

/* ---- Fast path for the key-search demo: 32-bit integers and combined S/P tables. ---- */
const SP = SBOX.map((box, i) =>
  Uint32Array.from({ length: 64 }, (_, x) => {
    const v = box[(((x >> 4) & 2) | (x & 1)) * 16 + ((x >> 1) & 15)]
    let out = 0
    for (let b = 0; b < 4; b++)
      if ((v >> (3 - b)) & 1) out |= 1 << (31 - P.indexOf(i * 4 + b + 1))
    return out >>> 0
  }),
)
const toInt = (bits) => bits.reduce((a, b) => (a * 2 + b) >>> 0, 0)

/** For each of the 64 key bits: which bit of which subkey (as eight 6-bit chunks per round) it feeds. */
const KEY_TAPS = Array.from({ length: 64 }, (_, k) => {
  const one = Array(64).fill(0)
  one[k] = 1
  const taps = []
  desSubkeys(one).forEach((sub, r) => sub.forEach((b, i) => b && taps.push([r * 8 + Math.floor(i / 6), 1 << (5 - (i % 6))])))
  return taps
})

/**
 * Exhaustive search over the low `bits` effective key bits, the rest being known.
 * Returns run(count) which tests up to `count` keys and reports progress.
 */
export function desKeySearch({ plain, cipher, key, bits }) {
  const known = hexToBits(key)
  // Effective key bits skip each byte's parity bit; the last ones are unknown.
  const effective = [...Array(64).keys()].filter((i) => i % 8 !== 7).slice(56 - bits)
  for (const i of effective) known[i] = 0
  const base = new Uint8Array(128)
  known.forEach((b, k) => b && KEY_TAPS[k].forEach(([c, m]) => (base[c] ^= m)))
  const ip = permute(hexToBits(plain), IP)
  const L0 = toInt(ip.slice(0, 32))
  const R0 = toInt(ip.slice(32))
  const target = permute(hexToBits(cipher), IP)
  const tR = toInt(target.slice(0, 32))
  const tL = toInt(target.slice(32))
  const sub = Uint8Array.from(base)
  const total = 2 ** bits
  let gray = 0
  let n = 0
  const test = () => {
    let L = L0
    let R = R0
    for (let r = 0; r < 128; r += 8) {
      const f =
        SP[0][(((R & 1) << 5) | (R >>> 27)) ^ sub[r]] ^
        SP[1][((R >>> 23) & 63) ^ sub[r + 1]] ^
        SP[2][((R >>> 19) & 63) ^ sub[r + 2]] ^
        SP[3][((R >>> 15) & 63) ^ sub[r + 3]] ^
        SP[4][((R >>> 11) & 63) ^ sub[r + 4]] ^
        SP[5][((R >>> 7) & 63) ^ sub[r + 5]] ^
        SP[6][((R >>> 3) & 63) ^ sub[r + 6]] ^
        SP[7][(((R << 1) & 62) | (R >>> 31)) ^ sub[r + 7]]
      const t = R
      R = (L ^ f) >>> 0
      L = t
    }
    return L === tL && R === tR
  }
  const currentKey = () => {
    const k = [...known]
    effective.forEach((pos, i) => (k[pos] = (gray >> (bits - 1 - i)) & 1))
    for (let b = 0; b < 8; b++) {
      const ones = k.slice(b * 8, b * 8 + 7).reduce((a, x) => a + x, 0)
      k[b * 8 + 7] = ones % 2 ? 0 : 1 // odd parity
    }
    return bitsToHex(k)
  }
  return function run(count) {
    for (let c = 0; c < count && n < total; c++) {
      if (n) {
        // Gray-code order: each new key flips one bit, so the key schedule updates cheaply.
        const flip = 31 - Math.clz32(n & -n)
        gray ^= 1 << flip
        for (const [chunk, mask] of KEY_TAPS[effective[bits - 1 - flip]]) sub[chunk] ^= mask
      }
      n++
      if (test()) return { tested: n, total, found: currentKey(), candidate: currentKey() }
    }
    return { tested: n, total, found: null, candidate: currentKey(), done: n >= total }
  }
}

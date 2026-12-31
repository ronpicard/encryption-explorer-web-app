/** AES-128 on one block (FIPS 197), exposing every step. DOM-free and not constant-time: teaching only. */
export const xtime = (a) => ((a << 1) ^ (a & 0x80 ? 0x11b : 0)) & 0xff
export function gmul(a, b) {
  let r = 0
  for (; b; b >>= 1) {
    if (b & 1) r ^= a
    a = xtime(a)
  }
  return r
}

/** S-box from its definition: inverse in GF(2^8), then an affine map. */
export const SBOX = (() => {
  const box = new Uint8Array(256)
  for (let x = 0; x < 256; x++) {
    let inv = 0
    if (x) while (gmul(x, ++inv) !== 1);
    const rot = (n) => ((inv << n) | (inv >> (8 - n))) & 0xff
    box[x] = inv ^ rot(1) ^ rot(2) ^ rot(3) ^ rot(4) ^ 0x63
  }
  return box
})()

export const hexToBytes = (hex) => Uint8Array.from(hex.match(/../g) ?? [], (h) => parseInt(h, 16))
export const bytesToHex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')

export function expandKey(key) {
  const w = [...Array(4).keys()].map((i) => [...key.slice(i * 4, i * 4 + 4)])
  let rcon = 1
  for (let i = 4; i < 44; i++) {
    let t = [...w[i - 1]]
    if (i % 4 === 0) {
      t = [t[1], t[2], t[3], t[0]].map((b) => SBOX[b])
      t[0] ^= rcon
      rcon = xtime(rcon)
    }
    w.push(t.map((b, j) => b ^ w[i - 4][j]))
  }
  return Array.from({ length: 11 }, (_, r) => Uint8Array.from(w.slice(r * 4, r * 4 + 4).flat()))
}

/* The state is column-major: byte i sits in row i % 4, column floor(i / 4). */
export const subBytes = (s) => s.map((b) => SBOX[b])
export const shiftRows = (s) => s.map((_, i) => s[(i + 4 * (i % 4)) % 16])
export const addRoundKey = (s, k) => s.map((b, i) => b ^ k[i])
export function mixColumns(s) {
  const o = new Uint8Array(16)
  for (let c = 0; c < 16; c += 4)
    for (let r = 0; r < 4; r++)
      o[c + r] = gmul(s[c + r], 2) ^ gmul(s[c + ((r + 1) % 4)], 3) ^ s[c + ((r + 2) % 4)] ^ s[c + ((r + 3) % 4)]
  return o
}

/** steps[0] is the input; each later step holds the state after `op` in `round`. */
export function aesTrace(plain, key) {
  const keys = expandKey(key)
  const steps = [{ op: 'Input', round: 0, state: Uint8Array.from(plain) }]
  const push = (op, round, state) => steps.push({ op, round, state })
  const last = () => steps.at(-1).state
  push('AddRoundKey', 0, addRoundKey(last(), keys[0]))
  for (let r = 1; r <= 10; r++) {
    push('SubBytes', r, subBytes(last()))
    push('ShiftRows', r, shiftRows(last()))
    if (r < 10) push('MixColumns', r, mixColumns(last()))
    push('AddRoundKey', r, addRoundKey(last(), keys[r]))
  }
  return { keys, steps, output: last() }
}

export function aesEncryptBlock(plain, keys) {
  let s = addRoundKey(plain, keys[0])
  for (let r = 1; r < 10; r++) s = addRoundKey(mixColumns(shiftRows(subBytes(s))), keys[r])
  return addRoundKey(shiftRows(subBytes(s)), keys[10])
}

/** ECB: every block alone, so equal blocks stay equal. */
export function ecb(data, key) {
  const keys = expandKey(key)
  const out = new Uint8Array(data.length)
  for (let i = 0; i < data.length; i += 16) out.set(aesEncryptBlock(data.subarray(i, i + 16), keys), i)
  return out
}

/** CTR with a 128-bit big-endian counter (NIST SP 800-38A). */
export function ctr(data, key, counter) {
  const keys = expandKey(key)
  const c = Uint8Array.from(counter)
  const out = new Uint8Array(data.length)
  for (let i = 0; i < data.length; i += 16) {
    const pad = aesEncryptBlock(c, keys)
    for (let j = 0; j < 16 && i + j < data.length; j++) out[i + j] = data[i + j] ^ pad[j]
    for (let j = 15; j >= 0 && ++c[j] === 256; j--);
  }
  return out
}

export const bitDiff = (a, b) => {
  let n = 0
  for (let i = 0; i < a.length; i++) for (let x = a[i] ^ b[i]; x; x &= x - 1) n++
  return n
}

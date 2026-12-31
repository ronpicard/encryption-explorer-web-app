/** Complete, runnable sample programs. `EXPECTED` is checked by the tests, so the lessons cannot drift. */
export const SNIPPETS = {
  caesar: `function caesar(text, shift) {
  return [...text.toUpperCase()].map((c) => {
    if (c < 'A' || c > 'Z') return c
    const p = c.charCodeAt(0) - 65
    const wrapped = (((p + shift) % 26) + 26) % 26
    return String.fromCharCode(65 + wrapped)
  }).join('')
}

const secret = caesar('HELLO', 3)
console.log('Encrypted:', secret)
console.log('Decrypted:', caesar(secret, -3))

// There are only 25 keys to try:
for (let k = 1; k <= 25; k++) {
  console.log(k, caesar(secret, -k))
}`,
  substitution: `const plain  = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const cipher = 'QWERTYUIOPASDFGHJKLZXCVBNM' // the key

function swap(text, from, to) {
  return [...text.toUpperCase()].map((c) => {
    const i = from.indexOf(c)
    return i < 0 ? c : to[i]
  }).join('')
}

const secret = swap('ATTACK AT DAWN', plain, cipher)
console.log('Encrypted:', secret)
console.log('Decrypted:', swap(secret, cipher, plain))

// Frequency analysis starts by counting:
const counts = {}
for (const c of secret.replace(/ /g, '')) counts[c] = (counts[c] ?? 0) + 1
console.log('Most common:', Object.entries(counts).sort((a, b) => b[1] - a[1])[0])`,
  vigenere: `function vigenere(text, key, direction = 1) {
  const k = key.toUpperCase().replace(/[^A-Z]/g, '')
  if (!k) return text.toUpperCase()
  let used = 0
  return [...text.toUpperCase()].map((c) => {
    if (c < 'A' || c > 'Z') return c
    const shift = k.charCodeAt(used++ % k.length) - 65
    const p = c.charCodeAt(0) - 65
    return String.fromCharCode(65 + (p + direction * shift + 26) % 26)
  }).join('')
}

const secret = vigenere('ATTACK AT DAWN', 'LEMON')
console.log('Encrypted:', secret)
console.log('Decrypted:', vigenere(secret, 'LEMON', -1))`,
  otp: `const toBytes = (s) => new TextEncoder().encode(s)
const toText = (b) => new TextDecoder().decode(b)
const xor = (a, b) => {
  if (a.length !== b.length) throw new Error('length mismatch')
  return a.map((x, i) => x ^ b[i])
}

const p1 = toBytes('MEET AT NOON')
const p2 = toBytes('BRING BREAD.')
const pad = crypto.getRandomValues(new Uint8Array(p1.length))

const c1 = xor(p1, pad)
console.log('Decrypted:', toText(xor(c1, pad)))

// The mistake: using the pad again.
const c2 = xor(p2, pad)
const leak = xor(c1, c2)       // the pad cancels out
console.log('Guess message 2, read message 1:', toText(xor(leak, p2)))`,
  des: `// The Feistel idea behind DES, with a toy round function.
const F = (half, key) => (Math.imul(half ^ key, 0x9e3779b1) >>> 7) & 0xffff

function feistel(block, keys) {
  let L = block >>> 16
  let R = block & 0xffff
  for (const k of keys) {
    [L, R] = [R, L ^ F(R, k)]
  }
  return ((R << 16) | L) >>> 0   // undo the last swap
}

const keys = Array.from({ length: 16 }, (_, i) => 1000 + i * 77)
const secret = feistel(0xCAFEBABE, keys)
console.log('Encrypted:', secret.toString(16))

// F has no inverse, yet the network does: reverse the keys.
const back = feistel(secret, [...keys].reverse())
console.log('Decrypted:', back.toString(16))`,
  rsa: `const p = 17, q = 19          // real primes have 300+ digits
const n = p * q
const phi = (p - 1) * (q - 1)
const e = 7

// d undoes e: e * d leaves remainder 1 when divided by phi
let d = 1
while ((e * d) % phi !== 1) d++

function modPow(base, exp, m) {
  let result = 1n
  let b = BigInt(base) % BigInt(m)
  for (let x = BigInt(exp); x > 0n; x >>= 1n) {
    if (x & 1n) result = (result * b) % BigInt(m)
    b = (b * b) % BigInt(m)
  }
  return Number(result)
}

console.log('Public key:', { n, e }, 'Private key:', d)
const c = modPow(10, e, n)
console.log('Encrypt 10:', c)
console.log('Decrypt:', modPow(c, d, n))`,
  aes: `const mul2 = (a) => ((a << 1) ^ (a & 128 ? 0x11b : 0)) & 255
const mul = (a, b) => { let r = 0
  for (; b; b >>= 1) { if (b & 1) r ^= a; a = mul2(a) }
  return r }

// S-box: inverse in GF(2^8), then an affine map
const S = Array.from({ length: 256 }, (_, x) => {
  let v = 0
  if (x) while (mul(x, ++v) !== 1);
  let out = 0x63
  for (let i = 0; i < 5; i++) out ^= ((v << i) | (v >> (8 - i))) & 255
  return out
})

const xor = (a, b) => a.map((x, i) => x ^ b[i])
const subBytes = (s) => s.map((b) => S[b])
const shiftRows = (s) => s.map((_, i) => s[(i + 4 * (i % 4)) % 16])
const mixColumns = (s) => s.map((_, i) => {
  const c = i - (i % 4), at = (k) => s[c + (i + k) % 4]
  return mul(at(0), 2) ^ mul(at(1), 3) ^ at(2) ^ at(3)
})

function expand(key) {
  const w = [0, 4, 8, 12].map((i) => key.slice(i, i + 4))
  for (let i = 4, rcon = 1; i < 44; i++) {
    let t = w[i - 1]
    if (i % 4 === 0) {
      t = [t[1], t[2], t[3], t[0]].map((b) => S[b])
      t[0] ^= rcon; rcon = mul2(rcon)
    }
    w.push(xor(t, w[i - 4]))
  }
  return Array.from({ length: 11 }, (_, r) => w.slice(r * 4, r * 4 + 4).flat())
}

function aes128(block, key) {
  const k = expand(key)
  let s = xor(block, k[0])
  for (let r = 1; r < 10; r++) s = xor(mixColumns(shiftRows(subBytes(s))), k[r])
  return xor(shiftRows(subBytes(s)), k[10])
}

const bytes = (h) => h.match(/../g).map((x) => parseInt(x, 16))
const hex = (b) => b.map((x) => x.toString(16).padStart(2, '0')).join('')
const out = aes128(
  bytes('3243f6a8885a308d313198a2e0370734'),
  bytes('2b7e151628aed2a6abf7158809cf4f3c'))
console.log(hex(out)) // FIPS 197, Appendix B`,
  pqc: `// Toy sizes. ML-KEM uses q = 3329 and polynomials.
const q = 97, n = 4, m = 8
const mod = (x) => ((x % q) + q) % q
const rnd = (k) => Math.floor(Math.random() * k)
const dot = (a, b) => a.reduce((t, x, i) => t + x * b[i], 0)

// Key pair: A and b are public, s is secret, e is small noise
const A = Array.from({ length: m }, () => Array.from({ length: n }, () => rnd(q)))
const s = Array.from({ length: n }, () => rnd(q))
const e = Array.from({ length: m }, () => rnd(5) - 2)
const b = A.map((row, i) => mod(dot(row, s) + e[i]))

function encrypt(bit) {
  const pick = A.map(() => rnd(2))            // random subset of rows
  const u = s.map((_, j) => mod(dot(pick, A.map((row) => row[j]))))
  return { u, v: mod(dot(pick, b) + bit * 48) }
}
function decrypt({ u, v }) {
  const x = mod(v - dot(u, s))                // near 0, or near 48
  return x > q / 4 && x < 3 * q / 4 ? 1 : 0
}

const bits = [1, 0, 1, 1, 0]
console.log('Sent:    ', bits.join(''))
console.log('Received:', bits.map(encrypt).map(decrypt).join(''))`,
}

export const EXPECTED = {
  caesar: ['Encrypted: KHOOR', 'Decrypted: HELLO'],
  substitution: ['Encrypted: QZZQEA QZ RQVF', 'Decrypted: ATTACK AT DAWN'],
  vigenere: ['Encrypted: LXFOPV EF RNHR', 'Decrypted: ATTACK AT DAWN'],
  otp: ['Decrypted: MEET AT NOON', 'Guess message 2, read message 1: MEET AT NOON'],
  des: ['Decrypted: cafebabe'],
  rsa: ['Private key: 247', 'Encrypt 10: 243', 'Decrypt: 10'],
  aes: ['3925841d02dc09fbdc118597196a0b32'],
  pqc: ['Sent:     10110', 'Received: 10110'],
}

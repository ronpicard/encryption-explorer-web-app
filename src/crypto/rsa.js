/** Toy RSA with small primes. DOM-free. Textbook RSA without padding: never use it for real messages. */
export const PRIMES = [11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61]

export const gcd = (a, b) => (b ? gcd(b, a % b) : a)

export function modInverse(a, m) {
  let [r0, r1, s0, s1] = [a, m, 1, 0]
  while (r1) {
    const q = Math.floor(r0 / r1)
    ;[r0, r1] = [r1, r0 - q * r1]
    ;[s0, s1] = [s1, s0 - q * s1]
  }
  if (r0 !== 1) throw new Error('modInverse: numbers share a factor')
  return ((s0 % m) + m) % m
}

/** Square-and-multiply for numbers whose square fits in a double, with every squaring recorded. */
export function powTrace(base, exp, n) {
  const steps = []
  let value = 1 % n
  let square = base % n
  for (let e = exp, bit = 0; e > 0; e = Math.floor(e / 2), bit++) {
    const used = e % 2 === 1
    const before = value
    if (used) value = (value * square) % n
    steps.push({ bit, power: 2 ** bit, square, used, before, value })
    square = (square * square) % n
  }
  return { value, steps }
}

export const powMod = (b, e, n) => powTrace(b, e, n).value

export function makeKey(p, q) {
  const n = p * q
  const phi = (p - 1) * (q - 1)
  const e = [3, 5, 7, 11, 13, 17, 19, 23].find((x) => gcd(x, phi) === 1)
  return { p, q, n, phi, e, d: modInverse(e, phi) }
}

/** Candidate divisors tried in order, stopping at the first that works. */
export function trialDivision(n) {
  const tries = []
  for (let d = 2; d * d <= n; d++) {
    if (d > 2 && d % 2 === 0) continue
    tries.push({ d, remainder: n % d })
    if (n % d === 0) break
  }
  return tries
}

/** The order-finding route Shor's algorithm uses, done here by plain counting. */
export function periodFactor(n) {
  for (let a = 2; a < n; a++) {
    if (gcd(a, n) !== 1) continue
    const seq = [1]
    for (let v = a % n; v !== 1; v = (v * a) % n) seq.push(v)
    const r = seq.length
    if (r % 2) continue
    const half = seq[r / 2]
    if (half === n - 1) continue
    const f1 = gcd(half - 1, n)
    return { a, r, seq, half, factors: [f1, n / f1].sort((x, y) => x - y) }
  }
  return null
}

/** Toy learning-with-errors encryption (Regev style) and 2D lattice rounding. DOM-free. */
import { mod, seededRandom } from './classical.js'

export const LWE = { q: 97, n: 4, m: 8 }

/** Key pair: public (A, b = A·s + e mod q), secret s. Noise entries lie in -noise…noise. */
export function lweKeygen(noise, seed = 1) {
  const { q, n, m } = LWE
  const rand = seededRandom(seed)
  const int = (k) => Math.floor(rand() * k)
  const A = Array.from({ length: m }, () => Array.from({ length: n }, () => int(q)))
  const s = Array.from({ length: n }, () => int(q))
  const unit = Array.from({ length: m }, () => rand() * 2 - 1)
  const e = unit.map((u) => Math.round(u * noise) + 0)
  const b = A.map((row, i) => mod(row.reduce((t, a, j) => t + a * s[j], 0) + e[i], q))
  return { A, s, e, b }
}

/** Encrypt one bit by adding up a random subset of the public rows. */
export function lweEncrypt({ A, b }, bit, seed = 1) {
  const { q, n, m } = LWE
  const rand = seededRandom(seed ^ 0x5bd1e995)
  let r = Array.from({ length: m }, () => (rand() < 0.5 ? 1 : 0))
  if (!r.includes(1)) r = r.map((_, i) => i % 2)
  const u = Array.from({ length: n }, (_, j) => mod(r.reduce((t, x, i) => t + x * A[i][j], 0), q))
  const v = mod(r.reduce((t, x, i) => t + x * b[i], 0) + bit * Math.floor(q / 2), q)
  return { r, u, v }
}

/** v − u·s lands near 0 for bit 0 and near q/2 for bit 1. */
export function lweDecrypt(s, { u, v }) {
  const { q } = LWE
  const raw = mod(v - u.reduce((t, x, j) => t + x * s[j], 0), q)
  return { raw, bit: raw > q / 4 && raw < (3 * q) / 4 ? 1 : 0 }
}

/** Without noise the public key is plain linear algebra: Gaussian elimination mod a prime finds s. */
export function solveLinear(A, b, q = LWE.q) {
  const n = A[0].length
  const M = A.map((row, i) => [...row, b[i]])
  const inv = (a) => {
    for (let x = 1; x < q; x++) if ((a * x) % q === 1) return x
    return 0
  }
  for (let c = 0; c < n; c++) {
    const p = M.findIndex((row, i) => i >= c && row[c])
    if (p < 0) return null
    ;[M[c], M[p]] = [M[p], M[c]]
    const k = inv(M[c][c])
    M[c] = M[c].map((x) => (x * k) % q)
    for (let i = 0; i < M.length; i++)
      if (i !== c) {
        const f = M[i][c]
        M[i] = M[i].map((x, j) => mod(x - f * M[c][j], q))
      }
  }
  return M.slice(0, n).map((row) => row[n])
}

/** Two bases of the same 2D lattice: a short, nearly square one and a long, skewed one. */
export const GOOD_BASIS = [
  [1, 0.18],
  [-0.22, 1.02],
]
const combine = ([a, b], [x, y]) => [a[0] * x + b[0] * y, a[1] * x + b[1] * y]
/** Integer change of basis with determinant 1, so it spans exactly the same points. */
export const BAD_BASIS = [combine(GOOD_BASIS, [3, 2]), combine(GOOD_BASIS, [4, 3])]

/** Babai rounding: write the point in the basis, round both coordinates, map back. */
export function roundToLattice([a, b], [x, y]) {
  const det = a[0] * b[1] - a[1] * b[0]
  const c = [Math.round((x * b[1] - y * b[0]) / det), Math.round((y * a[0] - x * a[1]) / det)]
  return combine([a, b], c)
}

/** True nearest lattice point, by checking the neighbourhood of the good-basis answer. */
export function nearestPoint(target) {
  const [a, b] = GOOD_BASIS
  const base = roundToLattice(GOOD_BASIS, target)
  let best = base
  let dist = Infinity
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const p = [base[0] + i * a[0] + j * b[0], base[1] + i * a[1] + j * b[1]]
      const d = Math.hypot(p[0] - target[0], p[1] - target[1])
      if (d < dist) [best, dist] = [p, d]
    }
  return best
}

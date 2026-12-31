/** Geography helpers for the globe. Land outlines: Natural Earth 1:110m (public domain), in tenths of a degree. */

/** Unit-sphere position; longitude 0 faces +x and longitude grows eastwards when seen from outside. */
export function latLngToVec(lat, lng, r = 1) {
  const [a, b] = [(lat * Math.PI) / 180, (lng * Math.PI) / 180]
  return [r * Math.cos(a) * Math.cos(b), r * Math.sin(a), -r * Math.cos(a) * Math.sin(b)]
}

/** Equirectangular position in a 360 × 180 box. */
export const project = (lat, lng) => [lng + 180, 90 - lat]

/** False for the artificial edges the source data adds along the antimeridian and the south pole. */
export const isCoast = (x1, y1, x2, y2) =>
  !(Math.abs(x1) > 179.8 && Math.abs(x2) > 179.8) && !(y1 < -89 && y2 < -89) && Math.abs(x1 - x2) < 180

/** Even-odd test against every ring, so lakes and inland seas come out as water. */
export function isLand(land, lat, lng) {
  const [x, y] = [lng * 10, lat * 10]
  let inside = false
  for (const r of land)
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const [xi, yi, xj, yj] = [r[i], r[i + 1], r[j], r[j + 1]]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
    }
  return inside
}

/** Evenly spaced dots over land: rows of latitude, each filled by crossing the outlines once. */
export function buildDots(land, step = 1.15) {
  const out = []
  for (let lat = -84; lat <= 84; lat += step) {
    const y = lat * 10 + 0.05
    const cross = []
    for (const r of land)
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
        if (r[i + 1] > y !== r[j + 1] > y) cross.push(((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i])
    cross.sort((a, b) => a - b)
    const n = Math.max(1, Math.round((360 * Math.cos((lat * Math.PI) / 180)) / step))
    for (let k = 0; k < n; k++) {
      const lng = -180 + (k * 360) / n
      let c = 0
      while (c < cross.length && cross[c] < lng * 10) c++
      if (c % 2) out.push(...latLngToVec(lat, lng, 1.002))
    }
  }
  return out
}

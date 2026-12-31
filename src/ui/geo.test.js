import { describe, expect, it } from 'vitest'
import LAND from '../data/land.json'
import { TOPICS } from '../cryptoTopics'
import { buildDots, isCoast, isLand, latLngToVec, project } from './geo'

const close = (a, b) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6))

describe('globe geography', () => {
  it('puts the poles, the meridian and the east where they belong', () => {
    close(latLngToVec(90, 0), [0, 1, 0])
    close(latLngToVec(0, 0), [1, 0, 0])
    close(latLngToVec(0, 90), [0, 0, -1])
    expect(project(90, -180)).toEqual([0, 0])
  })
  it('tells land from sea', () => {
    for (const p of [[33.3, 44.4], [48.9, 2.3], [-23, 133], [40, -100], [-80, 0]]) expect(isLand(LAND, ...p), p).toBe(true)
    for (const p of [[0, -30], [30, -45], [35, 18], [-40, 90], [42, 51]]) expect(isLand(LAND, ...p), p).toBe(false)
  })
  it('places every origin on or beside land', () => {
    for (const t of TOPICS)
      for (const { lat, lng, city } of [t.origin, ...(t.also ?? [])]) {
        const near = [-0.6, 0, 0.6].some((a) => [-0.6, 0, 0.6].some((b) => isLand(LAND, lat + a, lng + b)))
        expect(near, city).toBe(true)
      }
  })
  it('covers about 29 percent of the globe with dots', () => {
    const step = 3
    const dots = buildDots(LAND, step).length / 3
    const all = (4 * Math.PI * (180 / Math.PI) ** 2) / step ** 2
    expect(dots / all).toBeGreaterThan(0.24)
    expect(dots / all).toBeLessThan(0.34)
  })
  it('hides the seams the map data adds', () => {
    expect(isCoast(180, 10, 180, 20)).toBe(false)
    expect(isCoast(10, 10, 11, 11)).toBe(true)
  })
})

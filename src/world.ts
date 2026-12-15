export type Point = { x: number; z: number }
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n))
export const smooth = (n: number) => {
  n = clamp(n)
  return n * n * (3 - 2 * n)
}
export const waterAt = (t: number) => -0.8 * Math.cos((t * Math.PI) / 150)
export const stormAt = (t: number) => smooth((t - 184) / 29) * smooth((290 - t) / 25)
export const daylightAt = (t: number) =>
  1 - smooth(((t % 780) - 308) / 85) * smooth((584 - (t % 780)) / 80)
// Original, hand-authored hill groups. No sampled heightmap or external terrain data.
// The shoreline/tidal formulas below remain the same to preserve boat approaches.
const driftHills = [
  [-0.27, 0.12, 0.31, 0.22, 15],
  [0.09, 0.24, 0.25, 0.30, 23],
  [0.30, 0.05, 0.23, 0.22, 11],
  [-0.27, -0.23, 0.17, 0.21, 7],
]
const relayHills = [
  [0.13, -0.14, 0.31, 0.24, 6],
  [-0.22, 0.05, 0.23, 0.25, 3.8],
]
function relief(u: number, v: number, small: boolean) {
  const r = Math.hypot(u, v)
  const inland = smooth((0.76 - r) * 3.4)
  let hills = 0
  for (const [x, z, a, b, peak] of small ? relayHills : driftHills) {
    const d = ((u - x) / a) ** 2 + ((v - z) / b) ** 2
    hills += peak * Math.exp(-d)
  }
  const detail = (small ? 0.65 : 1.05) * Math.sin(u * 25 + v * 8) * Math.cos(v * 22 - u * 5)
  return Math.max(0, (hills + detail) * inland)
}
function island(x: number, z: number, r: number, small: boolean) {
  const d = Math.sqrt(x * x + z * z)
  if (d > r * 1.35) return -7
  const a = Math.atan2(z, x),
    shore =
      r * (1 + 0.041 * Math.sin(a * 5 + 2) + 0.029 * Math.sin(a * 9 - 1) + 0.024 * Math.sin(a * 3)) - d
  const edge = Math.min((small ? 0.26 : 0.2) * shore, small ? 2.5 : 3.9)
  let h = edge + 0.11 * Math.sin(0.43 * x) * Math.cos(0.37 * z) + 0.21 * Math.sin(0.19 * x + 0.22 * z)
  if (d < r * 0.76) h += relief(x / r, z / r, small)
  return Math.max(-7, h)
}
export function height(x: number, z: number) {
  if (z < -145) {
    const y = island(x - 130, z + 205, 36, true)
    const k = smooth((9 - Math.hypot(x - 127, z + 193)) / 4)
    return y * (1 - k) + 2.84 * k
  }
  let h = island(x, z, 96, false)
  if (x < -49) {
    const t = clamp(((-x - 60) * 62 + (-z - 61) * 44) / 5780)
    const d = Math.hypot(x + 60 + 62 * t, z + 61 + 44 * t)
    h = Math.max(
      h,
      1.86 - 0.235 * Math.hypot(x + 122, z + 105),
      0.095 + 0.095 * Math.sin(x * 0.32) - 0.032 * d * d,
    )
  }
  if (x > 4 && x < 32 && z < -81) {
    let k = smooth((13 - Math.hypot(x - 18, z + 94)) / 6)
    h = h * (1 - k) + 0.56 * k
  }
  if (x > 20 && x < 46 && z < -40) {
    const k = smooth((5 - Math.hypot(x - 33, z + 60)) / 3)
    h = h * (1 - k) + 4.18 * k
  }
  return h
}

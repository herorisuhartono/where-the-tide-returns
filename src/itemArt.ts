// Source pixel windows in the transparent inventory atlas. Pack, HUD and
// crafting screens share one decoded WebP and paint the same illustration.
const atlasSize = 1254
const windows: Record<string, [number, number, number]> = {
  timber: [8, 23, 243],
  palm: [263, 25, 235],
  stone: [503, 21, 240],
  rope: [750, 24, 233],
  scrap: [999, 15, 253],
  tool: [12, 266, 240],
  raw: [257, 271, 232],
  meal: [501, 266, 249],
  fruit: [753, 265, 244],
  bottle: [1007, 264, 242],
  fire: [5, 507, 247],
  boat: [257, 507, 244],
  shelter: [502, 508, 247],
  upgrade: [752, 519, 240],
  pack: [999, 505, 248],
  craft: [10, 756, 234],
  health: [266, 764, 224],
  thirst: [502, 755, 236],
  warmth: [749, 755, 242],
  lamp: [996, 758, 246],
  chart: [8, 995, 241],
  log: [254, 1000, 236],
  case: [496, 995, 245],
  crab: [745, 998, 248],
  hunger: [1003, 999, 240],
}
const sprites = new Map<string, string>()
function sprite(id: string) {
  const cached = sprites.get(id)
  if (cached) return cached
  const [x, y, edge] = windows[id]
  // Background position percentages refer to the surplus, not the full raster.
  const pct = (n: number) => ((n * 100) / (atlasSize - edge)).toFixed(4) + '%'
  const html =
    '<em class="art painted" aria-hidden="true" data-sprite="' +
    id +
    '" style="background-size:' +
    ((atlasSize * 100) / edge).toFixed(4) +
    '%;background-position:' +
    pct(x) +
    ' ' +
    pct(y) +
    '"></em>'
  sprites.set(id, html)
  return html
}

// The companion portrait and route compass are vector symbols.
const edge = '181c42'
const aqua = 'b8faff 44c5ed 1979bb'
const red = 'ffaf9a ff5e72 b42449'
function illustrate(id: string) {
  const colors = new Map<string, string>()
  const ink = (c: string) => {
    if (!c) return 'none'
    if (!c.includes(' ')) return '#' + c
    if (!colors.has(c)) colors.set(c, 'i_tide_' + colors.size + '_')
    return 'url(#' + colors.get(c) + ')'
  }
  const line = (stroke: string, w: number) =>
    stroke ? ' stroke="' + ink(stroke) + '" stroke-width="' + w + '"' : ''
  const p = (f: string, d: string, s = '', w = 2.1) =>
    '<path fill="' + ink(f) + '" d="' + d + '"' + line(s, w) + '/>'
  const l = (s: string, w: number, d: string) => p('', d, s, w)
  const e = (x: number, y: number, rx: number, ry: number, f: string, s = '', w = 2.1) =>
    '<ellipse cx="' +
    x +
    '" cy="' +
    y +
    '" rx="' +
    rx +
    '" ry="' +
    ry +
    '" fill="' +
    ink(f) +
    '"' +
    line(s, w) +
    '/>'
  const ring = () =>
    e(32, 33, 27, 27, '74fff4 1797bb 183660', edge, 2.4) + e(32, 33, 23, 23, 'f2feff 8fd2eb', edge, 1.8)
  function draw() {
    switch (id) {
      case 'nia': {
        const curl = e(20, 16, 13, 13, '694637 2c2228', edge, 2)
        return (
          curl +
          e(33, 33, 25, 24, '442831', edge) +
          e(12, 40, 6, 7, 'cc7542', edge) +
          e(52, 40, 6, 7, 'cc7542', edge) +
          p('fcbc7a e49258 b3593e', 'M11 29Q30 18 53 29L51 44Q49 55 32 60Q15 55 13 44Z', edge) +
          p('442831', 'M10 38Q25 31 27 25Q35 33 43 32L40 28L54 36L56 27L50 13L27 10L12 16Z') +
          p(red, 'M6 31L9 19Q30 7 54 19L58 31Q34 21 6 31Z', edge) +
          l('ffae7a', 2, 'M12 22Q17 17 28 17') +
          e(23, 40, 3, 4, '36212b') +
          e(41, 40, 3, 4, '36212b') +
          e(22, 39, 1, 1, 'fff') +
          e(40, 39, 1, 1, 'fff') +
          p('fff7c9', 'M26 48Q32 51 38 48Q32 57 26 48Z', edge, 1.2) +
          e(11, 46, 2, 3, 'ffe97a') +
          e(53, 46, 2, 3, 'ffe97a')
        )
      }
      case 'compass':
        return (
          ring() +
          l('ad642a', 2.5, 'M32 11V16M32 50V55M10 33H15M49 33H54') +
          p(aqua, 'M19 51L27 27L38 37Z', '244a61') +
          p(red, 'M44 15L26 29L37 39Z', '69251b') +
          e(32, 33, 4, 4, 'fff7c9', edge)
        )
      default:
        return ring()
    }
  }
  const body = draw()
  const gradients = Array.from(colors, ([palette, key]) => {
    const [hi, mid, lo] = palette.split(' ')
    return (
      '<linearGradient id="' +
      key +
      '" x1="20%" y1="0%" x2="65%" y2="100%"><stop stop-color="#' +
      hi +
      '"/>' +
      (lo ? '<stop offset=".53" stop-color="#' + mid + '"/>' : '') +
      '<stop offset="1" stop-color="#' +
      (lo || mid) +
      '"/></linearGradient>'
    )
  }).join('')
  return (
    '<svg class="art" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round"><defs>' +
    gradients +
    '</defs>' +
    body +
    '</svg>'
  )
}

let serial = 0
const templates = new Map<string, string>()
const instances = new Map<string, { id: string; svg: string }>()

/** Pass a unique, stable instance name for elements redrawn every frame. */
export function art(id: string, instance?: string): string {
  if (Object.hasOwn(windows, id)) return sprite(id)
  const cached = instance && instances.get(instance)
  if (cached && cached.id === id) return cached.svg
  let html = templates.get(id)
  if (!html) {
    html = illustrate(id)
    templates.set(id, html)
  }
  const key = instance ? 's' + instance.replace(/[^a-z0-9_-]/gi, '_') : 'n' + ++serial
  const svg = html.replaceAll('i_tide_', 'i_tide_' + key + '_')
  if (instance) instances.set(instance, { id, svg })
  return svg
}

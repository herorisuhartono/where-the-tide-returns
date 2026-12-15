import { Sim, recipes, Recipe, inventoryKeys, names, Item, bearing, wrap, islet } from './sim'
import { dist, clamp, height } from './world'
import { nearby, guide, marks, drawMini } from './chart'
import { art } from './itemArt'
import { actionIcons, icon } from './uiIcons'
import logo from './wordmark.svg'

const $ = (id: string) => document.getElementById(id)!
const btn = (id: string, label: string, cl = '', disabled = false) =>
  `<button data-action="${id}" class="${cl}" ${disabled ? 'disabled' : ''}>${actionIcons[id] ? icon(actionIcons[id]!) : ''}${label}</button>`
const primary = (id: string, label: string) => btn(id, label, 'primary')
const keys = (codes: string) =>
  codes
    .split(' ')
    .map((k) => `<kbd>${k}</kbd>`)
    .join('')
const mouse = '<i class="mouse" aria-hidden="true"></i>'
const time = (n: number) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
export type Prefs = { volume: number; look: number; scale: number; showFPS: boolean; third?: boolean }
export function tide(g: Sim) {
  const f = g.s.t % 300
  return {
    stage: g.water < -0.32 ? 'Low tide' : g.water > 0.43 ? 'High tide' : f < 150 ? 'Rising' : 'Falling',
    next: f < 150 ? 'High in ' + time(150 - f) : 'Low in ' + time(300 - f),
  }
}
export function intro(saved: boolean) {
  return `<div class="full intro">
 <main class="identity"><h1><img src="${logo}" alt="Where the Tide Returns" draggable="false"></h1>
 <p>Two survivors. A missing crew. One way home.</p>
 <nav>${primary(saved ? 'load' : 'begin', saved ? 'Continue' : 'Play')}
 ${saved ? btn('new', 'New journey') : ''}${btn('help', 'How to play')}${btn('settings', 'Settings')}</nav></main>
 <div class="introKeys"><span>${keys('W A S D')} Move</span><span>${mouse} Look</span><span>${keys('E')} Interact</span><span>${keys('B')} Craft</span><span>${keys('M')} Map</span></div>
 ${btn('credits', 'Merva <i>•</i> Credits', 'creditsLink')}</div>`
}

// The number row mirrors existing bindings. No additional state belongs in a save.
export const quickKeys = ['KeyB', 'KeyM', 'KeyL', 'KeyF', 'KeyR', 'Space', 'KeyC', 'KeyK']
function shortcuts(g: Sim, inPack = false) {
  const s = g.s,
    b = s.inv
  const slots: [string, string, number?, boolean?][] = [
    ['pack', 'Inventory · B'],
    ['chart', 'Map · M'],
    ['lamp', 'Headlamp · L'],
    [b.meal ? 'meal' : 'fruit', 'Eat · F', b.meal + b.fruit],
    ['bottle', 'Drink · R', b.bottle],
    ['tool', b.tool ? 'Defend · Space' : 'Defend unarmed · Space', undefined, !b.tool],
    ['nia', 'Companion · C', undefined, !s.met],
    ['log', 'Quick save · K'],
  ]
  return slots
    .map(([id, label, n, dim], i) => {
      const active = (i === 0 && inPack) || (i === 2 && s.light)
      const body = `<small>${i + 1}</small>${id === 'pack' || id === 'chart' || id === 'lamp' ? icon(id, true) : id === 'log' ? icon('save', true) : art(id, (inPack ? 'bag' : 'hud') + i)}${n === undefined ? '' : '<b>' + n + '</b>'}`
      const cl = 'slot ' + (active ? 'chosen ' : '') + (dim || n === 0 ? 'faded' : '')
      return `<button class="${cl}" data-hot="${i}" aria-label="${label}" title="${label}">${body}</button>`
    })
    .join('')
}
const details: Record<Item, string> = {
  timber: 'Collect along the shore. A hatchet gives you more wood from each log.',
  palm: 'Gather fallen fronds to roof a shelter or twist two into cord.',
  stone: 'Look for flint on the beach. Use it for a hatchet or campfire.',
  rope: 'Bind two fronds together or search the wreck for spare cord.',
  scrap: 'Find salvage along the beach or inside the flight case.',
  tool: 'Harvest extra wood and defend yourself. Equipped as soon as you craft it.',
  raw: 'Catch a crab or hunt a boar. Roast one portion at a lit fire.',
  meal: 'Restores health and hunger. Eat with F or use the button below.',
  fruit: 'Restores hunger and thirst. You can also toss one with Q to distract the boar.',
  bottle: 'Refill at the spring east of the plane. Drink with R to restore thirst.',
}
export function describe(g: Sim, id: Item) {
  const el = $('inspect')
  if (!el || !inventoryKeys.includes(id)) return
  if (el.dataset.item === id) return
  el.dataset.item = id
  el.innerHTML = `${art(id, 'inspect')}<div><h3>${names[id]} <small>× ${g.s.inv[id]}</small></h3><p>${details[id]}</p></div>`
}
function pack(g: Sim) {
  const s = g.s,
    b = s.inv
  const items = inventoryKeys
    .map((k) => {
      const track = k !== 'meal' && k !== 'tool'
      return `<button class="slot supply ${b[k] ? '' : 'faded'}" data-item="${k}" ${track ? 'data-action="track-' + (k === 'raw' ? 'crab' : k) + '"' : 'aria-disabled="true"'} aria-label="${names[k]} × ${b[k]}">${art(k)}<b>${b[k]}</b></button>`
    })
    .join('')
  const plans = (Object.keys(recipes) as Recipe[])
    .map((k) => {
      const r = recipes[k],
        done = g.done(k)
      const needs =
        k === 'boat' && !b.tool
          ? 'Hatchet needed'
          : k === 'upgrade' && !s.shelter
            ? 'Lean-to needed'
            : ''
      const can = g.affordable(k) && !done && !s.aboard && !needs
      const cost = Object.entries(r.cost)
        .map(([id, n]) => {
          const item = id as Item
          return `<span class="${b[item] < n ? 'deficit' : ''}" title="${names[item]} · ${b[item]} held / ${n} needed">${art(item)}${n}<span class="sr"> ${names[item]}</span></span>`
        })
        .join('')
      return `<div class="plan ${can ? 'ready' : ''}">${art(k)}<div><b>${r.name}</b><p>${needs || r.detail}</p><div class="cost">${cost}</div></div>${btn('make-' + k, done ? 'Built' : k === 'boat' ? 'Launch' : 'Craft', can ? 'primary' : '', !can)}</div>`
    })
    .join('')
  return `<div class="workbench"><div class="inventory"><header>${art('pack')}<h2>Inventory</h2><small>Click a supply to track it</small></header>
 <div class="grid">${items}</div>
 <div class="sub">Hotbar <small>Keys 1–8</small></div><div class="bar">${shortcuts(g, true)}</div>
 <div class="itemCard"><div id="inspect"></div><div class="consume">${btn('eat', 'Eat ' + keys('F'), '', !b.meal && !b.fruit)}${btn('drink', 'Drink ' + keys('R'), '', !b.bottle)}</div></div></div>
 <div class="crafting"><header>${art('craft')}<h2>Crafting</h2><small>${s.aboard ? 'Land to craft' : 'Materials needed'}</small></header>${plans}</div></div>`
}
const guideSteps = [
  [
    'timber',
    'Gather',
    'Look for glints along the beach. Face a supply and press E. Click an item in your pack to track it.',
  ],
  [
    'shelter',
    'Make camp',
    'Build on open ground above the waterline. Ask Nia to gather supplies or tend your fire.',
  ],
  [
    'meal',
    'Find food',
    'Catch crabs on wet sand. Roast food at your fire and refill water at the eastern spring.',
  ],
  [
    'lamp',
    'Stay safe',
    'Seek warmth during storms. When the boar snorts, retreat, toss food with Q or defend yourself.',
  ],
  [
    'boat',
    'Explore',
    'Walk west at low tide to raid the wreck. Steer northeast to the red mast at any tide. Press E to land.',
  ],
]
const instructions = [
  ['W A S D', 'Move'],
  ['Mouse', 'Look or use arrow keys'],
  ['Shift', 'Sprint'],
  ['V', 'First / third person'],
  ['E', 'Interact or land'],
  ['B', 'Inventory & crafting'],
  ['M', 'Chart and route'],
  ['C', 'Nia’s tasks'],
  ['L', 'Headlamp'],
  ['F R', 'Eat / drink'],
  ['Q', 'Distract'],
  ['Space', 'Defend or left click'],
  ['1–8', 'Use the matching hotbar slot'],
  ['X', 'Face the bow'],
  ['K', 'Quick save'],
  ['P', 'Pause or back'],
]
export function panel(g: Sim, name: string, prefs: Prefs, saved: boolean, tracking: string) {
  const s = g.s,
    b = s.inv
  const section = (title: string, body: string, wide = false, tag = '') => {
    const badge: Record<string, string> = {
      nia: 'nia',
      fire: 'fire',
      rest: 'shelter',
      log: 'log',
      radio: 'case',
    }
    return `<div class="full modal ${name}Screen"><div class="rim ${wide ? 'wide' : ''}">
 <section class="card" aria-label="${title || 'Inventory and crafting'}">
 ${title ? `<header class="top">${badge[name] ? art(badge[name]) : ''}${tag ? '<div class="cap">' + tag + '</div>' : ''}<h2>${title}</h2></header>` : ''}
 ${body}</section><button data-action="back" aria-label="Close" class="close">${icon('close')}</button>
 <div class="message" id="msg" role="status"></div></div></div>`
  }
  const stack = (html: string) => '<div class="stack">' + html + '</div>'
  if (name === 'start') return intro(saved)
  if (name === 'credits')
    return section(
      'Credits',
      '<h3>Where the Tide Returns</h3><p>Created by Merva</p><p>Procedural islands and original soundscape. Survivor and Nia models adapted from MakeHuman assets. The distress clue has an original radio signal with a readable transcript.</p>' +
        stack(primary('back', 'Back')),
    )
  if (name === 'new')
    return section(
      'Start over?',
      '<p>This replaces your current local save. There’s one save slot on this device.</p>' +
        stack(primary('begin', 'Start a new journey') + btn('back', 'Keep my save')),
    )
  if (name === 'pause')
    return section(
      'Paused',
      `<p>Day ${1 + Math.floor(s.t / 780)} &nbsp; · &nbsp; ${s.aboard ? 'At sea' : islet(s.p) ? 'Relay Cay' : 'Drift Island'}</p>` +
        stack(
          primary('back', 'Resume') +
            btn('save', 'Save journey') +
            btn('load', 'Load last save', '', !saved) +
            btn('help', 'How to play') +
            btn('settings', 'Settings') +
            btn('menu', 'Save & quit to title'),
        ),
    )
  if (name === 'settings') {
    const slider = (k: string, title: string, v: number, min: number, max: number) =>
      `<label class="row"><b>${title}</b><input id="${k}" type="range" min="${min}" max="${max}" value="${v}"><output id="${k}Value">${v}%</output></label>`
    return section(
      'Settings',
      `<div class="sub">Sound</div>${slider('volume', 'Master volume', prefs.volume, 0, 100)}
 <div class="sub">Controls</div>${slider('look', 'Look sensitivity', prefs.look, 15, 150)}
 <div class="row quality"><b>Camera · V</b><div class="strip">${btn('pov-first', 'First person', !prefs.third ? 'primary' : '')}${btn('pov-third', 'Third person', prefs.third ? 'primary' : '')}</div></div>
 <div class="sub">Graphics</div>
 <label class="row"><b>Show frame rate</b><input type="checkbox" id="fpscheck" ${prefs.showFPS ? 'checked' : ''}><output id="fpsState">${prefs.showFPS ? 'On' : 'Off'}</output></label>
 <div class="row quality"><b>Resolution</b><div class="strip">${[0, 0.55, 0.78, 1].map((a, i) => btn('quality-' + a, ['Auto', 'Low', 'Medium', 'High'][i], prefs.scale === a ? 'primary' : '')).join('')}</div></div><p>Auto adjusts resolution as the frame rate changes.</p>${primary('back', 'Back')}`,
    )
  }
  if (name === 'help')
    return section(
      'How to play',
      `<div class="guideGrid"><div class="lessons">${guideSteps.map(([id, label, text], i) => `<div>${art(id)}<div><h3><i>${i + 1}</i> ${label}</h3><p>${text}</p></div></div>`).join('')}</div>
 <div class="bindings">${instructions.map(([code, label]) => `<div><span>${keys(code)}</span>${label}</div>`).join('')}</div></div>${primary('back', 'Back')}`,
      true,
    )
  if (name === 'pack') return section('', pack(g), true)
  if (name === 'map') {
    const list = marks(g),
      t = tide(g)
    return section(
      'Island chart',
      `<div class="maplayout"><div><canvas id="chart"></canvas><small>▲ You &nbsp; · &nbsp; The west sandbar floods at high tide</small></div><div>
 <h3>${t.stage} · ${t.next}</h3><p>You can sail to Relay Cay at any tide.</p>
 ${stack(list.map((m) => btn('track-' + m.id, m.title + '<small>' + Math.round(dist(s.p, m)) + ' m</small>', tracking === m.id ? 'active' : '')).join('') + btn('track-', 'Suggested route', !tracking ? 'active' : ''))}
 <div class="strip">${s.log ? btn('log', s.pinned ? 'Pinned log' : 'Read log', 'primary') : ''}${s.radio ? btn('radio', 'Radio') : ''}</div></div></div>`,
      true,
    )
  }

  if (name === 'nia') {
    const advice = s.aboard
      ? 'I’ll take the bow. I don’t like that line of breakers offshore. Stay inside the reef.'
      : islet(s.p)
        ? 'That station has been empty for years. We should copy the log before the next rain.'
        : g.storm > 0.2
          ? 'I disagree with sailing in this. I’d let it pass while I collect rain.'
          : s.revealed
            ? 'Fresh debris west of the plane. The current brought it from the wreck.'
            : s.boat
              ? 'Head northeast for Relay Cay. I’ll join you aboard, whatever I’m doing.'
              : 'I survey reefs. I saw a red mast northeast of us. We’ll need a boat. I can gather wood while you look for food.'
    return section(
      'Nia Reyes',
      `<p>“${advice}”</p>${stack(['follow', 'gather', 'camp'].map((k, i) => btn('job-' + k, ['Stay with me', 'Gather wood & fronds', 'Tend fire & catch rain'][i] + (k === s.job ? '<small>Active</small>' : ''), s.job === k ? 'active' : '', i > 0 && (s.aboard || islet(s.p)))).join(''))}<p>Camp duties resume on Drift Island. Nia will always join your crossing.</p>`,
      false,
      'Survey diver · Companion',
    )
  }
  if (name === 'fire')
    return section(
      'Campfire',
      `<p>${s.fuel > 0 ? time(s.fuel) + ' of firewood left' : 'The embers have gone cold.'} · ${b.raw} raw food · ${b.meal} cooked</p>` +
        stack(
          primary('cook', 'Roast one portion') +
            btn('fuel', 'Stoke with wood <small>' + b.timber + ' left</small>') +
            btn('eat', 'Eat now', '', !b.meal && !b.fruit),
        ),
    )
  if (name === 'rest')
    return section(
      'Lean-to',
      `<p>${tide(g).stage} · ${tide(g).next}. Waiting consumes food, water and fuel. Nia continues her work.</p>` +
        stack(
          btn('wait-60', 'Rest one minute') +
            btn('wait-low', 'Wait until low tide') +
            btn('wait-day', 'Rest until daylight', '', g.day > 0.82),
        ),
    )
  if (name === 'radio')
    return section(
      'Signal station 04',
      '<p>The field notes show a corroded power bus in the receiver. Someone scratched a warning above the dial.</p><div class="letter">RESCUE VESSELS CANNOT ENTER THE REEF<br><br>Request offshore rendezvous. Do not follow the channel lights on a rising tide.</div><small>Radio repair and reef crossing are beyond this chapter.</small>',
      false,
      'Expedition / relay radio',
    )
  if (name === 'log')
    return section(
      'The wrong tide',
      `<div class="letter"><b>WEATHER LOG · 14 AUG / 18:40</b><br>Clear. High water. White current over the west channel. Ordered all boats to hold.<br><br><b>DISTRESS TAPE · 14 AUG / 18:42</b><br>“Base, we’re through the markers. It’s low tide, just like your chart said. Wait … the current’s pulling us back!”</div><p>Two minutes apart. Opposite tides. Their chart was wrong. A pencilled note points to a second station beyond the reef.</p>${stack(btn('replay', '▶  Replay radio signal') + primary('pin', s.pinned ? 'Open pinned chart' : 'Pin evidence to chart') + btn('resume', 'Return to the beach'))}<p><small>First clue recovered · Chapter complete<br>Sail back to camp or keep exploring.</small></p>`,
      false,
      'Expedition archive  /  01',
    )
  return ''
}
const stats = ['health', 'hunger', 'thirst', 'warmth'] as const
export function hud() {
  $('hud').innerHTML =
    `<div id="vitals">${stats.map((k, i) => `<div class="meter" aria-label="${k}" style="--bar:${['#f28b81', '#c2d998', '#79d1e2', '#efad65'][i]}">${icon(k)}<span><i id="${k}"></i></span><b id="${k}N"></b></div>`).join('')}</div>
 <div id="goal"></div><div class="skyInfo"><div id="day"></div><div id="tides"></div><small id="fps"></small></div>
 <div id="way"></div><div id="reticle"></div>
 <div class="feedback"><div id="notice"></div><div id="alert"></div></div>
 <div id="focus"></div><div id="speech"></div>
 <div class="radar"><canvas id="mini"></canvas><kbd>M</kbd><span id="bearing"></span></div>
 <div class="bar" id="quick"></div><div id="inputHint"></div>`
}
const cache = new Map<string, string>()
function html(id: string, str: string) {
  if (cache.get(id) === str) return
  cache.set(id, str)
  $(id).innerHTML = str
}
function task(g: Sim, tracking: string, nav: ReturnType<typeof guide>) {
  const s = g.s,
    m = nav.mark
  const atHome = dist(s.p, g.base) < 6
  const tip = (): [string, string, string] => {
    if (tracking)
      return [
        m ? 'chart' : 'compass',
        m
          ? 'Follow the marker or open the map to change your route.'
          : 'Choose another location on the map.',
        'M',
      ]
    if (s.aboard) return ['boat', 'Steer with A and D. Press E to land near shore.', 'W A S D']
    if (islet(s.p))
      return s.log
        ? ['boat', 'Sail southwest to reach the crash beach.', 'E']
        : ['log', 'Check the weather log under the red mast.', 'E']
    if (!s.met) return ['nia', 'Walk to the plane and press E to talk to the survivor.', 'W A S D']
    if (s.log)
      return [
        'log',
        atHome
          ? 'Review your evidence or explore the rest of the island.'
          : 'Follow the marker back to camp.',
        'M',
      ]
    if (s.boat) return ['boat', 'Head to the water and board your canoe.', 'E']
    if (!s.foundCase) return ['case', 'Look by the plane for fresh water, cord and salvage.', 'E']
    if (!s.shelter || !s.fire)
      return [
        s.shelter ? 'fire' : 'shelter',
        !s.shelter && !s.fire
          ? 'Build a lean-to and a campfire on level ground.'
          : s.fire
            ? 'Build a lean-to on dry, level ground.'
            : 'Gather 3 flint and 2 driftwood for a fire.',
        'B',
      ]
    if (!s.meals)
      return s.inv.raw
        ? ['fire', 'Use your campfire to cook a portion of food.', 'E']
        : ['crab', 'Look for crabs near the waterline.', 'E']
    if (m?.id === 'crate') return ['case', 'The storm left supplies west of the plane.', 'E']
    return ['boat', 'Craft a hatchet and gather materials for a canoe.', 'B']
  }
  const [pic, info, code] = tip()
  const checks = [s.met, s.foundCase, s.shelter, s.fire, s.meals, s.boat, s.visited, s.log]
  const where = s.aboard
    ? 'At sea  ·  ' + (Math.round(((s.heading * 180) / Math.PI + 360) % 360) % 360) + '°'
    : islet(s.p)
      ? 'Relay Cay'
      : 'Drift Island'
  const title = nav.msg
    .replace(/^B  ·  /, '')
    .replace(/^Tracking  ·  /, '')
    .split(' · M ')[0]
  const sig = [title, info, s.aboard ? 'sea' : where, checks.map(Boolean).join(), tracking, pic].join(
    '|',
  )
  if ($('goal').dataset.view === sig) {
    if (s.aboard) html('seaDirection', where + (tracking ? ' · Tracking' : ''))
    return
  }
  cache.delete('seaDirection')
  $('goal').dataset.view = sig
  const dots = checks
    .map(
      (done, i) => `<i class="${done ? 'done' : i === checks.findIndex((a) => !a) ? 'on' : ''}"></i>`,
    )
    .join('')
  $('goal').innerHTML =
    `<div class="taskHead"><span id="seaDirection">${where}${tracking ? ' · Tracking' : ''}</span><span>${dots}</span></div>
 <div class="taskBody"><div class="medal">${art(pic, 'mission')}</div><div><b>${title}</b><p>${info}</p></div><div class="keys ${code.startsWith('W ') ? 'moveKeys' : ''}">${keys(code)}</div></div>`
}
export function updateHud(
  g: Sim,
  tracking: string,
  hint: string,
  fps: string,
  eye?: { position: { x: number; y: number; z: number }; rotation: { x: number; y: number } },
) {
  const s = g.s,
    p = s.p,
    tideInfo = tide(g),
    nav = guide(g, tracking),
    o = nearby(g)
  task(g, tracking, nav)
  drawMini($('mini') as HTMLCanvasElement, g, nav.mark)
  const aDeg = Math.round(((s.yaw * 180) / Math.PI + 360) % 360) % 360
  html(
    'bearing',
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(aDeg / 45) % 8] + ' &nbsp;' + aDeg + '°',
  )
  const phase = Math.floor(((s.t % 780) / 780) * 360)
  html(
    'day',
    `<i class="dial" style="--deg:${phase}deg"><span>${icon(g.day < 0.32 ? 'moon' : 'sun')}</span></i> Day ${Math.floor(s.t / 780) + 1}`,
  )
  html('tides', `${icon('wave')}<b>${tideInfo.stage}</b> · ${tideInfo.next}`)
  for (const k of stats) {
    const value = Math.ceil(s[k])
    if (cache.get(k + 'N') === String(value)) continue
    $(k).style.width = value + '%'
    html(k + 'N', String(value))
  }
  const snapshot = [s.inv.fruit, s.inv.meal, s.inv.bottle, s.inv.tool, s.met, s.light].join('-')
  if ($('quick').dataset.view !== snapshot) {
    $('quick').innerHTML = shortcuts(g)
    $('quick').dataset.view = snapshot
  }
  html('focus', o ? `<span>${keys('E')}${o.title}</span>` : '')
  html('notice', g.ttl > 0 ? g.text : '')
  html(
    'alert',
    s.angry && s.animalHP > 0
      ? 'Boar nearby! Retreat, Q to distract or Space to defend'
      : s.thirst < 22
        ? 'Thirsty · R to drink'
        : s.hunger < 22
          ? 'Hungry · F to eat'
          : s.warmth < 22
            ? 'Cold · Seek fire or shelter'
            : g.day < 0.28 && !s.light
              ? 'Nightfall · L for headlamp'
              : '',
  )
  html('speech', g.speakTime > 0 ? '<b>Nia</b> ' + g.speech : '')
  html(
    'inputHint',
    s.aboard
      ? `<span>${keys('A D')} Steer</span><span>${keys('X')} Face bow</span>`
      : `<span>${keys('B')} Inventory</span><span>${hint.startsWith('Click') ? mouse + ' Click to look' : keys('P') + ' Menu'}</span>`,
  )
  html('fps', fps)

  const m = nav.mark
  if (
    !m ||
    dist(m, p) < 1.2 ||
    (dist(m, p) < 3 && (o?.id === m.id || m.id === 'home')) ||
    (m.id === 'nia' && s.aboard)
  ) {
    html('way', '')
    return
  }
  const a = wrap(bearing(eye?.position ?? p, m) - (eye ? -eye.rotation.y : s.yaw)),
    ratio = (Math.tan((68 * Math.PI) / 360) * innerWidth) / innerHeight
  const x = Math.abs(a) < Math.PI / 2 ? Math.tan(a) / ratio : Math.sign(a) * 2
  $('way').style.left = 50 + clamp(x, -0.84, 0.84) * 50 + '%'
  const rise =
    height(m.x, m.z) +
    (m.id === 'nia' ? 2.15 : m.id === 'log' ? 5 : 1.32) -
    (eye?.position.y ?? (s.aboard ? g.water + 1.8 : height(p.x, p.z) + 1.64))
  const v = Math.atan2(rise, Math.max(1, dist(m, eye?.position ?? p) * Math.cos(a)))
  $('way').style.top =
    (Math.abs(x) > 0.84
      ? 43
      : clamp(46 + Math.tan(clamp((eye?.rotation.x ?? s.pitch) - v, -0.79, 0.79)) * 74, 30, 68)) + '%'
  html(
    'way',
    `<b>${x < -0.84 ? '◀ ' : ''}${m.title} · ${Math.ceil(dist(m, p))} m${x > 0.84 ? ' ▶' : ''}</b><i></i>`,
  )
}

import tapeUrl from './signal.mp3'
import './style.css'
import { Sim, restore, fresh, Recipe, Item } from './sim'
import { clamp, height } from './world'
import { nearby, drawMap } from './chart'
import { panel, hud, updateHud, Prefs, describe, quickKeys } from './ui'
import { Sound } from './audio'
import { sceneView } from './scene'

const g = new Sim(),
  audio = new Sound(),
  tape = new Audio(tapeUrl)
const stopTape = () => {
  tape.pause()
  tape.currentTime = 0
}
function playTape() {
  tape.volume = prefs.volume / 100
  tape.play().catch(() => {
    message('Audio unavailable. A transcript is shown above.')
  })
}
const canvas = document.querySelector<HTMLCanvasElement>('#world')!
const overlay = document.getElementById('overlay')!,
  hudLayer = document.getElementById('hud')!
const key = 'tideReturns-v1'
const prefs: Prefs = { volume: 68, look: 62, scale: 0, showFPS: false }
let slot: string | null = null,
  local = true
try {
  slot = localStorage.getItem(key)
  Object.assign(prefs, JSON.parse(localStorage.getItem(key + '-prefs') || '{}'))
} catch {
  local = false
}
const keys = new Set<string>()
let screen = 'start',
  started = false,
  tracking = '',
  lastSave = 0,
  scale = 0.86,
  fps = 0,
  tipTime = 0,
  elapsed = 0,
  prev = 0,
  orbiting = false,
  drag = false,
  prevHud = -1
if (!canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' })) {
  overlay.innerHTML =
    '<div class="full modal"><section class="card"><h2>WebGL 2 needed</h2><p>Use a current desktop browser with hardware acceleration enabled. Restart the browser after changing that setting.</p></section></div>'
  throw Error('WebGL 2 unavailable')
}
const view = sceneView(g, canvas)
view.setThird(!!prefs.third)
function cameraMode(third: boolean) {
  prefs.third = third
  view.setThird(third)
  persist()
}
const redraw = () => view.resize(prefs.scale || scale)
redraw()
window.addEventListener('resize', redraw)
hud()
function save() {
  if (!started) return false
  slot = JSON.stringify(g.s)
  lastSave = g.s.t
  try {
    localStorage.setItem(key, slot)
    local = true
  } catch {
    local = false
  }
  return local
}
let wasLocked = false
function capture() {
  if (document.pointerLockElement !== canvas) {
    try {
      canvas.requestPointerLock()?.catch(() => {})
    } catch {}
  }
}
function open(name: string) {
  if (screen === 'log') stopTape()
  screen = name
  keys.clear()
  drag = orbiting = false
  view.turn(null)
  if (screen) {
    wasLocked = false
    if (document.pointerLockElement) document.exitPointerLock()
  }
  hudLayer.hidden = !!screen
  overlay.hidden = !screen
  overlay.innerHTML = name ? panel(g, name, prefs, !!restore(slot), tracking) : ''
  if (name === 'pack') {
    const carried = Object.entries(g.s.inv).find(([, count]) => count > 0)?.[0] as Item | undefined
    describe(g, carried || 'timber')
  }
  if (name === 'log') playTape()
  if (name === 'map') drawMap(document.querySelector('#chart')!, g)
  if (name === 'pause' && !local) message('Storage unavailable. Saves last until this tab closes.')
  if (name === 'settings') {
    for (const k of ['volume', 'look'] as const) {
      const el = document.getElementById(k) as HTMLInputElement
      const display = () => {
        const value = (el.valueAsNumber - Number(el.min)) / (Number(el.max) - Number(el.min))
        el.style.setProperty('--fill', value * 100 + '%')
        document.getElementById(k + 'Value')!.textContent = el.value + '%'
      }
      display()
      el.oninput = () => {
        display()
        prefs[k] = el.valueAsNumber
        if (k === 'volume') audio.setVolume(prefs.volume / 100)
        persist()
      }
    }
    const f = document.getElementById('fpscheck') as HTMLInputElement
    f.onchange = () => {
      prefs.showFPS = f.checked
      document.getElementById('fpsState')!.textContent = f.checked ? 'On' : 'Off'
      persist()
    }
  }
  audio.setVolume((prefs.volume / 100) * (name === 'settings' || !screen ? 1 : 0.15))
  prevHud = -1
}
function message(msg: string) {
  const m = document.getElementById('msg')
  if (m) m.textContent = msg
}
function persist() {
  try {
    localStorage.setItem(key + '-prefs', JSON.stringify(prefs))
  } catch {}
}
function resume(lock = true) {
  open('')
  if (lock) capture()
}
function back(lock = false) {
  if (screen === 'settings' || screen === 'credits' || screen === 'help' || screen === 'new')
    open(started ? 'pause' : 'start')
  else if (started) resume(lock)
}
function act(id: string) {
  const s = g.s
  audio.start()
  audio.play('click')
  if (id === 'replay') {
    stopTape()
    playTape()
    return
  }
  if (id === 'begin' || id === 'load') {
    const data = id === 'begin' ? fresh() : restore(slot)
    if (!data) return message('Could not read this save.')
    started = true
    g.s = data
    tracking = ''
    lastSave = data.t
    g.speakTime = g.ttl = g.attack = g.blocked = 0
    g.walking = false
    tipTime = 6
    resume()
    if (id === 'begin') save()
    if (!local) g.note('No persistent storage • keep this tab open')
    return
  }
  if (id === 'menu') {
    save()
    started = false
    g.s = fresh()
    open('start')
    return
  }
  if (id === 'save') {
    message(save() ? 'Journey saved on this device.' : 'Storage blocked. Saved in memory only.')
    audio.play('save')
    return
  }
  if (id === 'back') return back(true)
  if (id === 'resume') return resume()
  if (id === 'pin') {
    s.pinned = true
    save()
    tracking = ''
    open('map')
    return
  }
  const [action, val] = id.split('-')
  if (action === 'pov') {
    cameraMode(val === 'third')
    open('settings')
    return
  }
  if (action === 'quality') {
    prefs.scale = +val
    persist()
    redraw()
    open('settings')
    return
  }
  if (action === 'make') {
    const ok = g.make(val as Recipe)
    if (ok && val !== 'rope') {
      tracking = ''
      resume()
      return
    }
    open('pack')
    message(g.text)
    return
  }
  if (action === 'track') {
    tracking = val === 'bottle' ? 'spring' : val
    resume()
    return
  }
  if (action === 'job') {
    g.order(val)
    save()
    resume()
    return
  }
  if (action === 'wait') {
    const delay = val === 'day' ? 590 - (s.t % 780) : val === 'low' ? 300 - (s.t % 300) : 60
    g.wait(Math.max(1, delay))
    resume()
    return
  }
  if (id === 'eat' || id === 'drink' || id === 'cook' || id === 'fuel') {
    if (g.use(id)) save()
    open(screen)
    message(g.text)
    return
  }
  open(id)
}
overlay.addEventListener('click', (event) => {
  const b = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-action]')
  if (b && !b.disabled) act(b.dataset.action!)
})
for (const ev of ['pointerover', 'focusin'])
  overlay.addEventListener(ev, (event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-item]')
    if (button) describe(g, button.dataset.item as Item)
  })
function hotkey(index: number) {
  const code = quickKeys[index]
  if (!code) return
  if (screen === 'pack') {
    if (code === 'KeyB') return resume()
    if (code === 'KeyR' || code === 'KeyF') return act(code === 'KeyR' ? 'drink' : 'eat')
    resume(false)
  }
  if (!screen) performKey(code)
}
function quickClick(e: MouseEvent) {
  const hot = (e.target as Element).closest<HTMLElement>('[data-hot]')
  if (hot) hotkey(Number(hot.dataset.hot))
}
overlay.addEventListener('click', quickClick)
hudLayer.addEventListener('click', quickClick)
g.onPanel = open
g.onSave = save
g.onSound = (name) => audio.play(name)
function interact() {
  const a = nearby(g)
  if (a) {
    if (a.id === tracking || a.id.startsWith('loot') || a.id === 'boat') tracking = ''
    g.interact(a.id)
  } else if (g.s.aboard) g.land()
  else g.note('Move closer and face a supply or landmark.')
}
window.addEventListener('keydown', (e) => {
  const k = e.code
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k) && !screen)
    e.preventDefault()
  if (e.repeat) return
  if (k === 'Escape' || k === 'KeyP') {
    if (!screen) open('pause')
    else back(false)
    return
  }
  if (
    (!screen || screen === 'pack') &&
    /^Digit[1-8]$/.test(k) &&
    !e.altKey &&
    !e.ctrlKey &&
    !e.metaKey
  ) {
    e.preventDefault()
    hotkey(Number(k.slice(-1)) - 1)
    return
  }
  if (screen) {
    if (screen === 'pack' && (k === 'KeyF' || k === 'KeyR')) {
      act(k === 'KeyF' ? 'eat' : 'drink')
      return
    }
    if (
      (k === 'KeyB' && screen === 'pack') ||
      (k === 'KeyM' && screen === 'map') ||
      (k === 'KeyC' && screen === 'nia') ||
      (k === 'KeyE' && ['nia', 'rest', 'fire', 'log', 'radio'].includes(screen))
    )
      resume()
    return
  }
  if (k === 'Tab') e.preventDefault()
  keys.add(k)
  performKey(k)
})
function performKey(k: string) {
  switch (k) {
    case 'KeyV':
      cameraMode(!prefs.third)
      g.note(prefs.third ? 'Third person' : 'First person', 'click')
      break
    case 'KeyE':
      interact()
      break
    case 'KeyB':
    case 'Tab':
      open('pack')
      break
    case 'KeyM':
      open('map')
      break
    case 'KeyC':
      if (g.s.met) open('nia')
      else g.note('Find the other survivor first.')
      break
    case 'KeyF':
      g.use('eat')
      break
    case 'KeyR':
      g.use('drink')
      break
    case 'KeyQ':
      g.use('distract')
      break
    case 'KeyL':
      g.s.light = !g.s.light
      g.onSound('click')
      break
    case 'KeyX':
      if (g.s.aboard) g.s.yaw = g.s.heading
      break
    case 'KeyK':
      g.note(save() ? 'Journey saved' : 'Session save only', 'save')
      break
    case 'Space':
      g.strike()
      break
    case 'KeyH':
      open('help')
      break
  }
}
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => {
  keys.clear()
  if (started && !screen) {
    save()
    open('pause')
  }
})
window.addEventListener('pagehide', () => {
  if (started && !screen) save()
})
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && wasLocked && !screen) open('pause')
  wasLocked = !!document.pointerLockElement && !screen
  if (screen && document.pointerLockElement) document.exitPointerLock()
})
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onmousedown = (e) => {
  if (screen) return
  if (e.button === 1) {
    e.preventDefault()
    if (prefs.third) {
      orbiting = true
      view.turn(0)
    }
    return
  }
  if (e.button === 2) {
    drag = true
    return
  }
  if (document.pointerLockElement === canvas) g.strike()
  else capture()
}
window.addEventListener('mouseup', () => {
  drag = orbiting = false
  view.turn(null)
})
function look(x: number, y: number) {
  const s = g.s
  s.yaw = Math.atan2(Math.sin(s.yaw + x), Math.cos(s.yaw + x))
  s.pitch = clamp(s.pitch + y, -1.43, 1.32)
}
document.addEventListener('mousemove', (e) => {
  if (!screen && orbiting && prefs.third) {
    view.turn(e.movementX * prefs.look * 0.00008)
    return
  }
  if (screen || (!drag && document.pointerLockElement !== canvas)) return
  const m = prefs.look * 0.000036
  look(e.movementX * m, -e.movementY * m)
})
function input(dt: number) {
  const axis = (x: string, y: string) => Number(keys.has(x)) - Number(keys.has(y))
  look(axis('ArrowRight', 'ArrowLeft') * dt * 1.8, axis('ArrowUp', 'ArrowDown') * dt * 1.35)
  g.move(
    dt,
    axis('KeyW', 'KeyS'),
    axis('KeyD', 'KeyA'),
    keys.has('ShiftLeft') || keys.has('ShiftRight'),
  )
  g.tick(dt)
}
let frames = 0,
  start = 0,
  lastTitle = 0
function loop(ms: number) {
  requestAnimationFrame(loop)
  const delta = Math.max(0, (ms - prev) / 1000)
  prev = ms
  const dt = Math.min(0.24, delta)
  elapsed += dt
  if (screen && started) {
    frames = 0
    start = ms
    return
  }
  if (!started && ms - lastTitle < 48) return
  lastTitle = ms
  if (!screen) {
    const s = g.s
    for (let i = 0, n = Math.ceil(dt / 0.04); i < n; i++) input(dt / n)
    if (s.t - lastSave >= 30) save()
    tipTime -= dt
    if (elapsed - prevHud > 0.065) {
      const hint = !document.pointerLockElement
        ? 'Click to look · or use arrow keys'
        : tipTime > 0
          ? 'WASD   Move    ·    V   Camera    ·    H   Field guide'
          : ''
      updateHud(
        g,
        tracking,
        hint,
        prefs.showFPS ? fps + ' fps' : '',
        view.isThird() ? view.camera : undefined,
      )
      prevHud = elapsed
    }
    audio.update(dt, {
      daylight: g.day,
      storm: g.storm,
      sea: s.aboard ? 1 : clamp(1 - height(s.p.x, s.p.z) / 13),
      moving: g.walking,
      sailing: s.aboard,
      fire: g.nearFire ? 1 : 0,
      threat: s.angry ? 1 : 0,
    })
    if (ms - start > 1800) {
      fps = Math.round((1000 * frames) / (ms - start))
      if (!prefs.scale && frames > 0) {
        if (fps < 44) scale = Math.max(0.54, scale - 0.11)
        if (fps >= 58) scale = Math.min(1, scale + 0.035)
        redraw()
      }
      frames = 0
      start = ms
    }
    frames++
  } else {
    start = ms
    frames = 0
  }
  view.draw(dt, elapsed, !started)
}
open('start')
requestAnimationFrame(loop)

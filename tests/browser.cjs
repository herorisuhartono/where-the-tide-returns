// Browser test. Runs a time-controlled Vite development copy with the same UI,
// movement, collision geometry and save format as the single-file build.
const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('node:fs')
const shots = process.env.SHOTS === '1'
;(async () => {
  const server = await (
    await import('vite')
  ).createServer({
    configFile: false,
    server: { host: '127.0.0.1', port: 5310 },
    plugins: [
      {
        name: 'exercise',
        transform(src, id) {
          if (!id.endsWith('/src/main.ts')) return
          return (
            src.replaceAll('requestAnimationFrame(loop)', 'void 0') +
            `\nimport {targets, bearing, wrap} from "./sim";window.lab={g,view,input,draw:()=>{view.draw(.016,g.s.t+1,!started);updateHud(g,tracking,'','',view.isThird()?view.camera:undefined)},targets,bearing,wrap,nearby,active:()=>screen};`
          )
        },
      },
    ],
  })
  await server.listen()
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: [
      '--no-sandbox',
      '--enable-unsafe-swiftshader',
      '--use-angle=swiftshader',
      '--disable-dev-shm-usage',
    ],
  })
  const dir = '/tmp/footage'
  fs.mkdirSync(dir, { recursive: true })
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  // The route injects synthetic mouse deltas, so disable asynchronous pointer recentering.
  await p.addInitScript(() => { HTMLCanvasElement.prototype.requestPointerLock = async () => {} })
  const errs = []
  p.on('console', (m) => {
    if (m.type() === 'error') {
      errs.push(m.text())
      console.log(m.text().slice(0, 400))
    }
  })
  p.on('pageerror', (e) => {
    console.log(e)
    errs.push(e.message)
  })
  try {
    await p.goto(server.resolvedUrls.local[0])
    const init = async () => {
      await p.waitForFunction(() => window.lab)
      await p.evaluate(() => {
        const { g, input, nearby, targets, active, wrap, bearing } = lab
        const key = (code, on) =>
          document.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true }))
        const press = (k) => {
          key(k, true)
          key(k, false)
        }
        const click = (id) => {
          let el = document.querySelector('[data-action="' + id + '"]')
          if (!el || el.disabled) throw Error(id + ' disabled in ' + active() + JSON.stringify(g.s.inv))
          el.click()
        }
        const tick = (t) => {
          if (active()) throw Error('Map not closed ' + active())
          for (let i = 0; i < t * 30; i++) input(1 / 30)
        }
        const d = (q) => Math.hypot(g.s.p.x - q.x, g.s.p.z - q.z)
        const face = (q) => {
          const c = document.querySelector('canvas')
          c.dispatchEvent(new MouseEvent('mousedown', { button: 2 }))
          const e = new MouseEvent('mousemove')
          Object.defineProperty(e, 'movementX', {
            value: wrap(bearing(g.s.p, q) - g.s.yaw) / (0.000036 * 62),
          })
          document.dispatchEvent(e)
          window.dispatchEvent(new MouseEvent('mouseup'))
        }
        function walk(q, range = 1.12) {
          const s = g.s
          for (let i = 0; i < 1250 && d(q) > range; i++) {
            face(q)
            key('KeyW', true)
            const x = s.p.x,
              z = s.p.z
            tick(0.099)
            key('KeyW', false)
            if (Math.hypot(s.p.x - x, s.p.z - z) < 0.09) {
              key('KeyD', true)
              tick(0.67)
              key('KeyD', false)
            }
          }
          face(q)
          if (d(q) > range + 0.8)
            throw Error('walking to ' + JSON.stringify(q) + ' stopped ' + JSON.stringify(s.p))
        }
        function get(id) {
          let q = id === 'nia' ? g.s.nia : targets.find((t) => t.id === id)
          walk(q)
          if (nearby(g)?.id !== id) {
            walk(q, 0.45)
          }
          if (nearby(g)?.id !== id) throw Error('target ' + id + ' got ' + JSON.stringify(nearby(g)))
          press('KeyE')
        }
        const make = (k) => {
          if (!active()) press('KeyB')
          click('make-' + k)
          if (active()) press('KeyB')
        }
        const sail = (q, stop) => {
          for (let i = 0; i < 1200; i++) {
            let s = g.s
            if (d(q) < stop && g.canLand()) break
            const diff = wrap(bearing(s.p, q) - s.heading)
            const k = diff > 0.054 ? 'KeyD' : diff < -0.054 ? 'KeyA' : 'KeyW'
            key(k, true)
            tick(0.066)
            key(k, false)
          }
          if (!g.canLand()) throw Error('sail stalled ' + JSON.stringify(g.s.p))
          press('KeyE')
        }
        const collect = (kind, n) => {
          for (let i = 0; i < 20 && g.s.inv[kind] < n; i++) {
            let o = targets.filter((t) => t.kind === kind && g.active(t)).sort((a, b) => d(a) - d(b))[0]
            get(o.id)
          }
        }
        const board = () => {
          walk(g.s.boat, 7)
          if (nearby(g)?.id !== 'boat') walk(g.s.boat, 4)
          press('KeyE')
          if (!g.s.aboard) throw Error('did not board ' + JSON.stringify(nearby(g)))
        }
        Object.assign(window, {
          g,
          press,
          walk,
          make,
          click,
          tick,
          collect,
          face,
          sail,
          board,
          get,
          targets,
        })
      })
    }
    await init()
    const shot = async (name) => {
      if (!shots) return
      console.log(
        'draw',
        name,
        await p.evaluate(() => {
          lab.draw()
          return [lab.view.renderer.info.render.calls, lab.view.renderer.info.render.triangles]
        }),
      )
      await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 93 })
    }
    const step = async (name, fn) => {
      await p.evaluate(fn)
      console.log(
        name,
        await p.evaluate(() =>
          [lab.active(), Math.round(g.s.t), g.s.p, g.s.inv, g.s.job]
            .map((v) => JSON.stringify(v))
            .join(' '),
        ),
      )
      await shot(name)
    }
    await shot('intro')
    await step('settings', () => click('settings'))
    await step('help', () => {
      click('back')
      click('help')
    })
    await step('start', () => {
      click('back')
      click('begin')
    })
    await step('tpp', () => {
      press('KeyV')
      lab.draw()
      if (!lab.view.isThird()) throw Error('missing avatar')
    })
    await step('portrait', () => {
      const yaw = g.s.yaw
      document.querySelector('#world').dispatchEvent(new MouseEvent('mousedown', { button: 1 }))
      const e = new MouseEvent('mousemove')
      Object.defineProperty(e, 'movementX', { value: 580 })
      document.dispatchEvent(e)
      if (g.s.yaw !== yaw) throw Error('orbit changed gameplay direction')
    })
    await p.evaluate(() => {
      window.dispatchEvent(new MouseEvent('mouseup'))
      lab.view.setThird(true)
      const p = g.s.p
      g.solids.push({ x: p.x - 0.14, z: p.z + 0.42, r: 0.36 })
      lab.draw()
      if (lab.view.isThird()) throw Error('arm passed through obstacle')
      g.solids.pop()
      lab.view.setThird(true)
      lab.draw()
      if (!lab.view.isThird()) throw Error('arm stuck')
    })
    await p.evaluate(() => {
      press('KeyV')
      lab.draw()
      if (lab.view.isThird()) throw Error('visible in FPP')
    })
    await step('pause', () => press('KeyP'))
    await p.evaluate(() => click('back'))
    await p.evaluate(() => {
      press('Digit3')
      if (!g.s.light) throw Error('hotbar lamp')
      press('Digit3')
      press('Digit2')
      if (!document.querySelector('#chart')) throw Error('hotbar map')
      press('KeyM')
      press('Digit1')
      if (!document.querySelector('#inspect')) throw Error('hotbar pack')
      press('KeyB')
    })
    await step('nia', () => get('nia'))
    await step('case', () => {
      click('job-gather')
      get('case')
      get('loot12')
      get('loot10')
      get('loot9')
      collect('stone', 2)
      collect('palm', 3)
      make('tool')
    })
    await step('overlook', () => press('KeyV'))
    await step('supplies', () => {
      get('loot8')
      get('loot149')
      get('loot15')
      get('loot13')
      collect('stone', 3)
      collect('timber', 6)
      walk({ x: 0, z: -78 })
      press('KeyB')
    })
    await p.locator('[data-item="palm"]').hover()
    assert.match(await p.locator('#inspect').textContent(), /Fronds/)
    await step('camp', () => {
      click('make-shelter')
      make('fire')
      face(g.s.fire)
      press('KeyE')
      click('cook')
      click('eat')
      press('KeyE')
      press('KeyK')
    })
    const before = await p.evaluate(() => JSON.stringify(g.s))
    await p.reload()
    await init()
    await step('reload', () => click('load'))
    assert.equal(await p.evaluate(() => JSON.stringify(g.s)), before)
    await step('danger', () => {
      collect('fruit', 1)
      walk({ x: 33, z: -70 })
      face(g.s.animal)
    })
    await step('spring', () => {
      press('KeyQ')
      get('spring')
    })
    await step('storm', () => {
      walk(g.s.fire, 2)
      tick(Math.max(0, 221 - g.s.t))
      face(g.s.fire)
    })
    await step('crate', () => {
      tick(Math.max(0, 296 - g.s.t))
      get('crate')
    })
    await step('night', () => {
      walk(g.s.fire, 2)
      tick(Math.max(0, 411 - g.s.t))
      face(g.s.shelter)
      press('KeyL')
    })
    await step('launch', () => {
      tick(Math.max(0, 605 - g.s.t))
      press('KeyL')
      press('KeyR')
      press('KeyF')
      collect('timber', 12)
      collect('palm', 2)
      if (g.s.inv.rope < 4) make('rope')
      walk({ x: 1, z: -84 })
      face({ x: 127, z: -193 })
      make('boat')
    })
    await step('aboard', () => {
      board()
      press('KeyX')
      press('KeyK')
    })
    await step('land', () => sail({ x: 127, z: -193 }, 33))
    await step('clue', () => get('log'))
    await step('chart', () => click('pin'))
    const pinned = await p.evaluate(() => JSON.stringify(g.s))
    await p.reload()
    await init()
    await p.evaluate(() => click('load'))
    assert.equal(await p.evaluate(() => JSON.stringify(g.s)), pinned)
    await p.evaluate(() => press('KeyM'))
    await step('home', () => {
      press('KeyM')
      board()
      sail({ x: 41, z: -76 }, 21)
      walk(g.s.fire, 2.4)
      press('KeyK')
    })
    const s = await p.evaluate(() => g.s)
    assert.ok(
      s.returned && s.pinned && s.meals && s.shelter && s.fire && s.met && s.warned && s.revealed,
    )
    assert.deepEqual(errs, [])
    console.log('PASS', s.t, s.rescues)
  } catch (e) {
    console.error(e)
    console.log(
      await p.evaluate(() => window.lab && [lab.active(), lab.g.s, lab.g.text, lab.nearby(lab.g)]),
    )
    process.exitCode = 1
  } finally {
    await b.close()
    await server.close()
  }
})()

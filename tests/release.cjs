// Run with no Vite plugins and without changing the page clock or game state.
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { createServer } = require('node:http'),
  fs = require('node:fs')
;(async () => {
  const file = fs.readFileSync(process.env.BUILD || 'dist/index.html')
  const previous = process.env.PREVIOUS_BUILD ? fs.readFileSync(process.env.PREVIOUS_BUILD) : null
  let upgrading = false
  const server = createServer((req, res) => {
    if (req.url !== '/') {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(upgrading ? previous : file)
  })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  let browser
  try {
    const url = 'http://127.0.0.1:' + server.address().port + '/'
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
      args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'],
    })
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
    await page.addInitScript(() => { HTMLCanvasElement.prototype.requestPointerLock = async () => {} })
    page.setDefaultTimeout(90000)
    const errors = []
    page.on('pageerror', (e) => { errors.push(e.message); console.error(e.message) })
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 300))
    })
    page.on('request', (r) => {
      if (/^https?:/.test(r.url()) && r.url() !== url) errors.push(r.url().slice(0, 150))
    })
    const act = async (id) =>
      page
        .locator('[data-action="' + id + '"]')
        .first()
        .click({ timeout: 30000 })
    const key = (k) => page.keyboard.press(k)
    const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('tideReturns-v1')))
    await page.goto(url)
    await page.waitForFunction(() => document.querySelector('.identity img')?.naturalWidth > 0)
    await act('credits')
    assert.match(await page.locator('.creditsScreen').textContent(), /Created by Merva/)
    assert.equal(await page.locator('.creditsScreen summary').count(), 0)
    await act('back')
    await act('settings')
    const third = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('tideReturns-v1-prefs')).third)
    await act('pov-third')
    assert.equal(await third(), true)
    await act('quality-0.55')
    await page.locator('#volume').focus()
    await key('ArrowLeft')
    assert.equal(await page.locator('#volumeValue').textContent(), '67%')
    await page.locator('#fpscheck').check()
    assert.equal(await page.locator('#fpsState').textContent(), 'On')
    await act('back')
    await act('begin')
    await page.locator('#goal b').waitFor()
    const start = await save()
    assert.equal(start.met, false)
    await key('v')
    assert.equal(await third(), false)
    await key('v')
    assert.equal(await third(), true)
    await page.keyboard.down('w')
    try {
      for (let i = 0; i < 12; i++) {
        await page.waitForTimeout(700)
        await key('k')
        const moved = await save()
        if (moved.p.x !== start.p.x || moved.p.z !== start.p.z) break
      }
    } finally {
      await page.keyboard.up('w')
    }
    await key('l')
    await key('k')
    const after = await save()
    assert.notDeepEqual(start.p, after.p)
    assert.equal(after.light, true)
    console.log('PASS production start, movement, lamp and save')
    await key('b')
    await page.locator('[data-action="make-boat"]').waitFor()
    const inventory = await page.evaluate(async () => {
      const sprites = [...document.querySelectorAll('.workbench .painted')]
      const images = new Set(sprites.map((el) => getComputedStyle(el).backgroundImage))
      if (images.size !== 1) throw Error('Inventory must share one atlas')
      const src = [...images][0].slice(5, -2)
      if (!src.startsWith('data:image/webp')) throw Error('Expected an offline WebP')
      const image = new Image()
      image.src = src
      await image.decode()
      return [
        document.querySelectorAll('.supply .painted').length,
        document.querySelectorAll('.plan > .painted').length,
        image.naturalWidth,
        image.naturalHeight,
      ]
    })
    assert.deepEqual(inventory, [10, 6, 1254, 1254])
    console.log('PASS production atlas, 10 inventory items and 6 crafting recipes')
    await key('b')
    await key('m')
    await page.locator('#chart').waitFor()
    await key('m')
    await key('p')
    await page.locator('[data-action="save"]').waitFor()
    await page.reload()
    await act('load')
    await page.locator('#goal b').waitFor()
    await key('k')
    assert.equal(await third(), true)
    const loaded = await save()
    assert.deepEqual(loaded.p, after.p)
    assert.equal(loaded.light, true)
    assert.deepEqual(loaded.inv, after.inv)
    assert.equal(await page.locator('#quick button').count(), 8)
    assert.ok(await page.locator('#mini').evaluate((el) => el.width === 224))
    if (previous) {
      await key('p')
      upgrading = true
      await page.reload()
      await act('new')
      await act('begin')
      await page.locator('#goal b').waitFor()
      await key('l')
      await key('k')
      const old = await save()
      assert.ok(old.light)
      await key('p')
      upgrading = false
      await page.reload()
      await act('load')
      await page.locator('#quick button').first().waitFor()
      await key('k')
      const resumed = await save()
      assert.deepEqual(resumed.p, old.p)
      assert.deepEqual(resumed.inv, old.inv)
      assert.equal(resumed.light, old.light)
      console.log('PASS save created by previous release loaded in new UI')
    }
    assert.deepEqual(errors, [])
    console.log(
      'PASS production pack, map, pause, reload, continue. No external requests or browser errors.',
      await browser.version(),
    )
  } finally {
    if (browser) await browser.close()
    server.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

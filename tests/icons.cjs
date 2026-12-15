// A contact sheet rendered with production CSS at inventory and hotbar scales.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const server = await (
    await import('vite')
  ).createServer({
    configFile: false,
    server: { host: '127.0.0.1', port: 5317 },
    plugins: [
      {
        name: 'icons',
        transform(_, id) {
          if (!id.endsWith('/src/main.ts')) return
          return `import './style.css';import {art} from './itemArt'
  const items='timber palm stone rope scrap tool raw meal fruit bottle fire boat shelter upgrade pack craft health thirst warmth lamp chart log case crab hunger'.split(' ')
  const render=size=> '<div style="display:grid;gap:6px;grid-template-columns:repeat(5,1fr);align-content:center">'+items.map(k=>'<div style="display:grid;place-items:center;background:#ffffff10;width:'+(size+14)+'px;height:'+(size+14)+'px;border-radius:11px">'+art(k).replace('style="','style="width:'+size+'px;')+'</div>').join('')+'</div>'
  document.body.style.cssText='display:flex;gap:22px;background:#14294d;align-items:center;justify-content:center;height:100vh'
  document.body.innerHTML=render(100)+render(32)
  `
        },
      },
    ],
  })
  let b
  try {
    await server.listen()
    b = await chromium.launch({
      executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
      args: ['--disable-dev-shm-usage'],
    })
    const p = await b.newPage({ viewport: { width: 930, height: 650 } })
    await p.goto(server.resolvedUrls.local[0])
    await p.waitForSelector('.painted')
    const result = await p.evaluate(async () => {
      const entries = [...document.querySelectorAll('.painted')]
      const source = getComputedStyle(entries[0]).backgroundImage.slice(5, -2)
      const img = new Image()
      img.src = source
      await img.decode()
      return [
        new Set(entries.map((el) => el.dataset.sprite)).size,
        entries.length,
        img.width,
        img.height,
        entries.every(
          (el, i) => el.offsetWidth === el.offsetHeight && el.offsetHeight === (i < 25 ? 100 : 32),
        ),
      ]
    })
    assert.deepEqual(result, [25, 50, 1254, 1254, true])
    await p.screenshot({ path: '/tmp/tide-island-icons.png' })
    console.log('PASS 25 transparent atlas icons at 100 and 32 pixels')
  } finally {
    await b?.close()
    await server.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

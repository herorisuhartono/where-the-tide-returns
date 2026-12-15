// Render the same UI functions without initializing a 3D renderer for each test size.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const server = await (
    await import('vite')
  ).createServer({
    configFile: false,
    server: { host: '127.0.0.1', port: 5314 },
    plugins: [
      {
        name: 'layout',
        transform(_, id) {
          if (!id.endsWith('/src/main.ts')) return
          return `import './style.css'; import {Sim} from './sim'; import {hud,updateHud,panel,describe} from './ui'
 const game=new Sim()
 const overlay=document.querySelector('#overlay')
 hud()
 window.showPanel=async name=>{
   document.querySelector('#hud').hidden=name!=='hud'
   overlay.hidden=name==='hud'
   if(name==='hud')updateHud(game,'','Click','60 fps')
   else overlay.innerHTML=panel(game,name,{volume:68,look:62,scale:0,showFPS:false},true,'')
   if(name==='pack')describe(game,'timber')
   const img=document.querySelector('img')
   if(img)await img.decode()
   await document.fonts.ready
 }
 `
        },
      },
    ],
  })
  let browser
  try {
    await server.listen()
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
      args: ['--disable-dev-shm-usage'],
    })
    const p = await browser.newPage()
    await p.goto(server.resolvedUrls.local[0])
    await p.waitForFunction(() => !!window.showPanel)
    const panels = [
      'start',
      'settings',
      'pack',
      'map',
      'pause',
      'help',
      'credits',
      'nia',
      'log',
      'rest',
      'radio',
      'fire',
      'new',
      'hud',
    ]
    for (const [width, height] of [
      [960, 540],
      [1024, 768],
      [1280, 720],
      [1366, 768],
      [1920, 1080],
    ]) {
      await p.setViewportSize({ width, height })
      const warnings = await p.evaluate(async (panels) => {
        let bad = []
        for (const name of panels) {
          await window.showPanel(name)
          const card = document.querySelector('.card')
          if (card && card.scrollWidth > card.clientWidth + 1)
            bad.push([name, 'horizontal overflow', card.scrollWidth - card.clientWidth])
          if (card && card.scrollHeight > card.clientHeight + 1)
            bad.push([name, 'vertical scroll', card.scrollHeight - card.clientHeight])
          for (const e of document.querySelectorAll(
            '.rim,.identity,.introKeys,.creditsLink,#hud:not([hidden]) :is(#goal,#quick,#vitals,.skyInfo,.radar,#inputHint)',
          )) {
            const r = e.getBoundingClientRect()
            if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight)
              bad.push([name, 'cut off', e.id || e.className])
          }
          if (name === 'hud' || name === 'start') {
            const boxes = [
              ...document.querySelectorAll(
                name === 'hud'
                  ? '#vitals,#goal,.skyInfo,.radar,#quick,#inputHint'
                  : '.identity,.introKeys,.creditsLink',
              ),
            ].map((e) => e.getBoundingClientRect())
            for (let i = 0; i < boxes.length; i++)
              for (const r of boxes.slice(i + 1)) {
                const q = boxes[i]
                if (r.left < q.right && r.right > q.left && r.bottom > q.top && r.top < q.bottom)
                  bad.push([name, 'overlap', i, r.x, r.y])
              }
          }
        }
        return bad
      }, panels)
      console.log(width, height, panels.length, 'views', warnings)
      assert.equal(warnings.filter((w) => w[1] !== 'vertical scroll').length, 0)
    }
  } finally {
    if (browser) await browser.close()
    await server.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: [
      '--no-sandbox',
      '--enable-unsafe-swiftshader',
      '--use-angle=swiftshader',
      '--disable-dev-shm-usage',
    ],
  })
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
    p.on('console', (m) => console.log(m.text().slice(0, 400)))
    p.on('pageerror', (e) => console.log(e.message))
    await p.goto(process.env.PAGE || 'http://127.0.0.1:5280')
    await p.waitForTimeout(2400)
    await p.screenshot({ path: '/tmp/tview.jpg', quality: 93 })
  } finally {
    await b.close()
  }
})()

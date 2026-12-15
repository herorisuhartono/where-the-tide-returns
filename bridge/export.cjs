// npm run unity:export rebuilds the offline mesh catalog and Unity Web template game module.
const { chromium } = require('playwright'),
  fs = require('node:fs'),
  assert = require('node:assert/strict')
const assets = 'unity/Assets/'
const plugin = {
  name: 'native-urp',
  enforce: 'pre',
  transform(src, id) {
    if (id.endsWith('/src/main.ts'))
      return src
        .replace(/if \(!canvas\.getContext[\s\S]*?\n\}/, '')
        .replaceAll('requestAnimationFrame(loop)', '')
        .replace(
          /open\('start'\)\s*$/,
          "open('start'); window.frameTide=()=>{loop(performance.now());return window.tidePose};view.draw(.016,0,true);if(import.meta.env.MODE==='bake')window.startPose=value=>{view.setThird(value);view.draw(.016,0,false);return [...window.tidePose]}",
        )
    if (id.endsWith('/src/scene.ts'))
      return (
        "import {transfer,stub} from '../bridge/urp.js';\n" +
        src
          .replace(/new T.WebGLRenderer\(\{[\s\S]*?\}\)/, 'stub')
          .replace('const updateBatches = visibleBatches(scene)', '')
          .replace('updateBatches(camera)', '')
          .replace('renderer.render(scene, camera)', 'transfer(scene,camera,g,t,flameLight)')
      )
  },
}
;(async () => {
  const { build, createServer } = await import('vite')
  const out = await build({
    configFile: false,
    plugins: [plugin],
    build: {
      write: false,
      assetsInlineLimit: 9999999,
      rollupOptions: { input: 'src/main.ts' },
      target: 'es2022',
    },
  })
  for (const f of out.output) {
    if (f.type === 'chunk') fs.writeFileSync(assets + 'StreamingAssets/tide.js', f.code)
    else if (f.fileName.endsWith('.css'))
      fs.writeFileSync(assets + 'StreamingAssets/tide.css', f.source)
    else throw Error(f.fileName)
  }
  const server = await createServer({
    mode: 'bake',
    configFile: false,
    plugins: [plugin],
    server: { host: '127.0.0.1', port: 5318 },
  })
  await server.listen()
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-webgl'],
  })
  try {
    const p = await browser.newPage()
    p.on('pageerror', (e) => console.error(e))
    await p.goto(server.resolvedUrls.local[0])
    await p.waitForFunction(() => window.bake)
    const { leaves, depth, ...meta } = await p.evaluate(() => bake())
    console.log(meta)
    const parts = []
    for (let i = 0; i < meta.bytes; i += 1024 * 1024)
      parts.push(
        Buffer.from(
          await p.evaluate((i) => {
            let result = ''
            for (let end = Math.min(i + 1024 * 1024, blobBytes.length); i < end; i += 16384)
              result += String.fromCharCode(...blobBytes.subarray(i, i + 16384))
            return btoa(result)
          }, i),
          'base64',
        ),
      )
    const poses = []
    for (const third of [false, true]) {
      const floats = new Float32Array(await p.evaluate((v) => startPose(v), third))
      assert.equal(floats.length, 24 + meta.objects * 11)
      assert.ok(floats.every(Number.isFinite))
      poses.push(Buffer.from(floats.buffer))
    }
    assert.notDeepEqual(...poses)
    const catalog = Buffer.concat([...parts, ...poses])
    assert.ok(catalog.length > 8_000_000 && catalog.length <= 16_000_000)
    fs.writeFileSync(assets + 'Resources/Atoll_0.bytes', catalog.subarray(0, 8_000_000))
    fs.writeFileSync(assets + 'Resources/Atoll_1.bytes', catalog.subarray(8_000_000))
    fs.rmSync(assets + 'Resources/Atoll.bytes', { force: true })
    fs.writeFileSync(assets + 'Resources/Leaves.bytes', Buffer.from(leaves, 'base64'))
    const bathymetry = Buffer.from(depth, 'base64')
    assert.equal(bathymetry.length, 512 * 512)
    fs.writeFileSync(assets + 'Resources/CoastDepth.bytes', bathymetry)
    for (const filename of fs.readdirSync('src/cast')) {
      if (/\.(jpg|png)$/.test(filename))
        fs.copyFileSync(
          'src/cast/' + filename,
          assets + 'Resources/Skin_' + filename.split('.')[0] + '.bytes',
        )
    }
    // Smoke-test the actual generated JS and camera data without a THREE context.
    await p.route('**/native.html', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: fs
          .readFileSync('index.html', 'utf8')
          .replace('/src/main.ts', '/unity/Assets/StreamingAssets/tide.js'),
      }),
    )
    await p.goto(server.resolvedUrls.local[0] + 'native.html')
    await p.locator('[data-action="begin"]').click()
    await p.waitForTimeout(110)
    const first = await p.evaluate(() => [...frameTide()])
    await p.keyboard.press('v')
    const third = await p.evaluate(() => [...frameTide()])
    assert.equal(first.length, 24 + meta.objects * 11)
    assert.equal(third.length, first.length)
    assert.ok(Math.abs(third[2] - first[2]) > 1)
    assert.ok(third.every(Number.isFinite))
    console.log('Native bridge passed', first.length, 'floats')
  } finally {
    await browser.close()
    await server.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

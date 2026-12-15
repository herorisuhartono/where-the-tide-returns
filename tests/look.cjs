const { chromium } = require('playwright')
;(async () => {
  require('fs').mkdirSync('/tmp/mh5', { recursive: true })
  const server = await (
    await import('vite')
  ).createServer({
    configFile: false,
    server: { host: '127.0.0.1', port: 5375 },
    plugins: [
      {
        name: 'studio',
        transform(_, id) {
          if (!id.endsWith('/src/main.ts')) return
          return `
import {survivor} from './survivor'
import * as T from 'three'
const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1.5,.01,25),r=new T.WebGLRenderer({antialias:true})
r.setSize(1200,800)
document.body.replaceChildren(r.domElement)
scene.background=new T.Color(0x38434b)
const light=new T.DirectionalLight(0xffebcf,2.35)
light.position.set(-2,2,3)
scene.add(new T.HemisphereLight(0xcde5ff,0xf6d7b5,1.9),light)
const pair=[survivor(true),survivor()]
pair.forEach((m,i)=>{scene.add(m.root);m.root.position.x=i?0.53:-.53})
window.motion=(j,mode)=>{
 const actor=survivor(!j)
 const frames=[]
 const end=mode==='Walk'?22:mode==='Idle'?90:48
 for(let i=-30;i<=end;i++){
  actor.animate(10+i/30,mode==='Walk'?(2*Math.PI*30/end-3.8)/2.15:0,mode==='Talk'?'talk':'idle')
  if(i>=0)frames.push(actor.root.children.find(m=>m.isSkinnedMesh).skeleton.bones.map(b=>[...b.position.toArray(),...b.quaternion.toArray()]))
 }
 if(mode!=='Talk'){
  const count=mode==='Walk'?4:16
  for(let i=1;i<=count;i++){
    const blend=.5-.5*Math.cos(Math.PI*i/count)
    const frame=frames[end-count+i]
    frame.forEach((a,j)=>{
     const goal=frames[0][j]
     for(let k=0;k<7;k++)a[k]+=blend*(goal[k]-a[k])
     const n=Math.hypot(...a.slice(3))
     for(let k=3;k<7;k++)a[k]/=n
    })
  }
 }
 return frames
}
window.snap=async(y,z,t,a)=>{
 for(const m of pair){
  m.root.rotation.y=a
  for(let i=0;i<12;i++)m.animate(t+i*.016,a===.9?2.5:0,a===-1?'sit':'idle')
  for(const c of m.root.children)if(c.material?.map)await c.material.map.image.decode()
 }
 cam.position.set(0,y,z)
 r.render(scene,cam)
}
`
        },
      },
    ],
  })
  await server.listen()
  const b = await chromium.launch({
    executablePath: '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--no-sandbox'],
  })
  try {
    const p = await b.newPage({ viewport: { width: 1200, height: 800 } })
    p.on('pageerror', (e) => console.log('ERROR', e.message.slice(0, 260)))
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 350))
    })
    await p.goto(server.resolvedUrls.local[0])
    await p.waitForFunction(() => window.snap, null, { timeout: 9000 })
    for (let j = 0; j < 2; j++) {
      const modes = {}
      for (const m of ['Idle', 'Walk', 'Talk'])
        modes[m] = await p.evaluate(([j, m]) => motion(j, m), [j, m])
      require('fs').writeFileSync(
        '/tmp/mh5/' + (j ? 'nia' : 'survivor') + '.motion',
        JSON.stringify(modes),
      )
    }
    for (const [file, ...params] of [
      ['full', 0.944, 3.48, 2, 0],
      ['close', 1.53, 1.79, 2, 0.16],
      ['back', 1.13, 2.96, 2, 3.14],
      ['walk', 0.935, 3.55, 2.7, 0.9],
      ['sit', 0.74, 3.4, 3.4, -1],
    ]) {
      await p.evaluate((args) => snap(...args), params)
      await p.screenshot({ path: '/tmp/mh5/' + file + '.jpg', quality: 95 })
    }
  } finally {
    await b.close()
    await server.close()
  }
})()

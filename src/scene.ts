import { visibleBatches } from './visible'
import { hands } from './hands'
import * as T from 'three'
import { sky } from './sky'
import { flora } from './flora'
import { ground } from './ground'
import { boat, shelter, plane, station as outpost, wreck } from './props'
import { detail } from './details'
import { survivor } from './survivor'
import { boar } from './actors'
import { Sim, targets, home, crash, shoal, station, spring } from './sim'
import { height, dist, Point, clamp } from './world'
export function sceneView(g: Sim, canvas: HTMLCanvasElement) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(68, 1, 0.035, 1200)
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  scene.add(camera)
  const hero = survivor(true),
    tool = new T.Group()
  scene.add(hero.root)
  hero.wrist.add(tool)
  tool.position.set(-0.044, -0.054, 0.079)
  tool.rotation.x = 0.85
  const showHands = hands(camera, tool)
  let third = false,
    boom = 4
  let orbit = 0,
    freeLook = false
  function turn(offset: number | null) {
    freeLook = offset !== null
    if (offset !== null) orbit = Math.atan2(Math.sin(orbit + offset), Math.cos(orbit + offset))
  }
  function setThird(value: boolean) {
    third = value
    boom = 4
    orbit = 0
    freeLook = false
  }
  const light = new T.SpotLight(0xfff0cd, 0, 35, 0.48, 0.58, 1.58)
  camera.add(light, light.target)
  light.target.position.set(0, -0.04, -1)
  light.position.set(0, 0.14, 0)
  const weather = sky(scene, camera),
    beach = ground(scene)
  const reserved = (x: number, z: number) => {
    const p = { x, z }
    return (
      dist(p, station) < 6 ||
      dist(p, home) < 2.3 ||
      dist(p, crash) < 9 ||
      dist(p, spring) < 3 ||
      dist(p, { x: 8, z: -87 }) < 1.5 ||
      targets.some((o) => dist(o, p) < 1.2)
    )
  }
  g.solids = flora(scene, reserved)
  const updateBatches = visibleBatches(scene)
  for (let i = -6; i <= 6; i++) g.solids.push({ x: 18 + i * 0.95, z: -94 + i * 0.32, r: 1.19 })
  for (let i = -3; i <= 3; i++) g.solids.push({ x: 127 + i, z: -195.1, r: 0.42 })
  for (let i = -1; i <= 2; i++)
    for (let j of [-3, 3]) g.solids.push({ x: 127 + j, z: -193 + i, r: 0.44 })
  function place(o: T.Object3D, p: Point, y = height(p.x, p.z), a = 0) {
    scene.add(o)
    o.position.set(p.x, y, p.z)
    o.rotation.y = a
    return o
  }
  place(plane(), crash, 0.56, -0.32)
  place(wreck(), shoal, 1.53)
  place(outpost(), station, 2.84)
  const partner = survivor(),
    beast = boar(),
    canoe = boat(),
    lean = shelter(false),
    hut = shelter(true),
    fire = detail('fire')
  scene.add(partner.root, beast.root, canoe, lean, hut, fire)
  const burning = new T.Group()
  fire.add(burning)
  const flameLight = new T.PointLight(0xff7d28, 0, 11, 1.7)
  scene.add(flameLight)
  const flames = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 44)
  for (let i = 0; i < 44; i++) flames.setColorAt(i, new T.Color(i % 3 ? 0xffb119 : 0xff5c0f))
  burning.add(flames)
  const dummy = new T.Object3D()
  const tex = document.createElement('canvas')
  tex.width = tex.height = 128
  const ctx = tex.getContext('2d')!
  const gr = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, '#fff')
  gr.addColorStop(0.3, '#ffffff80')
  gr.addColorStop(1, '#ffffff00')
  ctx.fillStyle = gr
  ctx.fillRect(0, 0, 128, 128)
  const soft = new T.CanvasTexture(tex)
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: soft,
      color: 0xff8331,
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  )
  glow.scale.setScalar(2.35)
  glow.position.y = 0.6
  burning.add(glow)
  const beacon = new T.Sprite(
    new T.SpriteMaterial({
      color: 0xff4a1b,
      map: soft,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  place(beacon, { x: 129.45, z: -194.72 }, 19.75)
  const birds = new T.Group()
  for (let i = 0; i < 7; i++) {
    const wings = new T.BufferGeometry()
    wings.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [
          -1, 0.14, 0.17, -0.46, 0.27, 0, 0, 0, 0, -0.46, 0.27, 0, 0, 0, 0, -0.46, 0.13, 0.21, 0, 0, 0,
          1, 0.14, 0.17, 0.46, 0.27, 0, 0.46, 0.27, 0, 0, 0, 0, 0.46, 0.13, 0.21,
        ],
        3,
      ),
    )
    const bird = new T.Mesh(wings, new T.MeshBasicMaterial({ color: 0x373737, side: T.DoubleSide }))
    birds.add(bird)
  }
  scene.add(birds)
  const items = targets.map((o) => {
    const model = detail(o.kind === 'salvage' ? 'crate' : o.kind === 'radio' ? 'case' : o.kind)
    const mark = new T.Sprite(
      new T.SpriteMaterial({
        color: 0xffe4a5,
        map: soft,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    mark.position.y = o.kind === 'spring' ? 1.15 : 0.61
    model.add(mark)
    place(model, o, o.kind === 'gauge' ? 0 : height(o.x, o.z), o.id.startsWith('loot') ? o.x : 0)
    return { o, model, mark }
  })
  let res = 0,
    lastW = 0,
    lastH = 0
  function resize(scale: number) {
    if (res === scale && lastW === innerWidth && lastH === innerHeight) return
    res = scale
    lastW = innerWidth
    lastH = innerHeight
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.shadowMap.enabled = scale > 0.62
    renderer.setPixelRatio(Math.min(1.35, devicePixelRatio, 1920 / innerWidth) * scale)
    renderer.setSize(innerWidth, innerHeight, false)
  }
  let bob = 0
  function draw(dt: number, time: number, intro: boolean) {
    const s = g.s,
      p = s.p,
      t = intro ? time : s.t,
      y = g.water

    beach(y, g.storm)
    const flash = 0.5 + 0.5 * Math.sin(t * 4)
    beacon.scale.setScalar(1.2 + 2.3 * flash * flash)
    beacon.visible = g.day < 0.55 || g.storm > 0.4
    birds.visible = g.storm < 0.35 && g.day > 0.3
    birds.children.forEach((m, i) => {
      const a = t * 0.097 + i * 0.134 + 1.6
      m.position.set(
        14 + Math.sin(a) * 43,
        13 + Math.sin(i * 12 + t * 0.6) * 1.84 + i * 0.38,
        -133 + Math.cos(a) * 34 - i * 2,
      )
      m.rotation.set(0, a - 0.76, 0.18 * Math.sin(a + i))
      m.scale.y = 0.44 + 1.26 * Math.sin(t * 3.4 + i)
    })
    const foot = Math.max(height(p.x, p.z), y - 0.32)
    bob += g.walking ? dt * 9 : 0
    camera.position.set(
      p.x,
      s.aboard
        ? y + 1.8 + 0.045 * Math.sin(t * 2)
        : foot + 1.64 + 0.014 * Math.sin(time * 1.7) + (g.walking ? 0.044 * Math.sin(bob) : 0),
      p.z,
    )
    if (s.aboard) {
      camera.position.x -= Math.sin(s.heading) * 1.48
      camera.position.z += Math.cos(s.heading) * 1.48
    }
    camera.rotation.set(s.pitch, -s.yaw, s.aboard ? Math.sin(t * 1.65) * 0.011 : 0, 'YXZ')
    hero.root.visible = false
    if (!freeLook) orbit *= Math.exp(-dt * 10)
    if (third && !intro) {
      const yaw = s.yaw + orbit
      const boat = s.aboard,
        facing = boat ? s.heading : s.yaw
      const back = boat ? 1.36 : 0,
        px = p.x - back * Math.sin(facing),
        pz = p.z + back * Math.cos(facing)
      const pitch = clamp(s.pitch - 0.115, -1.36, 0.76),
        length = boat ? 4.1 : 2.95
      const sin = Math.sin(yaw),
        cos = Math.cos(yaw)
      const pivot = boat ? y + 1.47 : foot + 1.48
      const dx = -sin * Math.cos(pitch) + 0.195 * cos,
        dz = cos * Math.cos(pitch) + 0.195 * sin
      // Pull the arm in immediately; ease it back out only after the obstruction clears.
      let safe = 0
      for (let i = 1; i <= 18; i++) {
        const d = (length * i) / 18,
          q = { x: px + d * dx, z: pz + d * dz }
        const ground = height(q.x, q.z),
          eye = pivot - d * Math.sin(pitch)
        if (
          eye < Math.max(y, ground) + 0.23 ||
          (!g.clear(q, 0.22) && eye < ground + 5) ||
          (s.shelter && dist(q, s.shelter) < 1.76 && eye < ground + 2.8)
        )
          break
        safe = d
      }
      boom = Math.min(safe, boom + dt * 5)
      if (boom > 0.85) {
        camera.position.set(px + dx * boom, pivot - Math.sin(pitch) * boom, pz + dz * boom)
        camera.rotation.set(pitch, -yaw, 0, 'YXZ')
        hero.root.visible = true
        hero.root.position.set(px, boat ? y + 0.005 : foot, pz)
        hero.root.rotation.y = Math.PI - facing
        hero.animate(
          t,
          boat ? 0 : g.walking ? 2.45 : 0,
          boat ? 'sit' : 'idle',
          boat ? 0 : g.attack,
          !boat && !!s.inv.tool,
        )
        tool.visible = !!s.inv.tool && !boat
      }
    }
    if (intro) {
      camera.position.set(2.15, 4.87, -80.22)
      camera.rotation.set(
        -0.079 + 0.009 * Math.sin(time * 0.45),
        -0.38 - 0.018 * Math.sin(time * 0.21),
        0,
        'YXZ',
      )
    }
    weather(t, y, g.day, g.storm, dt)
    light.position.set(hero.root.visible ? -0.195 * boom : 0, 0.14, hero.root.visible ? -boom : 0)
    light.target.position.copy(light.position)
    light.target.position.z -= 4
    light.target.position.y -= 0.48
    light.intensity = s.light ? 44 : 0
    for (const { o, model, mark } of items) {
      const range = dist(o, p)
      model.visible = g.active(o) && range < (o.kind === 'gauge' ? 95 : 38)
      if (!model.visible) continue
      mark.visible = !intro && range < 18
      mark.scale.setScalar((0.18 + 0.06 * Math.cos(t * 3.6 + o.x)) * (1 + range * 0.066))
    }
    const n = s.nia
    partner.root.visible = (!s.aboard || s.met) && dist(p, n) < 100
    if (partner.root.visible) {
      partner.root.position.set(n.x, s.aboard ? y + 0.39 : Math.max(height(n.x, n.z), y - 0.4), n.z)
      if (s.aboard)
        partner.root.position.set(
          p.x + 1.36 * Math.sin(s.heading) - 0.31 * Math.cos(s.heading),
          y + 0.005,
          p.z - 1.36 * Math.cos(s.heading) - 0.31 * Math.sin(s.heading),
        )
      partner.root.rotation.y = s.aboard ? Math.PI - s.heading - 0.24 : s.niaYaw
      partner.animate(
        t,
        g.niaSpeed,
        s.aboard ? 'sit' : g.speakTime > 0 ? 'talk' : s.job === 'gather' ? 'work' : 'idle',
      )
    }
    const a = s.animal
    beast.root.visible = s.animalHP >= 0 && dist(p, a) < 75
    if (beast.root.visible) {
      beast.root.position.set(a.x, height(a.x, a.z), a.z)
      beast.root.rotation.y = s.animalYaw
      beast.animate(t, g.animalSpeed, !s.animalHP ? 'dead' : s.angry ? 'warn' : 'idle')
    }
    for (const o of [lean, hut]) {
      o.visible = !!s.shelter && (o === hut) === s.upgraded
      if (o.visible && s.shelter)
        o.position.set(s.shelter.x, height(s.shelter.x, s.shelter.z), s.shelter.z)
    }
    canoe.visible = !!s.boat
    if (s.boat) {
      canoe.position.set(s.boat.x, y + 0.04 * Math.cos(t * 2), s.boat.z)
      canoe.rotation.set(0.023 * Math.cos(t * 2), -s.heading, 0.031 * Math.sin(t * 1.6), 'YXZ')
    }
    fire.visible = !!s.fire
    burning.visible = !!s.fire && s.fuel > 0
    flameLight.intensity = 0
    if (s.fire) {
      fire.position.set(s.fire.x, height(s.fire.x, s.fire.z), s.fire.z)
      if (burning.visible) {
        flameLight.position.copy(fire.position)
        flameLight.position.y += 0.79
        flameLight.intensity = 13 + 2 * Math.cos(13 * t) + Math.sin(24 * t)
        for (let i = 0; i < 44; i++) {
          const u = (t * (1.23 + (i % 8) * 0.11) + i * 0.71) % 1,
            sz = Math.sin(u * Math.PI),
            spark = i >= 19
          dummy.position.set(
            0.22 * Math.sin(i * 2.1) + u * u * 0.16,
            0.26 + u * (spark ? 1.64 : 0.43),
            0.25 * Math.cos(i * 0.72),
          )
          dummy.scale.setScalar(spark ? 0.012 : 0.109)
          dummy.scale.y *= 2.8
          dummy.scale.multiplyScalar(sz)
          dummy.rotation.z = 0.29 * Math.sin(i + 10 * t)
          dummy.updateMatrix()
          flames.setMatrixAt(i, dummy.matrix)
        }
        flames.instanceMatrix.needsUpdate = true
      }
    }
    showHands(time, g.walking, g.attack, !intro && !hero.root.visible && !s.aboard && !!s.inv.tool)
    updateBatches(camera)
    renderer.render(scene, camera)
  }
  return { draw, resize, camera, renderer, turn, setThird, isThird: () => hero.root.visible }
}

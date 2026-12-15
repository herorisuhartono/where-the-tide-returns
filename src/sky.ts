import * as T from 'three'
import { height } from './world'

// A single small, seamless texture drives the sky, wind chop and shore foam.
// R is billow density, GB are slopes, A is a sparse star field.
function swellMap() {
  const size = 256,
    n = size * size
  const pixels = new Uint8Array(n * 4),
    val = new Float32Array(n)
  let seed = 131
  function next() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let d = 8, a = 0.432; d <= 256; d *= 2, a *= 0.59) {
    const grid = Float32Array.from({ length: d * d }, next)
    for (let y = 0; y < size; y++) {
      const q = (y * d) / size,
        j = Math.floor(q),
        row = d * j,
        row2 = d * ((j + 1) % d)
      let fy = q - j
      fy = fy * fy * (3 - 2 * fy)
      for (let x = 0; x < size; x++) {
        const p = (x * d) / size,
          i = Math.floor(p),
          b = (i + 1) % d
        let fx = p - i
        fx = fx * fx * (3 - 2 * fx)
        val[y * size + x] +=
          a *
          ((1 - fy) * ((1 - fx) * grid[row + i] + fx * grid[row + b]) +
            fy * ((1 - fx) * grid[row2 + i] + fx * grid[row2 + b]))
      }
    }
  }
  for (let k = 0; k < n; k++) {
    const x = k % size,
      y = k - x
    const dx = val[y + ((x + 1) % size)] - val[y + ((x + size - 1) % size)]
    const dy = val[(k + size) % n] - val[(k + n - size) % n]
    pixels[4 * k] = Math.min(255, val[k] * 255)
    pixels[4 * k + 1] = 128 + 126 * Math.tanh(dx * 8)
    pixels[4 * k + 2] = 128 + 126 * Math.tanh(dy * 8)
    pixels[4 * k + 3] = next() > 0.9985 ? 145 + next() * 110 : 0
  }
  const map = new T.DataTexture(pixels, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

export function coastDepth() {
  const n = 512,
    data = new Uint8Array(n * n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const y = height(((i + 0.5) / n - 0.5) * 416, ((j + 0.5) / n - 0.5) * 416 - 64)
      data[i + j * n] = Math.min(255, Math.max(0, Math.round(20 * (10 + y))))
    }
  return data
}

function coastMap() {
  const map = new T.DataTexture(coastDepth(), 512, 512, T.RedFormat)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// Sky and sea palettes are authored in display space and drawn straight to the sRGB canvas.
const shared = /*glsl*/ `
uniform sampler2D field;
uniform float day, wet, t, flash;
uniform vec3 sunDir, haze;
varying vec3 P;
float cloud(vec2 p){return texture2D(field,p).r;}
float sat(float a){return clamp(a,0.,1.);}
float ridgeLine(vec2 edge){
  return max(0.,(cloud(.47*edge)-.405)*.32 + (cloud(1.8*edge)-.50)*.048);
}
`

const atmosphere =
  shared +
  /*glsl*/ `
void main(){
  vec3 ray=normalize(P-cameraPosition);
  float h=max(.0,ray.y);
  float alt=sqrt(h);
  vec3 clearTop=mix(vec3(.037,.028,.149),vec3(.104,.273,.532),day);
  vec3 azur=mix(vec3(.128,.16,.404),vec3(.312,.678,.855),day);
  vec3 upper=mix(clearTop,vec3(.122,.133,.285)+day*vec3(.015,.078,.122),wet);
  vec3 col=mix(haze,mix(azur,upper,smoothstep(.23,.95,alt)),smoothstep(.0,.58,alt));
  col=mix(col,mix(haze,upper,smoothstep(.0,.75,alt)),wet);

  // Broken cloud decks. The cap near the horizon lets mist hide perspective aliasing.
  vec2 q=ray.xz*(.140/(h+.089))+vec2(-.00094,.00037)*t;
  vec2 drift=vec2(-.00043,.00052)*t;
  float d=cloud(q);
  float mid=cloud(2.72*q+drift+d*.079);
  float fine=cloud(8.38*q+d*.092+mid*.035);
  float shape=.63*d+.264*mid+.106*fine;
  float gate=.547-.196*wet;
  float cover=smoothstep(gate-.056,gate+.047,shape)*smoothstep(.015,.105,h);
  float depth=smoothstep(gate-.023,gate+.175,shape);
  float star=texture2D(field,ray.xz/(h+1.)*2.64).a;
  col+=star*(1.-day)*(1.-wet)*smoothstep(.026,.25,h)*1.6;
  vec3 bright=mix(vec3(.232,.255,.482),vec3(1.,.955,.931),day);
  vec3 grey=mix(vec3(.078,.08,.232),vec3(.474,.575,.692),day);
  vec3 bank=mix(bright,grey,depth)*(.90+.19*fine);
  bank=mix(bank,mix(vec3(.25,.37,.535),vec3(.09,.113,.268),depth)*(.58+.51*day)+(.07*mid),wet);
  vec3 glow=mix(vec3(.28,.65,.92),vec3(1.,.36,.175),day);
  float radius=length(ray-sunDir);
  float transmission=(1.-wet)*(1.-wet);
  float fringe=exp(-radius*2.95)*transmission;
  col+=glow*fringe*(1.-.54*h)*mix(.4,.53,day);
  bank+=glow*fringe*(.79-.64*depth);
  col=mix(col,bank,cover);
  float light=transmission*(1.-.84*cover);
  col+=light*(vec3(1.,.635,.392)*exp(-radius*32.)+.27*glow*exp(-radius*9.));
  // Compress only the brightest clouds, so the solar limb reads through the haze.
  vec3 excess=max(vec3(0.),col-.78);
  col=min(vec3(.78),col)+excess/(1.+3.9*excess);
  col+=transmission*day*exp(-radius*7.4)*vec3(.375,.19,.08);
  float disk=1.-smoothstep(.025,.0275,radius);
  col=mix(col,vec3(1.,.995,.919),disk*transmission*(1.-.69*cover*depth));
  col+=flash*vec3(.48,.55,.73)*(1.-depth*.57);
  // Distant mountains silhouetted through the sea mist.
  vec2 edge=normalize(ray.xz+vec2(.00001));
  float ridge=ridgeLine(edge);
  float rel=ray.y + cameraPosition.y*.0013;
  float silhouette=smoothstep(-.0016,.0016,ridge-rel)*smoothstep(.002,.025,ridge);
  float slope=cloud(edge*3.2+h*.3);
  float mist=smoothstep(-.009,.062,rel);
  col=mix(haze,col,smoothstep(-.019,.021,ray.y));
  vec3 tint=haze*vec3(.276,.458,.67)+.08*slope*day;
  col=mix(col,mix(haze,tint,.594+mist*.32),silhouette*(1.-.84*wet));
  col+=fringe*glow*mix(.19,.49,silhouette)*day*(1.-smoothstep(.07,.16,h));

  gl_FragColor=vec4(col,1.);
}
`
const sea =
  shared +
  /*glsl*/ `
uniform sampler2D bathy;

void main(){
  vec3 eye=cameraPosition-P;
  float dist=length(eye);
  vec3 V=eye/dist;
  vec2 p=P.xz;
  vec2 uv=(p+vec2(0.,64.))/416.+.5;
  float land=texture2D(bathy,uv).r*12.75-10.;
  float dep=max(0.,P.y-land);
  vec2 s=vec2(.037,-.027)*t;
  vec3 base=texture2D(field,p*vec2(.028,.051)+s*.106).rgb;
  vec3 flow=texture2D(field,vec2(.091*p.x+.061*p.y,-.095*p.x+.19*p.y)-s*.46+base.r*.024).rgb;
  vec2 ripple=texture2D(field,p*vec2(.27,.51)+s+base.r*.051).gb;
  float rough=1.94+1.31*wet;
  vec2 slope=((base.gb-.5)*.153+(flow.gb-.5)*.097+(ripple-.5)*.064)*rough;
  vec3 N=normalize(vec3(slope.x,1.,slope.y));
  vec3 R=reflect(-V,N);
  float fres=pow(1.-sat(dot(V,N)),4.);
  float chop=base.r-.5;
  vec3 shallows=mix(vec3(.481,.776,.655),vec3(.067,.572,.539),smoothstep(.07,1.8,dep+chop));
  vec3 water=mix(shallows,vec3(.054,.284,.461),smoothstep(.76,9.,dep+chop*4.));
  water*=.87+chop*.25+.12*flow.r+.16*cloud(p*.0117+s*.047);
  float caustic=1.-abs(sin((p.x+p.y*.63)*3.1+ripple.x*4.4+t*.92)*sin((p.y-p.x*.38)*3.7+ripple.y*3.0-t*.77));
  water+=vec3(.109,.164,.111)*pow(caustic,10.)*smoothstep(.13,.44,dep)*(1.-smoothstep(.55,2.2,dep))*day*(1.-wet)*.82;
  water=mix(water,mix(water,vec3(.19,.33,.521),.52)*vec3(.83,.726,.804),wet);
  water*=mix(vec3(.21,.238,.443),vec3(1.),day);
  vec3 tint=mix(vec3(.294,.436,.755),vec3(.99,.594,.426),day);
  float gleam=max(0.,dot(R,sunDir));
  vec3 reflected=mix(haze,mix(vec3(.035,.111,.287),vec3(.153,.586,.869),day),sat(R.y*2.33));
  reflected+=tint*pow(gleam,14.)*(1.-wet)*.63;
  vec3 col=mix(water,reflected,.077+fres*.539);
  float spec=pow(gleam,80.)*.40+pow(gleam,920.)*1.54;
  col+=spec*tint*(1.-wet)*(.48+.95*day);

  // Moving breakers follow bathymetric contours rather than fixed UV stripes.
  float depth=dep+chop*.415+.094*(flow.r-.5);
  float rush=.09+.14*sin(t*1.78+base.r*5.);
  float lip=1.-smoothstep(.048,.302,depth-rush);
  float rolls=.5+.5*cos(depth*11.+t*2.34+chop*2.);
  float noise=flow.r*.7+.63*ripple.r;
  float surf=lip*smoothstep(.26,.87,noise)+smoothstep(.72,1.06,rolls)*smoothstep(.48,.973,noise)*(1.-smoothstep(.14,1.38,dep));
  float fleck=smoothstep(.81,.98,noise)*smoothstep(.5,.70,base.r);
  vec3 pearl=mix(vec3(.23,.359,.46),vec3(.99,.994,.921),day)*(.99-.275*wet);
  col=mix(col,pearl,sat(.76*surf+fleck*(.56+1.35*wet)));
  float mist=1.-exp(-dist*dist*mix(.000009,.00021,wet));
  // A softened reflection joins distant rock to the water at the horizon.
  vec2 edge=normalize(-V.xz+vec2(.00001)+slope*.13);
  float mount=smoothstep(125.,520.,dist)*smoothstep(.0,.035,ridgeLine(edge));
  vec3 limit=mix(haze,haze*vec3(.627,.744,.875),mount*(1.-wet));
  col=mix(col,limit,mist);
  gl_FragColor=vec4(col+flash*vec3(.19,.25,.34),1.);
}
`
const oceanVertex = /*glsl*/ `
uniform float t, wet;
varying vec3 P;
void main(){
  P=(modelMatrix*vec4(position,1.)).xyz;
  float waves=.043*sin(dot(P.xz,vec2(.71,1.31))+1.72*t)
             +.024*sin(dot(P.xz,vec2(-2.85,.75))+2.33*t)
             +.013*sin(dot(P.xz,vec2(.21,3.51))-.91*t);
  P.y+=waves*(1.+1.4*wet);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}
`

export function sky(scene: T.Scene, camera: T.PerspectiveCamera) {
  const sun = new T.DirectionalLight(0xffe4b7, 2.24)
  sun.castShadow = true
  sun.shadow.mapSize.set(768, 768)
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.3, far: 56 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.012
  sun.shadow.bias = -0.00025
  scene.add(sun.target)
  const fill = new T.HemisphereLight(0xe4f7ff, 0xe5c79e, 1.74)
  const fog = new T.FogExp2(0xf6d7a5, 0.003)
  scene.fog = fog
  const sharedUniforms = {
    field: { value: swellMap() },
    bathy: { value: coastMap() },
    t: { value: 0 },
    wet: { value: 0 },
    day: { value: 1 },
    flash: { value: 0 },
    haze: { value: new T.Vector3() },
    sunDir: { value: new T.Vector3() },
  }
  const dome = new T.Mesh(
    new T.SphereGeometry(845, 32, 20),
    new T.ShaderMaterial({
      uniforms: sharedUniforms,
      side: T.BackSide,
      depthWrite: false,
      fragmentShader: atmosphere,
      vertexShader: `
      varying vec3 P;
      void main(){
        P=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=gl_Position.w;
      }`,
    }),
  )
  dome.renderOrder = 200
  dome.frustumCulled = false

  // A denser central grid keeps the wet sand line lively and a sparse skirt reaches the horizon.
  const grid = new T.PlaneGeometry(450, 450, 112, 112)
  grid.rotateX(-Math.PI / 2)
  const pos = grid.attributes.position
  function extend(x: number) {
    return x + Math.sign(x) * Math.max(0, Math.abs(x) - 160) ** 2 * 0.197
  }
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, extend(pos.getX(i)), 0, extend(pos.getZ(i)) - 64)
  const ocean = new T.Mesh(
    grid,
    new T.ShaderMaterial({
      uniforms: sharedUniforms,
      vertexShader: oceanVertex,
      fragmentShader: sea,
      side: T.DoubleSide,
    }),
  )
  ocean.frustumCulled = false
  ocean.renderOrder = 90

  const streaks = new Float32Array(3260 * 6)
  for (let i = 0; i < streaks.length; i += 6) {
    const x = (Math.random() - 0.5) * 24,
      y = Math.random() * 20,
      z = (Math.random() - 0.5) * 24
    streaks.set([x, y, z, x + 0.106, y - 0.35, z + 0.04], i)
  }
  const rainGeo = new T.BufferGeometry()
  rainGeo.setAttribute('position', new T.BufferAttribute(streaks, 3))
  const rain = new T.LineSegments(
    rainGeo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: sharedUniforms,
      vertexShader: `
    uniform float t,wet;
    varying float alpha;
    void main(){
      float head=mod(float(gl_VertexID),2.);
      vec3 origin=position-head*vec3(.106,-.35,.04);
      vec3 p=origin+vec3(t*4.83,-t*16.,t*1.83)-cameraPosition;
      p=mod(p+vec3(12.,10.,12.),vec3(24.,20.,24.))-vec3(12.,10.,12.);
      alpha=wet*(1.-smoothstep(7.,11.,length(p)))*smoothstep(.55,2.,length(p))*.47;
      p+=head*vec3(.106,-.35,.04);
      gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);
    }`,
      fragmentShader: `varying float alpha;void main(){gl_FragColor=vec4(.784,.87,1.,alpha);}`,
    }),
  )
  rain.frustumCulled = false
  scene.add(dome, ocean, sun, fill, rain)
  const dayHaze = new T.Color(0xcfe1dc),
    nightHaze = new T.Color(0x473e86)
  const cloudHaze = new T.Color(0x7d8d95),
    nightCloud = new T.Color(0x2d3155)
  const warm = new T.Color(0xffe6c5),
    blue = new T.Color(0x889fff)
  const ground = new T.Color(0xe4c294),
    darkGround = new T.Color(0x615486)
  const skyLight = new T.Color(0xd4e7fb),
    nightLight = new T.Color(0x6aa8e5)
  const tint = new T.Color()
  return function (time: number, water: number, daylight: number, storm: number, _dt: number) {
    const u = sharedUniforms
    u.t.value = time
    u.day.value = daylight
    u.wet.value = storm
    // Day slides into twilight before moonlight takes over.
    const dusk = 4 * daylight * (1 - daylight)
    u.sunDir.value.set(0.735, 0.214 + 0.098 * (1 - daylight) - 0.183 * dusk, -0.82).normalize()
    // Sheet lightning anticipates the two thunder cues at 180s and 224s.
    const flash =
      0.34 * Math.max(0, 1 - Math.abs(time - 178.4) * 3.8) +
      storm *
        (0.8 * Math.max(0, 1 - Math.abs(time - 222.65) * 7.2) +
          0.38 * Math.max(0, 1 - Math.abs(time - 223.04) * 5.4))
    u.flash.value = flash
    dome.position.copy(camera.position)
    ocean.position.y = water
    rain.visible = storm > 0.055
    fog.density = 0.003 + 0.011 * storm
    tint.lerpColors(nightCloud, cloudHaze, daylight)
    fog.color.lerpColors(nightHaze, dayHaze, daylight).lerp(tint, storm)
    fog.color.g *= 1 - 0.47 * dusk * (1 - storm)
    fog.color.b *= 1 - 0.33 * dusk * (1 - storm)
    tint.copy(fog.color).convertLinearToSRGB()
    u.haze.value.set(tint.r, tint.g, tint.b)
    fill.intensity = (0.89 + 0.55 * daylight) * (1 - 0.2 * storm) + flash * 1.48
    fill.color.lerpColors(nightLight, skyLight, daylight).lerp(nightLight, 0.37 * storm)
    fill.groundColor.lerpColors(darkGround, ground, daylight).lerp(darkGround, 0.71 * storm)
    sun.target.position.copy(camera.position)
    sun.position.set(14.2, 11, -16.4).add(sun.target.position)
    sun.color.lerpColors(blue, warm, daylight).lerp(skyLight, storm)
    sun.intensity = (0.54 + daylight * 2.06) * (1 - 0.86 * storm) + flash * 1.3
  }
}

/**
 * Garis ("line") draws everything on the site with one set of flowing lines.
 * Each pixel asks two questions: which line am I near, and how thick is that
 * line here? A portrait, a photograph and the Senyum smile only differ in how
 * thick they make the lines, so any of them can flow into any other.
 */
import { SMILE } from '~/brand/paths'
import type { Portrait } from '~/lib/media'

const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'
const FRAG = `#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform vec2 uRes, uCorner, uFocus, uAt; // uCorner: where this drawing sits on the sheet
uniform float uT, uZoom, uPitch, uM, uFillA, uFillB, uFoot, uFootAt, uEdge, uLoose, uStir, uRelief, uFade, uClear;
uniform vec4 uRectA, uRectB;           // centre x, centre y, width, height
uniform float uKindA, uKindB;          // 0 nothing, 1 face, 2 picture, 3 smile
uniform vec3 uPaper, uInk, uFaint;
uniform vec3 uGaze;                    // the smile's eyes: how far they look aside, and how open they are
uniform vec4 uPtr[4];                  // x, y, push x, push y
uniform sampler2D uFaceA, uFaceB, uReliefA, uReliefB, uPicA, uPicB, uMark;

vec2 swirl(vec2 q){
  q += .62*vec2(sin(q.y*1.31+uT*.21), sin(q.x*1.13-uT*.17+2.));
  q += .48*vec2(sin(q.y*1.93-uT*.13+1.7), sin(q.x*1.71+uT*.12+.4));
  return q;
}
void look(float kind, sampler2D pic, sampler2D face, sampler2D relief, vec4 rect, vec2 p, out float tone, out float high, out float mask, out vec3 col){
  vec2 uv = (p-rect.xy)/rect.zw+.5;
  tone = 1.; high = 0.; mask = 0.; col = uInk;
  if(kind < .5) return;
  if(kind < 1.5){
    float side = mix(1., smoothstep(0.,.17,uv.x)*smoothstep(1.,.83,uv.x), uEdge);
    float top = smoothstep(-.01,.02,uv.y)*mix(1., smoothstep(1.07,1.01,uv.y), uEdge);
    vec2 c = clamp(uv, vec2(.004), vec2(.996));
    vec2 g = texture2D(relief, c).rg;
    mask = smoothstep(.12,.8,g.y)*side*top;
    high = g.x*side*top;
    tone = mix(1., texture2D(face, c, -.5).r, side*top);
  } else if(kind < 2.5){
    vec2 c = clamp(uv,0.,1.);
    float l = dot(texture2D(pic, c, 3.).rgb, vec3(.3,.59,.11));
    col = texture2D(pic, c).rgb; mask = 1.;
    tone = pow(l,.8)*.92; high = dot(texture2D(pic, c, 6.).rgb, vec3(.2));
  } else {
    vec2 c = clamp(uv,0.,1.);
    // Everything above the mouth belongs to the eyes. Their middle is at .2414.
    if(c.y < .42) c = clamp(vec2(c.x-uGaze.x, .2414+clamp((c.y-uGaze.y-.2414)/uGaze.z, -.17, .17)), 0., 1.);
    vec2 g = texture2D(uMark, c).rg*step(abs(uv.x-.5),.5)*step(abs(uv.y-.5),.5);
    tone = 1.-g.x; high = g.y; mask = smoothstep(.0,.5,g.y);
  }
}
void main(){
  vec2 P = vec2(gl_FragCoord.x-uCorner.x, uRes.y-gl_FragCoord.y+uCorner.y);
  vec2 p = (P-uAt)/uZoom+uFocus;
  float stirred = 0.;
  for(int i=0;i<4;i++){
    vec2 d = p-uPtr[i].xy; float g = exp(-dot(d,d)/(uStir*uStir));
    p -= uPtr[i].zw*g; stirred += g*length(uPtr[i].zw);
  }
  vec2 s = swirl(p/(uPitch*34.));
  float f = sin(s.x)*sin(s.y*1.15+.6);
  vec2 drift = vec2(cos(s.y*1.4), sin(s.x*1.2))*uPitch*15.;
  float wave = P.x/uRes.x*.62+P.y/uRes.y*.2+f*.14+.1;
  float m = smoothstep(0.,1., clamp(uM*1.9-wave*.95, 0., 1.))*step(uFade,0.);
  float loose = max(uLoose, 0.);
  float ta,ha,ma,tb,hb,mb; vec3 ca,cb;
  look(uKindA, uPicA, uFaceA, uReliefA, uRectA, p+drift*(m+loose), ta,ha,ma,ca);
  look(uKindB, uPicB, uFaceB, uReliefB, uRectB, p+drift*(1.-m), tb,hb,mb,cb);
  float tone = mix(ta,tb,m), high = mix(ha,hb,m), mask = mix(ma,mb,m)*(1.-loose*.85);
  tone = mix(tone, 1., loose*.8);
  float fill = mix(uFillA,uFillB,m)*mask;
  float ripple = .5*sin(p.x/(uPitch*17.)+uT*.35+f)+.25*sin(p.x/(uPitch*7.)-uT*.27);
  float phi = p.y/uPitch + mix(f*13., -high*uRelief+ripple, mask);
  float bare = .13+.13*(f*.5+.5);
  float w = mix(bare, mix(.95,.05, pow(clamp((tone-.05)/.88,0.,1.),.82)), mask);
  float foot = uFoot*smoothstep(uFootAt,uFootAt+.47,P.y/uRes.y);
  w = max(w, foot*1.25);
  w = mix(w, 1.5, smoothstep(0.,1.,fill));
  float fw = fwidth(phi);
  float d = abs(fract(phi)-.5)*2., aa = clamp(fw*1.5,.001,1.);
  float line = smoothstep(w+aa, w-aa, d);
  line = mix(line, clamp(w,0.,1.), smoothstep(.45,1.1,fw));
  // Where the lines lie almost flat they would tear into blobs, so let the tone itself take over there.
  // Never on the smile: the loose ripples around it are the point.
  float notSmile = mix(step(uKindA,2.5), step(uKindB,2.5), m);
  line = mix(line, smoothstep(.3,.7,w), smoothstep(.36,.14,fw*uPitch*uZoom)*mask*notSmile);
  vec3 pic = mix(ca, cb, m);
  vec3 ink = mix(mix(uFaint,uInk,clamp(stirred/(uPitch*9.),0.,.55)), pic, smoothstep(.05,.6,mask));
  ink = mix(ink, uInk*.6, foot*.86);
  vec3 col = mix(uPaper, ink, line);
  if(uFade > 0.){
    vec3 over = texture2D(uPicB, clamp((P/uZoom-uRectB.xy)/uRectB.zw+.5,0.,1.)).rgb;
    col = mix(col, mix(over, uInk*.6, foot*.86), uFade);
  }
  if(uClear > 0.){
    // The photo itself, never pushed or bent. The lines go on around the person and stop at their outline.
    vec2 at = (P-uAt)/uZoom+uFocus;
    float light, height, person; vec3 none;
    look(uKindA, uPicA, uFaceA, uReliefA, uRectA, at, light, height, person, none);
    col = mix(col, mix(uInk, uPaper, light), uClear*step(uKindA,1.5)*max(person, 1.-light));
  }
  gl_FragColor = vec4(col, 1.);
}`

export type Rect = [centreX: number, centreY: number, width: number, height: number]
export type Colour = [number, number, number]
export type Size = 512 | 1024 | 2048

/** One thing the lines can form. Give at most one of face, picture and smile. */
export interface Shape {
  face?: Portrait
  /** Addresses of the same picture, best first. */
  picture?: readonly string[]
  /** How many pixels wide and high the picture is kept. A small frame needs only a small copy. */
  size?: Size
  smile?: boolean
  rect?: Rect
  /** 0 draws the picture in lines, 1 closes the lines into the picture itself. */
  fill?: number
}

export interface Drawing {
  /** Distance between lines, in CSS pixels. */
  pitch: number
  a: Shape
  b?: Shape
  /** How far a has flowed into b, 0 to 1. */
  mix?: number
  /** Instead of flowing: how far b's picture has come in over a, 0 to 1. It fades in evenly and no line moves. */
  fade?: number
  /** How far a's face has cleared up into its own photo, 0 to 1. The lines stay around it. */
  clear?: number
  /** 1 lets the lines go slack, 0 pulls them into shape. */
  loose?: number
  zoom?: number
  focus?: [number, number]
  at?: [number, number]
  /** Darkens the bottom, starting at footAt, so text on it stays readable. */
  foot?: number
  footAt?: number
  edge?: number
  relief?: number
  pointer?: number[][]
  /** The eyes of the smile: how far they look right and down, as a part of its size, and how open they are. */
  gaze?: [number, number, number]
  stir?: number
  paper?: Colour
  faint?: Colour
}

export type State = 'loading' | 'ready' | 'failed'
/** Something that was fetched, and its textures once it is on the graphics card. */
interface Loaded {
  state: State
  textures: WebGLTexture[]
  used: number
  /** Brings it again, after the device took the graphics card away for a while. */
  load: () => Promise<WebGLTexture[]>
}

/** How many stay on the graphics card. Whatever is on screen stays in any case. */
const KEEP = { pictures: 44, faces: 110 }

export const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as Colour
export const mixColour = (a: string, b: string, m: number) => {
  const to = hex(b)
  return hex(a).map((v, i) => v + (to[i]! - v) * m) as Colour
}
const PAPER = hex('#f4f4f1')
const INK = hex('#141412')
const FAINT = hex('#d2d2cd')

let gl: WebGLRenderingContext
let canvas: HTMLCanvasElement
let blank: WebGLTexture
let largest = 0
let draws = 0
/** Goes up each time the graphics card starts over. Textures from before that are gone. */
let age = 0
const uniforms: Record<string, WebGLUniformLocation | null> = {}
const pictures = new Map<string, Loaded>()
const faces = new Map<string, Loaded>()
/** What we learned about a picture: how bright its upper and lower parts are, 0 to 1, and its width divided by its height. */
const facts = new Map<string, { top?: number; low?: number; ratio: number }>()

function texture(image: TexImageSource, mipmaps = false, format: number = gl.RGBA): WebGLTexture {
  const t = gl.createTexture()
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_2D, t)
  gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, image)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  if (mipmaps) gl.generateMipmap(gl.TEXTURE_2D)
  return t
}

/** The order in which the shader's pictures sit on the graphics card. */
const UNITS = ['uFaceA', 'uReliefA', 'uPicA', 'uFaceB', 'uReliefB', 'uPicB', 'uMark']
function bind(unit: number, t: WebGLTexture) {
  gl.activeTexture(gl.TEXTURE0 + unit)
  gl.bindTexture(gl.TEXTURE_2D, t)
}

/** Reads the bytes ourselves, which only works where the host allows it. */
export async function bitmap(url: string): Promise<ImageBitmap> {
  const answer = await fetch(url, { referrerPolicy: 'no-referrer' })
  if (!answer.ok) throw new Error(`${answer.status} for ${url}`)
  return createImageBitmap(await answer.blob())
}

async function firstBitmap(urls: readonly string[]): Promise<ImageBitmap> {
  let problem: unknown
  for (const url of urls) {
    try {
      return await bitmap(url)
    } catch (e) {
      problem = e
    }
  }
  throw problem
}

/** WebGL 1 can only shrink pictures cleanly when their sides are powers of two. */
async function squeeze(image: ImageBitmap, size: number): Promise<ImageBitmap> {
  if (image.width === size && image.height === size) return image
  const square = await createImageBitmap(image, { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' })
  image.close()
  return square
}

function brightness(image: ImageBitmap): { top: number; low: number } {
  const c = document.createElement('canvas')
  c.width = c.height = 8
  const x = c.getContext('2d')!
  x.drawImage(image, 0, 0, 8, 8)
  const mean = (from: number, rows: number) => {
    const d = x.getImageData(0, from, 8, rows).data
    let sum = 0
    for (let i = 0; i < d.length; i += 4) sum += d[i]! * 0.3 + d[i + 1]! * 0.59 + d[i + 2]! * 0.11
    return sum / (d.length / 4) / 255
  }
  // Of eight rows, the second and third are where the menu sits when the picture fills a wide screen, and the
  // sixth and seventh are where the words stand.
  return { top: mean(1, 2), low: mean(5, 2) }
}

/** A soft blur for browsers without canvas filters (Safari): halve the picture until it is tiny, then grow it again. */
function soften(from: HTMLCanvasElement, to: HTMLCanvasElement) {
  const steps = [256, 128, 64, 32, 20, 32, 64, 128, 256]
  const last = steps.reduce((picture, size) => {
    const next = document.createElement('canvas')
    next.width = next.height = size
    next.getContext('2d')!.drawImage(picture, 0, 0, size, size)
    return next
  }, from)
  to.getContext('2d')!.drawImage(last, 0, 0, to.width, to.height)
}

/** The smile as a picture: its sharp shape in red, a soft height in green. */
function smilePicture(): ImageData {
  const size = 512
  const sharp = document.createElement('canvas')
  const blurred = document.createElement('canvas')
  sharp.width = sharp.height = blurred.width = blurred.height = size
  const x = sharp.getContext('2d')!
  x.fillStyle = '#000'
  x.fillRect(0, 0, size, size)
  x.save()
  x.translate(256, 256)
  x.scale(1.72, 1.72)
  x.translate(-963.5, -165)
  x.fillStyle = '#fff'
  x.fill(new Path2D(SMILE.mouth))
  for (const eye of SMILE.eyes) {
    x.beginPath()
    x.roundRect(eye.x, eye.y, SMILE.eyeSize, SMILE.eyeSize, SMILE.eyeRadius)
    x.fill()
  }
  x.restore()
  const y = blurred.getContext('2d')!
  if ('filter' in y) {
    y.filter = 'blur(13px)'
    y.drawImage(sharp, 0, 0)
  } else soften(sharp, blurred)
  const out = x.getImageData(0, 0, size, size)
  const height = y.getImageData(0, 0, size, size)
  for (let i = 0; i < out.data.length; i += 4) out.data[i + 1] = height.data[i]!
  return out
}

/** Prepares the graphics card. Throws when this device can't draw. Afterwards `renew` brings the pictures back. */
export function prepare(onLost: () => void) {
  age++
  // A fresh one each time: a canvas that lost the graphics card may never get it back.
  const own = document.createElement('canvas')
  const context = own.getContext('webgl', {
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  })
  if (!context?.getExtension('OES_standard_derivatives')) throw new Error('WebGL is not available')
  canvas = own
  gl = context
  roomy = 0
  own.addEventListener('webglcontextlost', () => own === canvas && onLost())

  const program = gl.createProgram()
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const shader = gl.createShader(kind)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader')
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const corner = gl.getAttribLocation(program, 'a')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number
  for (let i = 0; i < count; i++) {
    const name = gl.getActiveUniform(program, i)!.name
    uniforms[name.replace('[0]', '')] = gl.getUniformLocation(program, name)
  }

  bind(UNITS.indexOf('uMark'), texture(smilePicture()))
  UNITS.forEach((name, i) => gl.uniform1i(uniforms[name]!, i))
  blank = texture(new ImageData(1, 1))
  largest = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number
}

/** After the graphics card started over, fetches everything again that was on screen, and forgets the rest. */
export async function renew(): Promise<void> {
  const then = age
  const coming: Promise<void>[] = []
  for (const all of [faces, pictures]) {
    for (const [key, it] of all) {
      if (it.state === 'loading') continue
      if (it.state === 'ready' && draws - it.used < 400) {
        it.textures = []
        coming.push(
          it.load().then(
            (textures) => void (then === age && (it.textures = textures)),
            () => void (it.state = 'failed'),
          ),
        )
      } else all.delete(key)
    }
  }
  await Promise.all(coming)
}

let turns: Promise<void> = Promise.resolve()
/** Moving a picture to the graphics card takes a moment, so when many arrive together they go one per frame. */
const myTurn = () => (turns = turns.then(() => new Promise((go) => requestAnimationFrame(() => go()))))

/** Finds something in a collection, or starts fetching it. */
function ask(from: Map<string, Loaded>, key: string, keep: number, load: () => Promise<WebGLTexture[]>): Loaded {
  const known = from.get(key)
  if (known) {
    known.used = draws
    return known
  }
  const entry: Loaded = { state: 'loading', textures: [], used: draws, load }
  from.set(key, entry)
  const bring = () => {
    const then = age
    load().then(
      (textures) => {
        if (then !== age) return bring()
        entry.textures = textures
        entry.used = draws
        entry.state = 'ready'
        tidy(from, keep)
      },
      () => (then === age ? (entry.state = 'failed') : bring()),
    )
  }
  bring()
  return entry
}

/** Lets go of whatever was drawn longest ago, but never of anything in use. */
function tidy(from: Map<string, Loaded>, keep: number) {
  const ready = [...from].filter(([, it]) => it.state === 'ready').sort((a, b) => a[1].used - b[1].used)
  for (const [key, it] of ready.slice(0, Math.max(0, ready.length - keep))) {
    if (draws - it.used < 400) return
    it.textures.forEach((t) => gl.deleteTexture(t))
    from.delete(key)
  }
}

const findPicture = (urls: readonly string[], size: Size) =>
  ask(pictures, `${size} ${urls[0]}`, KEEP.pictures, async () => {
    const whole = await firstBitmap(urls)
    const ratio = whole.width / whole.height
    const image = await squeeze(whole, size)
    // Only a picture that fills the screen can have the menu and words on top of it.
    facts.set(urls[0]!, { ...facts.get(urls[0]!), ...(size >= 1024 && brightness(image)), ratio })
    await myTurn()
    const t = texture(image, true)
    image.close()
    return [t]
  })

const findFace = ({ photo, relief }: Portrait) =>
  ask(faces, photo, KEEP.faces, async () => {
    const [light, height] = await Promise.all([
      bitmap(photo).then((image) => squeeze(image, 512)),
      bitmap(relief).then((image) => squeeze(image, 256)),
    ])
    await myTurn()
    // The photo is only read for how bright it is, so one channel is enough.
    const both = [texture(light, true, gl.LUMINANCE), texture(height)]
    light.close()
    height.close()
    return both
  })

/** Asks for a picture, and says how far along it is. */
export const pictureState = (urls: readonly string[], size: Size = 1024): State =>
  urls[0] ? findPicture(urls, size).state : 'failed'

const thrifty = () => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
/** Asks for a picture before anyone wants to see it: one at a time, and never for a visitor who saves data. */
export function expectPicture(urls: readonly string[], size: Size) {
  if (!pictures.has(`${size} ${urls[0]}`)) {
    if (thrifty()) return
    for (const p of pictures.values()) if (p.state === 'loading') return
  }
  findPicture(urls, size)
}

/** The same for a portrait. */
export const faceState = (face: Portrait): State => findFace(face).state

/** True while portraits are on their way and none has come in yet. */
export const awaitsFace = () => {
  const all = [...faces.values()]
  return all.some((f) => f.state === 'loading') && !all.some((f) => f.state === 'ready')
}

/** True when the top of the picture is dark enough for white text. */
export const isDarkOnTop = (urls: readonly string[]) => (facts.get(urls[0] ?? '')?.top ?? 0) < 0.5

/** How bright the picture is behind the words at the bottom, 0 to 1. */
export const lowBrightness = (urls: readonly string[]) => facts.get(urls[0] ?? '')?.low ?? 0

/** Where a picture has to be drawn to fill a frame without being stretched. */
export function cover(urls: readonly string[], w: number, h: number, grow = 1): Rect {
  const ratio = facts.get(urls[0] ?? '')?.ratio ?? 1
  const height = Math.max(h, w / ratio) * grow
  return [w / 2, h / 2, height * ratio, height]
}

/** One drawing on the sheet, and the visible canvas it is for. */
interface Job {
  target: CanvasRenderingContext2D
  o: Drawing
  scale: number
  time: number
  W: number
  H: number
  x: number
  y: number
}
let jobs: Job[] = []
/** The sheet is wide enough for a few frames side by side. */
const WIDE = 2048
let roomy = 0

/**
 * Asks for a drawing on a visible canvas; `flush` makes it. All sizes are in CSS
 * pixels; `scale` is canvas pixels per CSS pixel.
 */
export function draw(target: CanvasRenderingContext2D, o: Drawing, scale: number, time: number) {
  const { width: W, height: H } = target.canvas
  if (W && H) jobs.push({ target, o, scale, time, W, H, x: 0, y: 0 })
}

/**
 * Makes every drawing that was asked for. They share one sheet, because each time
 * a browser copies from a drawing canvas it first copies that whole canvas. Drawing
 * everything first and copying afterwards needs that only once per frame.
 */
export function flush() {
  while (jobs.length) {
    const wide = Math.min(
      largest,
      jobs.reduce((most, j) => Math.max(most, j.W), WIDE),
    )
    let x = 0
    let y = 0
    let row = 0
    let right = 0
    let fit = 0
    for (const j of jobs) {
      if (x && x + j.W > wide) {
        x = 0
        y += row
        row = 0
      }
      if (y && y + j.H > largest) break
      j.x = x
      j.y = y
      x += j.W
      row = Math.max(row, j.H)
      right = Math.max(right, x)
      fit++
    }
    const now = jobs.splice(0, fit)
    resizeSheet(right, y + row)
    now.forEach(render)
    for (const { target, W, H, x, y } of now) {
      target.drawImage(canvas, x, canvas.height - y - H, W, H, 0, 0, W, H)
    }
  }
}

/** The sheet grows at once, and shrinks when it has been much too large for a while. */
function resizeSheet(w: number, h: number) {
  const small = canvas.width >= w && canvas.height >= h
  roomy = small && canvas.width * canvas.height > w * h * 2.5 ? roomy + 1 : 0
  if (small && roomy < 40) return
  const least = small ? [0, 0] : [canvas.width, canvas.height]
  const even = (v: number) => Math.min(largest, Math.ceil(v / 128) * 128)
  canvas.width = Math.max(least[0]!, even(w))
  canvas.height = Math.max(least[1]!, even(h))
  roomy = 0
}

function render({ o, scale, time, W, H, x: left, y: bottom }: Job) {
  draws++
  gl.viewport(left, bottom, W, H)
  const one = (name: string, v: number) => gl.uniform1f(uniforms[name]!, v)
  const two = (name: string, v: [number, number]) => gl.uniform2f(uniforms[name]!, v[0] * scale, v[1] * scale)
  const middle: [number, number] = [W / scale / 2, H / scale / 2]
  gl.uniform2f(uniforms.uRes!, W, H)
  gl.uniform2f(uniforms.uCorner!, left, bottom)
  two('uFocus', o.focus ?? middle)
  two('uAt', o.at ?? o.focus ?? middle)
  one('uT', time)
  one('uZoom', o.zoom ?? 1)
  one('uPitch', o.pitch * scale)
  one('uM', o.mix ?? 0)
  one('uFade', o.fade ?? 0)
  one('uClear', o.clear ?? 0)
  one('uFoot', o.foot ?? 0)
  one('uFootAt', o.footAt ?? 0.5)
  one('uEdge', o.edge ?? 0)
  one('uLoose', o.loose ?? 0)
  one('uStir', (o.stir ?? 130) * scale)
  one('uRelief', o.relief ?? 11)
  gl.uniform3f(uniforms.uGaze!, ...(o.gaze ?? ([0, 0, 1] as const)))
  for (const [name, shape] of [
    ['A', o.a],
    ['B', o.b ?? o.a],
  ] as const) {
    const picture = shape.picture?.[0] ? findPicture(shape.picture, shape.size ?? 1024).textures[0] : undefined
    const [light, height] = shape.face ? findFace(shape.face).textures : []
    const [x, y, w, h] = shape.rect ?? [0, 0, 1, 1]
    one('uKind' + name, picture ? 2 : light ? 1 : shape.smile ? 3 : 0)
    one('uFill' + name, shape.fill ?? 0)
    gl.uniform4f(uniforms['uRect' + name]!, x * scale, y * scale, w * scale, h * scale)
    bind(UNITS.indexOf('uPic' + name), picture ?? blank)
    bind(UNITS.indexOf('uFace' + name), light ?? blank)
    bind(UNITS.indexOf('uRelief' + name), height ?? blank)
  }
  gl.uniform3f(uniforms.uPaper!, ...(o.paper ?? PAPER))
  gl.uniform3f(uniforms.uInk!, ...INK)
  gl.uniform3f(uniforms.uFaint!, ...(o.faint ?? FAINT))
  const pointer = new Float32Array(16)
  o.pointer?.slice(0, 4).forEach((p, i) =>
    pointer.set(
      p.map((v) => v * scale),
      i * 4,
    ),
  )
  gl.uniform4fv(uniforms.uPtr!, pointer)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
}

/**
 * Garis ("line") draws everything on the site with one set of flowing lines.
 * Each pixel asks two questions: which line am I near, and how thick is that
 * line here? A portrait, a photograph and the Senyum smile only differ in how
 * thick they make the lines, so any of them can flow into any other.
 */
import { SMILE } from '~/brand/paths'

const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'
const FRAG = `#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform vec2 uRes, uFocus, uAt;
uniform float uT, uZoom, uPitch, uM, uFillA, uFillB, uFoot, uFootAt, uEdge, uLoose, uStir, uRelief;
uniform vec4 uRectA, uRectB;           // centre x, centre y, width, height
uniform vec3 uKindA, uKindB;           // kind (0 nothing, 1 face, 2 picture, 3 smile), then the face's cell
uniform vec3 uPaper, uInk, uFaint;
uniform vec4 uPtr[4];                  // x, y, push x, push y
uniform sampler2D uFaces, uReliefMap, uPicA, uPicB, uMark;

vec2 swirl(vec2 q){
  q += .62*vec2(sin(q.y*1.31+uT*.21), sin(q.x*1.13-uT*.17+2.));
  q += .48*vec2(sin(q.y*1.93-uT*.13+1.7), sin(q.x*1.71+uT*.12+.4));
  return q;
}
void look(vec3 kind, sampler2D pic, vec4 rect, vec2 p, out float tone, out float high, out float mask, out vec3 col){
  vec2 uv = (p-rect.xy)/rect.zw+.5;
  tone = 1.; high = 0.; mask = 0.; col = uInk;
  if(kind.x < .5) return;
  if(kind.x < 1.5){
    float side = mix(1., smoothstep(0.,.17,uv.x)*smoothstep(1.,.83,uv.x), uEdge);
    float top = smoothstep(-.01,.02,uv.y)*mix(1., smoothstep(1.07,1.01,uv.y), uEdge);
    vec2 c = clamp(uv, vec2(.004), vec2(.996));
    vec2 at = (c+kind.yz)/vec2(4.,3.);
    vec2 g = texture2D(uReliefMap, at).rg;
    mask = smoothstep(.12,.8,g.y)*side*top;
    high = g.x*side*top;
    tone = mix(1., texture2D(uFaces, at).r, side*top);
  } else if(kind.x < 2.5){
    vec2 c = clamp(uv,0.,1.);
    float l = dot(texture2D(pic, c, 3.).rgb, vec3(.3,.59,.11));
    col = texture2D(pic, c).rgb; mask = 1.;
    tone = pow(l,.8)*.92; high = dot(texture2D(pic, c, 6.).rgb, vec3(.2));
  } else {
    vec2 c = clamp(uv,0.,1.);
    vec2 g = texture2D(uMark, c).rg*step(abs(uv.x-.5),.5)*step(abs(uv.y-.5),.5);
    tone = 1.-g.x; high = g.y; mask = smoothstep(.0,.5,g.y);
  }
}
void main(){
  vec2 P = vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y);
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
  float m = smoothstep(0.,1., clamp(uM*1.9-wave*.95, 0., 1.));
  float loose = max(uLoose, 0.);
  float ta,ha,ma,tb,hb,mb; vec3 ca,cb;
  look(uKindA, uPicA, uRectA, p+drift*(m+loose), ta,ha,ma,ca);
  look(uKindB, uPicB, uRectB, p+drift*(1.-m), tb,hb,mb,cb);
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
  float notSmile = mix(step(uKindA.x,2.5), step(uKindB.x,2.5), m);
  line = mix(line, smoothstep(.3,.7,w), smoothstep(.36,.14,fw*uPitch*uZoom)*mask*notSmile);
  vec3 pic = mix(ca, cb, m);
  vec3 ink = mix(mix(uFaint,uInk,clamp(stirred/(uPitch*9.),0.,.55)), pic, smoothstep(.05,.6,mask));
  ink = mix(ink, uInk*.6, foot*.86);
  gl_FragColor = vec4(mix(uPaper, ink, line), 1.);
}`

export type Rect = [centreX: number, centreY: number, width: number, height: number]
export type Colour = [number, number, number]

/** One thing the lines can form. Give at most one of face, picture and smile. */
export interface Shape {
  face?: number
  /** Addresses of the same picture, best first. */
  picture?: readonly string[]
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
  stir?: number
  paper?: Colour
  faint?: Colour
}

type State = 'loading' | 'ready' | 'failed'
interface Loaded {
  state: State
  texture?: WebGLTexture
  used: number
  /** Brightness of the upper part, 0 to 1. */
  top: number
  /** Width divided by height, before it was squeezed into a square. */
  ratio: number
}

const KEEP = 24 // pictures kept on the graphics card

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
const uniforms: Record<string, WebGLUniformLocation | null> = {}
const pictures = new Map<string, Loaded>()

function texture(image: TexImageSource, mipmaps = false): WebGLTexture {
  const t = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, t)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  if (mipmaps) gl.generateMipmap(gl.TEXTURE_2D)
  return t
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
async function squeeze(image: ImageBitmap): Promise<ImageBitmap> {
  if (image.width === 1024 && image.height === 1024) return image
  const square = await createImageBitmap(image, { resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high' })
  image.close()
  return square
}

function topBrightness(image: ImageBitmap): number {
  const c = document.createElement('canvas')
  c.width = c.height = 8
  const x = c.getContext('2d')!
  x.drawImage(image, 0, 0, 8, 8)
  // The second and third of eight rows: where the menu sits when the picture fills a wide screen.
  const d = x.getImageData(0, 1, 8, 2).data
  let sum = 0
  for (let i = 0; i < d.length; i += 4) sum += d[i]! * 0.3 + d[i + 1]! * 0.59 + d[i + 2]! * 0.11
  return sum / (d.length / 4) / 255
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

/** Prepares the graphics card and the portraits. Throws when this device can't draw. */
export async function prepare(sheets: { faces: string; relief: string }, onLost: () => void): Promise<void> {
  canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  })
  if (!context?.getExtension('OES_standard_derivatives')) throw new Error('WebGL is not available')
  gl = context
  canvas.addEventListener('webglcontextlost', onLost)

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

  const [faces, relief] = await Promise.all([bitmap(sheets.faces), bitmap(sheets.relief)])
  const fixed = [texture(faces), texture(relief)]
  fixed.forEach((t, i) => {
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, t)
  })
  gl.activeTexture(gl.TEXTURE4)
  gl.bindTexture(gl.TEXTURE_2D, texture(smilePicture()))
  ;['uFaces', 'uReliefMap', 'uPicA', 'uPicB', 'uMark'].forEach((name, i) => gl.uniform1i(uniforms[name]!, i))
  gl.activeTexture(gl.TEXTURE2)
  blank = texture(new ImageData(1, 1))
  largest = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number
}

/** Asks for a picture, and says how far along it is. */
export function pictureState(urls: readonly string[]): State {
  const key = urls[0]
  if (!key) return 'failed'
  const known = pictures.get(key)
  if (known) {
    known.used = draws
    return known.state
  }
  const entry: Loaded = { state: 'loading', used: draws, top: 0, ratio: 1 }
  pictures.set(key, entry)
  firstBitmap(urls)
    .then((image) => {
      entry.ratio = image.width / image.height
      return squeeze(image)
    })
    .then((image) => {
      gl.activeTexture(gl.TEXTURE2)
      entry.texture = texture(image, true)
      entry.top = topBrightness(image)
      entry.state = 'ready'
      image.close()
      tidy()
    })
    .catch(() => {
      entry.state = 'failed'
    })
  return 'loading'
}

/** True when the top of the picture is dark enough for white text. */
export const isDarkOnTop = (urls: readonly string[]) => (pictures.get(urls[0] ?? '')?.top ?? 0) < 0.5

/** Where a picture has to be drawn to fill a frame without being stretched. */
export function cover(urls: readonly string[], w: number, h: number, grow = 1): Rect {
  const ratio = pictures.get(urls[0] ?? '')?.ratio ?? 1
  const height = Math.max(h, w / ratio) * grow
  return [w / 2, h / 2, height * ratio, height]
}

/** Lets go of the pictures that were drawn longest ago, but never of ones in use. */
function tidy() {
  const ready = [...pictures].filter(([, p]) => p.texture).sort((a, b) => a[1].used - b[1].used)
  for (const [key, p] of ready.slice(0, Math.max(0, ready.length - KEEP))) {
    if (draws - p.used < 300) return
    gl.deleteTexture(p.texture!)
    pictures.delete(key)
  }
}

/** Draws on a visible canvas. All sizes are in CSS pixels; `scale` is canvas pixels per CSS pixel. */
export function draw(target: CanvasRenderingContext2D, o: Drawing, scale: number, time: number) {
  const { width: W, height: H } = target.canvas
  if (!W || !H) return
  draws++
  if (canvas.width < W || canvas.height < H) {
    canvas.width = Math.min(largest, Math.max(canvas.width, W))
    canvas.height = Math.min(largest, Math.max(canvas.height, H))
  }
  gl.viewport(0, 0, W, H)
  const one = (name: string, v: number) => gl.uniform1f(uniforms[name]!, v)
  const two = (name: string, v: [number, number]) => gl.uniform2f(uniforms[name]!, v[0] * scale, v[1] * scale)
  const middle: [number, number] = [W / scale / 2, H / scale / 2]
  gl.uniform2f(uniforms.uRes!, W, H)
  two('uFocus', o.focus ?? middle)
  two('uAt', o.at ?? o.focus ?? middle)
  one('uT', time)
  one('uZoom', o.zoom ?? 1)
  one('uPitch', o.pitch * scale)
  one('uM', o.mix ?? 0)
  one('uFoot', o.foot ?? 0)
  one('uFootAt', o.footAt ?? 0.5)
  one('uEdge', o.edge ?? 0)
  one('uLoose', o.loose ?? 0)
  one('uStir', (o.stir ?? 130) * scale)
  one('uRelief', o.relief ?? 11)
  for (const [name, shape, unit] of [
    ['A', o.a, gl.TEXTURE2],
    ['B', o.b ?? o.a, gl.TEXTURE3],
  ] as const) {
    const ready = shape.picture && pictureState(shape.picture) === 'ready'
    const kind = shape.picture ? (ready ? 2 : 0) : shape.face !== undefined ? 1 : shape.smile ? 3 : 0
    const face = shape.face ?? 0
    const [x, y, w, h] = shape.rect ?? [0, 0, 1, 1]
    one('uFill' + name, shape.fill ?? 0)
    gl.uniform4f(uniforms['uRect' + name]!, x * scale, y * scale, w * scale, h * scale)
    gl.uniform3f(uniforms['uKind' + name]!, kind, face % 4, Math.floor(face / 4))
    gl.activeTexture(unit)
    gl.bindTexture(gl.TEXTURE_2D, (ready && pictures.get(shape.picture![0]!)?.texture) || blank)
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
  target.drawImage(canvas, 0, canvas.height - H, W, H, 0, 0, W, H)
}

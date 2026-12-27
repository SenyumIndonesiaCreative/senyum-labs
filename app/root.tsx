import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Links, Meta, Outlet, PrefetchPageLinks, Scripts, ScrollRestoration, useHref, useLocation } from 'react-router'
import './app.css'
import { Meaning } from './components/meaning'
import { SiteFooter } from './components/site-footer'
import { SiteHeader } from './components/site-header'
import { Thread } from './components/thread'
import { isOpen } from '~/data/source'
import { LANG_KEY, LanguageProvider } from './i18n'
import { greet } from './garis/greet'
import greetingUrl from './garis/greeting.worker?worker&url'
import { calm, forgive, start } from './garis/stage'
import { awakening, wakeUp } from './lib/arrive'
import { EASE, wakeButtons } from './lib/motion'
import { languageOf, plainWay } from './lib/ways'

const base = import.meta.env.BASE_URL

const MET = 'senyum-labs:met'

// "live" means this device can draw the lines; without it, pages show plain
// pictures and all of their text. "arriving" hides the page until the greeting
// is over, and "moves" hides what still has to arrive after that. The rest
// hides only what would visibly change once the visit order and saved language
// are known. The timeout shows everything, as plain pictures, if the app fails to start.
const beforePaint = `(function(){
var w=window,d=document,c=d.documentElement.classList,calm=matchMedia('(prefers-reduced-motion:reduce)').matches,brief=false,g;
if(w.WebGLRenderingContext)c.add('live');
c.add('await-order','arriving');
if(!calm)c.add('moves');
try{var l=localStorage.getItem('${LANG_KEY}');if(l&&l!==d.documentElement.lang)c.add('await-lang')}catch(e){}
setTimeout(function(){if(c.contains('started'))return;c.remove('await-order','await-lang','arriving','moves','live');if(g){g.worker.terminate();g.canvas.remove()}},5000);
if(!navigator.userAgentData||!HTMLCanvasElement.prototype.transferControlToOffscreen)return;
try{brief=!!sessionStorage.getItem('${MET}');sessionStorage.setItem('${MET}','1')}catch(e){}
g=w.greeting={worker:new Worker('${greetingUrl}',{type:'${import.meta.env.DEV ? 'module' : 'classic'}'}),canvas:d.createElement('canvas'),screen:{w:innerWidth,h:innerHeight,ratio:devicePixelRatio},brief:brief,news:[]};
g.worker.onmessage=function(e){g.news.push(e.data)};
g.worker.onerror=function(){g.lost=true};
g.canvas.className='loader';
g.canvas.setAttribute('aria-hidden','true');
var o=g.canvas.transferControlToOffscreen();
g.worker.postMessage({canvas:o,screen:g.screen,brief:brief,calm:calm},[o]);
})()`
const showGreeting = `window.greeting&&document.body.append(greeting.canvas)`

export function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return (
    <html lang={languageOf(pathname)} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* Sample people must not reach search engines. */}
        {!isOpen && <meta name="robots" content="noindex" />}
        {/* Google Search Console checks now and then that this is still here. It isn't a secret. */}
        <meta name="google-site-verification" content="L7tPQD3lUF5Xji3erLP2MgJ2cYz3ZHVlFogFGAaDJGw" />
        <meta name="theme-color" content="#f4f4f1" />
        <link rel="icon" href={`${base}favicon.svg`} type="image/svg+xml" />
        <link rel="apple-touch-icon" href={`${base}apple-touch-icon.png`} />
        <link rel="manifest" href={`${base}site.webmanifest`} />
        {/* Before the styles, because a script after them would wait for them. */}
        <script dangerouslySetInnerHTML={{ __html: beforePaint }} />
        <Meta />
        <Links />
      </head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: showGreeting }} />
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

/** Whether this visit already had the whole greeting. */
function hasMet(): boolean {
  try {
    const met = !!sessionStorage.getItem(MET)
    sessionStorage.setItem(MET, '1')
    return met
  } catch {
    return false
  }
}
const FONTS = ['500 40px "Funnel Display Variable"', '400 17px "Funnel Sans Variable"']
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** The logo in the header, unless the header is out of sight or a post covers it. */
const logoInHeader = () =>
  document.querySelector('.bar.away') || document.querySelector('dialog[open]')
    ? null
    : document.querySelector('.bar .logo')

/** The header drops in. When the greeting brings the logo itself, the rest comes in around it. */
function headerArrives(carried: boolean) {
  if (calm.matches) return
  const parts = document.querySelectorAll(`.bar > :not(.skip${carried ? ', .home' : ''})`)
  parts.forEach((el, i) =>
    el.animate(
      [
        { opacity: 0, translate: '0 -26px' },
        { opacity: 1, translate: '0 0' },
      ],
      { duration: 1200, delay: 120 + i * 70, easing: EASE, fill: 'backwards' },
    ),
  )
}

/** The first moment: a line, a smile, the logo, and then the page. */
function welcome() {
  const page = document.documentElement.classList
  if (page.contains('started')) return
  page.add('started')
  const open = (carried = false) => {
    page.remove('arriving')
    headerArrives(carried)
    forgive()
    wakeUp()
  }
  // The app came too late, and the page already shows itself.
  if (!page.contains('arriving')) return open()
  const fonts = Promise.race([pause(1600), Promise.all(FONTS.map((f) => document.fonts.load(f)))])
  const drawing = Promise.race([pause(8000), start()])
  greet(Promise.all([fonts, drawing]), { brief: window.greeting?.brief ?? hasMet(), home: logoInHeader, open })
}

/**
 * Fetches what the other pages are made of as soon as this one is open. It is
 * little, and without it the first tap on a person waits for the network twice.
 */
function Ahead() {
  const [awake, setAwake] = useState(false)
  useEffect(() => void awakening.then(() => setAwake(true)), [])
  const home = useHref('/')
  return awake && ['', 'people', 'people/anyone'].map((page) => <PrefetchPageLinks key={page} page={home + page} />)
}

export default function App() {
  const { pathname } = useLocation()
  // A post opens over its person, so it is still the same page.
  const [, section, name] = plainWay(pathname).split('/')
  const page = `${section}/${name}`
  const main = useRef<HTMLElement>(null)
  const was = useRef(page)

  useLayoutEffect(welcome, [])
  useEffect(wakeButtons, [])
  useEffect(() => {
    if (was.current === page) return
    forgive()
    // Back from a person, the visitor is still at that person's frame.
    const met = was.current.startsWith('people/') && was.current.slice(7)
    const card = met && main.current?.querySelector<HTMLElement>(`[data-person="${CSS.escape(met)}"]`)
    ;(card || main.current)?.focus({ preventScroll: true })
    was.current = page
  }, [page])

  return (
    <LanguageProvider>
      <Thread page={page} />
      <SiteHeader />
      <main id="main" ref={main} tabIndex={-1}>
        <Outlet />
      </main>
      {(!section || section === 'people') && <Ahead />}
      <SiteFooter slim={section === 'people' ? !!name : section === 'join' || section === 'door'} />
      <Meaning />
    </LanguageProvider>
  )
}

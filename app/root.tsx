import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from 'react-router'
import './app.css'
import { SiteFooter } from './components/site-footer'
import { SiteHeader } from './components/site-header'
import { LANG_KEY, LanguageProvider } from './i18n'
import { floodPills } from './lib/motion'

const base = import.meta.env.BASE_URL

// "live" means this device can draw the lines; without it, pages show plain
// pictures and all of their text. The rest hides only what would visibly change
// once the visit order and saved language are known. The timeout shows
// everything even if the app fails to start.
const beforePaint = `(function(){var c=document.documentElement.classList;try{var g=document.createElement('canvas').getContext('webgl');if(g&&g.getExtension('OES_standard_derivatives')){c.add('live');var x=g.getExtension('WEBGL_lose_context');x&&x.loseContext()}}catch(e){}c.add('await-order');try{if(localStorage.getItem('${LANG_KEY}')==='id')c.add('await-lang')}catch(e){}setTimeout(function(){c.remove('await-order','await-lang')},2500)})()`

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* Sample people must not reach search engines. Remove at launch. */}
        <meta name="robots" content="noindex" />
        <meta name="theme-color" content="#f4f4f1" />
        <link rel="icon" href={`${base}favicon.svg`} type="image/svg+xml" />
        <link rel="apple-touch-icon" href={`${base}apple-touch-icon.png`} />
        <link rel="manifest" href={`${base}site.webmanifest`} />
        <Meta />
        <Links />
        <script dangerouslySetInnerHTML={{ __html: beforePaint }} />
      </head>
      <body style={{ '--faces': `url("${base}samples/faces.webp")` } as CSSProperties}>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function App() {
  const { pathname } = useLocation()
  // A post opens over its person, so it is still the same page.
  const [, section, name] = pathname.split('/')
  const page = `${section}/${name}`
  const main = useRef<HTMLElement>(null)
  const was = useRef(page)

  useEffect(floodPills, [])
  useEffect(() => {
    if (was.current !== page) main.current?.focus({ preventScroll: true })
    was.current = page
  }, [page])

  return (
    <LanguageProvider>
      <SiteHeader />
      <main id="main" ref={main} tabIndex={-1}>
        <Outlet />
      </main>
      <SiteFooter slim={section === 'people' && !!name} />
    </LanguageProvider>
  )
}

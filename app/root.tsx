import { useEffect, type ReactNode } from 'react'
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from 'react-router'
import './app.css'
import { LANG_KEY, LanguageProvider, useLanguage } from './i18n'

const base = import.meta.env.BASE_URL

// Hides only what would visibly change once the visit order and saved language
// are known. The timeout shows everything even if the app fails to start.
const beforePaint = `(function(){var c=document.documentElement.classList;c.add('await-order');try{if(localStorage.getItem('${LANG_KEY}')==='id')c.add('await-lang')}catch(e){}setTimeout(function(){c.remove('await-order','await-lang')},2500)})()`

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      style={{ '--contours': `url("${base}contours.svg")` } as React.CSSProperties}
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* Sample people must not reach search engines. Remove at launch. */}
        <meta name="robots" content="noindex" />
        <meta name="theme-color" content="#ffb300" />
        <link rel="icon" href={`${base}favicon.svg`} type="image/svg+xml" />
        <link rel="apple-touch-icon" href={`${base}apple-touch-icon.png`} />
        <link rel="manifest" href={`${base}site.webmanifest`} />
        <Meta />
        <Links />
        <script dangerouslySetInnerHTML={{ __html: beforePaint }} />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

function SkipLink() {
  const { t } = useLanguage()
  return (
    <a
      href="#main"
      className="fixed left-4 top-4 z-50 -translate-y-24 bg-ink px-5 py-3 font-semibold text-white focus:translate-y-0"
    >
      {t.nav.skip}
    </a>
  )
}

export default function App() {
  const { hash, pathname } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash, pathname])
  return (
    <LanguageProvider>
      <SkipLink />
      <Outlet />
    </LanguageProvider>
  )
}

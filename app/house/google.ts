/**
 * Google's own sign-in button. It tells us who someone is, and nothing more:
 * no access to their mail, Drive or contacts is ever asked for.
 */
import type { Lang } from '~/data/types'
import { house } from '.'

/** Public by design: it only names the site to Google. The secret that belongs to it is never used here. */
export const GOOGLE_CLIENT: string =
  import.meta.env.VITE_GOOGLE_CLIENT ??
  '169564146012-vbdbekt7qfgnvjt9piil76rflj21ota4.apps.googleusercontent.com'

interface Identity {
  initialize(options: {
    client_id: string
    nonce: string
    callback: (answer: { credential: string }) => void
  }): void
  renderButton(
    place: HTMLElement,
    look: {
      type: 'standard'
      theme: 'filled_black'
      shape: 'pill'
      size: 'large'
      text: 'continue_with'
      logo_alignment: 'left'
      width: number
      locale: Lang
    },
  ): void
}
declare global {
  interface Window {
    google?: { accounts: { id: Identity } }
  }
}

let script: Promise<Identity> | undefined
const load = () =>
  (script ??= new Promise<Identity>((done, fail) => {
    const el = document.createElement('script')
    el.src = 'https://accounts.google.com/gsi/client'
    el.onload = () => (window.google ? done(window.google.accounts.id) : fail(new Error('no answer')))
    el.onerror = () => {
      el.remove()
      script = undefined
      fail(new Error('blocked'))
    }
    document.head.append(el)
  }))

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

/** Puts the button in its place. `onFail` hears about it when the sign-in itself goes wrong. */
export async function showButton(place: HTMLElement, lang: Lang, onFail: () => void) {
  // Google signs this number, so an answer that was stolen elsewhere can't be used here.
  const nonce = hex(crypto.getRandomValues(new Uint8Array(24)))
  const hashed = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce))))
  const google = await load()
  google.initialize({
    client_id: GOOGLE_CLIENT,
    nonce: hashed,
    callback: ({ credential }) =>
      void house()
        .auth.signInWithIdToken({ provider: 'google', token: credential, nonce })
        .then(({ error }) => error && onFail(), onFail),
  })
  place.replaceChildren()
  google.renderButton(place, {
    type: 'standard',
    theme: 'filled_black',
    shape: 'pill',
    size: 'large',
    text: 'continue_with',
    logo_alignment: 'left',
    width: 280,
    locale: lang,
  })
}

/**
 * Whether this browser has someone signed in, without the code that people with
 * an account use. It only decides what to show: the database still checks who asks.
 */
import { useSyncExternalStore } from 'react'
import { SESSION } from './address'

export const hasSession = (): boolean => {
  try {
    return localStorage.getItem(SESSION) !== null
  } catch {
    return false
  }
}

const listeners = new Set<() => void>()
/** For `house()`: someone signed in or out in this tab. Other tabs hear it from the browser. */
export const sessionChanged = () => listeners.forEach((tell) => tell())

function subscribe(tell: () => void) {
  listeners.add(tell)
  addEventListener('storage', tell)
  return () => {
    listeners.delete(tell)
    removeEventListener('storage', tell)
  }
}

/** Pages are built for nobody in particular, so they start signed out. */
export const useSignedIn = () => useSyncExternalStore(subscribe, hasSession, () => false)

import { wholeAddress } from './address'

/** Copies a text. Inside some apps, such as Instagram, only the old way works. */
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const before = document.activeElement as HTMLElement | null
    const field = document.createElement('textarea')
    field.value = text
    field.readOnly = true
    field.style.cssText = 'position:fixed;opacity:0;font-size:16px'
    // While a post is open, nothing outside its window can be selected.
    ;(document.querySelector('dialog[open]') ?? document.body).append(field)
    field.select()
    const done = document.execCommand('copy')
    field.remove()
    before?.focus({ preventScroll: true })
    return done
  }
}

/**
 * Hands a page to whatever someone shares with. A phone shows its own list of apps, a computer copies
 * the link. Says what there is to tell: nothing when the phone's own list was there.
 */
export async function share(title: string, path: string): Promise<'copied' | 'failed' | undefined> {
  const url = wholeAddress(path)
  if (matchMedia('(pointer: coarse)').matches && 'share' in navigator) {
    try {
      return await navigator.share({ title, url }), undefined
    } catch (e) {
      // Someone closed the list again.
      if ((e as Error).name === 'AbortError') return undefined
    }
  }
  return (await copy(url)) ? 'copied' : 'failed'
}

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Portrait } from '~/lib/media'
import { useLanguage, wasLanguageChosen } from '~/i18n'
import { readDisciplines } from './lists'
import { house, member, portraitIn, saveLang, type Member } from '.'

export type Visit =
  | { state: 'looking' }
  /** Nobody is signed in. */
  | { state: 'out' }
  /** The house can't be reached. */
  | { state: 'lost' }
  | { state: 'in'; me: Member }

/** Who is here. Follows signing in and out, also from another tab. */
export function useMe() {
  const { lang, setLang } = useLanguage()
  const [visit, setVisit] = useState<Visit>({ state: 'looking' })
  const [tries, setTries] = useState(0)
  const who = useRef<string>(undefined)

  useEffect(() => {
    let gone = false
    const look = (id: string | undefined) => {
      if (gone || who.current === (id ?? '')) return
      who.current = id ?? ''
      if (!id) return setVisit({ state: 'out' })
      setVisit({ state: 'looking' })
      // The list of disciplines may have changed since the site was built. Without an answer, that one still works.
      Promise.all([member(id), readDisciplines().catch(() => {})]).then(
        ([me]) => !gone && who.current === id && setVisit({ state: 'in', me }),
        () => {
          if (gone || who.current !== id) return
          who.current = undefined
          setVisit({ state: 'lost' })
        },
      )
    }
    who.current = undefined
    const { data } = house().auth.onAuthStateChange((_, session) => {
      // The client waits for this function, so the next question has to come after it.
      setTimeout(look, 0, session?.user.id)
    })
    return () => {
      gone = true
      data.subscription.unsubscribe()
    }
  }, [tries])

  const setMe = useCallback((me: Member) => setVisit({ state: 'in', me }), [])
  const again = useCallback(() => setTries((n) => n + 1), [])

  // On a new device the site speaks the language they chose before. After that, the switch in the header decides.
  const me = visit.state === 'in' ? visit.me : undefined
  const saved = useRef<string>(undefined)
  useEffect(() => {
    if (!me) return
    if (saved.current === undefined && !wasLanguageChosen()) setLang((saved.current = me.lang))
    else if ((saved.current ?? me.lang) !== lang) void saveLang(me.id, (saved.current = lang))
    else saved.current = lang
  }, [me, lang, setLang])

  return { visit, setMe, again }
}

/** The portrait on someone's page, once it is here. */
export function usePortrait({ id, portrait }: Pick<Member, 'id' | 'portrait'>): Portrait | undefined {
  const [it, setIt] = useState<{ folder: string; portrait: Portrait }>()
  useEffect(() => {
    if (!portrait) return
    let gone = false
    portraitIn(id, portrait).then(
      (found) => !gone && setIt({ folder: portrait, portrait: found }),
      () => {},
    )
    return () => {
      gone = true
    }
  }, [id, portrait])
  // The one before stays until the new one is here, so nothing goes blank in between.
  return portrait ? it?.portrait : undefined
}

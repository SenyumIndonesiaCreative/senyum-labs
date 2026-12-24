import { useEffect, useRef, useState } from 'react'
import { GOOGLE_CLIENT, showButton } from '~/house/google'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { SmileRoom } from './smile-room'

/** The first thing someone without an account sees. */
export function SignIn({ title, body }: { title: string; body: string }) {
  const { lang, t } = useLanguage()
  const m = t.join.out
  const place = useRef<HTMLDivElement>(null)
  const [trouble, setTrouble] = useState<'failed' | 'blocked'>()
  const [there, setThere] = useState(false)
  useEffect(() => {
    if (!GOOGLE_CLIENT) return
    let gone = false
    setThere(false)
    showButton(place.current!, lang, () => !gone && setTrouble('failed')).then(
      () => !gone && setThere(true),
      () => !gone && setTrouble('blocked'),
    )
    return () => {
      gone = true
    }
  }, [lang])

  return (
    <SmileRoom title={title} body={body}>
      <div className="up" ref={arrive}>
        {GOOGLE_CLIENT ? (
          <div className={there ? 'google in' : 'google'} ref={place} />
        ) : (
          <p className="soon">{m.notYet}</p>
        )}
        <p className={trouble ? 'help wrong' : 'help'} aria-live="polite">
          {trouble ? m[trouble] : m.private}
        </p>
      </div>
    </SmileRoom>
  )
}

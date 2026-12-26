import { useRef } from 'react'
import { SmileMark } from '~/brand/logo'
import type { Post } from '~/data/types'
import { useSmiles } from '~/house/smiles'
import { useLanguage } from '~/i18n'
import { Count } from './roll'
import { SmileButton } from './smile-button'

/** The Smiles of one post: a button, or only the number for whoever made it. */
export function Smiles({ post }: { post: Post }) {
  const { t } = useLanguage()
  const { times, given, own, gone, trouble, waits, tap } = useSmiles(post)
  // The words stay while the line fades away.
  const said = useRef<'many' | 'away'>('away')
  if (trouble) said.current = trouble
  if (gone || waits || (own && !times)) return null
  if (own) {
    return (
      <p className="give kept">
        <SmileMark />
        <span aria-hidden="true">
          <Count value={times!} />
        </span>
        <span className="vh">{t.post.smiles(times!)}</span>
      </p>
    )
  }
  return (
    <>
      <SmileButton label={t.post.smile} says={t.post.smiles} count={times} given={given} onGive={tap} />
      <p className={trouble ? 'aside in' : 'aside'} role="status">
        <span aria-hidden={!trouble}>{t.post.smileTrouble[said.current]}</span>
      </p>
    </>
  )
}

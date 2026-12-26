import type { MetaDescriptor } from 'react-router'
import { cards, isOpen } from '~/data/source'
import type { Lang } from '~/data/types'
import { wholeAddress } from './address'
import { inLanguage, languageOf } from './ways'

const LOCALE: Record<Lang, string> = { en: 'en_US', id: 'id_ID' }

interface Page {
  title: string
  description: string
  /** The address of this very page, in its language. */
  path: string
  /** Whose card it is: "ayu" or "ayu/pasar-pagi". Without one, the page gets the card of the whole site. */
  card?: string
}

/** The first words of a story, in one line. A chat shows even less. */
export function firstWords(text: string, most = 160): string {
  const line = text.replace(/\s+/g, ' ').trim()
  if (line.length <= most) return line
  const cut = line.slice(0, most)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), most * 0.6)).replace(/[\s,.;:]+$/, '')}…`
}

/** What a page says about itself to chats and search engines, written into the built HTML. */
export function pageMeta({ title, description, path, card }: Page): MetaDescriptor[] {
  const url = wholeAddress(path)
  const words = firstWords(description)
  return [
    { title: title === 'Senyum Labs' ? title : `${title} | Senyum Labs` },
    { name: 'description', content: words },
    { tagName: 'link', rel: 'canonical', href: url },
    // Search engines show people the one in their own language.
    ...[
      ['en', 'en'],
      ['id', 'id'],
      ['x-default', 'en'],
    ].map(([hrefLang, lang]) => ({
      tagName: 'link' as const,
      rel: 'alternate',
      hrefLang,
      href: wholeAddress(inLanguage(path, lang as Lang)),
    })),
    { property: 'og:site_name', content: 'Senyum Labs' },
    { property: 'og:type', content: 'website' },
    { property: 'og:title', content: title },
    { property: 'og:description', content: words },
    { property: 'og:url', content: url },
    { property: 'og:locale', content: LOCALE[languageOf(path)] },
    // WhatsApp leaves out a picture of more than 600 KB.
    { property: 'og:image', content: wholeAddress('/') + ((card && cards[card]) || 'og.jpg') },
    { property: 'og:image:type', content: 'image/jpeg' },
    { property: 'og:image:width', content: '1200' },
    { property: 'og:image:height', content: '630' },
    { property: 'og:image:alt', content: title },
    { name: 'twitter:card', content: 'summary_large_image' },
  ]
}

/** A page for the people of the house. Search engines leave it out. */
export const innerMeta = (title: string, description: string): MetaDescriptor[] => [
  { title: `${title} | Senyum Labs` },
  { name: 'description', content: firstWords(description) },
  ...(isOpen ? [{ name: 'robots', content: 'noindex' }] : []),
]

import type { MetaDescriptor } from 'react-router'

/**
 * Basic share tags, written into the built HTML. Per-person share cards and
 * the sitemap arrive in Phase 7.
 */
export function pageMeta({ title, description, path }: { title: string; description: string; path: string }): MetaDescriptor[] {
  const root = __SITE_ORIGIN__ + import.meta.env.BASE_URL
  const url = root + path.replace(/^\//, '')
  const fullTitle = title === 'Senyum Labs' ? title : `${title} | Senyum Labs`
  return [
    { title: fullTitle },
    { name: 'description', content: description },
    { tagName: 'link', rel: 'canonical', href: url },
    { property: 'og:site_name', content: 'Senyum Labs' },
    { property: 'og:type', content: 'website' },
    { property: 'og:title', content: fullTitle },
    { property: 'og:description', content: description },
    { property: 'og:url', content: url },
    { property: 'og:locale', content: 'en_US' },
    { property: 'og:image', content: `${root}og.png` },
    { property: 'og:image:width', content: '1200' },
    { property: 'og:image:height', content: '630' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ]
}

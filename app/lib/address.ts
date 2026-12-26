/**
 * The whole address of a page, to share or to tell a search engine. It ends in a slash, because
 * GitHub Pages sends every other spelling there first.
 */
export const wholeAddress = (path: string) =>
  `${__SITE_ORIGIN__}${import.meta.env.BASE_URL}${path.replace(/^\/|\/$/g, '')}/`.replace(/\/+$/, '/')

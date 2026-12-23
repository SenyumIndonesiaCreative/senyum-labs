// Where the site is served from. When a custom domain is connected, set
// BASE_PATH=/ and SITE_ORIGIN=https://the-domain in the deploy workflow.
export const basePath = process.env.BASE_PATH ?? '/senyum-labs/'
export const siteOrigin = process.env.SITE_ORIGIN ?? 'https://senyumindonesiacreative.github.io'

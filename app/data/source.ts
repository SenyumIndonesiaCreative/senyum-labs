/**
 * Whom visitors meet. While the house is closed, these are the sample people.
 * Once it is open, vite.config.ts puts source-real.ts in the place of this file.
 */
export { disciplines } from './samples/disciplines'
export { people } from './samples/people'
export { posts } from './samples/posts'
/** Whether visitors see real people. */
export const isOpen: boolean = false

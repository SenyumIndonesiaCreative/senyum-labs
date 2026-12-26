/** The real people and their work, as they were when the site was built. See scripts/house.ts. */
import { hangStills } from '~/lib/media'
import house from './house.json'
import type { House } from './rows'
import type { Person } from './types'

const { disciplines, people: found, posts, stills, cards = {} } = house as unknown as House
const at = (path: string) => import.meta.env.BASE_URL + path

hangStills(Object.fromEntries(Object.entries(stills).map(([file, path]) => [file, at(path)])))

const people = found.map(
  ({ portrait, ...p }): Person => ({ ...p, portrait: { photo: at(portrait.photo), relief: at(portrait.relief) } }),
)
const isOpen: boolean = true
export { cards, disciplines, isOpen, people, posts }

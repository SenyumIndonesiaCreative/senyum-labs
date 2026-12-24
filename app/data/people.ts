import { people } from '~/data/source'

export { people }
export const findPerson = (username: string | undefined) => people.find((p) => p.username === username)

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { sameName, tidyName } from '~/lib/names'

const rows = readFileSync('supabase/tests/names.test.sql', 'utf8').match(/insert into names values([^;]+);/)![1]!
const names = [...rows.matchAll(/\('((?:[^']|'')*)', '((?:[^']|'')*)'\)/g)].map(
  ([, typed, tidy]) => [typed!.replaceAll("''", "'"), tidy!.replaceAll("''", "'")] as const,
)

describe('a name', () => {
  it('has examples to follow', () => expect(names.length).toBeGreaterThan(20))
  it.each(names)('typed as "%s" becomes "%s", as in the database', (typed, tidy) => {
    expect(tidyName(typed)).toBe(tidy)
    expect(tidyName(tidy)).toBe(tidy)
  })
  it('can be empty', () => expect(tidyName('  ')).toBe(''))
  it('is the same one in another spelling', () => {
    expect(sameName('K.I  r_a!', 'Kira')).toBe(true)
    expect(sameName('Kira Gavrila', 'Kira')).toBe(false)
    expect(sameName('***', '!!')).toBe(true)
  })
})

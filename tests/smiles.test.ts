import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { Counter, type Answer, type Ask } from '~/house/smiles'

/** A house that answers only when the test says so. */
function slowHouse() {
  const asked: { wanted?: boolean; answer: (a: Partial<Answer>) => Promise<void>; refuse: (why: string) => Promise<void> }[] = []
  const settle = () => new Promise<void>((done) => setTimeout(done))
  const ask: Ask = (wanted) =>
    new Promise((done, fail) =>
      asked.push({
        ...(wanted !== undefined && { wanted }),
        answer: (a) => (done({ times: 0, given: false, own: false, ...a }), settle()),
        refuse: (why) => (fail(new Error(why)), settle()),
      }),
    )
  return { asked, it: new Counter(ask) }
}

describe('the Smiles of one post', () => {
  it('have no number until the house answers', async () => {
    const { asked, it } = slowHouse()
    void it.look()
    expect(it.now.times).toBeUndefined()
    await asked[0]!.answer({ times: 3 })
    expect(it.now).toMatchObject({ times: 3, given: false })
  })

  it('go up at once, and down again if it was not saved', async () => {
    const { asked, it } = slowHouse()
    void it.look()
    await asked[0]!.answer({ times: 3 })
    void it.tap()
    expect(it.now).toMatchObject({ times: 4, given: true })
    await asked[1]!.refuse('fetch failed')
    expect(it.now).toMatchObject({ times: 3, given: false, trouble: 'away' })
    it.settle()
    expect(it.now.trouble).toBeUndefined()
  })

  it('say it when too many come from one place', async () => {
    const { asked, it } = slowHouse()
    void it.tap()
    await asked[0]!.refuse('many_smiles')
    expect(it.now).toMatchObject({ given: false, trouble: 'many' })
  })

  it('end as someone wanted last, however quickly they tap', async () => {
    const { asked, it } = slowHouse()
    void it.look()
    await asked[0]!.answer({ times: 3 })
    void it.tap()
    void it.tap()
    void it.tap()
    void it.tap()
    expect(asked).toHaveLength(2)
    await asked[1]!.answer({ times: 4, given: true })
    expect(it.now).toMatchObject({ times: 3, given: false })
    expect(asked[2]!.wanted).toBe(false)
    await asked[2]!.answer({ times: 3 })
    expect(asked).toHaveLength(3)
  })

  it('are not undone by an answer that comes late', async () => {
    const { asked, it } = slowHouse()
    void it.look()
    void it.tap()
    await asked[1]!.answer({ times: 1, given: true })
    await asked[0]!.answer({ times: 0 })
    expect(it.now).toMatchObject({ times: 1, given: true })
  })

  it('can’t be given to one’s own post, or to one that is gone', async () => {
    const { asked, it } = slowHouse()
    void it.tap()
    await asked[0]!.refuse('own_post')
    expect(it.now).toMatchObject({ given: false, own: true })
    void it.tap()
    expect(asked).toHaveLength(1)
    void it.look()
    await asked[1]!.refuse('post_gone')
    expect(it.now.gone).toBe(true)
  })

  it('are only ever given by two taps on the picture, never taken back', async () => {
    const { asked, it } = slowHouse()
    void it.look()
    await asked[0]!.answer({ times: 3 })
    expect(it.give()).toBe(true)
    expect(it.now).toMatchObject({ times: 4, given: true })
    await asked[1]!.answer({ times: 4, given: true })
    expect(it.give()).toBe(true)
    expect(it.now).toMatchObject({ times: 4, given: true })
    expect(asked).toHaveLength(2)
  })

  it('show nothing for two taps on one’s own post, or on one that is gone', async () => {
    const { asked, it } = slowHouse()
    void it.look()
    await asked[0]!.answer({ times: 2, own: true })
    expect(it.give()).toBe(false)
    expect(it.now).toMatchObject({ times: 2, given: false })
    void it.look()
    await asked[1]!.refuse('post_gone')
    expect(it.give()).toBe(false)
    expect(asked).toHaveLength(2)
  })

  it('tell whoever follows them', async () => {
    const { asked, it } = slowHouse()
    const hear = vi.fn()
    const leave = it.follow(hear)
    void it.look()
    await asked[0]!.answer({ times: 1 })
    expect(hear).toHaveBeenCalledTimes(1)
    leave()
    void it.look()
    await asked[1]!.answer({ times: 2 })
    expect(hear).toHaveBeenCalledTimes(1)
  })
})

describe('the Smiles table', () => {
  const sql = readFileSync('supabase/migrations/20261225130000_smiles.sql', 'utf8')
  it('knows a post and who gave it, and nothing about whose post it is', () => {
    const table = sql.match(/create table public\.smiles \([^;]+;/)![0]
    const columns = [...table.matchAll(/^  ([a-z_]+) (?:uuid|bytea|text|int|timestamptz)\b/gm)].map((m) => m[1])
    expect(columns).toEqual(['post', 'person', 'visitor'])
  })
  it('is never read by whoever builds the site', () => {
    expect(readFileSync('scripts/house.ts', 'utf8') + readFileSync('app/data/rows.ts', 'utf8')).not.toMatch(/smile/i)
  })
})

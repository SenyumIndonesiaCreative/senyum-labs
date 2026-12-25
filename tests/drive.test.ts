import { describe, expect, it } from 'vitest'
import { drive, type MediaRef } from '~/lib/media'

const ID = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345'

describe('the room for Google’s player', () => {
  const room = drive.playerWidth
  it('gives an upright video on a phone the exact width of its two rows', () => {
    expect(room(259, 460, true)).toBe(480)
    expect(room(411, 788, true)).toBe(480)
    expect(room(600, 900, true)).toBe(480)
  })
  it('gives one row of buttons all it needs', () => {
    expect(room(342, 608, false)).toBe(680)
    expect(room(900, 506, false)).toBe(900)
    expect(room(800, 1200, true)).toBe(800)
  })
  it('never makes it lower than Google can', () => {
    const wide = room(350, 197, true)
    expect((wide * 197) / 350).toBeGreaterThanOrEqual(300)
    expect(room(844, 390, true)).toBe(844)
  })
})

describe('Google Drive links', () => {
  it.each([
    `https://drive.google.com/file/d/${ID}/view?usp=sharing`,
    `https://drive.google.com/file/d/${ID}`,
    `https://drive.google.com/file/u/1/d/${ID}/preview`,
    `https://drive.google.com/open?id=${ID}`,
    `https://drive.google.com/uc?export=view&id=${ID}`,
    `  drive.google.com/file/d/${ID}/view  `,
  ])('finds the file in %s', (link) => {
    expect(drive.parse(link)).toEqual({ ok: true, fileId: ID })
  })

  it('keeps the resource key and passes it on', () => {
    const r = drive.parse(`https://drive.google.com/file/d/${ID}/view?resourcekey=0-abc`)
    expect(r).toEqual({ ok: true, fileId: ID, resourceKey: '0-abc' })
    const ref: MediaRef = { provider: drive.id, fileId: ID, originalUrl: '', type: 'photo', resourceKey: '0-abc' }
    expect(drive.embedUrl(ref)).toBe(`https://drive.google.com/file/d/${ID}/preview?resourcekey=0-abc`)
  })

  it.each([
    ['', 'empty'],
    ['hello there', 'not-supported'],
    [`https://evil.example/file/d/${ID}/view`, 'not-supported'],
    [`https://drive.google.com.evil.example/file/d/${ID}/view`, 'not-supported'],
    [`https://drive.google.com/drive/folders/${ID}`, 'folder'],
    [`https://docs.google.com/document/d/${ID}/edit`, 'google-doc'],
    ['https://drive.google.com/file/d/short/view', 'no-file-id'],
    ['https://drive.google.com/file/d/', 'no-file-id'],
  ])('rejects %s as %s', (link, problem) => {
    expect(drive.parse(link)).toEqual({ ok: false, problem })
  })
})

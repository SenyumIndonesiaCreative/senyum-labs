import { describe, expect, it } from 'vitest'
import { drive, type MediaRef } from '~/lib/media'

const ID = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345'

describe('the room for Google’s player', () => {
  const room = (width: number, height: number, touch: boolean, trim = false) =>
    drive.playerSize({ width, height }, touch, trim)
  it('gives an upright player on a phone the exact width of its two rows', () => {
    expect(room(259, 460, true)).toMatchObject({ width: 480, height: 853 })
    expect(room(411, 788, true).width).toBe(480)
    expect(room(600, 900, true).width).toBe(480)
  })
  it('gives one row of buttons all it needs', () => {
    expect(room(342, 608, false).width).toBe(680)
    expect(room(900, 506, false)).toMatchObject({ width: 900, height: 506 })
    expect(room(800, 1200, true).width).toBe(800)
  })
  it('never makes it lower than Google can', () => {
    expect(room(350, 197, true).height).toBeGreaterThanOrEqual(300)
    expect(room(844, 390, true).width).toBe(844)
  })
  it('lets the extra buttons of a phone fall outside, the same above and below', () => {
    // Of these 1173, the middle 853 are in sight. That is exactly the video.
    expect(room(259, 460, true, true)).toMatchObject({ width: 480, height: 853 + 320 })
    // A video that lies flat gets the upright player too, because only that one has a second row.
    const flat = room(350, 197, true, true)
    expect(flat).toMatchObject({ width: 480, height: 270 + 320 })
    expect(flat.height).toBeGreaterThanOrEqual(flat.width)
  })
  it('cuts nothing off a player with one row', () => {
    expect(room(342, 608, false, true)).toEqual(room(342, 608, false))
    expect(room(800, 1200, true, true)).toEqual(room(800, 1200, true))
    // So flat that the player would still be wider than high.
    expect(room(400, 100, true, true)).toEqual(room(400, 100, true))
  })
  it('covers the button that leads to Google Drive wherever it is in sight', () => {
    expect(room(342, 608, false, true).wayOut).toBeGreaterThan(52)
    expect(room(844, 390, true).wayOut).toBeGreaterThan(52)
    expect(room(259, 460, true, true).wayOut).toBe(0)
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
    expect(drive.embedUrl({ ...ref, type: 'video' })).toBe(
      `https://drive.google.com/file/d/${ID}/preview?autoplay=1&resourcekey=0-abc`,
    )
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

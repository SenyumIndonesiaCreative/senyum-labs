import { describe, expect, it } from 'vitest'
import { drive, type MediaRef } from '~/lib/media'

const ID = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345'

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

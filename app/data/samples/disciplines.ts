import type { Discipline } from '../types'

/**
 * What a new house starts with, in the order in which they are offered. Real people have the list
 * from the database, where reviewers and admins look after it (/door?tidy).
 */
export const disciplines: Discipline[] = [
  { id: 'photography', name: { id: 'Fotografi', en: 'Photography' }, short: { id: 'Foto', en: 'Photo' } },
  {
    id: 'video',
    name: { id: 'Videografi', en: 'Videography' },
    short: { id: 'Video', en: 'Video' },
  },
  {
    id: 'photo-editing',
    name: { id: 'Editing foto', en: 'Photo editing' },
    short: { id: 'Edit foto', en: 'Photo edit' },
  },
  {
    id: 'video-editing',
    name: { id: 'Editing video', en: 'Video editing' },
    short: { id: 'Edit video', en: 'Video edit' },
  },
  { id: 'graphic-design', name: { id: 'Desain grafis', en: 'Graphic design' }, short: { id: 'Desain', en: 'Design' } },
  {
    id: 'motion-graphics',
    name: { id: 'Motion graphics', en: 'Motion graphics' },
    short: { id: 'Motion', en: 'Motion' },
  },
  {
    id: 'digital-imaging',
    name: { id: 'Digital imaging', en: 'Digital imaging' },
    short: { id: 'Imaging', en: 'Imaging' },
  },
  { id: 'lighting', name: { id: 'Tata cahaya', en: 'Lighting' } },
  { id: 'aerial', name: { id: 'Aerial', en: 'Aerial' } },
  { id: 'copywriting', name: { id: 'Copywriting', en: 'Copywriting' } },
  { id: 'branding', name: { id: 'Branding', en: 'Branding' } },
  {
    id: 'creative-direction',
    name: { id: 'Creative direction', en: 'Creative direction' },
    short: { id: 'Direction', en: 'Direction' },
  },
  { id: 'sound', name: { id: 'Suara', en: 'Sound' } },
  { id: 'other', name: { id: 'Lainnya', en: 'Other' } },
]

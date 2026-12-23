import type { Person } from './types'

/**
 * Sample people for Phases 1 and 2. Everyone here is fictional.
 * Real profiles come from Supabase in Phase 3 and replace this file.
 */
export const people: Person[] = [
  {
    username: 'alya-prameswari',
    name: 'Alya Prameswari',
    intro: 'I photograph morning markets and the people who wake first.',
    introLang: 'en',
    disciplines: [{ id: 'photography', verified: true }],
  },
  {
    username: 'bagas-wirayudha',
    name: 'Bagas Wirayudha',
    intro: 'Menyunting video pendek. Percaya potongan terbaik tidak terasa.',
    introLang: 'id',
    disciplines: [
      { id: 'video', verified: true },
      { id: 'motion-graphics', verified: false },
    ],
  },
  {
    username: 'citra-maharani',
    name: 'Citra Maharani',
    intro: 'Posters and lettering for small events around the city.',
    introLang: 'en',
    disciplines: [{ id: 'graphic-design', verified: true }],
  },
  {
    username: 'dimas-anggoro',
    name: 'Dimas Anggoro',
    intro: 'Belajar menggerakkan bentuk sederhana sampai terasa hidup.',
    introLang: 'id',
    disciplines: [
      { id: 'motion-graphics', verified: false },
      { id: 'graphic-design', verified: false },
    ],
  },
  {
    username: 'eka-lestari',
    name: 'Eka Lestari',
    intro: 'I film food, hands and kitchens, mostly in natural light.',
    introLang: 'en',
    disciplines: [
      { id: 'video', verified: true },
      { id: 'photography', verified: true },
    ],
  },
  {
    username: 'fajar-nugroho',
    name: 'Fajar Nugroho',
    intro: 'Merekam suara lapangan dan menata audio untuk film pendek.',
    introLang: 'id',
    disciplines: [
      { id: 'other', verified: false },
      { id: 'video', verified: false },
    ],
  },
  {
    username: 'gita-ayuningtyas',
    name: 'Gita Ayuningtyas',
    intro: 'Foto produk dengan cahaya jendela dan latar buatan sendiri.',
    introLang: 'id',
    disciplines: [
      { id: 'photography', verified: false },
      { id: 'graphic-design', verified: true },
    ],
  },
  {
    username: 'intan-permatasari',
    name: 'Intan Permatasari',
    intro: 'I draw icons, stickers and mascots you will want to hug.',
    introLang: 'en',
    disciplines: [{ id: 'graphic-design', verified: false }],
  },
  {
    username: 'kirana-dewi',
    name: 'Kirana Dewi',
    intro: 'Title sequences, loops and type that moves with the music.',
    introLang: 'en',
    disciplines: [{ id: 'motion-graphics', verified: true }],
  },
  {
    username: 'made-suarjana',
    name: 'Made Suarjana',
    intro: 'Mendokumentasikan upacara, tari, dan jeda di antaranya.',
    introLang: 'id',
    disciplines: [
      { id: 'photography', verified: true },
      { id: 'video', verified: false },
    ],
  },
  {
    username: 'raka-mahendra',
    name: 'Raka Mahendra',
    intro: 'Behind the camera, learning to tell stories without words.',
    introLang: 'en',
    disciplines: [{ id: 'video', verified: false }],
  },
  {
    username: 'salma-nuraini',
    name: 'Salma Nuraini',
    intro: 'Menata identitas visual untuk usaha keluarga dan komunitas.',
    introLang: 'id',
    disciplines: [
      { id: 'graphic-design', verified: true },
      { id: 'motion-graphics', verified: false },
    ],
  },
]

export const findPerson = (username: string | undefined) =>
  people.find((p) => p.username === username)

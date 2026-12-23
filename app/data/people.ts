import type { Person } from './types'

/**
 * Sample people for Phases 1 and 2. Everyone here is fictional.
 * Real profiles come from Supabase in Phase 3 and replace this file.
 */
export const people: Person[] = [
  {
    username: 'alya-prameswari',
    name: 'Alya Prameswari',
    intro: 'Memotret pasar pagi, warung, dan orang yang bangun lebih dulu.',
    introLang: 'id',
    disciplines: [{ id: 'photography', verified: true }],
    group: 'pkl',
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
    group: 'intern',
  },
  {
    username: 'citra-maharani',
    name: 'Citra Maharani',
    intro: 'Merancang poster dan huruf untuk acara kecil di sekitar kota.',
    introLang: 'id',
    disciplines: [{ id: 'graphic-design', verified: true }],
    group: 'team',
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
    group: 'pkl',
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
    group: 'collaborator',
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
    group: 'intern',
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
    group: 'team',
  },
  {
    username: 'intan-permatasari',
    name: 'Intan Permatasari',
    intro: 'Menggambar ikon, stiker, dan maskot yang mudah diingat.',
    introLang: 'id',
    disciplines: [{ id: 'graphic-design', verified: false }],
    group: 'pkl',
  },
  {
    username: 'kirana-dewi',
    name: 'Kirana Dewi',
    intro: 'Title sequences, loops and type that moves with the music.',
    introLang: 'en',
    disciplines: [{ id: 'motion-graphics', verified: true }],
    group: 'collaborator',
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
    group: 'team',
  },
  {
    username: 'raka-mahendra',
    name: 'Raka Mahendra',
    intro: 'Kameramen yang sedang belajar bercerita tanpa narasi.',
    introLang: 'id',
    disciplines: [{ id: 'video', verified: false }],
    group: 'pkl',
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
    group: 'intern',
  },
]

export const findPerson = (username: string | undefined) =>
  people.find((p) => p.username === username)

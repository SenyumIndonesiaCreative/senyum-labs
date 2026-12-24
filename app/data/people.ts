import type { Person } from './types'

/**
 * Sample people for Phase 2. Everyone here is fictional.
 * Real profiles come from Supabase in Phase 3 and replace this file.
 */
export const people: Person[] = [
  {
    username: 'alya-prameswari',
    name: 'Alya Prameswari',
    intro: 'I photograph morning markets and the people who wake first.',
    introLang: 'en',
    disciplines: [
      { id: 'photography', verified: true },
    ],
    batch: 7,
    face: 0,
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
    batch: 5,
    face: 1,
  },
  {
    username: 'citra-maharani',
    name: 'Citra Maharani',
    intro: 'Posters and lettering for small events around the city.',
    introLang: 'en',
    disciplines: [
      { id: 'graphic-design', verified: true },
    ],
    batch: 8,
    face: 2,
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
    batch: 9,
    face: 3,
  },
  {
    username: 'eka-lestari',
    name: 'Eka Lestari',
    intro: 'I film food, fire and kitchens, mostly in the light that is already there.',
    introLang: 'en',
    disciplines: [
      { id: 'video', verified: true },
      { id: 'photography', verified: true },
    ],
    batch: 'home',
    face: 4,
  },
  {
    username: 'fajar-nugroho',
    name: 'Fajar Nugroho',
    intro: 'Merekam suara lapangan dan menata audio untuk film pendek.',
    introLang: 'id',
    disciplines: [
      { id: 'sound', verified: false },
      { id: 'video', verified: false },
    ],
    batch: 7,
    face: 5,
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
    batch: 6,
    face: 6,
  },
  {
    username: 'intan-permatasari',
    name: 'Intan Permatasari',
    intro: 'I draw stickers, and I will put one on your laptop if you look away.',
    introLang: 'en',
    disciplines: [
      { id: 'graphic-design', verified: false },
    ],
    batch: 9,
    face: 7,
  },
  {
    username: 'kirana-dewi',
    name: 'Kirana Dewi',
    intro: 'Title sequences, loops, and shapes that move with the music.',
    introLang: 'en',
    disciplines: [
      { id: 'motion-graphics', verified: true },
    ],
    batch: 5,
    face: 8,
  },
  {
    username: 'made-suarjana',
    name: 'Made Suarjana',
    intro: 'Mendokumentasikan upacara, gamelan, dan jeda di antaranya.',
    introLang: 'id',
    disciplines: [
      { id: 'photography', verified: true },
      { id: 'video', verified: false },
    ],
    batch: 'home',
    face: 9,
  },
  {
    username: 'raka-mahendra',
    name: 'Raka Mahendra',
    intro: 'Behind the camera, learning to tell stories without words.',
    introLang: 'en',
    disciplines: [
      { id: 'video', verified: false },
    ],
    batch: 8,
    face: 10,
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
    batch: 'home',
    face: 11,
  },
]

export const findPerson = (username: string | undefined) => people.find((p) => p.username === username)

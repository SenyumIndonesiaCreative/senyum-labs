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
      { id: 'video', verified: false },
    ],
    batch: 7,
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
  },
  {
    username: 'rizky-ramadhan',
    name: 'Rizky Ramadhan',
    intro: 'I look for the quiet minute before everyone arrives.',
    introLang: 'en',
    disciplines: [
      { id: 'photography', verified: true },
    ],
    batch: 'friend',
  },
  {
    username: 'nabila-zahra',
    name: 'Nabila Zahra',
    intro: 'Memotret orang yang sedang sibuk dengan dunianya sendiri.',
    introLang: 'id',
    disciplines: [
      { id: 'photography', verified: false },
      { id: 'video', verified: true },
    ],
    batch: 5,
  },
  {
    username: 'bayu-segara',
    name: 'Bayu Segara',
    intro: 'One lens, one jacket, and far too many snacks in my bag.',
    introLang: 'en',
    disciplines: [
      { id: 'photography', verified: true },
      { id: 'graphic-design', verified: true },
    ],
    batch: 9,
  },
  {
    username: 'mei-lestari',
    name: 'Mei Lestari',
    intro: 'Handheld, but only when the story is out of breath.',
    introLang: 'en',
    disciplines: [
      { id: 'video', verified: true },
    ],
    batch: 2,
  },
  {
    username: 'dodi-kurniawan',
    name: 'Dodi Kurniawan',
    intro: 'Merekam hal kecil sampai terasa seperti film panjang.',
    introLang: 'id',
    disciplines: [
      { id: 'video', verified: false },
    ],
    batch: 6,
  },
  {
    username: 'ayu-wulandari',
    name: 'Ayu Wulandari',
    intro: 'I film slowly and design quickly. It evens out in the end.',
    introLang: 'en',
    disciplines: [
      { id: 'video', verified: true },
      { id: 'graphic-design', verified: true },
    ],
    batch: 10,
  },
  {
    username: 'yosef-wenda',
    name: 'Yosef Wenda',
    intro: 'Letters first, colours later, and coffee in between.',
    introLang: 'en',
    disciplines: [
      { id: 'graphic-design', verified: true },
      { id: 'photography', verified: false },
    ],
    batch: 3,
  },
  {
    username: 'vania-halim',
    name: 'Vania Halim',
    intro: 'Mengumpulkan suara yang biasanya tidak didengar siapa pun.',
    introLang: 'id',
    disciplines: [
      { id: 'sound', verified: false },
      { id: 'video', verified: true },
    ],
    batch: 7,
  },
  {
    username: 'arya-wibisono',
    name: 'Arya Wibisono',
    intro: 'I make still things change their minds, one frame at a time.',
    introLang: 'en',
    disciplines: [
      { id: 'motion-graphics', verified: true },
      { id: 'graphic-design', verified: true },
    ],
    batch: 11,
  },
  {
    username: 'hana-safitri',
    name: 'Hana Safitri',
    intro: 'Suka kertas, tinta, dan warna yang tidak sengaja bertabrakan.',
    introLang: 'id',
    disciplines: [
      { id: 'graphic-design', verified: true },
      { id: 'motion-graphics', verified: false },
    ],
    batch: 'friend',
  },
  {
    username: 'andi-baso',
    name: 'Andi Baso',
    intro: 'Small brands, big shapes, and some very patient clients.',
    introLang: 'en',
    disciplines: [
      { id: 'graphic-design', verified: false },
    ],
    batch: 8,
  },
  {
    username: 'maria-wanggai',
    name: 'Maria Wanggai',
    intro: 'Membuat bentuk sederhana berjalan, jatuh, lalu tertawa.',
    introLang: 'id',
    disciplines: [
      { id: 'motion-graphics', verified: true },
    ],
    batch: 1,
  },
  {
    username: 'cindy-paramitha',
    name: 'Cindy Paramitha',
    intro: 'I photograph hands, because faces already get enough love.',
    introLang: 'en',
    disciplines: [
      { id: 'photography', verified: true },
    ],
    batch: 5,
  },
  {
    username: 'kevin-adiputra',
    name: 'Kevin Adiputra',
    intro: 'Belajar sabar dari cahaya yang selalu datang terlambat.',
    introLang: 'id',
    disciplines: [
      { id: 'photography', verified: false },
      { id: 'video', verified: true },
    ],
    batch: 9,
  },
  {
    username: 'aisyah-nur',
    name: 'Aisyah Nur',
    intro: 'Cats, corners and signs. I walk a lot and look up often.',
    introLang: 'en',
    disciplines: [
      { id: 'photography', verified: true },
      { id: 'graphic-design', verified: true },
    ],
    batch: 2,
  },
  {
    username: 'adrian-tanuwijaya',
    name: 'Adrian Tanuwijaya',
    intro: 'I film people who are very good at something ordinary.',
    introLang: 'en',
    disciplines: [
      { id: 'video', verified: true },
    ],
    batch: 6,
  },
  {
    username: 'sekar-ayuningrum',
    name: 'Sekar Ayuningrum',
    intro: 'Selalu datang paling pagi, demi cahaya dan gorengan hangat.',
    introLang: 'id',
    disciplines: [
      { id: 'video', verified: false },
    ],
    batch: 10,
  },
  {
    username: 'damar-jati',
    name: 'Damar Jati',
    intro: 'I like long shots, short sentences and loud posters.',
    introLang: 'en',
    disciplines: [
      { id: 'video', verified: true },
      { id: 'graphic-design', verified: true },
    ],
    batch: 3,
  },
  {
    username: 'jessica-tanoto',
    name: 'Jessica Tanoto',
    intro: 'I make posters that still look nice after the event is over.',
    introLang: 'en',
    disciplines: [
      { id: 'graphic-design', verified: true },
      { id: 'photography', verified: false },
    ],
    batch: 7,
  },
  {
    username: 'steven-gunadi',
    name: 'Steven Gunadi',
    intro: 'Hujan, pasar, kereta. Buat saya semuanya punya irama.',
    introLang: 'id',
    disciplines: [
      { id: 'sound', verified: false },
      { id: 'video', verified: true },
    ],
    batch: 11,
  },
  {
    username: 'nurul-hidayah',
    name: 'Nurul Hidayah',
    intro: 'Loops you can look at for just a little too long.',
    introLang: 'en',
    disciplines: [
      { id: 'motion-graphics', verified: true },
      { id: 'graphic-design', verified: true },
    ],
    batch: 4,
  },
  {
    username: 'agus-darmawan',
    name: 'Agus Darmawan',
    intro: 'Merapikan hal yang ramai tanpa menghilangkan rasanya.',
    introLang: 'id',
    disciplines: [
      { id: 'graphic-design', verified: true },
      { id: 'motion-graphics', verified: false },
    ],
    batch: 8,
  },
  {
    username: 'kadek-sasmita',
    name: 'Kadek Sasmita',
    intro: 'Menyusun huruf sampai terasa seperti suara orang rumah.',
    introLang: 'id',
    disciplines: [
      { id: 'graphic-design', verified: false },
    ],
    batch: 1,
  },
  {
    username: 'yohanes-tukan',
    name: 'Yohanes Tukan',
    intro: 'Dua belas gambar dalam sedetik, sisanya hanya kesabaran.',
    introLang: 'id',
    disciplines: [
      { id: 'motion-graphics', verified: true },
    ],
    batch: 5,
  },
]

export const findPerson = (username: string | undefined) => people.find((p) => p.username === username)

export const id = {
  nav: {
    skip: 'Langsung ke isi',
    home: 'Senyum Labs, ke beranda',
    people: 'Senyum People',
    about: 'Tentang',
    main: 'Navigasi utama',
    language: 'Pilih bahasa',
  },
  hero: {
    tagline: 'Kenali orangnya, lalu karyanya.',
    intro:
      'Ruang bersama tempat anak PKL, magang, staf, dan kolaborator memperkenalkan diri dan karyanya.',
    cta: 'Temui Senyum People',
  },
  about: {
    title: 'Tentang Senyum Labs',
    lead: 'Senyum Labs adalah kolektif kreatif tempat semua yang belajar dan berkarya bersama kami punya halamannya sendiri.',
    smileTitle: 'Huruf u yang tersenyum',
    smileBody:
      'Senyum Labs lahir dari Senyum Indonesia Creative. Huruf u pada namanya berubah menjadi wajah, dan senyum itu kami bawa ke sini.',
    values: [
      {
        title: 'Ukurannya sama',
        body: 'Anak PKL di minggu pertama dan creative lead mendapat kartu, halaman, dan ruang yang sama.',
      },
      {
        title: 'Urutannya diacak',
        body: 'Susunan orang berganti di setiap kunjungan. Tidak ada peringkat dan tidak ada yang diunggulkan.',
      },
      {
        title: 'Ceritanya milik sendiri',
        body: 'Setiap orang menulis tentang karyanya dengan gaya dan bahasanya sendiri. Kami tidak menerjemahkannya secara otomatis.',
      },
    ],
  },
  people: {
    title: 'Senyum People',
    landingIntro: 'Semua orang di Senyum Labs, dalam urutan acak.',
    directoryIntro: 'Cari nama atau saring menurut bidang. Urutannya diacak setiap kunjungan.',
    searchLink: 'Cari dan saring',
    sample: 'Contoh untuk pratinjau: semua orang di halaman ini fiktif.',
    search: 'Cari nama',
    searchPlaceholder: 'Misalnya: Alya',
    discipline: 'Bidang',
    all: 'Semua',
    group: 'Kelompok',
    allGroups: 'Semua kelompok',
    verifiedOnly: 'Hanya yang terverifikasi',
    verified: 'terverifikasi',
    count: (n: number) => `${n} orang`,
    reset: 'Hapus saringan',
    emptyTitle: 'Belum ada yang cocok',
    emptyBody: 'Coba nama lain, atau hapus saringan untuk melihat semua orang lagi.',
  },
  person: {
    back: 'Semua orang',
    disciplines: 'Bidang',
    soonTitle: 'Karyanya segera tampil di sini',
    soonBody: 'Halaman portofolio lengkap sedang kami siapkan.',
  },
  footer: {
    partOf: 'Bagian dari',
    links: 'Tautan',
  },
  notFound: {
    title: 'Halaman ini tidak ada',
    body: 'Tautannya mungkin salah ketik atau sudah dipindahkan.',
    cta: 'Ke beranda',
  },
  driveTest: {
    title: 'Uji Google Drive',
    intro:
      'Halaman ini memeriksa apakah foto dan video dari Google Drive tampil dengan baik di perangkatmu. Tidak ada yang disimpan.',
    steps: [
      'Pilih satu foto dan satu video di Google Drive.',
      'Atur berbaginya ke "Siapa saja yang memiliki link" sebagai "Pelihat", lalu salin tautannya.',
      'Tempel di bawah, satu tautan per baris, lalu tekan Uji.',
    ],
    label: 'Tautan Google Drive',
    run: 'Uji tautan',
    photo: 'Alamat gambar',
    embed: 'Pratinjau Drive',
    loading: 'Memuat',
    ok: (ms: number, size: string) => `Berhasil, ${ms} ms, ${size}`,
    failed: (ms: number) => `Gagal setelah ${ms} ms`,
    timedOut: 'Tidak ada jawaban setelah 20 detik',
    embedQuestion: 'Apakah pratinjau ini tampil dan bisa diputar?',
    yes: 'Ya',
    no: 'Tidak',
    open: 'Buka di Google Drive',
    copy: 'Salin hasil',
    copied: 'Tersalin',
    copyFailed: 'Tidak bisa menyalin otomatis. Pilih dan salin teks di bawah.',
    resultHint: 'Kirim hasil ini ke percakapan proyek.',
    problems: {
      empty: 'Tempel minimal satu tautan.',
      'not-supported': 'Ini bukan tautan Google Drive.',
      folder: 'Ini tautan folder. Buka foldernya, lalu salin tautan satu file.',
      'google-doc': 'Ini Google Docs, Sheets, atau Slides. Pakai file foto atau video.',
      'no-file-id': 'Tautannya tidak lengkap. Salin ulang dari tombol Bagikan di Drive.',
    },
  },
}

export type Messages = typeof id

/** English is the base language: pages are built in it, and it defines the shape of `id`. */
export const en = {
  nav: {
    skip: 'Skip to content',
    home: 'Senyum Labs, go to home page',
    people: 'Senyum People',
    about: 'Our story',
    main: 'Main navigation',
  },
  hero: {
    intro:
      'Meet the people first, then the work. Senyum Labs is a creative family, and the door is always open.',
    cta: 'Meet the family',
    lineup: 'Some of the family',
  },
  about: {
    meaning: 'Indonesian for feeling like family with people you were never related to.',
    body: 'It is how we work here. We learn side by side, share what we know, and cheer loudest for someone’s first try.',
  },
  house: {
    title: 'House rules',
    front: {
      title: 'Nobody stands in front',
      body: 'Every visit shuffles who you meet first. We never rank people, and we never pick favourites.',
      action: 'Shuffle the family',
    },
    room: {
      title: 'Same room for everyone',
      body: 'First week or tenth year, everyone gets a page of the same size.',
    },
    voice: {
      title: 'Say it your way',
      body: 'Everyone writes in their own words and their own language. We leave both exactly as they are.',
    },
  },
  people: {
    title: 'Senyum People',
    landingIntro: 'There is a story behind every face. Pick one and get to know them.',
    directoryIntro: 'Looking for someone, or just looking around? Come on in.',
    searchLink: 'Find someone',
    sample: 'This is a preview, so everyone here is made up. The real family moves in soon.',
    search: 'Search by name',
    searchPlaceholder: 'For example: Alya',
    discipline: 'What they do',
    all: 'Everything',
    verifiedOnly: 'Verified only',
    verified: 'verified',
    count: (n: number) => (n === 1 ? '1 person' : `${n} people`),
    reset: 'Clear filters',
    emptyTitle: 'No one here matches yet',
    emptyBody: 'Try another name, or clear the filters and meet everyone.',
  },
  person: {
    back: 'Back to everyone',
    disciplines: 'What they do',
    soonTitle: 'You’ve met the person. The work comes next.',
    soonBody: 'Photos, films and designs will live on this page soon.',
    others: 'Meet someone else',
  },
  smile: {
    title: 'The smile runs in the family',
    body: 'Senyum means smile. Senyum Labs grew out of Senyum Indonesia Creative, and the smiling u came with us.',
  },
  footer: {
    line: 'Come back soon. Someone else may greet you first.',
    partOf: 'Part of',
    links: 'Links',
  },
  notFound: {
    title: 'Nobody lives at this address',
    body: 'The link may have a typo, or the page has moved house.',
    cta: 'Take me home',
  },
  driveTest: {
    title: 'Google Drive test',
    intro:
      'This page checks whether photos and videos from Google Drive display properly on your device. Nothing is saved.',
    steps: [
      'Pick one photo and one video in Google Drive.',
      'Set sharing to "Anyone with the link" as "Viewer", then copy the link.',
      'Paste below, one link per line, then press Test.',
    ],
    label: 'Google Drive links',
    run: 'Test links',
    photo: 'Image address',
    embed: 'Drive preview',
    loading: 'Loading',
    ok: (ms: number, size: string) => `Worked, ${ms} ms, ${size}`,
    failed: (ms: number) => `Failed after ${ms} ms`,
    timedOut: 'No answer after 20 seconds',
    embedQuestion: 'Does this preview appear, and does it play?',
    yes: 'Yes',
    no: 'No',
    open: 'Open in Google Drive',
    copy: 'Copy results',
    copied: 'Copied',
    copyFailed: 'Could not copy automatically. Select and copy the text below.',
    resultHint: 'Send these results to the project chat.',
    problems: {
      empty: 'Paste at least one link.',
      'not-supported': 'This is not a Google Drive link.',
      folder: 'This is a folder link. Open the folder and copy the link of one file.',
      'google-doc': 'This is a Google Doc, Sheet or Slides file. Use a photo or video file.',
      'no-file-id': 'The link is incomplete. Copy it again from the Share button in Drive.',
    },
  },
}

export type Messages = typeof en

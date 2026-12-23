import type { Messages } from './id'

export const en: Messages = {
  nav: {
    skip: 'Skip to content',
    home: 'Senyum Labs, go to home page',
    people: 'Senyum People',
    about: 'About',
    main: 'Main navigation',
    language: 'Choose language',
  },
  hero: {
    tagline: 'Meet the people, then the work.',
    intro:
      'A shared space where PKL students, interns, staff and collaborators introduce themselves and their work.',
    cta: 'Meet Senyum People',
  },
  about: {
    title: 'About Senyum Labs',
    lead: 'Senyum Labs is a creative collective where everyone who learns and works with us has a page of their own.',
    smileTitle: 'The u that smiles',
    smileBody:
      'Senyum Labs comes from Senyum Indonesia Creative. The u in its name turns into a face, and we brought that smile with us.',
    values: [
      {
        title: 'Same size',
        body: 'A PKL student in their first week and a creative lead get the same card, the same page and the same space.',
      },
      {
        title: 'Shuffled order',
        body: 'People appear in a new order on every visit. There is no ranking, and nobody is featured.',
      },
      {
        title: 'Their own words',
        body: 'Everyone writes about their work in their own style and language. We never translate it automatically.',
      },
    ],
  },
  people: {
    title: 'Senyum People',
    landingIntro: 'Everyone at Senyum Labs, in shuffled order.',
    directoryIntro: 'Search by name or filter by discipline. The order is shuffled on every visit.',
    searchLink: 'Search and filter',
    sample: 'Preview sample: everyone on this page is fictional.',
    search: 'Search by name',
    searchPlaceholder: 'For example: Alya',
    discipline: 'Discipline',
    all: 'All',
    group: 'Group',
    allGroups: 'All groups',
    verifiedOnly: 'Verified only',
    verified: 'verified',
    count: (n) => (n === 1 ? '1 person' : `${n} people`),
    reset: 'Clear filters',
    emptyTitle: 'No matches yet',
    emptyBody: 'Try another name, or clear the filters to see everyone again.',
  },
  person: {
    back: 'Everyone',
    disciplines: 'Disciplines',
    soonTitle: 'Their work will appear here soon',
    soonBody: 'We are preparing the full portfolio page.',
  },
  footer: {
    partOf: 'Part of',
    links: 'Links',
  },
  notFound: {
    title: 'This page does not exist',
    body: 'The link may have a typo, or the page has moved.',
    cta: 'Go to the home page',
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
    ok: (ms, size) => `Worked, ${ms} ms, ${size}`,
    failed: (ms) => `Failed after ${ms} ms`,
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

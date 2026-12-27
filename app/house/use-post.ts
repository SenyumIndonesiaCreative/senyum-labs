import { useEffect, useRef, useState } from 'react'
import { onOffer } from '~/data/disciplines'
import type { LinkProblem } from '~/lib/media'
import { linksIn } from '~/lib/media'
import { stillOf } from '~/lib/media/still'
import { problemOf, type Problem } from '.'
import { fromLink, LinkError, lookAt, MOST_FILES, saveWork, type Work, type WorkFile, type WorkWords } from './posts'
import type { Saving } from './use-page'

/** A file while it is being asked about. `file` is what is known so far. */
export interface Attached {
  id: string
  file?: WorkFile
  asking: boolean
  /** Why Google couldn't be asked, or why it doesn't fit. */
  problem?: Problem
  url: string
  resourceKey?: string
}
export interface PostWords extends Omit<WorkWords, 'files'> {
  files: Attached[]
}

const attached = (file: WorkFile): Attached => ({
  id: file.media.fileId,
  file,
  asking: false,
  url: file.media.originalUrl,
  ...(file.media.resourceKey && { resourceKey: file.media.resourceKey }),
})
const withMoment = ({ media: { moment: _, ...media }, ...file }: WorkFile, moment: number | undefined): WorkFile => ({
  ...file,
  media: { ...media, ...(moment !== undefined && { moment }) },
})
export const blank = (lang: WorkWords['lang'], disciplines: string[]): PostWords => ({
  // Whoever does one thing doesn't have to say so again.
  disciplines: disciplines.length === 1 && onOffer().some((d) => d.id === disciplines[0]) ? disciplines : [],
  caption: '',
  lang,
  client: '',
  gear: [],
  software: [],
  files: [],
})
const wordsOf = ({ disciplines, caption, lang, client, gear, software, files }: Work): PostWords => ({
  disciplines,
  caption,
  lang,
  client,
  gear,
  software,
  files: files.map(attached),
})
/** Only files that Google knows about can be saved. The others wait on the screen. */
const toSave = (words: PostWords): WorkWords => ({
  ...words,
  files: words.files.flatMap((f) => (f.file ? [f.file] : [])),
})
const print = (words: PostWords) =>
  JSON.stringify([
    words.disciplines,
    words.caption.trim(),
    words.lang,
    words.client.trim(),
    words.gear,
    words.software,
    toSave(words).files.map((f) => stillOf(f.media)),
  ])

export type Paste = { problem: LinkProblem | 'full' | 'twice' } | undefined

/**
 * One post while it is written. A draft saves itself, because nobody else sees
 * it. A published post waits for `flush`, because everybody does.
 */
export function usePost(work: Work | undefined, start: PostWords, onSaved: (id: string) => void) {
  const itself = !work?.published
  const [unfit, setUnfit] = useState(false)
  const [words, setWords] = useState<PostWords>(() => (work ? wordsOf(work) : start))
  const [saving, setSaving] = useState<Saving>('rest')
  const [problem, setProblem] = useState<Problem>()
  const now = useRef({ id: work?.id, words, saved: print(words) })
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const busy = useRef<Promise<boolean>>(Promise.resolve(true))
  const told = useRef(onSaved)
  told.current = onSaved

  /** Saves what is left to save. Answers whether everything is safe now. */
  const flush = (): Promise<boolean> => {
    clearTimeout(timer.current)
    timer.current = undefined
    const run = async () => {
      const { words, saved, id } = now.current
      const mark = print(words)
      if (mark === saved) return true
      setSaving('saving')
      try {
        const kept = await saveWork(id, toSave(words))
        now.current.id = kept
        now.current.saved = mark
        setSaving('saved')
        setProblem(undefined)
        told.current(kept)
        return true
      } catch (e) {
        setProblem(problemOf(e))
        setSaving('failed')
        return false
      }
    }
    return (busy.current = busy.current.then(run))
  }
  /** Saves nothing more, and waits for what is being saved. */
  const stop = () => {
    clearTimeout(timer.current)
    timer.current = undefined
    return busy.current
  }
  const write = (next: Partial<PostWords> | ((words: PostWords) => Partial<PostWords>)) => {
    const { words } = now.current
    now.current.words = { ...words, ...(typeof next === 'function' ? next(words) : next) }
    setWords(now.current.words)
    if (!itself) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void flush(), 800)
  }

  /** Changes one file, if it is still there. */
  const touch = (id: string, next: Partial<Attached>) =>
    write(({ files }) => ({ files: files.map((f) => (f.id === id ? { ...f, ...next } : f)) }))
  const remove = (id: string) => write(({ files }) => ({ files: files.filter((f) => f.id !== id) }))
  const askAbout = async (f: Pick<Attached, 'id' | 'url' | 'resourceKey'>) => {
    touch(f.id, { asking: true, problem: undefined })
    try {
      const file = await lookAt({ fileId: f.id, originalUrl: f.url, ...(f.resourceKey && { resourceKey: f.resourceKey }) })
      // Google knows nothing about the cover, which may even have changed in the meantime.
      const moment = now.current.words.files.find(({ id }) => id === f.id)?.file?.media.moment
      touch(f.id, { file: moment === undefined ? file : withMoment(file, moment), asking: false })
    } catch (e) {
      const problem = problemOf(e)
      if (problem !== 'unfit') return touch(f.id, { asking: false, problem })
      // Nothing can be done about it, so it doesn't stay in the way.
      setUnfit(true)
      remove(f.id)
    }
  }
  /** Adds every link in the text. Answers what was wrong with the last one that couldn't be added. */
  const paste = (text: string): Paste => {
    let wrong: Paste
    setUnfit(false)
    for (const link of linksIn(text)) {
      try {
        const media = fromLink(link)
        const { files } = now.current.words
        if (files.some((f) => f.id === media.fileId)) wrong = { problem: 'twice' }
        else if (files.length >= MOST_FILES) wrong = { problem: 'full' }
        else {
          const f: Attached = {
            id: media.fileId,
            asking: true,
            url: media.originalUrl,
            ...(media.resourceKey && { resourceKey: media.resourceKey }),
          }
          write({ files: [...files, f] })
          void askAbout(f)
        }
      } catch (e) {
        wrong = { problem: e instanceof LinkError ? e.problem : 'not-supported' }
      }
    }
    return wrong
  }
  const again = (f: Attached) => void askAbout(f)
  /** Chooses the cover of a video. Without a moment, the site chooses. */
  const choose = (id: string, moment: number | undefined) =>
    write(({ files }) => ({
      files: files.map((f) => (f.id === id && f.file ? { ...f, file: withMoment(f.file, moment) } : f)),
    }))

  // Whoever comes back from changing something in Google Drive finds it checked again.
  const last = useRef<() => void>(undefined)
  const recheck = useRef<() => void>(undefined)
  last.current = () => {
    if (itself && timer.current) void flush()
  }
  recheck.current = () => {
    for (const f of now.current.words.files) if (!f.asking && !f.problem && f.file && !f.file.ready) void askAbout(f)
  }
  useEffect(() => {
    const turn = () => (document.visibilityState === 'hidden' ? last : recheck).current!()
    document.addEventListener('visibilitychange', turn)
    return () => {
      document.removeEventListener('visibilitychange', turn)
      last.current!()
    }
  }, [])

  return {
    words,
    write,
    flush,
    stop,
    paste,
    again,
    choose,
    remove,
    saving,
    problem,
    /** The last file was of a kind that has no place here. */
    unfit,
    /** What would be saved, for the checks and the preview. */
    work: { ...toSave(words), id: now.current.id, address: work?.address ?? null },
    changed: print(words) !== now.current.saved,
    waiting: words.files.some((f) => f.asking),
    unsure: words.files.some((f) => !f.file && !f.asking),
    id: () => now.current.id,
  }
}
export type PostDraft = ReturnType<typeof usePost>

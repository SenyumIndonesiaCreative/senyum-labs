import { useEffect, useRef, useState } from 'react'
import { Rise } from '~/components/rise'
import { bitmap } from '~/garis/engine'
import { useLanguage } from '~/i18n'
import { en } from '~/i18n/en'
import { arrive } from '~/lib/arrive'
import { drive, type LinkProblem, type MediaRef } from '~/lib/media'
import { pageMeta } from '~/lib/meta'

export const meta = () => pageMeta({ title: en.driveTest.title, description: en.driveTest.intro, path: '/drive-test' })

const TIMEOUT = 20_000

type ImageResult = { state: 'loading' | 'ok' | 'failed' | 'timeout'; ms: number; size: string }

interface Item {
  input: string
  ref?: MediaRef
  problem?: LinkProblem
}

function ImageCheck({
  url,
  name,
  forLines = false,
  onResult,
}: {
  url: string
  name: string
  /** Reads the picture's bytes, which the line drawings need and Google may refuse. */
  forLines?: boolean
  onResult: (r: ImageResult) => void
}) {
  const { t } = useLanguage()
  const [result, setResult] = useState<ImageResult>({ state: 'loading', ms: 0, size: '' })
  const started = useRef(0)
  const img = useRef<HTMLImageElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  const finish = (state: ImageResult['state'], width = 0, height = 0) => {
    const r = {
      state,
      ms: Math.round(performance.now() - started.current),
      size: width ? `${width} × ${height}` : '',
    }
    setResult((old) => (old.state === 'loading' ? r : old))
    onResult(r)
  }
  const finishRef = useRef(finish)
  finishRef.current = finish

  useEffect(() => {
    started.current = performance.now()
    if (img.current) img.current.src = url
    const c = canvas.current
    if (c) {
      bitmap(url).then(
        (picture) => {
          c.width = picture.width
          c.height = picture.height
          c.getContext('2d')?.drawImage(picture, 0, 0)
          finishRef.current('ok', picture.width, picture.height)
        },
        () => finishRef.current('failed'),
      )
    }
    const timer = setTimeout(() => finishRef.current('timeout'), TIMEOUT)
    return () => clearTimeout(timer)
  }, [url])

  const text =
    result.state === 'loading'
      ? t.driveTest.loading
      : result.state === 'ok'
        ? t.driveTest.ok(result.ms, result.size)
        : result.state === 'failed'
          ? t.driveTest.failed(result.ms)
          : t.driveTest.timedOut
  const look = `size-full object-contain ${result.state === 'ok' ? '' : 'invisible'}`

  return (
    <figure>
      <div className="grid aspect-video place-items-center overflow-hidden rounded-(--round) bg-tint">
        {forLines ? (
          <canvas ref={canvas} aria-hidden="true" className={look} />
        ) : (
          <img
            ref={img}
            alt=""
            referrerPolicy="no-referrer"
            onLoad={(e) => finish('ok', e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
            onError={() => finish('failed')}
            className={look}
          />
        )}
      </div>
      <figcaption className="mt-3 text-[15px]">
        <b>{name}</b>
        <br />
        <span role="status">{text}</span>
      </figcaption>
    </figure>
  )
}

export default function DriveTest() {
  const { t } = useLanguage()
  const m = t.driveTest
  const [text, setText] = useState('')
  const [run, setRun] = useState(0)
  const [items, setItems] = useState<Item[]>([])
  const [log, setLog] = useState<Record<string, string>>({})
  const [copyState, setCopyState] = useState<'idle' | 'done' | 'failed'>('idle')
  const record = (key: string, value: string) => {
    setLog((old) => (old[key] ? old : { ...old, [key]: value }))
    setCopyState('idle')
  }

  const start = () => {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    setLog({})
    setCopyState('idle')
    setRun((n) => n + 1)
    setItems(
      (lines.length ? lines : ['']).map((input) => {
        const r = drive.parse(input)
        return r.ok
          ? {
              input,
              ref: {
                provider: drive.id,
                fileId: r.fileId,
                resourceKey: r.resourceKey,
                originalUrl: input,
                type: 'other',
              },
            }
          : { input, problem: r.problem }
      }),
    )
  }

  // File IDs stay out of the report, so it can be pasted anywhere.
  const report = () =>
    [
      'Senyum Labs, Google Drive test',
      `Browser: ${navigator.userAgent}`,
      ...items.flatMap((item, i) =>
        item.ref
          ? ['image-1', 'image-2', 'lines-1', 'lines-2', 'embed'].map(
              (k) => `Link ${i + 1} ${k}: ${log[`${i}-${k}`] ?? 'no answer'}`,
            )
          : [`Link ${i + 1}: ${item.problem}`],
      ),
    ].join('\n')

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report())
      setCopyState('done')
    } catch {
      setCopyState('failed')
    }
  }

  return (
    <section className="px-(--pad) pt-32 pb-24">
      <Rise as="h1" className="text-[clamp(40px,6.2vw,100px)]">
        {m.title}
      </Rise>
      <p className="up mt-5 max-w-[40rem] text-xl" ref={arrive}>
        {m.intro}
      </p>
      <ol className="up mt-8 max-w-[40rem] list-decimal space-y-2 pl-6" ref={arrive}>
        {m.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <form
        className="up mt-10 max-w-[46rem]"
        ref={arrive}
        onSubmit={(e) => {
          e.preventDefault()
          start()
        }}
      >
        <label className="mb-2 block text-soft" htmlFor="links">
          {m.label}
        </label>
        <textarea
          id="links"
          rows={4}
          value={text}
          spellCheck={false}
          autoCapitalize="off"
          onChange={(e) => setText(e.target.value)}
          placeholder="https://drive.google.com/file/d/…/view"
          className="field-sizing-content block min-h-36 w-full resize-none rounded-(--round) bg-tint px-6 py-5 outline-2 outline-offset-4 outline-transparent transition-[background-color,outline-color,outline-offset] duration-500 hover:bg-hair/60 focus:bg-hair/60 focus-visible:outline-ink"
        />
        <button type="submit" className="pill mt-5">
          {m.run}
        </button>
      </form>

      <div className="mt-16 flex flex-col gap-16">
        {items.map((item, i) => (
          <section key={`${run}-${i}`} aria-label={`Link ${i + 1}`}>
            {item.input && <p className="truncate text-[15px] text-soft">{item.input}</p>}
            {item.problem && (
              <p role="alert" className="mt-2 text-xl font-medium">
                {m.problems[item.problem]}
              </p>
            )}
            {item.ref && (
              <div className="mt-4 grid gap-x-8 gap-y-10 md:grid-cols-3">
                {drive.imageUrls(item.ref, 1600).map((url, n) => (
                  <ImageCheck
                    key={url}
                    url={url}
                    name={`${m.photo} ${n + 1}`}
                    onResult={(r) => record(`${i}-image-${n + 1}`, `${r.state} ${r.ms} ms ${r.size}`.trim())}
                  />
                ))}
                {drive.imageUrls(item.ref, 1200).map((url, n) => (
                  <ImageCheck
                    key={url}
                    url={url}
                    forLines
                    name={`${m.lines} ${n + 1}`}
                    onResult={(r) => record(`${i}-lines-${n + 1}`, `${r.state} ${r.ms} ms ${r.size}`.trim())}
                  />
                ))}
                <div className="md:col-span-2">
                  <iframe
                    src={drive.embedUrl(item.ref)}
                    title={`${m.embed} ${i + 1}`}
                    allow="autoplay; fullscreen"
                    allowFullScreen
                    className="aspect-video w-full rounded-(--round) bg-tint"
                  />
                  <div className="mt-3 text-[15px]">
                    <b>{m.embed}</b>
                    <p>{m.embedQuestion}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(['works', 'still', 'nothing'] as const).map((a) => (
                        <button
                          key={a}
                          type="button"
                          aria-pressed={log[`${i}-embed`] === a}
                          onClick={() => {
                            setLog((old) => ({ ...old, [`${i}-embed`]: a }))
                            setCopyState('idle')
                          }}
                          className="min-h-11 min-w-16 rounded-full bg-tint px-5 font-medium transition-colors duration-400 hover:bg-hair aria-pressed:bg-sun"
                        >
                          {m.embedAnswers[a]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <p>
                  <a className="pill line" href={drive.externalUrl(item.ref)} target="_blank" rel="noreferrer">
                    {m.open}
                  </a>
                </p>
              </div>
            )}
          </section>
        ))}
      </div>

      {items.some((i) => i.ref) && (
        <div className="mt-14">
          <button type="button" onClick={copy} className="pill">
            {copyState === 'done' ? m.copied : m.copy}
          </button>
          <p role="status" className="mt-3 text-[15px] text-soft">
            {copyState === 'failed' ? m.copyFailed : m.resultHint}
          </p>
          {copyState === 'failed' && (
            <pre className="mt-3 overflow-x-auto rounded-(--round) bg-tint p-5 text-[15px] select-all">{report()}</pre>
          )}
        </div>
      )}
    </section>
  )
}

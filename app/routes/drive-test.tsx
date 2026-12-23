import { useEffect, useRef, useState } from 'react'
import { SiteFooter } from '~/components/site-footer'
import { SiteHeader } from '~/components/site-header'
import { useLanguage } from '~/i18n'
import { id } from '~/i18n/id'
import { drive, type LinkProblem, type MediaRef } from '~/lib/media'
import { pageMeta } from '~/lib/meta'

export const meta = () =>
  pageMeta({ title: id.driveTest.title, description: id.driveTest.intro, path: '/drive-test' })

const TIMEOUT = 20_000

type ImageResult = { state: 'loading' | 'ok' | 'failed' | 'timeout'; ms: number; size: string }

interface Item {
  input: string
  ref?: MediaRef
  problem?: LinkProblem
}

function ImageCheck({ url, name, onResult }: { url: string; name: string; onResult: (r: ImageResult) => void }) {
  const { t } = useLanguage()
  const [result, setResult] = useState<ImageResult>({ state: 'loading', ms: 0, size: '' })
  const started = useRef(0)
  const img = useRef<HTMLImageElement>(null)

  const finish = (state: ImageResult['state']) => {
    const el = img.current
    const r = {
      state,
      ms: Math.round(performance.now() - started.current),
      size: el?.naturalWidth ? `${el.naturalWidth} × ${el.naturalHeight}` : '',
    }
    setResult((old) => (old.state === 'loading' ? r : old))
    onResult(r)
  }
  const finishRef = useRef(finish)
  finishRef.current = finish

  useEffect(() => {
    started.current = performance.now()
    if (img.current) img.current.src = url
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

  return (
    <figure>
      <div className="grid aspect-video place-items-center bg-tile">
        <img
          ref={img}
          alt=""
          referrerPolicy="no-referrer"
          onLoad={() => finish('ok')}
          onError={() => finish('failed')}
          className={`size-full object-contain ${result.state === 'ok' ? '' : 'invisible'}`}
        />
      </div>
      <figcaption className="mt-3 text-meta">
        <span className="font-semibold">{name}</span>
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
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
    setLog({})
    setCopyState('idle')
    setRun((n) => n + 1)
    setItems(
      (lines.length ? lines : ['']).map((input) => {
        const r = drive.parse(input)
        return r.ok
          ? {
              input,
              ref: { provider: drive.id, fileId: r.fileId, resourceKey: r.resourceKey, originalUrl: input, type: 'other' },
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
          ? ['image-1', 'image-2', 'embed'].map((k) => `Link ${i + 1} ${k}: ${log[`${i}-${k}`] ?? 'no answer'}`)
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
    <>
      <SiteHeader />
      <main id="main" className="shell pt-10 sm:pt-16">
        <h1 className="text-poster">{m.title}</h1>
        <p className="mt-5 max-w-[40rem] text-lede">{m.intro}</p>
        <ol className="mt-8 max-w-[40rem] list-decimal space-y-2 pl-6">
          {m.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <form
          className="mt-10 max-w-[46rem]"
          onSubmit={(e) => {
            e.preventDefault()
            start()
          }}
        >
          <label className="block font-semibold" htmlFor="links">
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
            className="mt-2 block w-full border-2 border-text bg-transparent p-4 text-body placeholder:text-muted"
          />
          <button
            type="submit"
            className="mt-4 min-h-14 bg-yellow px-7 text-lg font-semibold text-ink transition-colors duration-200 hover:bg-ink hover:text-white dark:hover:bg-white dark:hover:text-ink"
          >
            {m.run}
          </button>
        </form>

        <div className="mt-16 flex flex-col gap-16">
          {items.map((item, i) => (
            <section key={`${run}-${i}`} aria-label={`Link ${i + 1}`}>
              {item.input && <h2 className="truncate font-sans text-meta tracking-normal text-muted">{item.input}</h2>}
              {item.problem && (
                <p role="alert" className="mt-2 text-lede font-semibold">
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
                  <div>
                    <iframe
                      src={drive.embedUrl(item.ref)}
                      title={`${m.embed} ${i + 1}`}
                      allow="autoplay; fullscreen"
                      allowFullScreen
                      className="aspect-video w-full bg-tile"
                    />
                    <div className="mt-3 text-meta">
                      <p className="font-semibold">{m.embed}</p>
                      <p>{m.embedQuestion}</p>
                      <div className="mt-2 flex gap-2">
                        {(['yes', 'no'] as const).map((a) => (
                          <button
                            key={a}
                            type="button"
                            aria-pressed={log[`${i}-embed`] === a}
                            onClick={() => {
                              setLog((old) => ({ ...old, [`${i}-embed`]: a }))
                              setCopyState('idle')
                            }}
                            className="min-h-11 min-w-16 bg-tile px-4 font-semibold hover:bg-line aria-pressed:bg-yellow aria-pressed:text-ink"
                          >
                            {m[a]}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <p>
                    <a
                      href={drive.externalUrl(item.ref)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-11 items-center font-semibold underline decoration-2 underline-offset-[6px]"
                    >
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
            <button type="button" onClick={copy} className="min-h-14 bg-yellow px-7 text-lg font-semibold text-ink">
              {copyState === 'done' ? m.copied : m.copy}
            </button>
            <p role="status" className="mt-3 text-meta text-muted">
              {copyState === 'failed' ? m.copyFailed : m.resultHint}
            </p>
            {copyState === 'failed' && (
              <pre className="mt-3 select-all overflow-x-auto bg-tile p-4 text-meta">{report()}</pre>
            )}
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  )
}

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigationType } from 'react-router'
import { people } from '~/data/people'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { batchesOf } from '~/lib/directory'
import { Chips } from './chips'
import { Sign } from './icons'
import { Roll } from './roll'

const batches = batchesOf(people)

// Whoever comes back from a person finds the row as they left it.
let wasOpen = false

/** One batch at a time. The button unfolds a row of numbers, and wears the chosen one. */
export function Batches({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const m = useLanguage().t.people
  const back = useNavigationType() === 'POP'
  const [open, setOpen] = useState(() => back && wasOpen)
  useEffect(() => void (wasOpen = open), [open])
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => arrive(button.current), [])
  const row = useId()
  const kin = value === 'home' || value === 'friend' ? m.kin[value] : undefined

  const close = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    setOpen(false)
    button.current!.focus()
  }
  return (
    <>
      <button
        type="button"
        className="which up"
        data-chosen={value || undefined}
        aria-expanded={open}
        aria-controls={row}
        lang={kin && 'id'}
        ref={button}
        onClick={() => setOpen(!open)}
      >
        <Roll text={kin ?? (value ? m.batch(Number(value)) : m.everyBatch)} />
        <Sign of="down" />
      </button>
      <div className={open ? 'batches open' : 'batches'} id={row} inert={!open} onKeyDown={close}>
        <div>
          <Chips
            name="batch"
            label={m.byBatch}
            choices={[
              { value: '', label: m.everyBatch },
              ...batches.map((b) => ({
                value: String(b),
                label:
                  typeof b === 'number' ? (
                    <>
                      <b className="vh">{m.batch(b)}</b>
                      <bdi aria-hidden="true">{String(b).padStart(2, '0')}</bdi>
                    </>
                  ) : (
                    <bdi lang="id">{m.kin[b]}</bdi>
                  ),
              })),
            ]}
            value={value}
            onChange={onChange}
          />
        </div>
      </div>
    </>
  )
}

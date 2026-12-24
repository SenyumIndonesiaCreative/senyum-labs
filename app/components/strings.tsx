import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { isLoud, setLoud } from '~/lib/sound'
import { Edge } from './edge'
import { Tone } from './icons'
import { Rise } from './rise'
import { Roll } from './roll'
import { Rope, type Pluck } from './rope'

const NOTES = [220, 261.6, 329.6, 392] // a small, friendly chord; the footer has the fifth note

/** The house rules hang on four strings. */
export function Strings() {
  const { t } = useLanguage()
  const m = t.lines
  const [sound, setSound] = useState(isLoud)
  const ropes = useRef<(Pluck | null)[]>([])
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const toggle = () => {
    setSound(setLoud(!sound))
    timers.current = ropes.current.map((rope, i) => setTimeout(() => rope?.pluck(0.3 + i * 0.13), i * 130))
  }

  return (
    <>
      <Edge />
      <section className="rules" id="lines" aria-labelledby="lines-title">
        <div className="top">
          <div>
            <Rise as="h2" id="lines-title">
              {m.title}
            </Rise>
            <p className="up" ref={arrive}>
              {m.body}
            </p>
          </div>
          <button type="button" className="pill line up" ref={arrive} onClick={toggle}>
            <Tone on={sound} />
            <Roll text={sound ? m.soundOff : m.soundOn} up={sound} />
          </button>
        </div>
        {m.rules.map((rule, i) => (
          <div key={i}>
            <Rope
              note={NOTES[i]!}
              handle={(rope) => {
                ropes.current[i] = rope
              }}
            />
            <div className="rule">
              <Rise as="h3">{rule.title}</Rise>
              <p className="up" ref={arrive}>
                {rule.body}
              </p>
            </div>
          </div>
        ))}
      </section>
    </>
  )
}

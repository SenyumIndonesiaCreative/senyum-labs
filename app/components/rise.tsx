import { Children, type ComponentProps, type CSSProperties, type ReactNode } from 'react'
import { arrive } from '~/lib/arrive'

/** Splits text into words that can move one by one. Anything that isn't text stays as it is. */
function inWords(children: ReactNode) {
  let n = 0
  return Children.toArray(children).flatMap((child, i): ReactNode[] =>
    typeof child !== 'string'
      ? [child]
      : child.split(/([ \n]+)/).map((word, j) =>
          word.trim() ? (
            <span className="w" key={`${i}.${j}`}>
              <span style={{ '--n': n++ } as CSSProperties}>{word}</span>
            </span>
          ) : (
            word && ' '
          ),
        ),
  )
}

type Tag = 'h1' | 'h2' | 'h3' | 'p'

/**
 * A heading whose words climb out of their own line. With `late`, whoever owns
 * the heading adds the class `in` at the right moment.
 */
export function Rise<T extends Tag>({
  as,
  late = false,
  className,
  children,
  ...rest
}: { as: T; late?: boolean; className?: string; children: ReactNode } & Omit<ComponentProps<'h1'>, 'className'>) {
  const Heading = as as 'h1'
  return (
    <Heading ref={late ? undefined : arrive} className={className ? `rise ${className}` : 'rise'} {...rest}>
      {inWords(children)}
    </Heading>
  )
}

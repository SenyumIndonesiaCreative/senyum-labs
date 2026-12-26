import type { MouseEvent, Ref } from 'react'
import { Link, useLocation, useNavigate, type LinkProps } from 'react-router'
import { useLanguage } from '~/i18n'
import { topOf, travel } from '~/lib/motion'
import { plainWay } from '~/lib/ways'

/**
 * A link to a page or to a section of one. When that page is already open it
 * scrolls there smoothly; otherwise the pages melt into each other.
 */
export function HereLink({
  to,
  onClick,
  ...rest
}: Omit<LinkProps, 'to'> & { to: string; ref?: Ref<HTMLAnchorElement> }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { way } = useLanguage()
  const [path = '/', id] = to.split('#')
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || plainWay(path) !== plainWay(pathname) || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    void navigate(way(to), { preventScrollReset: true, replace: true })
    const target = id && document.getElementById(id)
    travel(target ? topOf(target) : 0)
  }
  return <Link to={way(to)} viewTransition onClick={click} {...rest} />
}

import type { MouseEvent } from 'react'
import { Link, useLocation, useNavigate, type LinkProps } from 'react-router'
import { calm } from '~/garis/stage'

/**
 * A link to a page or to a section of one. When that page is already open it
 * scrolls there smoothly; otherwise the pages melt into each other.
 */
export function HereLink({ to, onClick, ...rest }: Omit<LinkProps, 'to'> & { to: string }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [path = '/', id] = to.split('#')
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || path !== pathname || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    void navigate(to, { preventScrollReset: true, replace: true })
    const behavior = calm.matches ? 'auto' : 'smooth'
    const target = id && document.getElementById(id)
    if (target) target.scrollIntoView({ behavior })
    else scrollTo({ top: 0, behavior })
  }
  return <Link to={to} viewTransition onClick={click} {...rest} />
}

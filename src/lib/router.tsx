import { useEffect, useState } from 'react'

export function useHash(): string {
  const [h, setH] = useState(() => window.location.hash.slice(1) || '/')
  useEffect(() => {
    const f = () => { setH(window.location.hash.slice(1) || '/'); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  return h
}
export function go(path: string) { window.location.hash = path }
export function Link({ to, children, className = '', ...rest }: { to: string; children: React.ReactNode; className?: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a href={`#${to}`} className={className} {...rest}>{children}</a>
}

export function useQuery(): URLSearchParams {
  const h = useHash()
  return new URLSearchParams(h.includes('?') ? h.slice(h.indexOf('?') + 1) : '')
}
export function setQuery(path: string, q: Record<string, string | null>) {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(q)) if (v) p.set(k, v)
  const s = p.toString()
  window.history.replaceState(null, '', `#${path}${s ? `?${s}` : ''}`)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

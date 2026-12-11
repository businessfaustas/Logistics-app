import { useEffect, useRef, useState } from 'react'
import { animate, motion, MotionConfig, useReducedMotion, type Variants } from 'framer-motion'
import { money } from '../lib/format'

/** One rhythm for the whole app: short, ease-out, never blocking. */
export const EASE = [0.22, 1, 0.36, 1] as const
export const DUR = { fast: 0.15, base: 0.2 }

export function MotionRoot({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user" transition={{ duration: DUR.base, ease: EASE }}>{children}</MotionConfig>
}

/** Route content: fades and rises 6px. Keyed by the caller. */
export function Page({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
      {children}
    </motion.div>
  )
}

const list: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.04 } } }
const item: Variants = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }

/** Entrance stagger (40 ms per item). Use Stagger as the wrapper and Rise for each child. */
export function Stagger({ as = 'div', className, children }: { as?: 'div' | 'ul'; className?: string; children: React.ReactNode }) {
  const C = as === 'ul' ? motion.ul : motion.div
  return <C variants={list} initial="hidden" animate="show" className={className}>{children}</C>
}
export function Rise({ as = 'div', className, children, layout }: { as?: 'div' | 'li'; className?: string; children: React.ReactNode; layout?: boolean }) {
  const C = as === 'li' ? motion.li : motion.div
  return <C variants={item} className={className} layout={layout ? 'position' : undefined}>{children}</C>
}

/** Money that tweens to its new value (no tween under reduced motion). */
export function AnimatedMoney({ cents }: { cents: number }) {
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(cents)
  const from = useRef(cents)
  useEffect(() => {
    if (reduce || from.current === cents) { from.current = cents; setShown(cents); return }
    const c = animate(from.current, cents, { duration: 0.4, ease: EASE, onUpdate: (v) => setShown(Math.round(v)) })
    from.current = cents
    return () => c.stop()
  }, [cents, reduce])
  return <>{money(shown)}</>
}

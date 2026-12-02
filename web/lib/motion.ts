import type { Transition, Variants } from 'motion/react'

// Weighty spring for entrances, dialogs and the workload arc.
export const spring: Transition = { type: 'spring', stiffness: 100, damping: 20 }

// Snappy spring where the UI answers the hand: drag, card glide, menus, the filter pill.
export const snap: Transition = { type: 'spring', stiffness: 260, damping: 24 }

// "House entrance": a heavy fade up out of a blur. Use on a parent with `staggerChildren` to stagger lanes.
export const houseVariants: Variants = {
  hidden: { opacity: 0, y: 16, filter: 'blur(12px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: spring },
}

export const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1 } },
}

// Cards rise slightly on hover and sink on press.
export const liftable = {
  whileHover: { y: -2 },
  whileTap: { scale: 0.985 },
} as const

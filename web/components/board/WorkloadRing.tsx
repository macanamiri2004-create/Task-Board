'use client'

import { motion } from 'motion/react'
import { WORKLOAD_FULL, workloadFraction } from '@/lib/board'
import { toFaDigits } from '@/lib/digits'
import { fa } from '@/lib/fa'
import { spring } from '@/lib/motion'

// Open tasks against WORKLOAD_FULL. The number in the middle carries the value; the arc is the glance.
export function WorkloadRing({ open }: { open: number }) {
  return (
    <div
      role="img"
      aria-label={`${fa.lane.workload}: ${fa.lane.workloadValue(open, WORKLOAD_FULL)}`}
      className="relative grid size-11 shrink-0 place-items-center"
    >
      <svg aria-hidden viewBox="0 0 40 40" className="absolute inset-0 -rotate-90">
        <circle cx="20" cy="20" r="16.5" fill="none" strokeWidth="2.5" className="stroke-ink/10" />
        <motion.circle
          cx="20"
          cy="20"
          r="16.5"
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="stroke-accent-ink"
          initial={false}
          animate={{ pathLength: workloadFraction(open), opacity: open === 0 ? 0 : 1 }}
          transition={spring}
        />
      </svg>
      <span aria-hidden className="text-[0.8125rem] font-medium">
        {toFaDigits(open)}
      </span>
    </div>
  )
}

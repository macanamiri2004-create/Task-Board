import { Prohibit, CheckCircle, CircleDashed, Play, type Icon } from '@phosphor-icons/react'
import { STATUS_STYLE, toneClasses } from '@/lib/semantic'
import type { Status } from '@/lib/types'

// Like priority, status always has an icon and a label, never color alone.
export const STATUS_ICON: Record<Status, Icon> = {
  todo: CircleDashed,
  doing: Play,
  blocked: Prohibit,
  done: CheckCircle,
}

export const statusClasses = (status: Status): string => toneClasses(STATUS_STYLE[status])

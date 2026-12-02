import { WarningCircle } from '@phosphor-icons/react'
import { Bezel } from '@/components/ui/Bezel'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { errorMessage } from '@/lib/api'
import { fa } from '@/lib/fa'

const SKELETON_LANES = 3
const SKELETON_CARDS = 3

// Shimmering placeholders shaped like the real lanes (bezel, header, cards), so the board does not jump when data arrives.
export function BoardSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex h-full gap-4 overflow-hidden">
      <span className="sr-only">{fa.common.loading}</span>
      {Array.from({ length: SKELETON_LANES }, (_, lane) => (
        <Bezel key={lane} className={`h-full ${lane === 0 ? 'flex-[1.15]' : 'flex-1 max-lg:hidden'}`} coreClassName="flex flex-col gap-2 overflow-hidden p-2">
          <div className="flex items-center gap-3 px-3 pt-3 pb-3">
            <Skeleton className="size-11 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-16" />
            </div>
            <Skeleton className="size-11 rounded-full" />
          </div>
          {Array.from({ length: SKELETON_CARDS - lane }, (_, card) => (
            <Skeleton key={card} className="h-35 rounded-card" />
          ))}
        </Bezel>
      ))}
    </div>
  )
}

export function BoardError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div className="grid h-full place-items-center">
      <Bezel role="alert" className="max-w-sm" coreClassName="flex flex-col items-center gap-4 p-8 text-center">
        <WarningCircle aria-hidden className="size-8 text-danger" />
        <p className="font-semibold">{fa.board.loadFailed}</p>
        <p className="text-sm text-fg-muted">{errorMessage(error)}</p>
        <Button variant="primary" onClick={onRetry}>
          {fa.common.retry}
        </Button>
      </Bezel>
    </div>
  )
}

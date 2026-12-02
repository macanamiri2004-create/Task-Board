'use client'

import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { relativeTimeLabel } from '@/lib/date'
import { activitySentence, fa } from '@/lib/fa'
import { useTaskDetail } from '@/lib/hooks'

// Newest first. The API returns oldest -> newest and caps history at 100 entries.
// A hairline runs down the inline start edge as the connector; each entry is its sentence plus its time on a muted line.
export function ActivityTimeline({ taskId, rev }: { taskId: string; rev: number }) {
  const detail = useTaskDetail(taskId, rev)

  if (detail.isPending) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
      </div>
    )
  }

  if (detail.isError) {
    return (
      <div role="alert" className="flex items-center gap-3 text-sm text-danger">
        {fa.task.activityLoadFailed}
        <Button size="sm" onClick={() => detail.refetch()}>
          {fa.common.retry}
        </Button>
      </div>
    )
  }

  const entries = [...detail.data.activity].reverse()
  if (entries.length === 0) return <p className="text-sm text-fg-muted">{fa.task.noActivity}</p>

  return (
    <ol className="scrollbar-thin-dark flex max-h-52 flex-col gap-4 overflow-y-auto border-s border-line ps-4">
      {entries.map((entry) => (
        <li key={`${entry.at}-${entry.type}`} className="text-sm">
          <p>{activitySentence(entry)}</p>
          <time dateTime={entry.at} className="block text-[0.8125rem] text-fg-muted">
            {relativeTimeLabel(entry.at)}
          </time>
        </li>
      ))}
    </ol>
  )
}

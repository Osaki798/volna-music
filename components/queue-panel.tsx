'use client'

import { useMemo } from 'react'
import { ListMusic, X } from 'lucide-react'
import { CoverImage } from '@/components/cover'
import { PlayingBars } from '@/components/playing-bars'
import { formatTime, formatTotalDuration } from '@/lib/format'
import type { Track } from '@/lib/library-db'

type QueuePanelProps = {
  queue: string[]
  tracks: Track[]
  currentId: string | null
  isPlaying: boolean
  onJump: (trackId: string) => void
  onRemove: (trackId: string) => void
}

export function QueuePanel({ queue, tracks, currentId, isPlaying, onJump, onRemove }: QueuePanelProps) {
  const trackMap = useMemo(() => new Map(tracks.map((track) => [track.id, track])), [tracks])
  const items = useMemo(
    () => queue.map((id) => trackMap.get(id)).filter((track): track is Track => !!track),
    [queue, trackMap],
  )
  const currentIndex = items.findIndex((track) => track.id === currentId)
  const current = currentIndex >= 0 ? items[currentIndex] : null
  const upcoming = currentIndex >= 0 ? items.slice(currentIndex + 1) : items
  const upcomingTotal = formatTotalDuration(upcoming.reduce((sum, track) => sum + (track.duration || 0), 0))

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border px-5 py-10 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-surface text-accent">
          <ListMusic className="size-6" aria-hidden="true" />
        </span>
        <p className="mt-3 text-sm font-medium">Очередь пуста</p>
        <p className="mx-auto mt-1 max-w-xs text-[13px] leading-relaxed text-muted-foreground text-pretty">
          Запустите трек или плейлист — очередь соберётся сама. А через меню трека его можно поставить следующим.
        </p>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="shrink-0 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground/80">
        Сейчас играет
      </p>
      {current ? (
        <div className="mt-2 flex shrink-0 items-center gap-3 rounded-2xl border border-accent/30 bg-accent/[0.07] px-2.5 py-2">
          <span className="relative block size-11 shrink-0 overflow-hidden rounded-xl ring-1 ring-foreground/10">
            <CoverImage id={current.id} hasCover={current.hasCover} title={current.title} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[0.95rem] font-medium text-accent">{current.title}</span>
            <span className="mt-0.5 block truncate text-[0.8rem] text-muted-foreground">
              {current.artist || 'Без исполнителя'}
            </span>
          </span>
          <PlayingBars paused={!isPlaying} className="mr-2" />
        </div>
      ) : (
        <p className="mt-2 shrink-0 rounded-2xl border border-dashed border-border px-4 py-3 text-[13px] text-muted-foreground">
          Сейчас ничего не играет — выберите трек из очереди.
        </p>
      )}

      <div className="mt-4 flex shrink-0 items-baseline justify-between gap-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground/80">
          Далее · {upcoming.length}
        </p>
        {upcomingTotal && <p className="text-xs text-muted-foreground">{upcomingTotal}</p>}
      </div>

      {upcoming.length === 0 ? (
        <p className="mt-2 rounded-2xl border border-dashed border-border px-4 py-4 text-[13px] leading-relaxed text-muted-foreground">
          Дальше в очереди пусто. Добавьте треки через меню у трека или запустите подборку.
        </p>
      ) : (
        <ul className="scroll-slim mt-2 flex flex-col gap-0.5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1.5">
          {upcoming.map((track) => (
            <li key={track.id} className="group flex items-center rounded-2xl transition-colors hover:bg-surface/70">
              <button
                type="button"
                onClick={() => onJump(track.id)}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-2.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
              >
                <span className="relative block size-11 shrink-0 overflow-hidden rounded-xl ring-1 ring-foreground/10">
                  <CoverImage id={track.id} hasCover={track.hasCover} title={track.title} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.95rem] font-medium leading-snug">{track.title}</span>
                  <span className="mt-0.5 block truncate text-[0.8rem] text-muted-foreground">
                    {track.artist || 'Без исполнителя'}
                  </span>
                </span>
                <span className="shrink-0 pl-2 text-xs tabular-nums text-muted-foreground">
                  {track.duration > 0 ? formatTime(track.duration) : '—'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onRemove(track.id)}
                aria-label={`Убрать трек «${track.title}» из очереди`}
                className="mr-1.5 grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground/70 transition-colors hover:bg-destructive/15 hover:text-destructive focus-visible:outline-2 focus-visible:outline-accent"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

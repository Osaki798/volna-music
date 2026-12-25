'use client'

import { Loader2, Pause, Play } from 'lucide-react'
import { CoverImage } from '@/components/cover'
import type { Track } from '@/lib/library-db'
import { cn } from '@/lib/utils'

type MiniPlayerProps = {
  visible: boolean
  track: Track | null
  isPlaying: boolean
  isBuffering: boolean
  progress: number
  onToggle: () => void
  onOpen: () => void
}

export function MiniPlayer({ visible, track, isPlaying, isBuffering, progress, onToggle, onOpen }: MiniPlayerProps) {
  const percent = Math.max(0, Math.min(100, progress * 100))

  return (
    <div
      className={cn(
        'fixed inset-x-3 bottom-3 z-40 transition-all duration-300 ease-out lg:hidden',
        visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0',
      )}
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      inert={!visible}
      aria-hidden={!visible}
    >
      <div className="relative overflow-hidden rounded-2xl border border-border bg-surface-2/95 shadow-[0_24px_50px_-20px_rgb(0_0_0/0.9)] backdrop-blur-xl">
        <div className="absolute inset-x-0 top-0 h-0.5 bg-foreground/10" aria-hidden="true">
          <div className="h-full rounded-r-full bg-accent transition-[width] duration-300" style={{ width: `${percent}%` }} />
        </div>

        <div className="flex items-center gap-2 p-2">
          <button
            type="button"
            onClick={onOpen}
            aria-label="Открыть плеер"
            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span className="relative block size-10 shrink-0 overflow-hidden rounded-lg ring-1 ring-foreground/10">
              {track && <CoverImage id={track.id} hasCover={track.hasCover} title={track.title} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{track?.title ?? 'Ничего не играет'}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {track ? track.artist || 'Без исполнителя' : 'Выберите трек'}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={onToggle}
            aria-label={isPlaying ? 'Пауза' : 'Воспроизвести'}
            disabled={!track}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-40"
          >
            {isBuffering && isPlaying ? (
              <Loader2 className="size-5 animate-spin" aria-hidden="true" />
            ) : isPlaying ? (
              <Pause className="size-5" fill="currentColor" aria-hidden="true" />
            ) : (
              <Play className="size-5 translate-x-0.5" fill="currentColor" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

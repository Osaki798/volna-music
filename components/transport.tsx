'use client'

import { Loader2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from 'lucide-react'
import type { RepeatMode } from '@/lib/library-db'
import { cn } from '@/lib/utils'

type TransportProps = {
  isPlaying: boolean
  isBuffering: boolean
  canPlay: boolean
  canStep: boolean
  shuffle: boolean
  repeat: RepeatMode
  onToggle: () => void
  onNext: () => void
  onPrev: () => void
  onToggleShuffle: () => void
  onCycleRepeat: () => void
}

const ghostButton =
  'relative grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-35'

const repeatLabels: Record<RepeatMode, string> = {
  off: 'Повтор выключен',
  all: 'Повтор всей очереди',
  one: 'Повтор одного трека',
}

export function Transport({
  isPlaying,
  isBuffering,
  canPlay,
  canStep,
  shuffle,
  repeat,
  onToggle,
  onNext,
  onPrev,
  onToggleShuffle,
  onCycleRepeat,
}: TransportProps) {
  return (
    <div className="flex items-center justify-between gap-1 sm:justify-center sm:gap-4">
      <button
        type="button"
        aria-label="Перемешать очередь"
        aria-pressed={shuffle}
        onClick={onToggleShuffle}
        className={cn(ghostButton, shuffle && 'text-accent hover:text-accent')}
      >
        <Shuffle className="size-[1.1rem]" aria-hidden="true" />
        {shuffle && <span className="absolute bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-accent" aria-hidden="true" />}
      </button>

      <button type="button" aria-label="Предыдущий трек" onClick={onPrev} disabled={!canStep} className={ghostButton}>
        <SkipBack className="size-5" fill="currentColor" aria-hidden="true" />
      </button>

      <button
        type="button"
        aria-label={isPlaying ? 'Пауза' : 'Воспроизвести'}
        onClick={onToggle}
        disabled={!canPlay}
        className="grid size-16 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground transition duration-150 hover:brightness-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-40 [box-shadow:0_14px_38px_-16px_var(--accent)]"
      >
        {isBuffering && isPlaying ? (
          <Loader2 className="size-6 animate-spin" aria-hidden="true" />
        ) : isPlaying ? (
          <Pause className="size-6" fill="currentColor" aria-hidden="true" />
        ) : (
          <Play className="size-6 translate-x-0.5" fill="currentColor" aria-hidden="true" />
        )}
      </button>

      <button type="button" aria-label="Следующий трек" onClick={onNext} disabled={!canStep} className={ghostButton}>
        <SkipForward className="size-5" fill="currentColor" aria-hidden="true" />
      </button>

      <button
        type="button"
        aria-label={repeatLabels[repeat]}
        aria-pressed={repeat !== 'off'}
        onClick={onCycleRepeat}
        className={cn(ghostButton, repeat !== 'off' && 'text-accent hover:text-accent')}
      >
        {repeat === 'one' ? <Repeat1 className="size-[1.1rem]" aria-hidden="true" /> : <Repeat className="size-[1.1rem]" aria-hidden="true" />}
        {repeat !== 'off' && <span className="absolute bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-accent" aria-hidden="true" />}
      </button>
    </div>
  )
}

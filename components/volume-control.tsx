'use client'

import type { CSSProperties } from 'react'
import { Volume1, Volume2, VolumeX } from 'lucide-react'
import { cn } from '@/lib/utils'

type VolumeControlProps = {
  volume: number
  onChange: (value: number) => void
  className?: string
}

export function VolumeControl({ volume, onChange, className }: VolumeControlProps) {
  const percent = Math.round(volume * 100)
  const Icon = volume <= 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <button
        type="button"
        aria-label={volume > 0 ? 'Выключить звук' : 'Включить звук'}
        onClick={() => onChange(volume > 0 ? 0 : 0.8)}
        className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Icon className="size-[1.15rem]" aria-hidden="true" />
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={volume}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label="Громкость"
        aria-valuetext={`${percent}%`}
        className="range range-sm min-w-0 flex-1"
        style={{ '--fill': `${percent}%` } as CSSProperties}
      />
      <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{percent}%</span>
    </div>
  )
}

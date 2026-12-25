'use client'

import { useRef, useState, type CSSProperties } from 'react'
import { formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'

type SeekBarProps = {
  current: number
  duration: number
  onSeek: (time: number) => void
  disabled?: boolean
  className?: string
}

export function SeekBar({ current, duration, onSeek, disabled, className }: SeekBarProps) {
  const [dragValue, setDragValue] = useState<number | null>(null)
  const draggingRef = useRef(false)
  const pendingRef = useRef<number | null>(null)

  const max = duration > 0 ? duration : 0
  const value = Math.min(max, Math.max(0, dragValue ?? current))
  const percent = max > 0 ? (value / max) * 100 : 0
  const inactive = disabled || max <= 0

  return (
    <div className={cn('flex items-center gap-3', className)}>
      <span className="w-12 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{formatTime(value)}</span>
      <input
        type="range"
        min={0}
        max={max || 1}
        step={0.1}
        value={value}
        disabled={inactive}
        aria-label="Позиция воспроизведения"
        aria-valuetext={`${formatTime(value)} из ${formatTime(max)}`}
        className="range min-w-0 flex-1 disabled:opacity-50"
        style={{ '--fill': `${percent}%` } as CSSProperties}
        onChange={(event) => {
          const next = Number(event.target.value)
          if (draggingRef.current) {
            pendingRef.current = next
            setDragValue(next)
          } else {
            onSeek(next)
          }
        }}
        onPointerDown={() => {
          draggingRef.current = true
        }}
        onPointerUp={() => {
          draggingRef.current = false
          if (pendingRef.current !== null) {
            const next = pendingRef.current
            pendingRef.current = null
            setDragValue(null)
            onSeek(next)
          }
        }}
        onPointerCancel={() => {
          draggingRef.current = false
          pendingRef.current = null
          setDragValue(null)
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
            event.preventDefault()
            onSeek(Math.min(max, value + 5))
          } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
            event.preventDefault()
            onSeek(Math.max(0, value - 5))
          }
        }}
      />
      <span className="w-12 shrink-0 text-xs tabular-nums text-muted-foreground">{formatTime(max)}</span>
    </div>
  )
}

'use client'

import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Moon, Music2, SlidersVertical, Timer } from 'lucide-react'
import { Sheet } from '@/components/sheet'
import type { SleepTimer } from '@/hooks/use-player'
import { EQ_BANDS, EQ_MAX, EQ_MIN, EQ_PRESETS, eqPresetName, type EqSettings } from '@/lib/eq'
import { formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'

type PlayerToolsProps = {
  eq: EqSettings
  sleepTimer: SleepTimer
  sleepRemaining: number | null
  onToggleEq: () => void
  onSelectEqPreset: (presetId: string) => void
  onSetEqBand: (index: number, gain: number) => void
  onSetSleepTimer: (minutes: number | 'track') => void
  onCancelSleepTimer: () => void
  className?: string
}

const SLEEP_OPTIONS = [5, 10, 15, 30, 45, 60] as const
const EQ_RANGE = EQ_MAX - EQ_MIN

const toolButton =
  'inline-flex h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl border px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
const toolButtonIdle = 'border-border bg-surface text-muted-foreground hover:border-foreground/20 hover:text-foreground'
const toolButtonActive = 'border-accent/40 bg-accent/10 text-accent hover:bg-accent/15 hover:text-accent'

function formatGain(value: number) {
  if (value === 0) return '0'
  return value > 0 ? `+${value}` : `${value}`
}

export function PlayerTools({
  eq,
  sleepTimer,
  sleepRemaining,
  onToggleEq,
  onSelectEqPreset,
  onSetEqBand,
  onSetSleepTimer,
  onCancelSleepTimer,
  className,
}: PlayerToolsProps) {
  const [eqOpen, setEqOpen] = useState(false)
  const [sleepOpen, setSleepOpen] = useState(false)

  const eqActive = eq.enabled
  const timerActive = sleepTimer !== null
  const timerLabel = !sleepTimer
    ? 'Таймер сна'
    : sleepTimer.mode === 'track'
      ? 'До конца трека'
      : sleepRemaining !== null
        ? `Таймер · ${formatTime(sleepRemaining)}`
        : 'Таймер сна'

  return (
    <>
      <div className={cn('flex gap-2', className)}>
        <button
          type="button"
          onClick={() => setEqOpen(true)}
          aria-pressed={eqActive}
          aria-haspopup="dialog"
          className={cn(toolButton, eqActive ? toolButtonActive : toolButtonIdle)}
        >
          <SlidersVertical className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Эквалайзер</span>
          {eqActive && <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />}
        </button>
        <button
          type="button"
          onClick={() => setSleepOpen(true)}
          aria-pressed={timerActive}
          aria-haspopup="dialog"
          className={cn(toolButton, timerActive ? toolButtonActive : toolButtonIdle)}
        >
          <Timer className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate tabular-nums">{timerLabel}</span>
        </button>
      </div>

      <Sheet
        open={eqOpen}
        onClose={() => setEqOpen(false)}
        title="Эквалайзер"
        subtitle={eqActive ? `Включён · ${eqPresetName(eq)}` : 'Выключен · звук без обработки'}
      >
        <div className="flex items-center justify-between gap-4">
          <p className="text-[13px] leading-relaxed text-muted-foreground text-pretty">
            Подстройте тембр под наушники, колонку или настроение.
          </p>
          <button
            type="button"
            role="switch"
            aria-checked={eq.enabled}
            aria-label="Эквалайзер включён"
            onClick={onToggleEq}
            className={cn(
              'relative h-7 w-12 shrink-0 rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              eq.enabled ? 'border-accent/50 bg-accent' : 'border-border bg-surface',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'absolute top-1/2 size-5 -translate-y-1/2 rounded-full shadow-[0_2px_6px_rgb(0_0_0/0.45)] transition-all duration-200',
                eq.enabled ? 'left-[1.55rem] bg-accent-foreground' : 'left-1 bg-foreground',
              )}
            />
          </button>
        </div>

        <div role="group" aria-label="Пресеты эквалайзера" className="mt-4 flex flex-wrap gap-2">
          {EQ_PRESETS.map((preset) => {
            const active = eq.enabled && eq.preset === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectEqPreset(preset.id)}
                className={cn(
                  'h-9 rounded-full border px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  active
                    ? 'border-accent/50 bg-accent/15 text-accent'
                    : 'border-border bg-surface text-muted-foreground hover:border-foreground/20 hover:text-foreground',
                )}
              >
                {preset.name}
              </button>
            )
          })}
        </div>

        <div className="mt-5 rounded-2xl border border-border bg-surface px-3 pb-1 pt-4">
          <div className="flex items-baseline justify-between gap-3 px-1">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground/80">Полосы · дБ</p>
            <span className="truncate text-[11px] text-muted-foreground/80">{eqPresetName(eq)}</span>
          </div>
          <div className="relative mt-3">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-5 top-24 h-px bg-foreground/10"
            />
            <div className="relative flex items-stretch justify-between gap-1">
              {EQ_BANDS.map((band, index) => (
                <BandSlider
                  key={band.freq}
                  label={band.label}
                  value={eq.gains[index] ?? 0}
                  dimmed={!eq.enabled}
                  onChange={(gain) => onSetEqBand(index, gain)}
                />
              ))}
            </div>
          </div>
          <p className="pb-2 pt-1 text-center text-[11px] text-muted-foreground/70">
            Тяните ползунок вверх или вниз — значения в децибелах
          </p>
        </div>
      </Sheet>

      <Sheet
        open={sleepOpen}
        onClose={() => setSleepOpen(false)}
        title="Таймер сна"
        subtitle={sleepTimer ? 'Плеер остановится сам' : 'Плавно затихнет и поставит паузу'}
      >
        {sleepTimer && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-accent/35 bg-accent/10 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <Moon className="size-5 shrink-0 text-accent" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-accent/85">
                  {sleepTimer.mode === 'track' ? 'До конца трека' : 'Осталось'}
                </p>
                {sleepTimer.mode === 'track' ? (
                  <p className="mt-1 text-sm font-medium leading-tight">После текущего трека</p>
                ) : (
                  <p className="mt-1 font-display text-2xl font-semibold leading-none tabular-nums">
                    {formatTime(sleepRemaining ?? 0)}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onCancelSleepTimer}
              className="h-9 shrink-0 rounded-full border border-border bg-surface px-3.5 text-[13px] font-medium text-foreground transition-colors hover:border-destructive/40 hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Выключить
            </button>
          </div>
        )}

        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground/80">
          Через сколько остановить
        </p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {SLEEP_OPTIONS.map((minutes) => (
            <button
              key={minutes}
              type="button"
              onClick={() => {
                onSetSleepTimer(minutes)
                setSleepOpen(false)
              }}
              className="h-12 rounded-xl border border-border bg-surface text-sm font-medium tabular-nums transition-colors hover:border-accent/40 hover:bg-accent/10 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {minutes} мин
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            onSetSleepTimer('track')
            setSleepOpen(false)
          }}
          className="mt-2 flex h-12 w-full items-center gap-3 rounded-xl border border-border bg-surface px-4 text-left text-sm font-medium transition-colors hover:border-accent/40 hover:bg-accent/10 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Music2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          До конца текущего трека
        </button>
        <p className="mt-4 text-[13px] leading-relaxed text-muted-foreground text-pretty">
          В последние секунды громкость плавно снизится до нуля, и воспроизведение встанет на паузу. Таймер продолжает
          идти, даже если поставить плеер на паузу.
        </p>
      </Sheet>
    </>
  )
}

type BandSliderProps = {
  label: string
  value: number
  dimmed: boolean
  onChange: (gain: number) => void
}

function BandSlider({ label, value, dimmed, onChange }: BandSliderProps) {
  const railRef = useRef<HTMLDivElement>(null)
  const draggingRef = useRef(false)

  const setFromClientY = (clientY: number) => {
    const rail = railRef.current
    if (!rail) return
    const rect = rail.getBoundingClientRect()
    if (rect.height <= 0) return
    const ratio = 1 - Math.min(1, Math.max(0, (clientY - rect.top) / rect.height))
    onChange(Math.round(EQ_MIN + ratio * EQ_RANGE))
  }

  const percent = ((value - EQ_MIN) / EQ_RANGE) * 100
  const fillBottom = Math.min(percent, 50)
  const fillHeight = Math.abs(percent - 50)

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    draggingRef.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.focus({ preventScroll: true })
    setFromClientY(event.clientY)
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    setFromClientY(event.clientY)
  }

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let next = value
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') next = value + 1
    else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') next = value - 1
    else if (event.key === 'PageUp') next = value + 4
    else if (event.key === 'PageDown') next = value - 4
    else if (event.key === 'Home') next = EQ_MIN
    else if (event.key === 'End') next = EQ_MAX
    else return
    event.preventDefault()
    onChange(Math.max(EQ_MIN, Math.min(EQ_MAX, next)))
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col items-center">
      <span
        className={cn(
          'flex h-6 items-center text-xs font-medium tabular-nums',
          value !== 0 ? 'text-accent' : 'text-muted-foreground',
        )}
      >
        {formatGain(value)}
      </span>
      <div
        ref={railRef}
        role="slider"
        tabIndex={0}
        aria-label={`Полоса ${label} герц`}
        aria-orientation="vertical"
        aria-valuemin={EQ_MIN}
        aria-valuemax={EQ_MAX}
        aria-valuenow={value}
        aria-valuetext={`${formatGain(value)} децибел`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
        className="relative h-36 w-full cursor-ns-resize touch-none select-none rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        <span
          aria-hidden="true"
          className="absolute bottom-2 left-1/2 top-2 w-1 -translate-x-1/2 rounded-full bg-foreground/10"
        />
        <span
          aria-hidden="true"
          className="absolute left-1/2 w-1 -translate-x-1/2 rounded-full bg-accent"
          style={{
            bottom: `calc(0.5rem + (100% - 1rem) * ${fillBottom / 100})`,
            height: `calc((100% - 1rem) * ${fillHeight / 100})`,
            opacity: dimmed ? 0.45 : 1,
          }}
        />
        <span
          aria-hidden="true"
          className={cn(
            'absolute left-1/2 size-5 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-surface bg-foreground shadow-[0_2px_10px_rgb(0_0_0/0.6)]',
            dimmed && 'opacity-70',
          )}
          style={{ bottom: `calc(0.5rem + (100% - 1rem) * ${percent / 100})` }}
        />
      </div>
      <span className="flex h-6 items-center text-[11px] font-medium tracking-wide text-muted-foreground">
        {label}
      </span>
    </div>
  )
}

'use client'

import { CoverImage } from '@/components/cover'
import { PlayerTools } from '@/components/player-tools'
import { SeekBar } from '@/components/seek-bar'
import { Transport } from '@/components/transport'
import { Visualizer } from '@/components/visualizer'
import { VolumeControl } from '@/components/volume-control'
import { WaveMark } from '@/components/wave-mark'
import type { SleepTimer } from '@/hooks/use-player'
import type { EqSettings } from '@/lib/eq'
import type { RepeatMode, Track } from '@/lib/library-db'

type NowPlayingProps = {
  track: Track | null
  isPlaying: boolean
  isBuffering: boolean
  currentTime: number
  duration: number
  volume: number
  shuffle: boolean
  repeat: RepeatMode
  analyser: AnalyserNode | null
  canPlay: boolean
  eq: EqSettings
  sleepTimer: SleepTimer
  sleepRemaining: number | null
  onToggle: () => void
  onNext: () => void
  onPrev: () => void
  onSeek: (time: number) => void
  onVolume: (value: number) => void
  onToggleShuffle: () => void
  onCycleRepeat: () => void
  onToggleEq: () => void
  onSelectEqPreset: (presetId: string) => void
  onSetEqBand: (index: number, gain: number) => void
  onStartSleepTimer: (minutes: number | 'track') => void
  onCancelSleepTimer: () => void
}

export function NowPlaying({
  track,
  isPlaying,
  isBuffering,
  currentTime,
  duration,
  volume,
  shuffle,
  repeat,
  analyser,
  canPlay,
  eq,
  sleepTimer,
  sleepRemaining,
  onToggle,
  onNext,
  onPrev,
  onSeek,
  onVolume,
  onToggleShuffle,
  onCycleRepeat,
  onToggleEq,
  onSelectEqPreset,
  onSetEqBand,
  onStartSleepTimer,
  onCancelSleepTimer,
}: NowPlayingProps) {
  return (
    <section aria-label="Сейчас играет" className="mx-auto flex w-full max-w-[min(21rem,82vw)] flex-col lg:max-w-[22rem]">
      <div className="relative aspect-square w-full overflow-hidden rounded-[1.75rem] bg-surface ring-1 ring-foreground/10 [box-shadow:0_44px_80px_-44px_rgb(0_0_0/0.95)]">
        {track ? (
          <CoverImage id={track.id} hasCover={track.hasCover} title={track.title} />
        ) : (
          <div className="grid h-full w-full place-items-center">
            <WaveMark className="h-14 w-14 text-accent/35" />
          </div>
        )}
      </div>

      <Visualizer analyser={analyser} active={isPlaying} className="mt-3 h-11 shrink-0" />

      <div className="mt-3 min-w-0">
        <h2 className="line-clamp-2 font-display text-[1.3rem] font-semibold leading-[1.2] tracking-[-0.01em] text-balance">
          {track ? track.title : 'Ничего не играет'}
        </h2>
        <p className="mt-1.5 truncate text-sm text-muted-foreground">
          {track ? [track.artist || 'Без исполнителя', track.album].filter(Boolean).join(' · ') : 'Выберите трек в библиотеке'}
        </p>
      </div>

      <SeekBar className="mt-4" current={currentTime} duration={duration} onSeek={onSeek} disabled={!track} />

      <div className="mt-4">
        <Transport
          isPlaying={isPlaying}
          isBuffering={isBuffering}
          canPlay={canPlay}
          canStep={!!track}
          shuffle={shuffle}
          repeat={repeat}
          onToggle={onToggle}
          onNext={onNext}
          onPrev={onPrev}
          onToggleShuffle={onToggleShuffle}
          onCycleRepeat={onCycleRepeat}
        />
      </div>

      <VolumeControl className="mt-3" volume={volume} onChange={onVolume} />

      <PlayerTools
        className="mt-3"
        eq={eq}
        sleepTimer={sleepTimer}
        sleepRemaining={sleepRemaining}
        onToggleEq={onToggleEq}
        onSelectEqPreset={onSelectEqPreset}
        onSetEqBand={onSetEqBand}
        onSetSleepTimer={onStartSleepTimer}
        onCancelSleepTimer={onCancelSleepTimer}
      />
    </section>
  )
}

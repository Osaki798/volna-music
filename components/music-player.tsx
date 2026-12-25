'use client'

import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import { Loader2, X } from 'lucide-react'
import { EmptyLibrary } from '@/components/empty-library'
import { Library } from '@/components/library'
import { MiniPlayer } from '@/components/mini-player'
import { NowPlaying } from '@/components/now-playing'
import { InstallButton, PwaRegistration } from '@/components/pwa'
import { WaveMark } from '@/components/wave-mark'
import { usePlayer, type AddingState } from '@/hooks/use-player'

export function MusicPlayer() {
  const {
    status,
    tracks,
    currentTrack,
    currentId,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    volume,
    shuffle,
    repeat,
    sort,
    analyser,
    adding,
    error,
    eq,
    sleepTimer,
    sleepRemaining,
    playlists,
    queue,
    addFiles,
    playFromList,
    playQueueItem,
    playNext,
    addToQueue,
    removeFromQueue,
    toggle,
    next,
    prev,
    seek,
    seekBy,
    setVolume,
    toggleShuffle,
    cycleRepeat,
    setSort,
    toggleEq,
    selectEqPreset,
    setEqBand,
    startSleepTimer,
    cancelSleepTimer,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    addToPlaylist,
    removeFromPlaylist,
    playPlaylist,
    removeTrack,
    clearAll,
    dismissError,
  } = usePlayer()

  const hasTracks = tracks.length > 0
  const inputRef = useRef<HTMLInputElement>(null)
  const heroRef = useRef<HTMLDivElement>(null)
  const dragDepthRef = useRef(0)
  const [heroVisible, setHeroVisible] = useState(true)
  const [dragOver, setDragOver] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const notify = useCallback((message: string) => {
    setNotice(message)
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current)
    noticeTimerRef.current = setTimeout(() => setNotice(null), 2400)
  }, [])

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current)
    }
  }, [])

  const handlePlayNext = useCallback(
    (trackId: string) => {
      notify(playNext(trackId) ? 'Трек заиграет следующим' : 'Этот трек уже играет')
    },
    [notify, playNext],
  )

  const handleAddToQueue = useCallback(
    (trackId: string) => {
      notify(addToQueue(trackId) ? 'Трек добавлен в очередь' : 'Трек уже в очереди')
    },
    [addToQueue, notify],
  )

  const handlePlayPlaylist = useCallback(
    (playlistId: string) => {
      if (!playPlaylist(playlistId)) notify('В плейлисте пока нет треков')
    },
    [notify, playPlaylist],
  )

  const handleAddToPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      if (addToPlaylist(playlistId, trackId)) notify('Трек добавлен в плейлист')
    },
    [addToPlaylist, notify],
  )

  const openPicker = useCallback(() => inputRef.current?.click(), [])

  const openPlayer = useCallback(() => {
    heroRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  useEffect(() => {
    if (!hasTracks) return
    const node = heroRef.current
    if (!node || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry) setHeroVisible(entry.isIntersecting && entry.intersectionRatio >= 0.4)
      },
      { threshold: [0, 0.4, 0.75] },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [hasTracks])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, button, a, [contenteditable="true"], [role="dialog"]')) return
      if (event.metaKey || event.ctrlKey || event.altKey) return

      if (event.code === 'Space') {
        event.preventDefault()
        if (!event.repeat) toggle()
      } else if (event.code === 'ArrowRight') {
        event.preventDefault()
        if (event.shiftKey) next()
        else seekBy(5)
      } else if (event.code === 'ArrowLeft') {
        event.preventDefault()
        if (event.shiftKey) prev()
        else seekBy(-5)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggle, next, prev, seekBy])

  const isFileDrag = (event: DragEvent<HTMLDivElement>) => Array.from(event.dataTransfer.types).includes('Files')

  const onDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (!isFileDrag(event)) return
    event.preventDefault()
    dragDepthRef.current += 1
    setDragOver(true)
  }

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!isFileDrag(event)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!isFileDrag(event)) return
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) setDragOver(false)
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!isFileDrag(event)) return
    event.preventDefault()
    dragDepthRef.current = 0
    setDragOver(false)
    const files = Array.from(event.dataTransfer.files)
    if (files.length > 0) void addFiles(files)
  }

  return (
    <div
      className="relative flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden"
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div aria-hidden="true" className="noise pointer-events-none fixed inset-0 z-[80] opacity-[0.035]" />

      <header className="relative z-20 flex shrink-0 items-center justify-between gap-3 px-5 pb-2 pt-[max(1rem,env(safe-area-inset-top))] lg:px-8 lg:pt-[max(1.5rem,env(safe-area-inset-top))]">
        <div className="flex min-w-0 items-center gap-2.5">
          <WaveMark className="h-6 w-6 shrink-0 text-accent" />
          <span className="font-display text-[1.05rem] font-semibold tracking-tight">Волна</span>
          <span className="hidden truncate text-[13px] text-muted-foreground sm:inline">плеер без рекламы</span>
        </div>
        <InstallButton />
      </header>

      {status === 'loading' ? (
        <LoadingSplash />
      ) : !hasTracks ? (
        <EmptyLibrary adding={adding} onAdd={openPicker} />
      ) : (
        <main className="relative z-10 flex-1 lg:min-h-0">
          <div className="mx-auto grid h-full w-full max-w-6xl gap-10 px-5 pb-28 pt-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:gap-12 lg:px-8 lg:pb-6 lg:pt-0">
            <div ref={heroRef} className="scroll-slim lg:order-2 lg:flex lg:min-h-0 lg:overflow-y-auto">
              <div className="w-full lg:my-auto lg:py-4">
                <NowPlaying
                  track={currentTrack}
                  isPlaying={isPlaying}
                  isBuffering={isBuffering}
                  currentTime={currentTime}
                  duration={duration}
                  volume={volume}
                  shuffle={shuffle}
                  repeat={repeat}
                  analyser={analyser}
                  canPlay={hasTracks}
                  eq={eq}
                  sleepTimer={sleepTimer}
                  sleepRemaining={sleepRemaining}
                  onToggle={toggle}
                  onNext={next}
                  onPrev={prev}
                  onSeek={seek}
                  onVolume={setVolume}
                  onToggleShuffle={toggleShuffle}
                  onCycleRepeat={cycleRepeat}
                  onToggleEq={toggleEq}
                  onSelectEqPreset={selectEqPreset}
                  onSetEqBand={setEqBand}
                  onStartSleepTimer={startSleepTimer}
                  onCancelSleepTimer={cancelSleepTimer}
                />
              </div>
            </div>

            <div className="lg:order-1 lg:flex lg:min-h-0 lg:flex-col lg:py-3">
              <Library
                className="lg:min-h-0 lg:flex-1"
                tracks={tracks}
                playlists={playlists}
                queue={queue}
                sort={sort}
                currentId={currentId}
                isPlaying={isPlaying}
                adding={adding}
                onSortChange={setSort}
                onPlayTrack={playFromList}
                onRemoveTrack={removeTrack}
                onAddFiles={openPicker}
                onClear={clearAll}
                onPlayPlaylist={handlePlayPlaylist}
                onCreatePlaylist={createPlaylist}
                onRenamePlaylist={renamePlaylist}
                onDeletePlaylist={deletePlaylist}
                onAddToPlaylist={handleAddToPlaylist}
                onRemoveFromPlaylist={removeFromPlaylist}
                onPlayNext={handlePlayNext}
                onAddToQueue={handleAddToQueue}
                onRemoveFromQueue={removeFromQueue}
                onPlayQueueItem={playQueueItem}
              />
            </div>
          </div>
        </main>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.m4b,.aac,.flac,.wav,.ogg,.oga,.opus"
        multiple
        hidden
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])
          event.target.value = ''
          if (files.length > 0) void addFiles(files)
        }}
      />

      <MiniPlayer
        visible={hasTracks && !heroVisible}
        track={currentTrack}
        isPlaying={isPlaying}
        isBuffering={isBuffering}
        progress={duration > 0 ? currentTime / duration : 0}
        onToggle={toggle}
        onOpen={openPlayer}
      />

      {adding && hasTracks && <AddingToast adding={adding} />}
      {notice && !adding && <NoticeToast message={notice} />}
      {error && <ErrorToast message={error} onDismiss={dismissError} />}
      {dragOver && <DropOverlay />}
      <PwaRegistration />
    </div>
  )
}

function LoadingSplash() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4">
      <WaveMark className="h-10 w-10 animate-pulse text-accent" />
      <p role="status" className="text-sm text-muted-foreground">
        Открываю библиотеку…
      </p>
    </div>
  )
}

function AddingToast({ adding }: { adding: NonNullable<AddingState> }) {
  const percent = Math.round((adding.done / Math.max(1, adding.total)) * 100)

  return (
    <div
      role="status"
      className="fixed bottom-24 left-1/2 z-[85] w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl border border-border bg-surface-2/95 px-4 py-3 shadow-2xl backdrop-blur-xl lg:bottom-6"
    >
      <div className="flex items-center gap-3">
        <Loader2 className="size-4 shrink-0 animate-spin text-accent" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-sm">
          Добавляю треки{' '}
          <span className="tabular-nums text-muted-foreground">
            {adding.done} из {adding.total}
          </span>
        </p>
      </div>
      <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-foreground/10" aria-hidden="true">
        <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

function NoticeToast({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="pointer-events-none fixed bottom-24 left-1/2 z-[85] max-w-[calc(100vw-2rem)] -translate-x-1/2 truncate rounded-full border border-border bg-surface-2/95 px-4 py-2 text-[13px] font-medium shadow-2xl backdrop-blur-xl lg:bottom-6"
    >
      {message}
    </div>
  )
}

function ErrorToast({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div
      role="alert"
      className="fixed bottom-24 left-1/2 z-[85] flex w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 items-start gap-3 rounded-2xl border border-destructive/40 bg-surface-2/95 px-4 py-3 text-sm shadow-2xl backdrop-blur-xl lg:bottom-6"
    >
      <p className="min-w-0 flex-1 text-pretty">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Закрыть сообщение"
        className="-mr-1 grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  )
}

function DropOverlay() {
  return (
    <div className="fixed inset-0 z-[75] grid place-items-center bg-background/80 p-6 backdrop-blur-sm" aria-hidden="true">
      <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-accent/60 px-10 py-12 text-center">
        <WaveMark className="h-10 w-10 text-accent" />
        <p className="font-display text-xl font-semibold">Отпустите, чтобы добавить</p>
        <p className="text-sm text-muted-foreground">MP3, M4A, FLAC, WAV, OGG, OPUS</p>
      </div>
    </div>
  )
}

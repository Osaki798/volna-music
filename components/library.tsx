'use client'

import { memo, useCallback, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronDown, Loader2, MoreVertical, Plus, Search, Trash2, X } from 'lucide-react'
import { CoverImage } from '@/components/cover'
import { PlaylistsPanel } from '@/components/playlists-panel'
import { PlayingBars } from '@/components/playing-bars'
import { QueuePanel } from '@/components/queue-panel'
import { TrackMenu } from '@/components/track-menu'
import type { AddingState } from '@/hooks/use-player'
import { formatTime, formatTotalDuration, plural } from '@/lib/format'
import type { Playlist, SortMode, Track } from '@/lib/library-db'
import { cn } from '@/lib/utils'

type LibraryTab = 'tracks' | 'playlists' | 'queue'

type LibraryProps = {
  tracks: Track[]
  playlists: Playlist[]
  queue: string[]
  sort: SortMode
  currentId: string | null
  isPlaying: boolean
  adding: AddingState
  onSortChange: (sort: SortMode) => void
  onPlayTrack: (id: string, ids: string[]) => void
  onRemoveTrack: (id: string) => void
  onAddFiles: () => void
  onClear: () => void
  onPlayPlaylist: (playlistId: string) => void
  onCreatePlaylist: (name: string) => Playlist | null
  onRenamePlaylist: (playlistId: string, name: string) => void
  onDeletePlaylist: (playlistId: string) => void
  onAddToPlaylist: (playlistId: string, trackId: string) => void
  onRemoveFromPlaylist: (playlistId: string, trackId: string) => void
  onPlayNext: (trackId: string) => void
  onAddToQueue: (trackId: string) => void
  onRemoveFromQueue: (trackId: string) => void
  onPlayQueueItem: (trackId: string) => void
  className?: string
}

function sortTracks(list: Track[], sort: SortMode): Track[] {
  const copy = [...list]
  if (sort === 'title') {
    copy.sort((a, b) => a.title.localeCompare(b.title, 'ru', { sensitivity: 'base' }))
  } else if (sort === 'artist') {
    copy.sort(
      (a, b) =>
        (a.artist || 'я').localeCompare(b.artist || 'я', 'ru', { sensitivity: 'base' }) ||
        a.title.localeCompare(b.title, 'ru', { sensitivity: 'base' }),
    )
  } else {
    copy.sort((a, b) => b.addedAt - a.addedAt)
  }
  return copy
}

export function Library({
  tracks,
  playlists,
  queue,
  sort,
  currentId,
  isPlaying,
  adding,
  onSortChange,
  onPlayTrack,
  onRemoveTrack,
  onAddFiles,
  onClear,
  onPlayPlaylist,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onAddToPlaylist,
  onRemoveFromPlaylist,
  onPlayNext,
  onAddToQueue,
  onRemoveFromQueue,
  onPlayQueueItem,
  className,
}: LibraryProps) {
  const [tab, setTab] = useState<LibraryTab>('tracks')
  const [query, setQuery] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const [menuTrackId, setMenuTrackId] = useState<string | null>(null)
  const tabListRef = useRef<HTMLDivElement>(null)

  const tabs = useMemo(
    () => [
      { key: 'tracks' as const, label: 'Треки', count: tracks.length },
      { key: 'playlists' as const, label: 'Плейлисты', count: playlists.length },
      { key: 'queue' as const, label: 'Очередь', count: queue.length },
    ],
    [tracks.length, playlists.length, queue.length],
  )

  const sorted = useMemo(() => sortTracks(tracks, sort), [tracks, sort])

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return sorted
    return sorted.filter((track) =>
      `${track.title} ${track.artist} ${track.album} ${track.fileName}`.toLowerCase().includes(needle),
    )
  }, [sorted, query])

  const visibleIds = useMemo(() => visible.map((track) => track.id), [visible])
  const handleSelect = useCallback((id: string) => onPlayTrack(id, visibleIds), [onPlayTrack, visibleIds])

  const totalLabel = useMemo(
    () => formatTotalDuration(tracks.reduce((sum, track) => sum + (track.duration || 0), 0)),
    [tracks],
  )

  const menuTrack = useMemo(() => tracks.find((track) => track.id === menuTrackId) ?? null, [tracks, menuTrackId])
  const closeMenu = useCallback(() => setMenuTrackId(null), [])

  const onTabListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    const index = tabs.findIndex((item) => item.key === tab)
    const step = event.key === 'ArrowRight' ? 1 : -1
    const next = tabs[(index + step + tabs.length) % tabs.length]
    setTab(next.key)
    const node = tabListRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${next.key}"]`)
    node?.focus()
  }

  return (
    <section aria-label="Библиотека" className={cn('flex flex-col', className)}>
      <div className="flex shrink-0 items-baseline justify-between gap-4">
        <h2 className="font-display text-[1.35rem] font-semibold tracking-tight">Библиотека</h2>
        <p className="text-[13px] text-muted-foreground">
          {tracks.length} {plural(tracks.length, ['трек', 'трека', 'треков'])}
          {totalLabel && <span className="hidden sm:inline"> · {totalLabel}</span>}
        </p>
      </div>

      <div
        ref={tabListRef}
        role="tablist"
        aria-label="Разделы библиотеки"
        onKeyDown={onTabListKeyDown}
        className="mt-4 grid shrink-0 grid-cols-3 gap-1 rounded-2xl border border-border bg-surface p-1"
      >
        {tabs.map((item) => {
          const active = item.key === tab
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              id={`library-tab-${item.key}`}
              data-tab={item.key}
              aria-selected={active}
              aria-controls={`library-panel-${item.key}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setTab(item.key)}
              className={cn(
                'inline-flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent',
                active
                  ? 'bg-accent text-accent-foreground shadow-[0_8px_20px_-10px_var(--accent)]'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <span className="truncate">{item.label}</span>
              <span
                className={cn(
                  'shrink-0 text-[11px] tabular-nums',
                  active ? 'text-accent-foreground/70' : 'text-muted-foreground/70',
                )}
              >
                {item.count}
              </span>
            </button>
          )
        })}
      </div>

      <div
        role="tabpanel"
        id={`library-panel-${tab}`}
        aria-labelledby={`library-tab-${tab}`}
        className="mt-3 flex min-h-0 flex-1 flex-col"
      >
        {tab === 'tracks' && (
          <>
            <div className="relative shrink-0">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Трек, исполнитель или альбом"
                aria-label="Поиск по библиотеке"
                className="h-11 w-full rounded-xl border border-border bg-surface pl-10 pr-11 text-[0.95rem] text-foreground placeholder:text-muted-foreground/70 transition-colors focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/25"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Очистить поиск"
                  onClick={() => setQuery('')}
                  className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="mt-2.5 flex shrink-0 items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <select
                  value={sort}
                  onChange={(event) => onSortChange(event.target.value as SortMode)}
                  aria-label="Сортировка треков"
                  className="h-11 w-full appearance-none rounded-xl border border-border bg-surface pl-3.5 pr-9 text-sm text-foreground transition-colors focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/25"
                >
                  <option value="added">Сначала новые</option>
                  <option value="title">По названию</option>
                  <option value="artist">По исполнителю</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
              <button
                type="button"
                onClick={onAddFiles}
                disabled={!!adding}
                className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border border-accent/35 bg-accent/10 px-4 text-sm font-semibold text-accent transition-colors hover:bg-accent/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
              >
                {adding ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="size-4" aria-hidden="true" />
                )}
                <span className="tabular-nums">{adding ? `${adding.done}/${adding.total}` : 'Добавить'}</span>
              </button>
            </div>

            {visible.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-border px-5 py-10 text-center">
                <p className="text-sm">Ничего не нашлось</p>
                <p className="mt-1 text-[13px] text-muted-foreground">Попробуйте другое слово или сбросьте поиск.</p>
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="mt-4 text-sm font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
                >
                  Сбросить поиск
                </button>
              </div>
            ) : (
              <ul className="scroll-slim mt-3 flex flex-col gap-0.5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1.5">
                {visible.map((track) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    isCurrent={track.id === currentId}
                    isPlaying={isPlaying}
                    onSelect={handleSelect}
                    onMenu={setMenuTrackId}
                    onRemove={onRemoveTrack}
                  />
                ))}
              </ul>
            )}

            <div className="mt-4 shrink-0">
              {confirmClear ? (
                <div
                  role="group"
                  aria-label="Подтверждение очистки библиотеки"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3"
                >
                  <p className="text-sm">Удалить все треки с устройства?</p>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="h-9 rounded-full px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      Отмена
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmClear(false)
                        onClear()
                      }}
                      className="h-9 rounded-full bg-destructive px-4 text-sm font-semibold text-background transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      Удалить
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-2 rounded-full py-2 text-[13px] text-muted-foreground transition-colors hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Очистить библиотеку
                </button>
              )}
            </div>
          </>
        )}

        {tab === 'playlists' && (
          <PlaylistsPanel
            playlists={playlists}
            tracks={tracks}
            currentId={currentId}
            isPlaying={isPlaying}
            onPlayPlaylist={onPlayPlaylist}
            onCreatePlaylist={onCreatePlaylist}
            onRenamePlaylist={onRenamePlaylist}
            onDeletePlaylist={onDeletePlaylist}
            onRemoveFromPlaylist={onRemoveFromPlaylist}
            onPlayTrack={onPlayTrack}
            onOpenTrackMenu={setMenuTrackId}
          />
        )}

        {tab === 'queue' && (
          <QueuePanel
            queue={queue}
            tracks={tracks}
            currentId={currentId}
            isPlaying={isPlaying}
            onJump={onPlayQueueItem}
            onRemove={onRemoveFromQueue}
          />
        )}
      </div>

      <TrackMenu
        track={menuTrack}
        playlists={playlists}
        onClose={closeMenu}
        onPlayNext={onPlayNext}
        onAddToQueue={onAddToQueue}
        onCreatePlaylist={onCreatePlaylist}
        onAddToPlaylist={onAddToPlaylist}
        onRemoveFromPlaylist={onRemoveFromPlaylist}
      />
    </section>
  )
}

type TrackRowProps = {
  track: Track
  isCurrent: boolean
  isPlaying: boolean
  onSelect: (id: string) => void
  onMenu: (id: string) => void
  onRemove: (id: string) => void
}

const TrackRow = memo(function TrackRow({ track, isCurrent, isPlaying, onSelect, onMenu, onRemove }: TrackRowProps) {
  return (
    <li className={cn('group flex items-center rounded-2xl transition-colors', isCurrent ? 'bg-surface' : 'hover:bg-surface/70')}>
      <button
        type="button"
        onClick={() => onSelect(track.id)}
        aria-current={isCurrent ? 'true' : undefined}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-2.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
      >
        <span className="relative block size-11 shrink-0 overflow-hidden rounded-xl ring-1 ring-foreground/10">
          <CoverImage id={track.id} hasCover={track.hasCover} title={track.title} />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-[0.95rem] font-medium leading-snug', isCurrent && 'text-accent')}>
            {track.title}
          </span>
          <span className="mt-0.5 block truncate text-[0.8rem] text-muted-foreground">
            {track.artist || 'Без исполнителя'}
          </span>
        </span>
        {isCurrent ? (
          <>
            <span className="sr-only">{isPlaying ? 'Играет сейчас' : 'Текущий трек на паузе'}</span>
            <PlayingBars paused={!isPlaying} className="pl-2" />
          </>
        ) : (
          <span className="shrink-0 pl-2 text-xs tabular-nums text-muted-foreground">
            {track.duration > 0 ? formatTime(track.duration) : '—'}
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={() => onMenu(track.id)}
        aria-label={`Меню трека «${track.title}»`}
        className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground/70 transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
      >
        <MoreVertical className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onRemove(track.id)}
        aria-label={`Удалить трек «${track.title}»`}
        className="mr-1.5 grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground/70 transition hover:bg-destructive/15 hover:text-destructive focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-accent lg:opacity-0 lg:group-hover:opacity-100"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </li>
  )
})

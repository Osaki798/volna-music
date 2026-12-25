'use client'

import { useMemo, useState, type FormEvent } from 'react'
import { Check, ChevronLeft, ListMusic, MoreVertical, Pencil, Play, Plus, Trash2, X } from 'lucide-react'
import { CoverImage } from '@/components/cover'
import { PlayingBars } from '@/components/playing-bars'
import { Sheet } from '@/components/sheet'
import { formatTime, formatTotalDuration, plural } from '@/lib/format'
import type { Playlist, Track } from '@/lib/library-db'
import { cn } from '@/lib/utils'

type PlaylistsPanelProps = {
  playlists: Playlist[]
  tracks: Track[]
  currentId: string | null
  isPlaying: boolean
  onPlayPlaylist: (playlistId: string) => void
  onCreatePlaylist: (name: string) => Playlist | null
  onRenamePlaylist: (playlistId: string, name: string) => void
  onDeletePlaylist: (playlistId: string) => void
  onRemoveFromPlaylist: (playlistId: string, trackId: string) => void
  onPlayTrack: (trackId: string, ids: string[]) => void
  onOpenTrackMenu: (trackId: string) => void
}

const iconButton =
  'grid size-11 shrink-0 place-items-center rounded-xl border border-border text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

export function PlaylistsPanel({
  playlists,
  tracks,
  currentId,
  isPlaying,
  onPlayPlaylist,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onRemoveFromPlaylist,
  onPlayTrack,
  onOpenTrackMenu,
}: PlaylistsPanelProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [createName, setCreateName] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [renameValue, setRenameValue] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const trackMap = useMemo(() => new Map(tracks.map((track) => [track.id, track])), [tracks])
  const selected = useMemo(
    () => playlists.find((playlist) => playlist.id === selectedId) ?? null,
    [playlists, selectedId],
  )
  const selectedTracks = useMemo(
    () =>
      selected
        ? selected.trackIds
            .map((id) => trackMap.get(id))
            .filter((track): track is Track => !!track)
        : [],
    [selected, trackMap],
  )
  const selectedIds = useMemo(() => selectedTracks.map((track) => track.id), [selectedTracks])

  const openPlaylist = (playlist: Playlist) => {
    setSelectedId(playlist.id)
    setRenameValue(playlist.name)
    setRenaming(false)
    setConfirmDelete(false)
  }

  const backToList = () => {
    setSelectedId(null)
    setRenaming(false)
    setConfirmDelete(false)
  }

  const submitCreate = (event: FormEvent) => {
    event.preventDefault()
    const created = onCreatePlaylist(createName)
    if (!created) return
    setCreateName('')
    setCreating(false)
    openPlaylist(created)
  }

  const submitRename = (event: FormEvent) => {
    event.preventDefault()
    if (!selected) return
    const trimmed = renameValue.trim()
    if (trimmed) onRenamePlaylist(selected.id, trimmed)
    setRenaming(false)
  }

  const createSheet = (
    <Sheet
      open={creating}
      onClose={() => setCreating(false)}
      title="Новый плейлист"
      subtitle="Название можно изменить в любой момент"
    >
      {creating && (
        <form onSubmit={submitCreate} className="flex flex-col gap-3">
          <input
            autoFocus
            value={createName}
            onChange={(event) => setCreateName(event.target.value)}
            maxLength={60}
            placeholder="Например, «Дорога домой»"
            aria-label="Название плейлиста"
            className="h-12 w-full rounded-xl border border-border bg-surface px-3.5 text-[15px] text-foreground placeholder:text-muted-foreground/70 focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/25"
          />
          <button
            type="submit"
            disabled={!createName.trim()}
            className="h-12 rounded-xl bg-accent text-sm font-semibold text-accent-foreground transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-40"
          >
            Создать
          </button>
        </form>
      )}
    </Sheet>
  )

  if (!selected) {
    return (
      <>
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-3">
            <p className="text-[13px] text-muted-foreground text-pretty">Подборки из ваших треков</p>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-accent/35 bg-accent/10 px-3.5 text-sm font-semibold text-accent transition-colors hover:bg-accent/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Plus className="size-4" aria-hidden="true" />
              Новая
            </button>
          </div>

          {playlists.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-border px-5 py-10 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-surface text-accent">
                <ListMusic className="size-6" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-medium">Соберите первый плейлист</p>
              <p className="mx-auto mt-1 max-w-xs text-[13px] leading-relaxed text-muted-foreground text-pretty">
                Дорога, тренировка или тихий вечер — разложите треки по настроению.
              </p>
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="mt-4 text-sm font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
              >
                Создать плейлист
              </button>
            </div>
          ) : (
            <ul className="scroll-slim mt-3 flex flex-col gap-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1.5">
              {playlists.map((playlist) => {
                const items = playlist.trackIds
                  .map((id) => trackMap.get(id))
                  .filter((track): track is Track => !!track)
                const totalLabel = formatTotalDuration(items.reduce((sum, track) => sum + (track.duration || 0), 0))
                return (
                  <li
                    key={playlist.id}
                    className="flex items-center gap-1 rounded-2xl border border-border bg-surface/60 pr-2 transition-colors hover:bg-surface"
                  >
                    <button
                      type="button"
                      onClick={() => openPlaylist(playlist)}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                    >
                      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-surface-2 text-accent ring-1 ring-foreground/10">
                        <ListMusic className="size-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.95rem] font-medium">{playlist.name}</span>
                        <span className="mt-0.5 block truncate text-[0.8rem] text-muted-foreground">
                          {items.length === 0
                            ? 'Пустой плейлист'
                            : `${items.length} ${plural(items.length, ['трек', 'трека', 'треков'])}${totalLabel ? ` · ${totalLabel}` : ''}`}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPlayPlaylist(playlist.id)}
                      disabled={items.length === 0}
                      aria-label={`Играть плейлист «${playlist.name}»`}
                      className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/10 text-accent transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-35"
                    >
                      <Play className="size-4 translate-x-px" fill="currentColor" aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        {createSheet}
      </>
    )
  }

  const totalLabel = formatTotalDuration(selectedTracks.reduce((sum, track) => sum + (track.duration || 0), 0))

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col">
        <button
          type="button"
          onClick={backToList}
          className="-ml-2 inline-flex h-9 w-fit shrink-0 items-center gap-1 rounded-full px-2 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          Все плейлисты
        </button>

        {renaming ? (
          <form onSubmit={submitRename} className="mt-2 flex shrink-0 items-center gap-2">
            <input
              autoFocus
              value={renameValue}
              onChange={(event) => setRenameValue(event.target.value)}
              maxLength={60}
              aria-label="Название плейлиста"
              className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/25"
            />
            <button
              type="submit"
              aria-label="Сохранить название"
              className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Check className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setRenaming(false)
                setRenameValue(selected.name)
              }}
              aria-label="Отменить переименование"
              className={iconButton}
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </form>
        ) : (
          <div className="mt-1 flex shrink-0 items-start justify-between gap-2">
            <h3 className="min-w-0 font-display text-[1.25rem] font-semibold leading-tight tracking-tight text-balance">
              {selected.name}
            </h3>
            <button
              type="button"
              onClick={() => {
                setRenameValue(selected.name)
                setRenaming(true)
              }}
              aria-label={`Переименовать плейлист «${selected.name}»`}
              className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
            >
              <Pencil className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <p className="mt-1 shrink-0 text-[13px] text-muted-foreground">
          {selectedTracks.length === 0
            ? 'Пока пусто'
            : `${selectedTracks.length} ${plural(selectedTracks.length, ['трек', 'трека', 'треков'])}${totalLabel ? ` · ${totalLabel}` : ''}`}
        </p>

        {confirmDelete ? (
          <div
            role="group"
            aria-label="Подтверждение удаления плейлиста"
            className="mt-3 flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3"
          >
            <p className="text-sm text-pretty">Удалить плейлист? Треки останутся в библиотеке.</p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="h-9 rounded-full px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = selected.id
                  setConfirmDelete(false)
                  setSelectedId(null)
                  onDeletePlaylist(id)
                }}
                className="h-9 rounded-full bg-destructive px-4 text-sm font-semibold text-background transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Удалить
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onPlayPlaylist(selected.id)}
              disabled={selectedTracks.length === 0}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-foreground transition duration-150 hover:brightness-105 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-40 [box-shadow:0_14px_38px_-16px_var(--accent)]"
            >
              <Play className="size-4" fill="currentColor" aria-hidden="true" />
              Играть плейлист
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label={`Удалить плейлист «${selected.name}»`}
              className="grid size-11 shrink-0 place-items-center rounded-xl border border-border text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Trash2 className="size-[1.1rem]" aria-hidden="true" />
            </button>
          </div>
        )}

        {selectedTracks.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-border px-5 py-8 text-center">
            <p className="text-sm font-medium">В плейлисте пока нет треков</p>
            <p className="mx-auto mt-1 max-w-xs text-[13px] leading-relaxed text-muted-foreground text-pretty">
              Перейдите во вкладку «Треки», откройте меню трека (кнопка с тремя точками) и отметьте этот плейлист.
            </p>
          </div>
        ) : (
          <ul className="scroll-slim mt-3 flex flex-col gap-0.5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1.5">
            {selectedTracks.map((track) => (
              <PlaylistTrackRow
                key={track.id}
                track={track}
                isCurrent={track.id === currentId}
                isPlaying={isPlaying}
                onPlay={() => onPlayTrack(track.id, selectedIds)}
                onMenu={() => onOpenTrackMenu(track.id)}
                onRemove={() => onRemoveFromPlaylist(selected.id, track.id)}
              />
            ))}
          </ul>
        )}
      </div>
      {createSheet}
    </>
  )
}

type PlaylistTrackRowProps = {
  track: Track
  isCurrent: boolean
  isPlaying: boolean
  onPlay: () => void
  onMenu: () => void
  onRemove: () => void
}

function PlaylistTrackRow({ track, isCurrent, isPlaying, onPlay, onMenu, onRemove }: PlaylistTrackRowProps) {
  return (
    <li className={cn('group flex items-center rounded-2xl transition-colors', isCurrent ? 'bg-surface' : 'hover:bg-surface/70')}>
      <button
        type="button"
        onClick={onPlay}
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
        onClick={onMenu}
        aria-label={`Меню трека «${track.title}»`}
        className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground/70 transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
      >
        <MoreVertical className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Убрать трек «${track.title}» из плейлиста`}
        className="mr-1 grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground/70 transition-colors hover:bg-destructive/15 hover:text-destructive focus-visible:outline-2 focus-visible:outline-accent"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </li>
  )
}

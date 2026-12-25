'use client'

import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Check, ListEnd, ListPlus, Plus } from 'lucide-react'
import { CoverImage } from '@/components/cover'
import { Sheet } from '@/components/sheet'
import { plural } from '@/lib/format'
import type { Playlist, Track } from '@/lib/library-db'
import { cn } from '@/lib/utils'

type TrackMenuProps = {
  track: Track | null
  playlists: Playlist[]
  onClose: () => void
  onPlayNext: (trackId: string) => void
  onAddToQueue: (trackId: string) => void
  onCreatePlaylist: (name: string) => Playlist | null
  onAddToPlaylist: (playlistId: string, trackId: string) => void
  onRemoveFromPlaylist: (playlistId: string, trackId: string) => void
}

export function TrackMenu({
  track,
  playlists,
  onClose,
  onPlayNext,
  onAddToQueue,
  onCreatePlaylist,
  onAddToPlaylist,
  onRemoveFromPlaylist,
}: TrackMenuProps) {
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')

  useEffect(() => {
    if (track) return
    setCreating(false)
    setName('')
  }, [track])

  const submitNew = (event: FormEvent) => {
    event.preventDefault()
    if (!track) return
    const created = onCreatePlaylist(name)
    if (!created) return
    onAddToPlaylist(created.id, track.id)
    setName('')
    setCreating(false)
  }

  return (
    <Sheet
      open={!!track}
      onClose={onClose}
      title={track ? track.title : 'Трек'}
      subtitle={track ? track.artist || 'Без исполнителя' : undefined}
    >
      {track && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <MenuAction
              icon={<ListEnd className="size-[1.15rem]" aria-hidden="true" />}
              label="Играть следующим"
              hint="Встанет сразу после текущего трека"
              onClick={() => {
                onPlayNext(track.id)
                onClose()
              }}
            />
            <MenuAction
              icon={<ListPlus className="size-[1.15rem]" aria-hidden="true" />}
              label="В конец очереди"
              hint="Дождётся своей очереди"
              onClick={() => {
                onAddToQueue(track.id)
                onClose()
              }}
            />
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground/80">Плейлисты</p>
            {playlists.length === 0 && !creating && (
              <p className="mt-2 rounded-xl border border-dashed border-border px-4 py-3 text-[13px] text-muted-foreground">
                Плейлистов пока нет — создайте первый.
              </p>
            )}
            {playlists.length > 0 && (
              <div className="mt-2 flex flex-col gap-1">
                {playlists.map((playlist) => {
                  const included = playlist.trackIds.includes(track.id)
                  return (
                    <button
                      key={playlist.id}
                      type="button"
                      aria-pressed={included}
                      onClick={() =>
                        included
                          ? onRemoveFromPlaylist(playlist.id, track.id)
                          : onAddToPlaylist(playlist.id, track.id)
                      }
                      className={cn(
                        'flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                        included
                          ? 'border-accent/40 bg-accent/10'
                          : 'border-transparent bg-surface hover:bg-surface/60',
                      )}
                    >
                      <span
                        className={cn(
                          'grid size-6 shrink-0 place-items-center rounded-md border transition-colors',
                          included
                            ? 'border-accent bg-accent text-accent-foreground'
                            : 'border-foreground/20 text-transparent',
                        )}
                        aria-hidden="true"
                      >
                        <Check className="size-3.5" strokeWidth={3} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{playlist.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {playlist.trackIds.length} {plural(playlist.trackIds.length, ['трек', 'трека', 'треков'])}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            )}

            {creating ? (
              <form onSubmit={submitNew} className="mt-2 flex items-center gap-2">
                <input
                  autoFocus
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={60}
                  placeholder="Название плейлиста"
                  aria-label="Название нового плейлиста"
                  className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/25"
                />
                <button
                  type="submit"
                  disabled={!name.trim()}
                  className="h-11 shrink-0 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-foreground transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-40"
                >
                  Создать
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="mt-2 inline-flex h-10 items-center gap-2 rounded-full px-2 text-[13px] font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <Plus className="size-4" aria-hidden="true" />
                Новый плейлист
              </button>
            )}
          </div>
        </div>
      )}
    </Sheet>
  )
}

function MenuAction({
  icon,
  label,
  hint,
  onClick,
}: {
  icon: ReactNode
  label: string
  hint: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-left transition-colors hover:bg-surface/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent/10 text-accent">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
    </button>
  )
}

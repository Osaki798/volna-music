'use client'

import { Loader2, Plus } from 'lucide-react'
import type { AddingState } from '@/hooks/use-player'

type EmptyLibraryProps = {
  adding: AddingState
  onAdd: () => void
}

export function EmptyLibrary({ adding, onAdd }: EmptyLibraryProps) {
  const percent = adding ? Math.round((adding.done / Math.max(1, adding.total)) * 100) : 0

  return (
    <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-5 pb-14 pt-2 text-center">
      <div className="relative aspect-[5/4] w-full overflow-hidden rounded-[1.75rem] bg-surface ring-1 ring-foreground/10 [box-shadow:0_44px_80px_-44px_rgb(0_0_0/0.95)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- local static asset */}
        <img
          src="/images/speaker.png"
          alt="Тканевая решётка винтажной акустической колонки в тёплом свете"
          draggable={false}
          className="h-full w-full object-cover"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-background/70 via-background/5 to-transparent" />
      </div>

      <h1 className="mt-8 font-display text-[1.7rem] font-semibold leading-[1.15] tracking-tight text-balance sm:text-[2rem]">
        Тишина — тоже жанр. Но давайте включим музыку
      </h1>
      <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-pretty text-muted-foreground">
        Добавьте треки с телефона или компьютера. Они останутся на этом устройстве и будут играть без интернета, аккаунтов и рекламы.
      </p>

      <button
        type="button"
        onClick={onAdd}
        disabled={!!adding}
        className="mt-7 inline-flex h-12 items-center justify-center gap-2.5 rounded-full bg-accent px-6 text-[15px] font-semibold text-accent-foreground transition duration-150 hover:brightness-105 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:opacity-70 [box-shadow:0_14px_38px_-16px_var(--accent)]"
      >
        {adding ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            <span className="tabular-nums">Добавляю {adding.done} из {adding.total}</span>
          </>
        ) : (
          <>
            <Plus className="size-5" aria-hidden="true" />
            Выбрать файлы
          </>
        )}
      </button>

      {adding ? (
        <div className="mt-5 h-1 w-44 overflow-hidden rounded-full bg-foreground/10" aria-hidden="true">
          <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${percent}%` }} />
        </div>
      ) : (
        <p className="mt-4 text-xs tracking-wide text-muted-foreground/80">MP3 · M4A · FLAC · WAV · OGG · OPUS</p>
      )}
    </main>
  )
}

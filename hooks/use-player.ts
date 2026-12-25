'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { forgetCover, useCoverUrl } from '@/hooks/use-cover'
import {
  applyEqGain,
  DEFAULT_EQ,
  EQ_BANDS,
  EQ_PRESET_CUSTOM,
  EQ_PRESETS,
  sanitizeEq,
  type EqSettings,
} from '@/lib/eq'
import {
  clearLibrary,
  deletePlaylist as deletePlaylistFromDb,
  deleteTrack as deleteTrackFromDb,
  getAllTracks,
  getAudioBlob,
  getPlaylists,
  getPrefs,
  savePlaylist as savePlaylistToDb,
  savePrefs,
  saveTrack as saveTrackToDb,
  updateTrack,
  type Playlist,
  type Prefs,
  type RepeatMode,
  type SortMode,
  type Track,
} from '@/lib/library-db'
import { fallbackTitle, isAudioFile, makeTrackId, readTrackMeta } from '@/lib/track-meta'

export type AddingState = { total: number; done: number } | null
export type SleepTimer = { mode: 'duration'; endsAt: number } | { mode: 'track' } | null

const DEFAULT_PREFS: Prefs = {
  volume: 1,
  shuffle: false,
  repeat: 'off',
  sort: 'added',
  lastTrackId: null,
  eq: DEFAULT_EQ,
  queue: [],
}

const SLEEP_FADE_SECONDS = 2.4

type AudioGraph = { ctx: AudioContext; gain: GainNode; analyser: AnalyserNode; filters: BiquadFilterNode[] }

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function makePlaylistId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `pl_${crypto.randomUUID()}`
  }
  return `pl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

function normalizePlaylistName(name: string) {
  return name.trim().replace(/\s+/g, ' ').slice(0, 60)
}

export function usePlayer() {
  const [status, setStatus] = useState<'loading' | 'ready'>('loading')
  const [tracks, setTracks] = useState<Track[]>([])
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isBuffering, setIsBuffering] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolumeState] = useState(1)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeatState] = useState<RepeatMode>('off')
  const [sort, setSortState] = useState<SortMode>('added')
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)
  const [adding, setAdding] = useState<AddingState>(null)
  const [error, setError] = useState<string | null>(null)
  const [eq, setEq] = useState<EqSettings>(DEFAULT_EQ)
  const [sleepTimer, setSleepTimerState] = useState<SleepTimer>(null)
  const [sleepRemaining, setSleepRemaining] = useState<number | null>(null)
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [queue, setQueue] = useState<string[]>([])

  const tracksRef = useRef<Track[]>([])
  const currentIdRef = useRef<string | null>(null)
  const queueRef = useRef<string[]>([])
  const shuffleRef = useRef(false)
  const repeatRef = useRef<RepeatMode>('off')
  const volumeRef = useRef(1)
  const durationRef = useRef(0)
  const timeRef = useRef(0)
  const prefsRef = useRef<Prefs>(DEFAULT_PREFS)
  const eqRef = useRef<EqSettings>(DEFAULT_EQ)
  const sleepTimerRef = useRef<SleepTimer>(null)
  const fadeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const playlistsRef = useRef<Playlist[]>([])
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const graphRef = useRef<AudioGraph | null>(null)
  const blobUrlRef = useRef<string | null>(null)
  const loadTokenRef = useRef(0)
  const volumeSaveRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const positionTickRef = useRef(0)

  const persist = useCallback((patch: Partial<Prefs>) => {
    prefsRef.current = { ...prefsRef.current, ...patch }
    void savePrefs(prefsRef.current).catch(() => {})
  }, [])

  const commitTracks = useCallback((next: Track[]) => {
    tracksRef.current = next
    setTracks(next)
  }, [])

  const commitQueue = useCallback(
    (ids: string[]) => {
      queueRef.current = ids
      setQueue(ids)
      persist({ queue: ids })
    },
    [persist],
  )

  const commitPlaylists = useCallback((next: Playlist[]) => {
    playlistsRef.current = next
    setPlaylists(next)
  }, [])

  const ensureGraph = useCallback(() => {
    if (graphRef.current) return graphRef.current
    const audio = audioRef.current
    if (!audio) return null
    try {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      const ctx = new Ctor()
      const source = ctx.createMediaElementSource(audio)
      // once routed through Web Audio the element stays at full level; the gain node owns the volume
      audio.volume = 1
      const settings = eqRef.current
      const filters = EQ_BANDS.map((band, index) => {
        const filter = ctx.createBiquadFilter()
        filter.type = band.type
        filter.frequency.value = band.freq
        if (band.q) filter.Q.value = band.q
        filter.gain.value = settings.enabled ? (settings.gains[index] ?? 0) : 0
        return filter
      })
      const gain = ctx.createGain()
      gain.gain.value = volumeRef.current
      const node = ctx.createAnalyser()
      node.fftSize = 128
      node.smoothingTimeConstant = 0.8
      let previous: AudioNode = source
      for (const filter of filters) {
        previous.connect(filter)
        previous = filter
      }
      previous.connect(gain)
      gain.connect(node)
      node.connect(ctx.destination)
      const graph: AudioGraph = { ctx, gain, analyser: node, filters }
      graphRef.current = graph
      setAnalyser(node)
      return graph
    } catch {
      return null
    }
  }, [])

  const startAudio = useCallback(async () => {
    const audio = audioRef.current
    if (!audio) return
    const graph = ensureGraph()
    if (graph && graph.ctx.state === 'suspended') {
      try {
        await graph.ctx.resume()
      } catch {
        // the context will resume on the next gesture
      }
    }
    try {
      await audio.play()
      setError(null)
    } catch (cause) {
      setIsBuffering(false)
      setIsPlaying(false)
      if ((cause as DOMException | undefined)?.name !== 'AbortError') {
        setError('Не удалось запустить воспроизведение. Попробуйте нажать ещё раз.')
      }
    }
  }, [ensureGraph])

  const loadAndPlay = useCallback(
    async (id: string, autoplay: boolean) => {
      const audio = audioRef.current
      if (!audio) return
      const token = loadTokenRef.current + 1
      loadTokenRef.current = token
      setError(null)

      let blob: Blob | undefined
      try {
        blob = await getAudioBlob(id)
      } catch {
        blob = undefined
      }
      if (token !== loadTokenRef.current) return
      if (!blob) {
        setError('Не удалось открыть файл: его нет в хранилище устройства')
        return
      }

      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current)
      const url = URL.createObjectURL(blob)
      blobUrlRef.current = url

      currentIdRef.current = id
      setCurrentId(id)
      persist({ lastTrackId: id })

      setIsPlaying(false)
      audio.src = url
      timeRef.current = 0
      setCurrentTime(0)
      const track = tracksRef.current.find((item) => item.id === id)
      const knownDuration = track?.duration ?? 0
      durationRef.current = knownDuration
      setDuration(knownDuration)
      setIsBuffering(autoplay)

      if (autoplay) await startAudio()
    },
    [persist, startAudio],
  )

  const stopPlayback = useCallback(() => {
    loadTokenRef.current += 1
    if (fadeTimeoutRef.current) {
      clearTimeout(fadeTimeoutRef.current)
      fadeTimeoutRef.current = null
    }
    const audio = audioRef.current
    if (audio) {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    }
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current)
      blobUrlRef.current = null
    }
    currentIdRef.current = null
    setCurrentId(null)
    timeRef.current = 0
    setCurrentTime(0)
    durationRef.current = 0
    setDuration(0)
    setIsPlaying(false)
    setIsBuffering(false)
  }, [])

  const seek = useCallback((time: number) => {
    const audio = audioRef.current
    if (!audio) return
    const limit = durationRef.current || (Number.isFinite(audio.duration) ? audio.duration : 0)
    const clamped = Math.max(0, Math.min(Number.isFinite(time) ? time : 0, limit))
    try {
      audio.currentTime = clamped
    } catch {
      // metadata is not ready yet
    }
    timeRef.current = clamped
    setCurrentTime(clamped)
  }, [])

  const seekBy = useCallback(
    (delta: number) => {
      seek(timeRef.current + delta)
    },
    [seek],
  )

  const buildQueue = useCallback((id: string, ids: string[]) => {
    const rest = ids.filter((item) => item !== id)
    return [id, ...(shuffleRef.current ? shuffleArray(rest) : rest)]
  }, [])

  const step = useCallback((direction: 1 | -1, auto: boolean): string | null => {
    const queue = queueRef.current
    const current = currentIdRef.current
    if (queue.length === 0) return null
    const index = current ? queue.indexOf(current) : -1
    if (index === -1) return queue[0]
    if (direction === 1) {
      if (index + 1 < queue.length) return queue[index + 1]
      if (auto && repeatRef.current !== 'all') return null
      return queue[0]
    }
    if (index - 1 >= 0) return queue[index - 1]
    if (auto && repeatRef.current !== 'all') return null
    return queue[queue.length - 1]
  }, [])

  const next = useCallback(() => {
    const id = step(1, false)
    if (id) void loadAndPlay(id, true)
  }, [loadAndPlay, step])

  const prev = useCallback(() => {
    const audio = audioRef.current
    if (audio && audio.currentTime > 3) {
      seek(0)
      return
    }
    const id = step(-1, false)
    if (id) void loadAndPlay(id, true)
    else seek(0)
  }, [loadAndPlay, seek, step])

  const play = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    if (!audio.getAttribute('src')) {
      const id = currentIdRef.current ?? queueRef.current[0] ?? tracksRef.current[0]?.id
      if (id) {
        if (queueRef.current.length === 0) {
          commitQueue(buildQueue(id, tracksRef.current.map((track) => track.id)))
        }
        void loadAndPlay(id, true)
      }
      return
    }
    void startAudio()
  }, [buildQueue, commitQueue, loadAndPlay, startAudio])

  const pause = useCallback(() => {
    audioRef.current?.pause()
  }, [])

  const toggle = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) play()
    else audio.pause()
  }, [play])

  const playFromList = useCallback(
    (id: string, ids: string[]) => {
      if (id === currentIdRef.current) {
        toggle()
        return
      }
      const source = ids.length > 0 ? ids : tracksRef.current.map((track) => track.id)
      commitQueue(buildQueue(id, source))
      void loadAndPlay(id, true)
    },
    [buildQueue, commitQueue, loadAndPlay, toggle],
  )

  const playQueueItem = useCallback(
    (id: string) => {
      if (!queueRef.current.includes(id)) return
      if (id === currentIdRef.current) {
        toggle()
        return
      }
      void loadAndPlay(id, true)
    },
    [loadAndPlay, toggle],
  )

  const playNext = useCallback(
    (id: string) => {
      if (!tracksRef.current.some((track) => track.id === id)) return false
      const current = currentIdRef.current
      if (current === id) return false
      const rest = queueRef.current.filter((item) => item !== id)
      const index = current ? rest.indexOf(current) : -1
      if (index >= 0) rest.splice(index + 1, 0, id)
      else rest.unshift(id)
      commitQueue(rest)
      if (!current) void loadAndPlay(id, true)
      return true
    },
    [commitQueue, loadAndPlay],
  )

  const addToQueue = useCallback(
    (id: string) => {
      if (!tracksRef.current.some((track) => track.id === id)) return false
      if (queueRef.current.includes(id)) return false
      commitQueue([...queueRef.current, id])
      return true
    },
    [commitQueue],
  )

  const removeFromQueue = useCallback(
    (id: string) => {
      if (id === currentIdRef.current) return
      if (!queueRef.current.includes(id)) return
      commitQueue(queueRef.current.filter((item) => item !== id))
    },
    [commitQueue],
  )

  const toggleShuffle = useCallback(() => {
    const nextValue = !shuffleRef.current
    shuffleRef.current = nextValue
    setShuffle(nextValue)
    persist({ shuffle: nextValue })

    const queue = queueRef.current
    const current = currentIdRef.current
    if (nextValue && current) {
      const index = queue.indexOf(current)
      const head = index >= 0 ? queue.slice(0, index + 1) : [current]
      const headSet = new Set(head)
      commitQueue([...head, ...shuffleArray(queue.filter((id) => !headSet.has(id)))])
    }
  }, [commitQueue, persist])

  const cycleRepeat = useCallback(() => {
    const order: RepeatMode[] = ['off', 'all', 'one']
    const nextValue = order[(order.indexOf(repeatRef.current) + 1) % order.length]
    repeatRef.current = nextValue
    setRepeatState(nextValue)
    persist({ repeat: nextValue })
  }, [persist])

  const setSort = useCallback(
    (value: SortMode) => {
      setSortState(value)
      persist({ sort: value })
    },
    [persist],
  )

  const setVolume = useCallback((value: number) => {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))
    volumeRef.current = clamped
    setVolumeState(clamped)

    const graph = graphRef.current
    if (graph) {
      try {
        graph.gain.gain.setTargetAtTime(clamped, graph.ctx.currentTime, 0.015)
      } catch {
        graph.gain.gain.value = clamped
      }
    } else if (audioRef.current) {
      audioRef.current.volume = clamped
    }

    if (volumeSaveRef.current) clearTimeout(volumeSaveRef.current)
    volumeSaveRef.current = setTimeout(() => {
      prefsRef.current = { ...prefsRef.current, volume: volumeRef.current }
      void savePrefs(prefsRef.current).catch(() => {})
    }, 350)
  }, [])

  const commitEq = useCallback(
    (next: EqSettings) => {
      eqRef.current = next
      setEq(next)
      persist({ eq: next })
      const graph = graphRef.current
      if (!graph) return
      graph.filters.forEach((filter, index) => {
        applyEqGain(filter, graph.ctx, next.enabled ? (next.gains[index] ?? 0) : 0)
      })
    },
    [persist],
  )

  const toggleEq = useCallback(() => {
    commitEq({ ...eqRef.current, enabled: !eqRef.current.enabled })
  }, [commitEq])

  const selectEqPreset = useCallback(
    (presetId: string) => {
      const preset = EQ_PRESETS.find((item) => item.id === presetId)
      if (!preset) return
      commitEq({ enabled: true, preset: preset.id, gains: [...preset.gains] })
    },
    [commitEq],
  )

  const setEqBand = useCallback(
    (index: number, gain: number) => {
      if (index < 0 || index >= EQ_BANDS.length) return
      const clamped = Math.max(-12, Math.min(12, Math.round(Number.isFinite(gain) ? gain : 0)))
      const gains = eqRef.current.gains.map((value, band) => (band === index ? clamped : value))
      commitEq({ enabled: true, preset: EQ_PRESET_CUSTOM, gains })
    },
    [commitEq],
  )

  const clearFade = useCallback(() => {
    if (fadeTimeoutRef.current) {
      clearTimeout(fadeTimeoutRef.current)
      fadeTimeoutRef.current = null
    }
  }, [])

  const restoreVolume = useCallback(() => {
    const graph = graphRef.current
    const audio = audioRef.current
    if (graph) {
      try {
        graph.gain.gain.cancelScheduledValues(graph.ctx.currentTime)
        graph.gain.gain.setValueAtTime(volumeRef.current, graph.ctx.currentTime)
      } catch {
        graph.gain.gain.value = volumeRef.current
      }
    } else if (audio) {
      audio.volume = volumeRef.current
    }
  }, [])

  const fireSleepTimer = useCallback(() => {
    sleepTimerRef.current = null
    setSleepTimerState(null)
    setSleepRemaining(null)
    const audio = audioRef.current
    if (!audio || audio.paused) return
    const graph = graphRef.current
    if (!graph) {
      audio.pause()
      return
    }
    clearFade()
    try {
      const now = graph.ctx.currentTime
      graph.gain.gain.cancelScheduledValues(now)
      graph.gain.gain.setValueAtTime(graph.gain.gain.value, now)
      graph.gain.gain.linearRampToValueAtTime(0, now + SLEEP_FADE_SECONDS)
    } catch {
      audio.pause()
      return
    }
    fadeTimeoutRef.current = setTimeout(() => {
      fadeTimeoutRef.current = null
      audio.pause()
      restoreVolume()
    }, SLEEP_FADE_SECONDS * 1000 + 120)
  }, [clearFade, restoreVolume])

  const startSleepTimer = useCallback(
    (minutes: number | 'track') => {
      clearFade()
      restoreVolume()
      if (minutes === 'track') {
        const nextTimer: SleepTimer = { mode: 'track' }
        sleepTimerRef.current = nextTimer
        setSleepTimerState(nextTimer)
        setSleepRemaining(null)
        return
      }
      const safeMinutes = Math.max(1, Math.min(24 * 60, Math.round(minutes)))
      const nextTimer: SleepTimer = { mode: 'duration', endsAt: Date.now() + safeMinutes * 60_000 }
      sleepTimerRef.current = nextTimer
      setSleepTimerState(nextTimer)
      setSleepRemaining(safeMinutes * 60)
    },
    [clearFade, restoreVolume],
  )

  const cancelSleepTimer = useCallback(() => {
    clearFade()
    restoreVolume()
    sleepTimerRef.current = null
    setSleepTimerState(null)
    setSleepRemaining(null)
  }, [clearFade, restoreVolume])

  const updatePlaylist = useCallback((id: string, update: (playlist: Playlist) => Playlist | null): boolean => {
    const current = playlistsRef.current.find((playlist) => playlist.id === id)
    if (!current) return false
    const updated = update(current)
    if (!updated) return false
    const next = playlistsRef.current.map((playlist) => (playlist.id === id ? updated : playlist))
    playlistsRef.current = next
    setPlaylists(next)
    void savePlaylistToDb(updated).catch(() => setError('Не удалось сохранить плейлист'))
    return true
  }, [])

  const createPlaylist = useCallback(
    (name: string): Playlist | null => {
      const trimmed = normalizePlaylistName(name)
      if (!trimmed) return null
      const now = Date.now()
      const playlist: Playlist = {
        id: makePlaylistId(),
        name: trimmed,
        trackIds: [],
        createdAt: now,
        updatedAt: now,
      }
      const next = [...playlistsRef.current, playlist]
      playlistsRef.current = next
      setPlaylists(next)
      void savePlaylistToDb(playlist).catch(() => setError('Не удалось сохранить плейлист'))
      return playlist
    },
    [],
  )

  const renamePlaylist = useCallback(
    (id: string, name: string) => {
      const trimmed = normalizePlaylistName(name)
      if (!trimmed) return
      updatePlaylist(id, (playlist) => ({ ...playlist, name: trimmed, updatedAt: Date.now() }))
    },
    [updatePlaylist],
  )

  const deletePlaylist = useCallback((id: string) => {
    const next = playlistsRef.current.filter((playlist) => playlist.id !== id)
    playlistsRef.current = next
    setPlaylists(next)
    void deletePlaylistFromDb(id).catch(() => setError('Не удалось удалить плейлист'))
  }, [])

  const addToPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      if (!tracksRef.current.some((track) => track.id === trackId)) return false
      return updatePlaylist(playlistId, (playlist) =>
        playlist.trackIds.includes(trackId)
          ? null
          : { ...playlist, trackIds: [...playlist.trackIds, trackId], updatedAt: Date.now() },
      )
    },
    [updatePlaylist],
  )

  const removeFromPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      updatePlaylist(playlistId, (playlist) =>
        playlist.trackIds.includes(trackId)
          ? { ...playlist, trackIds: playlist.trackIds.filter((item) => item !== trackId), updatedAt: Date.now() }
          : null,
      )
    },
    [updatePlaylist],
  )

  const playPlaylist = useCallback(
    (playlistId: string) => {
      const playlist = playlistsRef.current.find((item) => item.id === playlistId)
      if (!playlist) return false
      const available = new Set(tracksRef.current.map((track) => track.id))
      const ids = playlist.trackIds.filter((id) => available.has(id))
      if (ids.length === 0) return false
      const first = ids[0]
      commitQueue(buildQueue(first, ids))
      const audio = audioRef.current
      if (first === currentIdRef.current && audio?.getAttribute('src')) {
        if (audio.paused) void startAudio()
      } else {
        void loadAndPlay(first, true)
      }
      return true
    },
    [buildQueue, commitQueue, loadAndPlay, startAudio],
  )

  const removeTrack = useCallback(
    async (id: string) => {
      const wasCurrent = currentIdRef.current === id
      const queue = queueRef.current
      const index = queue.indexOf(id)
      const fallback = queue.find((item) => item !== id) ?? null
      const upcoming = index >= 0 && index + 1 < queue.length ? queue[index + 1] : fallback
      const wasPlaying = !!audioRef.current && !audioRef.current.paused

      try {
        await deleteTrackFromDb(id)
      } catch {
        setError('Не удалось удалить трек')
        return
      }

      commitQueue(queue.filter((item) => item !== id))
      forgetCover(id)
      commitTracks(tracksRef.current.filter((track) => track.id !== id))

      const affected = playlistsRef.current.filter((playlist) => playlist.trackIds.includes(id))
      if (affected.length > 0) {
        const now = Date.now()
        const updatedById = new Map<string, Playlist>()
        for (const playlist of affected) {
          const updated: Playlist = {
            ...playlist,
            trackIds: playlist.trackIds.filter((item) => item !== id),
            updatedAt: now,
          }
          updatedById.set(playlist.id, updated)
          void savePlaylistToDb(updated).catch(() => {})
        }
        const next = playlistsRef.current.map((playlist) => updatedById.get(playlist.id) ?? playlist)
        playlistsRef.current = next
        setPlaylists(next)
      }

      if (wasCurrent) {
        const nextId = upcoming && tracksRef.current.some((track) => track.id === upcoming) ? upcoming : null
        if (nextId) void loadAndPlay(nextId, wasPlaying)
        else stopPlayback()
      }
    },
    [commitQueue, commitTracks, loadAndPlay, stopPlayback],
  )

  const clearAll = useCallback(async () => {
    try {
      await clearLibrary()
    } catch {
      setError('Не удалось очистить библиотеку')
      return
    }
    stopPlayback()
    commitQueue([])
    commitTracks([])
    const populated = playlistsRef.current.filter((playlist) => playlist.trackIds.length > 0)
    if (populated.length > 0) {
      const now = Date.now()
      const emptied = new Set(populated.map((playlist) => playlist.id))
      const next = playlistsRef.current.map((playlist) =>
        emptied.has(playlist.id) ? { ...playlist, trackIds: [], updatedAt: now } : playlist,
      )
      playlistsRef.current = next
      setPlaylists(next)
      for (const playlist of next) {
        if (emptied.has(playlist.id)) void savePlaylistToDb(playlist).catch(() => {})
      }
    }
    persist({ lastTrackId: null })
  }, [commitQueue, commitTracks, persist, stopPlayback])

  const addFiles = useCallback(
    async (files: File[]) => {
      const audioFiles = files.filter(isAudioFile)
      if (audioFiles.length === 0) {
        setError('Среди выбранных файлов нет аудио')
        return
      }
      setError(null)
      setAdding({ total: audioFiles.length, done: 0 })
      if (navigator.storage?.persist) void navigator.storage.persist().catch(() => {})

      const added: Track[] = []
      let failed = 0
      let quotaExceeded = false

      for (let index = 0; index < audioFiles.length; index += 1) {
        const file = audioFiles[index]
        try {
          const id = await makeTrackId(file)
          if (!tracksRef.current.some((track) => track.id === id)) {
            const meta = await readTrackMeta(file)
            const track: Track = {
              id,
              fileName: file.name,
              title: meta.title || fallbackTitle(file.name),
              artist: meta.artist,
              album: meta.album,
              duration: meta.duration,
              addedAt: Date.now(),
              size: file.size,
              hasCover: !!meta.cover,
            }
            await saveTrackToDb(track, file, meta.cover)
            commitTracks([...tracksRef.current, track])
            added.push(track)
          }
        } catch (cause) {
          failed += 1
          if ((cause as DOMException | undefined)?.name === 'QuotaExceededError') quotaExceeded = true
        }
        setAdding({ total: audioFiles.length, done: index + 1 })
        await new Promise((resolve) => setTimeout(resolve, 0))
      }

      setAdding(null)
      if (quotaExceeded) setError('На устройстве не хватает места для всех выбранных треков')
      else if (added.length === 0 && failed === audioFiles.length) setError('Не удалось прочитать выбранные файлы')

      if (!currentIdRef.current && added.length > 0) {
        commitQueue(buildQueue(added[0].id, tracksRef.current.map((track) => track.id)))
        void loadAndPlay(added[0].id, false)
      }
    },
    [buildQueue, commitQueue, commitTracks, loadAndPlay],
  )

  const dismissError = useCallback(() => setError(null), [])

  useEffect(() => {
    const audio = new Audio()
    audio.preload = 'auto'
    audioRef.current = audio

    const onPlay = () => setIsPlaying(true)
    const onPlaying = () => {
      setIsPlaying(true)
      setIsBuffering(false)
    }
    const onPause = () => {
      setIsPlaying(false)
      setIsBuffering(false)
    }
    const onWaiting = () => setIsBuffering(true)
    const onCanPlay = () => setIsBuffering(false)
    const onTimeUpdate = () => {
      timeRef.current = audio.currentTime
      setCurrentTime(audio.currentTime)
      const now = performance.now()
      if (now - positionTickRef.current > 1000 && Number.isFinite(audio.duration) && audio.duration > 0) {
        positionTickRef.current = now
        if ('mediaSession' in navigator) {
          try {
            navigator.mediaSession.setPositionState({
              duration: audio.duration,
              playbackRate: audio.playbackRate,
              position: Math.min(audio.currentTime, audio.duration),
            })
          } catch {
            // position state is optional for the lock screen controls
          }
        }
      }
    }
    const onDurationChange = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        durationRef.current = audio.duration
        setDuration(audio.duration)
      }
    }
    const onLoadedMetadata = () => {
      onDurationChange()
      const id = currentIdRef.current
      if (!id || !Number.isFinite(audio.duration)) return
      const track = tracksRef.current.find((item) => item.id === id)
      if (!track) return
      if (Math.abs((track.duration || 0) - audio.duration) > 1) {
        const updated = { ...track, duration: Math.round(audio.duration) }
        commitTracks(tracksRef.current.map((item) => (item.id === id ? updated : item)))
        void updateTrack(updated).catch(() => {})
      }
    }
    const onEnded = () => {
      if (sleepTimerRef.current?.mode === 'track') {
        sleepTimerRef.current = null
        setSleepTimerState(null)
        setSleepRemaining(null)
        setIsPlaying(false)
        return
      }
      if (repeatRef.current === 'one') {
        try {
          audio.currentTime = 0
        } catch {
          // ignore
        }
        void audio.play().catch(() => {})
        return
      }
      const id = step(1, true)
      if (id) void loadAndPlay(id, true)
      else setIsPlaying(false)
    }
    const onError = () => {
      if (!audio.getAttribute('src')) return
      if (audio.error && audio.error.code === 1) return
      setIsBuffering(false)
      setIsPlaying(false)
      setError('Этот файл не удалось воспроизвести — возможно, формат не поддерживается')
    }

    audio.addEventListener('play', onPlay)
    audio.addEventListener('playing', onPlaying)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('waiting', onWaiting)
    audio.addEventListener('canplay', onCanPlay)
    audio.addEventListener('timeupdate', onTimeUpdate)
    audio.addEventListener('durationchange', onDurationChange)
    audio.addEventListener('loadedmetadata', onLoadedMetadata)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('error', onError)

    return () => {
      loadTokenRef.current += 1
      if (fadeTimeoutRef.current) {
        clearTimeout(fadeTimeoutRef.current)
        fadeTimeoutRef.current = null
      }
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('playing', onPlaying)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('waiting', onWaiting)
      audio.removeEventListener('canplay', onCanPlay)
      audio.removeEventListener('timeupdate', onTimeUpdate)
      audio.removeEventListener('durationchange', onDurationChange)
      audio.removeEventListener('loadedmetadata', onLoadedMetadata)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('error', onError)
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
        blobUrlRef.current = null
      }
      const graph = graphRef.current
      graphRef.current = null
      if (graph) void graph.ctx.close().catch(() => {})
      setAnalyser(null)
    }
  }, [commitTracks, loadAndPlay, step])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [list, stored, savedPlaylists] = await Promise.all([getAllTracks(), getPrefs(), getPlaylists()])
        if (cancelled) return
        const prefs: Prefs = {
          ...DEFAULT_PREFS,
          ...stored,
          eq: sanitizeEq(stored.eq),
          queue: Array.isArray(stored.queue) ? stored.queue.filter((id): id is string => typeof id === 'string') : [],
        }
        prefsRef.current = prefs
        volumeRef.current = prefs.volume
        shuffleRef.current = prefs.shuffle
        repeatRef.current = prefs.repeat
        eqRef.current = prefs.eq
        setVolumeState(prefs.volume)
        setShuffle(prefs.shuffle)
        setRepeatState(prefs.repeat)
        setSortState(prefs.sort)
        setEq(prefs.eq)
        if (audioRef.current) audioRef.current.volume = prefs.volume
        const ordered = [...list].sort((a, b) => a.addedAt - b.addedAt)
        commitTracks(ordered)
        commitPlaylists(
          [...(savedPlaylists ?? [])]
            .map((playlist) => ({
              ...playlist,
              trackIds: Array.isArray(playlist.trackIds) ? playlist.trackIds.filter((id) => typeof id === 'string') : [],
            }))
            .sort((a, b) => a.createdAt - b.createdAt),
        )
        const available = new Set(ordered.map((track) => track.id))
        const restoredQueue = prefs.queue.filter((id) => available.has(id))
        if (prefs.lastTrackId && available.has(prefs.lastTrackId)) {
          queueRef.current = restoredQueue.includes(prefs.lastTrackId)
            ? restoredQueue
            : [prefs.lastTrackId, ...restoredQueue]
          setQueue(queueRef.current)
          void loadAndPlay(prefs.lastTrackId, false)
        } else if (prefs.lastTrackId) {
          prefsRef.current = { ...prefsRef.current, lastTrackId: null }
          void savePrefs(prefsRef.current).catch(() => {})
        }
      } catch {
        if (!cancelled) setError('Не удалось открыть библиотеку на этом устройстве')
      } finally {
        if (!cancelled) setStatus('ready')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [commitPlaylists, commitTracks, loadAndPlay])

  useEffect(() => {
    if (!sleepTimer || sleepTimer.mode !== 'duration') return
    const { endsAt } = sleepTimer
    const update = () => {
      const remaining = Math.ceil((endsAt - Date.now()) / 1000)
      if (remaining <= 0) {
        const active = sleepTimerRef.current
        if (active?.mode === 'duration' && active.endsAt === endsAt) fireSleepTimer()
        return
      }
      setSleepRemaining(remaining)
    }
    update()
    const interval = setInterval(update, 500)
    return () => clearInterval(interval)
  }, [sleepTimer, fireSleepTimer])

  const currentTrack = useMemo(() => tracks.find((track) => track.id === currentId) ?? null, [tracks, currentId])
  const coverUrl = useCoverUrl(currentId ?? '', currentTrack?.hasCover ?? false)

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
    const session = navigator.mediaSession
    if (!currentTrack) {
      session.metadata = null
      session.playbackState = 'none'
      return
    }
    if (typeof MediaMetadata !== 'undefined') {
      session.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist || 'Без исполнителя',
        album: currentTrack.album || 'Волна',
        artwork: coverUrl
          ? [{ src: coverUrl }]
          : [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
      })
    }
  }, [currentTrack, coverUrl])

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
    navigator.mediaSession.playbackState = currentId ? (isPlaying ? 'playing' : 'paused') : 'none'
  }, [currentId, isPlaying])

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
    const session = navigator.mediaSession
    const handlers: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      ['play', () => play()],
      ['pause', () => pause()],
      ['previoustrack', () => prev()],
      ['nexttrack', () => next()],
      ['seekto', (details) => { if (typeof details.seekTime === 'number') seek(details.seekTime) }],
      ['seekbackward', (details) => seekBy(-(details.seekOffset ?? 10))],
      ['seekforward', (details) => seekBy(details.seekOffset ?? 10)],
    ]
    for (const [action, handler] of handlers) {
      try {
        session.setActionHandler(action, handler)
      } catch {
        // the browser does not support this action
      }
    }
    return () => {
      for (const [action] of handlers) {
        try {
          session.setActionHandler(action, null)
        } catch {
          // ignore
        }
      }
    }
  }, [play, pause, prev, next, seek, seekBy])

  return {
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
  }
}

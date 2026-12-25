import type { EqSettings } from './eq'

export type RepeatMode = 'off' | 'all' | 'one'
export type SortMode = 'added' | 'title' | 'artist'

export type Track = {
  id: string
  fileName: string
  title: string
  artist: string
  album: string
  duration: number
  addedAt: number
  size: number
  hasCover: boolean
}

export type Playlist = {
  id: string
  name: string
  trackIds: string[]
  createdAt: number
  updatedAt: number
}

export type Prefs = {
  volume: number
  shuffle: boolean
  repeat: RepeatMode
  sort: SortMode
  lastTrackId: string | null
  eq: EqSettings
  queue: string[]
}

const DB_NAME = 'volna'
const DB_VERSION = 2
const TRACKS = 'tracks'
const AUDIO = 'audio'
const COVERS = 'covers'
const PREFS = 'prefs'
const PLAYLISTS = 'playlists'
const PREFS_KEY = 'prefs'

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not available'))
  }
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(TRACKS)) db.createObjectStore(TRACKS, { keyPath: 'id' })
        if (!db.objectStoreNames.contains(AUDIO)) db.createObjectStore(AUDIO)
        if (!db.objectStoreNames.contains(COVERS)) db.createObjectStore(COVERS)
        if (!db.objectStoreNames.contains(PREFS)) db.createObjectStore(PREFS)
        if (!db.objectStoreNames.contains(PLAYLISTS)) db.createObjectStore(PLAYLISTS, { keyPath: 'id' })
      }
      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => {
          db.close()
          dbPromise = null
        }
        resolve(db)
      }
      request.onerror = () => {
        dbPromise = null
        reject(request.error ?? new Error('Не удалось открыть хранилище'))
      }
    })
  }
  return dbPromise
}

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Ошибка хранилища'))
  })
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('Ошибка хранилища'))
    tx.onabort = () => reject(tx.error ?? new Error('Операция прервана'))
  })
}

export async function getAllTracks(): Promise<Track[]> {
  const db = await openDb()
  const tx = db.transaction(TRACKS, 'readonly')
  return promisify(tx.objectStore(TRACKS).getAll() as IDBRequest<Track[]>)
}

export async function getAudioBlob(id: string): Promise<Blob | undefined> {
  const db = await openDb()
  const tx = db.transaction(AUDIO, 'readonly')
  return promisify(tx.objectStore(AUDIO).get(id) as IDBRequest<Blob | undefined>)
}

export async function getCoverBlob(id: string): Promise<Blob | undefined> {
  const db = await openDb()
  const tx = db.transaction(COVERS, 'readonly')
  return promisify(tx.objectStore(COVERS).get(id) as IDBRequest<Blob | undefined>)
}

export async function saveTrack(track: Track, audio: Blob, cover: Blob | null): Promise<void> {
  const db = await openDb()
  const tx = db.transaction([TRACKS, AUDIO, COVERS], 'readwrite')
  tx.objectStore(TRACKS).put(track)
  tx.objectStore(AUDIO).put(audio, track.id)
  if (cover) tx.objectStore(COVERS).put(cover, track.id)
  await txDone(tx)
}

export async function updateTrack(track: Track): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(TRACKS, 'readwrite')
  tx.objectStore(TRACKS).put(track)
  await txDone(tx)
}

export async function deleteTrack(id: string): Promise<void> {
  const db = await openDb()
  const tx = db.transaction([TRACKS, AUDIO, COVERS], 'readwrite')
  tx.objectStore(TRACKS).delete(id)
  tx.objectStore(AUDIO).delete(id)
  tx.objectStore(COVERS).delete(id)
  await txDone(tx)
}

export async function clearLibrary(): Promise<void> {
  const db = await openDb()
  const tx = db.transaction([TRACKS, AUDIO, COVERS], 'readwrite')
  tx.objectStore(TRACKS).clear()
  tx.objectStore(AUDIO).clear()
  tx.objectStore(COVERS).clear()
  await txDone(tx)
}

export async function getPlaylists(): Promise<Playlist[]> {
  const db = await openDb()
  const tx = db.transaction(PLAYLISTS, 'readonly')
  return promisify(tx.objectStore(PLAYLISTS).getAll() as IDBRequest<Playlist[]>)
}

export async function savePlaylist(playlist: Playlist): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(PLAYLISTS, 'readwrite')
  tx.objectStore(PLAYLISTS).put(playlist)
  await txDone(tx)
}

export async function deletePlaylist(id: string): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(PLAYLISTS, 'readwrite')
  tx.objectStore(PLAYLISTS).delete(id)
  await txDone(tx)
}

export async function getPrefs(): Promise<Partial<Prefs>> {
  const db = await openDb()
  const tx = db.transaction(PREFS, 'readonly')
  const value = await promisify(tx.objectStore(PREFS).get(PREFS_KEY) as IDBRequest<Partial<Prefs> | undefined>)
  return value ?? {}
}

export async function savePrefs(prefs: Prefs): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(PREFS, 'readwrite')
  tx.objectStore(PREFS).put(prefs, PREFS_KEY)
  await txDone(tx)
}

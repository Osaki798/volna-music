const AUDIO_EXTENSIONS = new Set([
  'mp3',
  'm4a',
  'm4b',
  'aac',
  'flac',
  'wav',
  'wave',
  'ogg',
  'oga',
  'opus',
  'weba',
])

export type TrackMeta = {
  title: string
  artist: string
  album: string
  duration: number
  cover: Blob | null
}

export function isAudioFile(file: File): boolean {
  if (file.type && file.type.toLowerCase().startsWith('audio/')) return true
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  return AUDIO_EXTENSIONS.has(extension)
}

export function fallbackTitle(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').trim() || 'Без названия'
}

export async function makeTrackId(file: File): Promise<string> {
  const source = `${file.name}:${file.size}:${file.lastModified}`
  try {
    if (globalThis.crypto?.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source))
      return Array.from(new Uint8Array(digest).slice(0, 12))
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('')
    }
  } catch {
    // fall through to the cheap hash below
  }
  let hash = 2166136261
  for (let i = 0; i < source.length; i += 1) {
    hash ^= source.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return `${(hash >>> 0).toString(36)}${file.size.toString(36)}`
}

export async function readTrackMeta(file: File): Promise<TrackMeta> {
  const title = fallbackTitle(file.name)
  try {
    const { parseBlob } = await import('music-metadata')
    const metadata = await parseBlob(file)
    const common = metadata.common ?? {}
    const picture = common.picture?.[0]
    let cover: Blob | null = null
    if (picture?.data) {
      const bytes = new Uint8Array(picture.data)
      if (bytes.byteLength > 0) cover = new Blob([bytes], { type: picture.format || 'image/jpeg' })
    }
    const duration = metadata.format?.duration
    return {
      title: (common.title ?? '').trim() || title,
      artist: (common.artist ?? common.albumArtist ?? '').trim(),
      album: (common.album ?? '').trim(),
      duration: typeof duration === 'number' && Number.isFinite(duration) && duration > 0 ? Math.round(duration) : 0,
      cover,
    }
  } catch {
    return { title, artist: '', album: '', duration: 0, cover: null }
  }
}

'use client'

import { useEffect, useState } from 'react'
import { getCoverBlob } from '@/lib/library-db'

const coverCache = new Map<string, string>()

export function forgetCover(id: string) {
  const url = coverCache.get(id)
  if (!url) return
  coverCache.delete(id)
  URL.revokeObjectURL(url)
}

export function useCoverUrl(id: string, hasCover: boolean): string | null {
  const [url, setUrl] = useState<string | null>(() => (hasCover ? coverCache.get(id) ?? null : null))

  useEffect(() => {
    if (!hasCover) {
      setUrl(null)
      return
    }
    const cached = coverCache.get(id)
    if (cached) {
      setUrl(cached)
      return
    }

    let cancelled = false
    setUrl(null)
    getCoverBlob(id)
      .then((blob) => {
        if (!blob || cancelled) return
        const objectUrl = URL.createObjectURL(blob)
        coverCache.set(id, objectUrl)
        setUrl(objectUrl)
      })
      .catch(() => {
        // a missing cover simply falls back to the monogram artwork
      })

    return () => {
      cancelled = true
    }
  }, [id, hasCover])

  return url
}

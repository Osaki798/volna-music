'use client'

import { useCoverUrl } from '@/hooks/use-cover'
import { cn } from '@/lib/utils'

type CoverImageProps = {
  id: string
  hasCover: boolean
  title: string
  className?: string
}

export function CoverImage({ id, hasCover, title, className }: CoverImageProps) {
  const url = useCoverUrl(id, hasCover)

  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- object URLs from local files
      <img src={url} alt="" draggable={false} className={cn('h-full w-full object-cover', className)} />
    )
  }

  const letter = (title.trim()[0] ?? '♪').toUpperCase()

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={cn('h-full w-full', className)}>
      <rect width="100" height="100" className="fill-surface-2" />
      <text
        x="50"
        y="53"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="40"
        fontWeight="600"
        opacity="0.85"
        className="fill-accent font-display"
      >
        {letter}
      </text>
    </svg>
  )
}

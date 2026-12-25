import { cn } from '@/lib/utils'

export function PlayingBars({ paused, className }: { paused: boolean; className?: string }) {
  return (
    <span className={cn('flex h-4 shrink-0 items-end gap-[3px]', className)} aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className={cn('eq-bar h-full w-[3px] rounded-full bg-accent', paused && 'opacity-60')}
          style={{ animationDelay: `${index * 140}ms`, animationPlayState: paused ? 'paused' : 'running' }}
        />
      ))}
    </span>
  )
}

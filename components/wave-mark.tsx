export function WaveMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <g fill="currentColor">
        <rect x="2" y="9" width="2.8" height="6" rx="1.4" />
        <rect x="6.4" y="4.5" width="2.8" height="15" rx="1.4" />
        <rect x="10.8" y="2" width="2.8" height="20" rx="1.4" />
        <rect x="15.2" y="6" width="2.8" height="12" rx="1.4" />
        <rect x="19.6" y="9" width="2.8" height="6" rx="1.4" />
      </g>
    </svg>
  )
}

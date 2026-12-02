// Shimmer placeholder. The sweep is a transform on a pseudo-element and motion-safe only; under reduced motion it is a static block.
export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`relative overflow-hidden rounded-field bg-ink/[0.05] after:absolute after:inset-0 after:bg-linear-to-r after:from-transparent after:via-ink/[0.07] after:to-transparent after:opacity-0 motion-safe:after:opacity-100 motion-safe:after:animate-shimmer ${className}`}
    />
  )
}

// why: names are Latin ("MR T"); <bdi dir="ltr"> keeps them from flipping or reordering inside RTL text.
// Tracking is safe here only because the run is Latin; never apply it to Persian.
export function PersonName({ name, className = '' }: { name: string; className?: string }) {
  return (
    <bdi dir="ltr" className={`tracking-tight ${className}`}>
      {name}
    </bdi>
  )
}

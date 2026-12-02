// One faint accent-tinted light on a calm canvas. Fixed and static: nothing here moves or blurs.
export function Background() {
  return <div aria-hidden className="canvas-light pointer-events-none fixed inset-0 -z-10 bg-canvas" />
}

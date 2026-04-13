// Shrinks its contents just enough to fit a fixed-size box (like a book page).
// Everything inside should be sized in `em`, so one font-size change scales it all.
// Re-checks when the box resizes or web fonts finish loading. Never goes below `min`.
import { useLayoutEffect, useRef } from 'react'

export default function FitBox({ children, className = '', min = 0.78, step = 0.03 }) {
  const box = useRef(null)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const fit = () => {
      let scale = 1
      el.style.fontSize = '1em'
      const content = el.firstElementChild
      if (!content) return
      const over = () => content.scrollHeight - el.clientHeight
      let prev = over()
      while (prev > 1 && scale > min) {
        const next = Math.max(min, scale - step)
        el.style.fontSize = `${next}em`
        const now = over()
        // shrinking didn't help (the overflow isn't text) — put it back and stop
        if (now >= prev) { el.style.fontSize = `${scale}em`; break }
        scale = next
        prev = now
      }
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    document.fonts?.ready.then(fit)
    return () => ro.disconnect()
  })

  return <div ref={box} className={className}>{children}</div>
}

// Shrinks its contents just enough to fit a fixed-size box (like a book page).
// Everything inside should be sized in `em`, so one font-size change scales it all.
// Re-checks when the box resizes or web fonts finish loading. Never goes below `min`.
import { useLayoutEffect, useRef } from 'react'

export default function FitBox({ children, className = '', min = 0.65 }) {
  const box = useRef(null)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    let frame = 0
    const over = () => {
      const content = el.firstElementChild
      return content ? content.scrollHeight - el.clientHeight : 0
    }
    const fit = () => {
      el.style.fontSize = '1em'
      if (!el.clientHeight) return // not laid out yet (a page off screen); the observer calls back
      const full = over()
      if (full <= 1) return
      el.style.fontSize = `${min}em`
      // shrinking didn't help (the overflow isn't text) — leave it at full size
      if (over() >= full) { el.style.fontSize = '1em'; return }
      // the largest size that fits, to within ~1%
      let lo = min, hi = 1
      while (hi - lo > 0.01) {
        const mid = (lo + hi) / 2
        el.style.fontSize = `${mid}em`
        if (over() <= 1) lo = mid
        else hi = mid
      }
      el.style.fontSize = `${lo}em`
    }
    // measure after the browser has laid the page out, not mid-render
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit) }
    fit()
    later()
    const ro = new ResizeObserver(later)
    ro.observe(el)
    document.fonts?.ready.then(later)
    document.fonts?.addEventListener?.('loadingdone', later)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(frame)
      document.fonts?.removeEventListener?.('loadingdone', later)
    }
  })

  return <div ref={box} className={className}>{children}</div>
}

// NOVEMBER — MORE, PLEASE
// Like October, a magazine you page through. Its own world though: a glossy
// cherry/bubblegum/ink/silver issue lying on a dark, lacquered table.
import { useCallback, useEffect, useRef, useState } from 'react'
import Book from '../../primitives/Book.jsx'
import FitBox from '../../primitives/FitBox.jsx'
import Wordmark from '../../brand/Wordmark.jsx'
import { navigate, usePath } from '../../router.js'
import { Cover, Bookplate, Contents, Collage, LaterThisMonth, Closing, Notes, InsideBack, BackCover } from './pages/Front.jsx'
import { CHAPTER_PAGES, FACING } from './pages/Sections.jsx'
import { readableSections, isVisible, slugOf } from './parts/visibility.js'
import useIssueFonts from './parts/fonts.js'
import useReader from './parts/reader.js'
import useDeck from './parts/tarot.js'
import './book.css'

// Running head + page number on every page, like a printed magazine.
function Folio({ n, chapter, title, children, bare }) {
  if (bare) return <div className="np-page is-bare">{children}</div>
  const left = n % 2 === 1
  return (
    <div className={`np-page ${left ? 'is-verso' : 'is-recto'}`}>
      <p className="np-page__head"><span>{left ? title : chapter || title}</span></p>
      <FitBox className="np-page__body">{children}</FitBox>
      <p className="np-page__folio">{String(n).padStart(2, '0')}</p>
    </div>
  )
}

function buildPages({ content, issue, next, prev, mode, ui, chapters, onPick }) {
  const pages = []
  const starts = {}
  const add = (key, node, opts = {}) => pages.push({ key, node, ...opts })
  const ensureLeft = (key) => { if (mode === 'spread' && pages.length % 2 === 0) add(`fill-${key}`, <Notes />) }

  const readable = readableSections(content)
  const soon = (content.sections || []).filter((s) => s.status === 'empty' && s.id !== 'guest' && isVisible(s)) // the Guest Edit is optional: never a 'coming soon'

  add('cover', <Cover content={content} issue={issue} lines={readable.filter((s) => ['essay', 'wantlist', 'money', 'guest'].includes(s.id)).slice(0, 3)} />, { bare: true })
  add('plate', <Bookplate issue={issue} reader={ui.reader} />, { bare: true })
  add('contents', <Contents content={content} issue={issue} chapters={chapters} soon={soon} onPick={onPick} name={ui.reader.name} />)
  add('collage', <Collage content={content} />)

  // Build every chapter, then lay them out. A chapter whose two pages must face each
  // other has to open on a left-hand page; rather than adding a blank page, the next
  // chapter with an odd number of pages is moved up one spot to fix the rhythm.
  const queue = readable
    .map((section) => ({ section, built: (CHAPTER_PAGES[section.id]?.(section, mode, ui, issue) || []).filter(Boolean) }))
    .filter((c) => c.built.length)
  const place = ({ section, built }) => {
    starts[slugOf(section)] = pages.length
    built.forEach((node, j) => add(`${section.id}-${j}`, node, { chapter: section.label }))
  }
  while (queue.length) {
    const c = queue[0]
    const misaligned = mode === 'spread' && FACING.has(c.section.id) && pages.length % 2 === 0
    if (misaligned) {
      const k = queue.findIndex((x, i) => i > 0 && !FACING.has(x.section.id) && x.built.length % 2 === 1)
      if (k > 0) { place(queue.splice(k, 1)[0]); continue }
      ensureLeft(c.section.id)
    }
    place(queue.shift())
  }

  if (soon.length) {
    starts.later = pages.length
    const per = mode === 'spread' ? 9 : 5
    for (let i = 0; i < soon.length; i += per) {
      add(`later-${i}`, <LaterThisMonth sections={soon.slice(i, i + per)} issue={issue} first={i === 0} />, { chapter: 'Later this month' })
    }
  }
  starts.closing = pages.length
  add('closing', <Closing content={content} issue={issue} prev={prev} />, { chapter: 'The end' })
  if (mode === 'spread' && pages.length % 2 === 0) add('inside-back', <InsideBack content={content} />, { bare: true })
  add('back', <BackCover issue={issue} next={next} />, { bare: true })
  return { pages, starts }
}

function chapterList(content, starts = {}) {
  return readableSections(content)
    .filter((s) => CHAPTER_PAGES[s.id])
    .map((s) => ({ id: s.id, label: s.label, title: s.title || s.label, page: starts[slugOf(s)] }))
    .filter((c) => c.page !== undefined || !Object.keys(starts).length)
    .sort((a, b) => (a.page ?? 0) - (b.page ?? 0)) // contents follow the real page order
}

const pageFromPath = () => Number((window.location.pathname.match(/\/p\/(\d+)/) || [])[1] || 0)
const slugFromPath = () => (window.location.pathname.match(/^\/issue\/\d+\/([a-z0-9-]+)$/) || [])[1]

export default function NovemberBookLayout({ content, issue, next, prev, embedded = false }) {
  useIssueFonts()
  usePath()

  // everything the reader makes lives here (privately, in their browser)
  const reader = useReader()
  const deck = useDeck((content.sections.find((s) => s.id === 'cards')?.cards || []).length)
  const ui = { reader, deck, goTo: (page) => api.current?.goToPage(page), startOf: (slug) => startsRef.current[slug] }

  const [indexOpen, setIndexOpen] = useState(false)
  const dialog = useRef(null)
  const api = useRef(null)
  const startsRef = useRef({})
  const pageChapter = useRef([])
  const lastChapter = useRef(null)
  const pick = useCallback((page) => { setIndexOpen(false); api.current?.goToPage(page) }, [])

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (indexOpen && !d.open) d.showModal()
    if (!indexOpen && d.open) d.close()
  }, [indexOpen])

  const renderPages = (mode) => {
    const args = { content, issue, next, prev, mode, ui, onPick: pick }
    const { starts } = buildPages({ ...args, chapters: chapterList(content) })
    startsRef.current = starts
    const { pages } = buildPages({ ...args, chapters: chapterList(content, starts) })
    pageChapter.current = pages.map((p) => p.chapter || p.key)
    return pages.map((p, n) => ({ key: p.key, chapter: p.chapter, node: <Folio n={n} bare={p.bare} chapter={p.chapter} title={content.title}>{p.node}</Folio> }))
  }

  // /issue/002/want-list → open at that chapter
  useEffect(() => {
    if (embedded) return
    const slug = slugFromPath()
    if (!slug) return
    const t = setTimeout(() => { const at = startsRef.current[slug]; if (at !== undefined) api.current?.goToPage(at) }, 50)
    return () => clearTimeout(t)
  }, [embedded])

  // back / forward buttons
  useEffect(() => {
    if (embedded) return
    const onPop = () => { lastChapter.current = pageChapter.current[pageFromPath()] || ''; api.current?.goToPage(pageFromPath()) }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [embedded])

  const onPageChange = (page) => {
    if (embedded) return
    const chapter = pageChapter.current[page] || ''
    const fresh = chapter !== lastChapter.current
    lastChapter.current = chapter
    navigate(`/issue/${issue.number}/p/${page}`, { replace: !fresh })
  }

  useEffect(() => { if (!embedded) document.title = `${content.title} — Curated by Mochi` }, [content.title, embedded])

  return (
    <div className={`np ${embedded ? 'is-embedded' : ''}`}>
      <Book
        renderPages={renderPages}
        initialPage={embedded ? 0 : pageFromPath()}
        onPageChange={onPageChange}
        aspect={0.72}
        chrome={(b) => {
          api.current = b
          const here = b.currentPages.map((p) => b.pages[p]?.chapter).find(Boolean)
          return (
            <>
              <header className="np-desk__top">
                <Wordmark />
                <p className="np-desk__where"><em>{content.title}</em>{here && <span> · {here}</span>}</p>
                <button className="np-desk__btn" onClick={() => setIndexOpen(true)}>Contents</button>
              </header>
              <footer className="np-desk__bottom">
                <button className="np-desk__arrow" onClick={() => b.go(-1)} disabled={b.atStart} aria-label="Previous page">←</button>
                <p className="np-desk__pages">
                  {b.view === 0 ? 'Cover' : b.atEnd ? 'Back cover' : `pp. ${b.currentPages.join('–')}`}
                  <span className="np-desk__ribbon" style={{ '--p': b.progress }} aria-hidden="true" />
                </p>
                <button className="np-desk__arrow" onClick={() => b.go(1)} disabled={b.atEnd} aria-label="Next page">→</button>
              </footer>
              <dialog ref={dialog} className="np-index" onClose={() => setIndexOpen(false)}
                onClick={(e) => e.target === dialog.current && setIndexOpen(false)}>
                <div className="np-index__inner">
                  <p className="np-kicker"><span>No. {issue.number}</span><span>{issue.month} {issue.year}</span></p>
                  <p className="np-index__title">{content.title}</p>
                  <ol className="np-index__list">
                    <li><button onClick={() => pick(0)}><span>The cover</span></button></li>
                    {chapterList(content, startsRef.current).map((c) => (
                      <li key={c.id}><button onClick={() => pick(c.page)}><span>{c.label}</span><em>p. {c.page}</em></button></li>
                    ))}
                  </ol>
                  <a className="np-index__home" href="/">← Curated by Mochi · all issues</a>
                  <button className="np-index__close" onClick={() => setIndexOpen(false)}>Close</button>
                </div>
              </dialog>
            </>
          )
        }}
      />
    </div>
  )
}

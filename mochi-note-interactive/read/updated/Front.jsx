import { useState } from 'react'
// No. 002's front and back matter: cover, inside cover, contents, collage,
// the "later this month" page, the closing page and the back cover.
import Wordmark from '../../../brand/Wordmark.jsx'
import Mark from '../../../brand/Mark.jsx'
import Colophon from '../../../brand/Colophon.jsx'
import Photo from '../../../primitives/Photo.jsx'
import Rich from '../../../primitives/Rich.jsx'
import { PHOTO_PALETTE } from '../parts/palette.js'
import { clean, DEV } from '../parts/visibility.js'

const splitTitle = (title) => {
  const [a, ...b] = (title || '').split(',')
  return [a + (b.length ? ',' : ''), b.join(',').trim()]
}

export function Cover({ content, issue, lines }) {
  const [a, b] = splitTitle(content.title)
  return (
    <div className="np-cover">
      <Photo src={content.cover?.image} tone={0} palette={PHOTO_PALETTE} className="np-cover__img" />
      <div className="np-cover__mast">
        <Wordmark href={null} />
        <span>No. {issue.number} · {issue.month} {issue.year}</span>
      </div>
      <h1 className="np-cover__title"><span>{a}</span><em>{b}</em></h1>
      {content.tagline && <p className="np-cover__tag np-hand">{content.tagline}</p>}
      {lines.length > 0 && (
        <ul className="np-cover__lines">
          {lines.map((s) => <li key={s.id}><span>{s.label}</span>{s.title}</li>)}
        </ul>
      )}
      <span className="np-burst">No. {issue.number}</span>
      <p className="np-cover__hint np-hand">open me →</p>
    </div>
  )
}

// Ex Libris, carried over from October: the issue knows whose it is.
export function Bookplate({ issue, reader }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const save = () => { reader.setName(draft.trim()); setEditing(false) }
  return (
    <div className="np-plate">
      <div className="np-plate__card">
        <p className="np-plate__ex">Ex Libris</p>
        <Mark className="np-plate__mark" />
        <p className="np-plate__line">this issue belongs to</p>
        {editing ? (
          <form onSubmit={(e) => { e.preventDefault(); save() }}>
            <input className="np-plate__input np-hand" value={draft} autoFocus onFocus={(e) => e.target.select()} maxLength={24} placeholder="your name" aria-label="Your name"
              onChange={(e) => setDraft(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === 'Escape' && setEditing(false)} />
          </form>
        ) : <p className="np-plate__name np-hand">{reader.name || 'you'}</p>}
        {!editing && (
          <button className="np-textbtn" onClick={() => { setDraft(reader.name || ''); setEditing(true) }}>
            {reader.name ? 'change the name' : 'make it yours'} →
          </button>
        )}
        <p className="np-plate__issue">No. {issue.number} · {issue.month} {issue.year}</p>
      </div>
      <button className="np-plate__forget" onClick={() => { if (confirm('Forget everything you saved in this issue? (your name, your list, your receipt, your answers)')) reader.resetAll() }}>
        forget my things
      </button>
    </div>
  )
}

export function Contents({ content, issue, chapters, soon, onPick, name }) {
  return (
    // a long issue drops the small section labels so every chapter fits at a readable size
    <div className={`np-pagecol np-contents ${chapters.length > 9 ? 'is-long' : ''}`}>
      <p className="np-kicker"><span>No. {issue.number}</span><span>{content.title}</span></p>
      <h2 className="np-contents__h">Contents</h2>
      {name && <p className="np-contents__for np-hand">prepared for {name}</p>}
      <ol className="np-contents__list">
        {chapters.map((c, i) => (
          <li key={c.id}>
            <button type="button" onClick={() => onPick(c.page)}>
              <span className="n">{String(i + 1).padStart(2, '0')}</span>
              <span className="body"><span className="lab">{c.label}</span><span className="t">{c.title}</span></span>
              <span className="p">{c.page}</span>
            </button>
          </li>
        ))}
      </ol>
      {soon.length > 0 && (
        <p className="np-contents__soon"><span>Later this month —</span> {soon.map((s) => s.label).join(' · ')}</p>
      )}
    </div>
  )
}

export function Collage({ content }) {
  const c = content.cover || {}
  const list = (c.wishlist || []).filter(Boolean)
  return (
    <div className="np-collage">
      <figure className="np-frame np-frame--a"><Photo src={c.image} tone={0} palette={PHOTO_PALETTE} alt="" /></figure>
      <figure className="np-frame np-frame--b">
        <Photo src={c.imageB} tone={1} palette={PHOTO_PALETTE} alt="" />
        {c.caption && <figcaption className="np-hand">{c.caption}</figcaption>}
      </figure>
      {list.length > 0 && (
        <div className="np-wishnote">
          <p className="np-wishnote__h">wish list</p>
          <ol>{list.map((w, i) => <li key={i} className={i === list.length - 1 ? 'is-last' : 'is-struck'}>{w}</li>)}</ol>
        </div>
      )}
      {c.annotation && <span className="np-annot np-hand">{c.annotation}<svg viewBox="0 0 60 30" aria-hidden="true"><path d="M2 4 C 20 2, 44 8, 56 24 M48 22 l8 3 l-1 -8" /></svg></span>}
      {content.tagline && <span className="np-hangtag" aria-hidden="true"><span className="np-hangtag__string" /><span className="np-hangtag__body">{content.tagline}</span></span>}
      <div className="np-collage__text">
        {clean(content.subtitle) && <p className="np-collage__sub">{clean(content.subtitle)}</p>}
        {clean(content.intro) && <p className="np-collage__intro"><Rich text={clean(content.intro)} /></p>}
      </div>
    </div>
  )
}

// Topics not chosen yet. Readers only see the ones whose teaser is switched on.
export function LaterThisMonth({ sections, issue, first = true }) {
  return (
    <div className="np-pagecol np-later">
      <p className="np-kicker"><span>Later this month</span><span>No. {issue.number}</span></p>
      {first && <h2 className="np-later__h">Coming soon</h2>}
      {first && DEV && <p className="np-later__help">Reserved slots. Readers only see the ones whose teaser you switch on.</p>}
      <ul className="np-later__list">
        {sections.map((s) => (
          <li key={s.id}>
            <span className="np-foil np-foil--dot" aria-hidden="true">soon</span>
            <div>
              <p className="lab">{s.label}{DEV && s.teaser !== 'yes' && <span className="np-flag is-empty">hidden</span>}</p>
              {s.title && <p className="t">{s.title}</p>}
              <p className="d">{clean(s.teaserText) || 'Coming later this month.'}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Closing({ content, issue, prev }) {
  return (
    <div className="np-pagecol np-closing">
      <p className="np-closing__big">That’s the issue.</p>
      <p className="np-closing__line np-hand">want less, want better — or just want, and enjoy it.</p>
      <div className="np-closing__links">
        {prev && <a href={`/issue/${prev.number}`}>← Previous issue · No. {prev.number} {prev.title}</a>}
        <a href="/">Curated by Mochi · all issues</a>
      </div>
      <Colophon issue={issue} className="np-colophon" />
    </div>
  )
}

// Inside back cover — used when the back cover needs one more page before it.
export function InsideBack({ content }) {
  return (
    <div className="np-inside np-inside--back">
      <p className="np-inside__tag np-hand">more, please.</p>
      <p className="np-inside__meta">{content.title} · see you next month</p>
    </div>
  )
}

export function Notes() {
  return <div className="np-pagecol np-notes"><p className="np-hand">notes, lists, things to want later —</p></div>
}

export function BackCover({ issue, next }) {
  return (
    <div className="np-back">
      <Mark className="np-back__mark" />
      <p className="np-back__line">Curated by Mochi · No. {issue.number}</p>
      {next && <div className="np-back__next"><p>Next month</p><p className="t">{next.title}</p></div>}
    </div>
  )
}

// No. 002's chapters, as book pages.
// Each builder: (section, mode, ui, issue) → [page nodes]. More items = more pages.
import { useState } from 'react'
import MochisNote from '../../../brand/MochisNote.jsx'
import Photo from '../../../primitives/Photo.jsx'
import Rich from '../../../primitives/Rich.jsx'
import paginate from '../../../primitives/paginate.js'
import { PHOTO_PALETTE } from '../parts/palette.js'
import { clean, cleanList, readMinutes, DEV, slugOf } from '../parts/visibility.js'
import { savedList } from '../parts/reader.js'
import { downloadReceipt, downloadList } from '../parts/receipt.js'
import { EXTRA_PAGES } from './Extras.jsx'
import { CARD_PAGES } from './Cards.jsx'

const spread = (mode) => mode === 'spread'
const chunk = (arr = [], n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n))
const cap = (mode) => (spread(mode) ? [2000, 2000] : [1150, 1150])
// sample items (placeholders while the issue is being made) never reach readers
// a photo on its own counts (a look book doesn't need titles); a fully blank row doesn't
const realItems = (items = []) => items.filter((it) => (it.title || it.image) && (DEV || it.sample !== 'yes'))
const saveKey = (section, it) => `${section.id}:${it.title || it.image}`

function Flag({ status }) {
  if (!DEV || status === 'published') return null
  return <span className="np-flag">draft · only you</span>
}

function Kicker({ section, children }) {
  return <p className="np-kicker"><span>{section.label}</span>{children}<Flag status={section.status} /></p>
}

// ♡ Save — puts a curated item on the reader's own list.
function SaveButton({ section, it, ui }) {
  const key = saveKey(section, it)
  const on = ui.reader.isSaved(key)
  return (
    <button
      className={`np-heart ${on ? 'is-on' : ''}`}
      aria-pressed={on}
      aria-label={on ? `Remove ${it.title} from your list` : `Save ${it.title} to your list`}
      onClick={() => ui.reader.toggleSave(key, { title: it.title, category: it.category || section.label, blurb: it.blurb || '', image: it.image || '', url: it.url || '', from: section.label })}
    >
      {on ? '♥ saved' : '♡ save'}
    </button>
  )
}

function Prose({ paras, drop }) {
  return (
    <div className="np-prose">
      {paras.map((p, i) => {
        const first = drop && i === 0 && !p.cont
        const lead = first ? (p.text.match(/^([[("“‘']*)(.)/) || []) : []
        return (
          <p key={i} className={`np-prose__p ${p.cont ? 'is-cont' : ''} ${first ? 'has-drop' : ''}`}>
            {first && lead[2] ? <>{lead[1]}<span className="np-drop">{lead[2]}</span><Rich text={p.text.slice(lead[0].length)} /></> : <Rich text={p.text} />}
          </p>
        )
      })}
    </div>
  )
}

function flowWithInserts(section, mode, wrap) {
  const chunks = paginate(cleanList(section.body), cap(mode))
  const pulls = cleanList(section.pulls)
  const images = (section.images || []).filter((im) => im.image || im.caption)
  const pages = []
  let started = 0
  const placed = new Set()
  chunks.forEach((paras, j) => {
    pages.push({ kind: 'prose', paras, first: j === 0 })
    started += paras.filter((p) => !p.cont).length
    pulls.forEach((q, k) => { if (!placed.has('q' + k) && Number(q.after) <= started) { placed.add('q' + k); pages.push({ kind: 'pull', q }) } })
    images.forEach((im, k) => { if (!placed.has('i' + k) && Number(im.after) <= started) { placed.add('i' + k); pages.push({ kind: 'image', im, k }) } })
  })
  return pages.map(wrap)
}

/* ── Editor's Note ─────────────────────────────────────── */
// In the Studio, {{a phrase|a margin note}} underlines the phrase; tapping it shows the note in Mochi's hand.
const ASIDE = /\{\{([^|{}]+)\|([^{}]+)\}\}/g

function Aside({ phrase, note }) {
  const [open, setOpen] = useState(false)
  const toggle = () => setOpen(!open)
  // a span, not a <button>: buttons can't wrap mid-phrase, and these sit inside running text
  return (
    <span className={`np-aside ${open ? 'is-open' : ''}`}>
      <span
        className="np-aside__phrase" role="button" tabIndex={0} aria-expanded={open}
        onClick={toggle} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle() } }}
      >{phrase}</span>
      {open && <span className="np-aside__note np-hand" role="note">{note}</span>}
    </span>
  )
}

function NoteText({ text }) {
  const out = []
  let last = 0
  for (const m of String(text).matchAll(ASIDE)) {
    if (m.index > last) out.push(<Rich key={'t' + last} text={text.slice(last, m.index)} />)
    out.push(<Aside key={'a' + m.index} phrase={m[1].trim()} note={m[2].trim()} />)
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(<Rich key={'t' + last} text={text.slice(last)} />)
  return out
}

// The reader's letter back, on its own page after the note. Kept on this device like everything else.
function NoteReply({ section, ui }) {
  const r = ui.reader
  const { text, sealed } = r.reply
  return (
    <div className="np-pagecol np-reply">
      <Kicker section={section}><span>write back</span></Kicker>
      <h2 className="np-h">Dear Mochi,</h2>
      {sealed ? (
        <div className="np-reply__sealed">
          <p className="np-reply__text np-hand">{text}</p>
          <p className="np-reply__sign np-hand">— {r.name || 'me'}</p>
          <span className="np-reply__seal" aria-hidden="true">♡</span>
        </div>
      ) : (
        <textarea
          className="np-reply__write"
          aria-label="Your reply to Mochi"
          rows={9}
          maxLength={600}
          value={text}
          placeholder="so… what do you actually want?"
          onChange={(e) => r.setReply({ text: e.target.value })}
        />
      )}
      <div className="np-reply__actions">
        {sealed
          ? <button className="np-textbtn" onClick={() => r.setReply({ sealed: false })}>Open it again</button>
          : <button className="np-btn" disabled={!text.trim()} onClick={() => r.setReply({ sealed: true })}>Seal it ♡</button>}
        {text && <button className="np-textbtn" onClick={() => { if (confirm('Throw this letter away?')) r.setReply({ text: '', sealed: false }) }}>Throw it away</button>}
      </div>
      <p className="np-reflect__status">{sealed ? 'Sealed and kept privately on this device.' : `${text.length} / 600 · nothing you write here leaves this device.`}</p>
    </div>
  )
}

// Until the reader breaks the seal, the whole letter is one envelope page.
function Envelope({ section, ui }) {
  const r = ui.reader
  return (
    <div className="np-pagecol np-letter">
      <Kicker section={section} />
      <h2 className="np-h">{section.title}</h2>
      <button className="np-envelope" onClick={() => r.setLetterOpen(true)} aria-label="Break the seal and open Mochi's letter">
        <span className="np-envelope__flap" aria-hidden="true" />
        <span className="np-envelope__seal" aria-hidden="true">♡</span>
        <span className="np-envelope__to np-hand">for {r.name || 'you'}</span>
        <span className="np-envelope__cta">tap the seal to open</span>
      </button>
    </div>
  )
}

// The letter shrinks back to one page, so take the reader back to where the envelope will be.
function refold(section, ui) {
  const at = ui.startOf?.(slugOf(section))
  ui.reader.setLetterOpen(false)
  if (at !== undefined) ui.goTo(at)
}

function note(section, mode, ui) {
  if (!ui.reader.letterOpen) return [<Envelope section={section} ui={ui} />]
  const body = cleanList(section.body)
  const hasAsides = body.some((p) => p.includes('{{'))
  const total = body.reduce((n, p) => n + p.length + 60, 0)
  // characters per page, sized so the letter stays near full size (FitBox absorbs the rest)
  const budget = spread(mode) ? [1500, 1250] : [800, 950]
  const chunks = total <= budget[0]
    ? [body.map((text) => ({ text }))]
    : paginate(body, budget, { keepParagraphs: true })
  return [
    ...chunks.map((paras, i) => (
      <div className="np-pagecol np-letter">
        {i === 0 && <><Kicker section={section} /><h2 className="np-h">{section.title}</h2></>}
        {i === 0 && hasAsides && <p className="np-aside__hint np-hand">psst — tap the underlined bits</p>}
        <MochisNote className="np-note" showLabel={i === 0} showSign={i === chunks.length - 1}>
          {paras.map((p, k) => <p key={k}><NoteText text={p.text} /></p>)}
        </MochisNote>
        {i === chunks.length - 1 && <button className="np-textbtn np-envelope__refold" onClick={() => refold(section, ui)}>fold it back into its envelope</button>}
      </div>
    )),
    <NoteReply section={section} ui={ui} />,
  ]
}

/* ── The Want List (dark spreads) + the reader's own list ── */
function Pin({ section, it, i, ui }) {
  return (
    <li className="np-pin" style={{ '--r': `${[-1.6, 1.2, -0.8, 1.8, -1.2, 0.9][i % 6]}deg` }}>
      <figure className="np-pin__frame">
        <Photo src={it.image} tone={i} palette={PHOTO_PALETTE} alt={it.title} />
        {it.category && <span className="np-pin__cat">{it.category}</span>}
        {DEV && it.sample === 'yes' && <span className="np-pin__sample">sample</span>}
      </figure>
      <p className="np-pin__title">{it.title}</p>
      {it.blurb && <p className="np-pin__note np-hand"><Rich text={it.blurb} /></p>}
      <p className="np-pin__actions">
        <SaveButton section={section} it={it} ui={ui} />
        {it.url && <a href={it.url} target="_blank" rel="noopener noreferrer">{it.linkLabel || 'where to find it'} ↗</a>}
      </p>
    </li>
  )
}

function MyList({ ui, issue, items, first, all }) {
  const r = ui.reader
  const [busy, setBusy] = useState(false)
  return (
    <div className="np-pagecol np-mine">
      <p className="np-kicker"><span>Saved by you</span><span>private · on this device</span></p>
      {first && <h2 className="np-h">{r.name ? `${r.name}’s want list` : 'Your want list'}</h2>}
      {first && <p className="np-dek">Mochi curated the list. These are the ones you kept.</p>}
      {items.length === 0 ? (
        <p className="np-mine__empty np-hand">nothing saved yet — tap ♡ save on anything in the issue</p>
      ) : (
        <ol className="np-mine__list">
          {items.map((it) => (
            <li key={it.key}>
              <span className="n">{String(all.indexOf(it) + 1).padStart(2, '0')}</span>
              <span className="t">
                {it.url ? <a href={it.url} target="_blank" rel="noopener noreferrer">{it.title} ↗</a> : it.title}
                <small>{[it.category, it.from].filter(Boolean).join(' · ')}</small>
              </span>
              <button onClick={() => r.removeSaved(it.key)} aria-label={`Remove ${it.title} from your list`}>×</button>
            </li>
          ))}
        </ol>
      )}
      {first && all.length > 0 && (
        <div className="np-mine__actions">
          <button className="np-btn" disabled={busy} onClick={async () => { setBusy(true); await downloadList({ items: all, name: r.name, issue }); setBusy(false) }}>
            {busy ? 'Saving…' : 'Download my list'}
          </button>
          <button className="np-textbtn" onClick={() => { if (confirm('Remove everything from your list?')) r.clearSaved() }}>Clear my list</button>
        </div>
      )}
    </div>
  )
}

function wantlist(section, mode, ui, issue) {
  const items = realItems(section.items)
  const mine = savedList(ui.reader.saved)
  const pins = (list, offset) => (
    <ul className="np-pins">{list.map((it, j) => <Pin key={it.title + j} section={section} it={it} i={offset + j} ui={ui} />)}</ul>
  )
  const pages = [
    <div className="np-pagecol np-darkpage">
      <Kicker section={section}><span>{items.length} things</span></Kicker>
      <h2 className="np-want__title">{section.title}</h2>
      {clean(section.dek) && <p className="np-dek">{clean(section.dek)}</p>}
      <p className="np-want__mine np-hand" aria-live="polite">{mine.length ? `on your list · ${mine.length} ♥` : 'tap ♡ save on anything you want'}</p>
      {pins(items.slice(0, 2), 0)}
    </div>,
  ]
  chunk(items.slice(2), 4).forEach((g, k) => pages.push(<div className="np-pagecol np-darkpage np-center">{pins(g, 2 + k * 4)}</div>))
  // the reader's own list follows Mochi's
  const per = spread(mode) ? 8 : 5
  const groups = mine.length ? chunk(mine, per) : [[]]
  groups.forEach((g, p) => pages.push(<MyList ui={ui} issue={issue} items={g} all={mine} first={p === 0} />))
  return pages
}

/* ── Long reads ────────────────────────────────────────── */
function ArticleOpen({ section, issue, dark }) {
  const sub = clean(section.subtitle)
  const g = section.guest || {}
  return (
    <div className={`np-pagecol np-open ${dark ? 'np-dark' : ''}`}>
      {section.id !== 'money' && (
        <figure className="np-open__img">
          <Photo src={section.cover?.image || g.image} tone={3} palette={PHOTO_PALETTE} alt={section.cover?.caption || section.title} />
          {section.cover?.caption && <figcaption>{section.cover.caption}</figcaption>}
        </figure>
      )}
      {section.id === 'money' && section.priceTag?.now && (
        <div className="np-pricetag" aria-label={`Was ${section.priceTag.was}, now ${section.priceTag.now}`}>
          <span className="np-pricetag__hole" aria-hidden="true" />
          {section.priceTag.was && <s>{section.priceTag.was}</s>}
          <strong>{section.priceTag.now}</strong>
          {section.priceTag.footnote && <span className="np-hand">{section.priceTag.footnote}</span>}
        </div>
      )}
      <Kicker section={section}><span>No. {issue.number}</span></Kicker>
      <h2 className="np-open__title">{section.title}</h2>
      {sub && <p className="np-dek">{sub}</p>}
      <p className="np-meta">
        <span>By {section.id === 'guest' ? (g.name || (DEV ? '[guest writer’s name]' : 'a guest writer')) : g.name || 'Mochi'}</span>
        <span>{readMinutes(section.body)} min read</span>
        {section.date && <span>{section.date}</span>}
      </p>
      {section.id === 'guest' && (g.bio || g.image) && (
        <div className="np-open__guest">
          {g.image && section.cover?.image && <Photo src={g.image} tone={1} palette={PHOTO_PALETTE} alt={g.name || 'The guest writer'} className="np-open__portrait" />}
          {g.bio && <p className="np-open__bio">{g.bio}</p>}
        </div>
      )}
    </div>
  )
}

function longread(section, mode, ui, issue) {
  const dark = section.id === 'money'
  const tone = dark ? 'np-dark' : ''
  const pages = [<ArticleOpen section={section} issue={issue} dark={dark} />]
  flowWithInserts(section, mode, (pg) => {
    if (pg.kind === 'pull') return <div className={`np-pagecol np-center ${dark ? 'np-dark' : 'np-darkpage'}`}><blockquote className="np-pull"><Rich text={pg.q.text} /></blockquote></div>
    if (pg.kind === 'image') return (
      <div className={`np-pagecol np-center ${tone}`}>
        <figure className="np-inline"><Photo src={pg.im.image} tone={pg.k + 2} palette={PHOTO_PALETTE} alt={pg.im.caption || ''} />{pg.im.caption && <figcaption>{pg.im.caption}</figcaption>}</figure>
      </div>
    )
    return <div className={`np-pagecol ${tone}`}><Prose paras={pg.paras} drop={pg.first} /></div>
  }).forEach((p) => pages.push(p))
  if (section.id === 'guest') {
    const last = pages.length - 1
    pages[last] = (
      <div className="np-pagecol np-guest-end">
        {pages[last].props.children}
        <p className="np-guest-end__back"><span className="np-guest-end__mark">✦</span> The Guest Edit · {issue.title}
          <button className="np-textbtn" onClick={() => ui.goTo?.(2)}>back to the contents</button>
        </p>
      </div>
    )
  }
  const terms = cleanList((section.terms || []).map((t) => ({ ...t, text: t.definition })))
  if (dark && terms.length) {
    pages.push(
      <div className="np-pagecol np-dark np-center">
        <p className="np-kicker"><span>The fine print</span></p>
        <ul className="np-tags">
          {terms.map((t, i) => (
            <li key={i} className="np-tag" style={{ '--r': `${[-3, 2, -1.5, 3, -2][i % 5]}deg` }}>
              <span className="np-tag__hole" aria-hidden="true" /><strong>{t.term}</strong><span>{t.definition}</span>
            </li>
          ))}
        </ul>
      </div>
    )
  }
  return pages
}

/* ── Recurring columns ─────────────────────────────────── */
function Row({ section, it, i, ui }) {
  const by = { watch: 'dir.', read: 'by' }[section.id] || ''
  return (
    <li className="np-row">
      <span className="np-row__n">{String(i + 1).padStart(2, '0')}</span>
      <Photo src={it.image} tone={i + 1} palette={PHOTO_PALETTE} alt={it.title} className="np-row__img" />
      <div>
        {it.title && <p className="np-row__t">{it.url ? <a href={it.url} target="_blank" rel="noopener noreferrer">{it.title} ↗</a> : it.title}</p>}
        {(it.creator || it.year) && <p className="np-row__meta">{[it.creator && `${by} ${it.creator}`.trim(), it.year].filter(Boolean).join(' · ')}</p>}
        {it.blurb && <p className="np-row__b"><Rich text={it.blurb} /></p>}
        <p className="np-row__save"><SaveButton section={section} it={it} ui={ui} /></p>
      </div>
    </li>
  )
}

function curated(section, mode, ui) {
  const items = realItems(section.items)
  const pages = [
    <div className="np-pagecol">
      <Kicker section={section} />
      <h2 className="np-h np-h--big">{section.title || section.label}</h2>
      {clean(section.intro) && <p className="np-intro np-hand">{clean(section.intro)}</p>}
      <ol className="np-rows">{items.slice(0, 2).map((it, i) => <Row key={i} section={section} it={it} i={i} ui={ui} />)}</ol>
    </div>,
  ]
  chunk(items.slice(2), 4).forEach((g, k) => pages.push(
    <div className="np-pagecol"><ol className="np-rows">{g.map((it, j) => <Row key={j} section={section} it={it} i={2 + k * 4 + j} ui={ui} />)}</ol></div>
  ))
  return pages
}

/* ── Watch: a movie night ──────────────────────────────── */
// Left page: pull a ticket for tonight + how many you've seen. Right page: the posters, which flip over.
const filmMeta = (it) => [it.creator?.trim() && `dir. ${it.creator.trim()}`, it.year?.trim()].filter(Boolean).join(' · ')

function Film({ section, it, i, ui }) {
  const [flipped, setFlipped] = useState(false)
  const r = ui.reader
  const key = saveKey(section, it)
  const seen = !!r.watch.seen[key]
  const picked = r.watch.pick === key
  return (
    <li className={`np-film ${flipped ? 'is-flipped' : ''} ${seen ? 'is-seen' : ''} ${picked ? 'is-picked' : ''}`}>
      <div className="np-film__inner">
        <button className="np-film__front" onClick={() => setFlipped(true)} aria-label={`${it.title}: show details`} inert={flipped ? '' : undefined}>
          <Photo src={it.image} tone={i + 1} palette={PHOTO_PALETTE} alt="" className="np-film__poster" />
          <span className="np-film__n">{String(i + 1).padStart(2, '0')}</span>
          {picked && <span className="np-film__ribbon">tonight</span>}
          {seen && <span className="np-film__stamp">seen ✓</span>}
          <span className="np-film__cap"><span className="np-film__t">{it.title}</span><span className="np-film__y">{it.year?.trim()}</span></span>
        </button>
        <div className="np-film__back" inert={flipped ? undefined : ''}>
          <p className="np-film__t">{it.url ? <a href={it.url} target="_blank" rel="noopener noreferrer">{it.title} ↗</a> : it.title}</p>
          {filmMeta(it) && <p className="np-film__meta">{filmMeta(it)}</p>}
          {it.blurb && <p className="np-film__why np-hand"><Rich text={it.blurb} /></p>}
          <div className="np-film__actions">
            <SaveButton section={section} it={it} ui={ui} />
            <button className={`np-heart ${seen ? 'is-on' : ''}`} aria-pressed={seen} onClick={() => r.toggleSeen(key)}>{seen ? '✓ seen it' : 'mark as seen'}</button>
          </div>
          <button className="np-textbtn np-film__flip" onClick={() => setFlipped(false)}>↺ poster</button>
        </div>
      </div>
    </li>
  )
}

function WatchIntro({ section, items, ui }) {
  const r = ui.reader
  const keys = items.map((it) => saveKey(section, it))
  const seenCount = keys.filter((k) => r.watch.seen[k]).length
  const pick = items.find((it) => saveKey(section, it) === r.watch.pick)
  const pull = () => {
    const pool = keys.filter((k) => !r.watch.seen[k] && k !== r.watch.pick)
    const from = pool.length ? pool : keys.filter((k) => k !== r.watch.pick)
    if (from.length) r.setPick(from[Math.floor(Math.random() * from.length)])
  }
  return (
    <div className="np-pagecol np-watch">
      <Kicker section={section}><span>{items.length} films</span></Kicker>
      <h2 className="np-h np-h--big">{section.title || section.label}</h2>
      {clean(section.intro) && <p className="np-intro np-hand">{clean(section.intro)}</p>}
      <div className={`np-ticket ${pick ? 'is-pulled' : ''}`} key={r.watch.pick || 'none'}>
        <p className="np-ticket__kicker">admit one · tonight's film</p>
        <p className="np-ticket__t">{pick ? pick.title : "can't decide?"}</p>
        <p className="np-ticket__meta">{pick ? filmMeta(pick) : 'let the magazine choose for you.'}</p>
      </div>
      <button className="np-btn" onClick={pull} disabled={items.length < 2 && !!pick}>{pick ? 'pull another ticket' : 'pull a ticket'}</button>
      <div className="np-seen">
        <p className="np-seen__label">seen {seenCount} of {items.length}</p>
        <ol className="np-seen__stubs" aria-hidden="true">{keys.map((k) => <li key={k} className={r.watch.seen[k] ? 'is-on' : ''} />)}</ol>
        <p className="np-reflect__status">Tap a poster to flip it. Your picks stay on this device.</p>
      </div>
    </div>
  )
}

function watch(section, mode, ui) {
  const items = realItems(section.items)
  return [
    <WatchIntro section={section} items={items} ui={ui} />,
    ...chunk(items, 4).map((g, k) => (
      <div className="np-pagecol">
        <ol className="np-films">{g.map((it, j) => <Film key={saveKey(section, it)} section={section} it={it} i={k * 4 + j} ui={ui} />)}</ol>
      </div>
    )),
  ]
}

/* ── Read: the reading portfolio ───────────────────────── */
// Left page: the books as a stack of gilded hardcovers. Right page: the chosen one as a share certificate.
const ticker = (title = '') => {
  const words = title.replace(/^(the|a|an)\s+/i, '').match(/[A-Za-z0-9]+/g) || ['BK']
  return (words.length > 1 ? words.slice(0, 4).map((w) => w[0]).join('') : words[0].slice(0, 4)).toUpperCase()
}
const surname = (name = '') => name.trim().split(/\s+/).pop() || ''

function BookStack({ section, items, mode, ui }) {
  const r = ui.reader
  // on a phone the certificate is the next page, so turn to it
  const choose = (key) => {
    r.setReadPick(key)
    const at = ui.startOf?.(slugOf(section))
    if (!spread(mode) && at !== undefined) ui.goTo(at + 1)
  }
  const keys = items.map((it) => saveKey(section, it))
  const pick = keys.includes(r.reading.pick) ? r.reading.pick : keys[0]
  const owned = keys.filter((k) => r.reading.done[k]).length
  return (
    <div className="np-pagecol np-vault">
      <Kicker section={section}><span>{items.length} titles</span></Kicker>
      <h2 className="np-h np-h--big">{section.title || section.label}</h2>
      {clean(section.intro) && <p className="np-intro np-hand">{clean(section.intro)}</p>}
      {items.length ? (
        <ol className="np-stack">
          {items.map((it, i) => {
            const key = keys[i]
            return (
              <li key={key} style={{ '--i': i }}>
                <button className={`np-tome ${key === pick ? 'is-on' : ''} ${r.reading.done[key] ? 'is-done' : ''}`} aria-pressed={key === pick} onClick={() => choose(key)}>
                  <span className="np-tome__tick">{ticker(it.title)}</span>
                  <span className="np-tome__t">{it.title}</span>
                  <span className="np-tome__a">{surname(it.creator)}</span>
                </button>
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="np-vault__empty np-hand">{DEV ? 'the vault is empty — add books in the Studio.' : 'the vault opens soon.'}</p>
      )}
      {items.length > 0 && (
        <div className="np-vault__worth">
          <p className="np-seen__label">holdings · {owned} of {items.length} read</p>
          <ol className="np-vault__bars" aria-hidden="true">{keys.map((k) => <li key={k} className={r.reading.done[k] ? 'is-on' : ''} />)}</ol>
        </div>
      )}
    </div>
  )
}

function Certificate({ section, items, ui }) {
  const r = ui.reader
  const keys = items.map((it) => saveKey(section, it))
  const i = Math.max(0, keys.indexOf(r.reading.pick))
  const it = items[i]
  const key = keys[i]
  const done = !!r.reading.done[key]
  const meta = [it.creator?.trim(), it.year?.trim()].filter(Boolean).join(' · ')
  return (
    <div className="np-pagecol np-vault-cert">
      <article className={`np-cert ${done ? 'is-done' : ''}`} key={key}>
        <p className="np-cert__top"><span>No. 002-{String(i + 1).padStart(3, '0')}</span><span>{ticker(it.title)}</span></p>
        <p className="np-cert__kind">this certifies one share in a very good book</p>
        {it.image && <Photo src={it.image} tone={i + 1} palette={PHOTO_PALETTE} alt="" className="np-cert__cover" />}
        <h3 className="np-cert__t">{it.url ? <a href={it.url} target="_blank" rel="noopener noreferrer">{it.title} ↗</a> : it.title}</h3>
        {meta && <p className="np-cert__by">{meta}</p>}
        {it.blurb && <p className="np-cert__why np-hand"><Rich text={it.blurb} /></p>}
        <div className="np-cert__sigs">
          <p><span className="np-hand">Mochi</span>editor-in-chief</p>
          <p><span className="np-hand">{r.name || 'you'}</span>holder</p>
        </div>
        <span className="np-cert__seal" aria-hidden="true">M</span>
        {done && <span className="np-cert__stamp">read in full</span>}
      </article>
      <div className="np-film__actions np-cert__actions">
        <SaveButton section={section} it={it} ui={ui} />
        <button className={`np-heart ${done ? 'is-on' : ''}`} aria-pressed={done} onClick={() => r.toggleRead(key)}>{done ? '✓ read it' : 'mark as read'}</button>
      </div>
      <p className="np-reflect__status">Tap a book on the stack to see its certificate. Your holdings stay on this device.</p>
    </div>
  )
}

function read(section, mode, ui) {
  const items = realItems(section.items)
  const pages = [<BookStack section={section} items={items} mode={mode} ui={ui} />]
  if (items.length) pages.push(<Certificate section={section} items={items} ui={ui} />)
  return pages
}

/* ── Wear: the fitting room ────────────────────────────── */
// Opening page: pick where you're going and a look is pulled for you. Then one look per page,
// each behind a velvet curtain, with a hanging price tag that opens to the details.
const OCCASIONS = ['a dinner reservation', 'a gallery opening', 'brunch with the girls', 'a first date', 'a very important meeting']
const lookName = (it, i) => it.title?.trim() || `Look ${String(i + 1).padStart(2, '0')}`

function FittingRoom({ section, items, ui }) {
  const r = ui.reader
  const keys = items.map((it) => saveKey(section, it))
  const going = OCCASIONS.indexOf(r.wear.going)
  const pulled = going >= 0 && items.length ? going % items.length : -1
  const book = (o) => {
    if (!items.length) return
    const look = o % items.length
    r.setWear({ going: OCCASIONS[o], open: { ...r.wear.open, [keys[look]]: true } })
    const at = ui.startOf?.(slugOf(section))
    if (at !== undefined) ui.goTo(at + 1 + look)
  }
  return (
    <div className="np-pagecol np-fitting">
      <Kicker section={section}><span>{items.length} looks</span></Kicker>
      <h2 className="np-h np-h--big">{section.title || section.label}</h2>
      {clean(section.intro) && <p className="np-intro np-hand">{clean(section.intro)}</p>}
      <div className="np-appt">
        <p className="np-appt__k">the fitting room · by appointment only</p>
        <p className="np-appt__q">Where are you going tonight?</p>
        <ul className="np-appt__list">
          {OCCASIONS.map((o, i) => (
            <li key={o}><button className={`np-appt__opt ${i === going ? 'is-on' : ''}`} aria-pressed={i === going} onClick={() => book(i)} disabled={!items.length}>{o}</button></li>
          ))}
        </ul>
        <p className="np-appt__note np-hand">
          {!items.length ? (DEV ? 'no looks yet — add photos in the Studio.' : 'the fitting room opens soon.')
            : pulled >= 0 ? `for ${OCCASIONS[going]}: ${lookName(items[pulled], pulled).toLowerCase()} is waiting behind the curtain.`
              : "pick one and we'll pull a look for you."}
        </p>
      </div>
      <p className="np-reflect__status">Tap a curtain to see the look, and the tag for the details.</p>
    </div>
  )
}

function Look({ section, it, i, ui }) {
  const r = ui.reader
  const key = saveKey(section, it)
  const open = !!r.wear.open[key]
  const [tag, setTag] = useState(false)
  const name = lookName(it, i)
  return (
    <div className="np-pagecol np-look">
      <figure className={`np-look__frame ${open ? 'is-open' : ''}`}>
        <Photo src={it.image} tone={i + 1} palette={PHOTO_PALETTE} alt={name} className="np-look__photo" />
        <span className="np-look__n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
        <button className="np-curtain" onClick={() => r.openLook(key)} inert={open ? '' : undefined} aria-label={`Draw the curtain on ${name}`}>
          <span className="np-curtain__half is-l" />
          <span className="np-curtain__half is-r" />
          <span className="np-curtain__cta">draw the curtain</span>
        </button>
        <div className={`np-lbtag ${tag ? 'is-open' : ''}`} inert={open ? undefined : ''}>
          <button className="np-lbtag__face" aria-expanded={tag} onClick={() => setTag(!tag)}>
            {it.title?.trim() && <span className="np-lbtag__k">look {String(i + 1).padStart(2, '0')}</span>}
            <span className="np-lbtag__t">{name}</span>
            <span className="np-lbtag__p">{tag ? 'close ×' : 'price on request'}</span>
          </button>
          {tag && (
            <div className="np-lbtag__more">
              {it.creator?.trim() && <p className="np-lbtag__k">wearing <span>{it.creator.trim()}</span></p>}
              {it.blurb && <p className="np-lbtag__why np-hand"><Rich text={it.blurb} /></p>}
              <p className="np-lbtag__actions">
                <SaveButton section={section} it={{ ...it, title: name }} ui={ui} />
                {it.url && <a className="np-textbtn" href={it.url} target="_blank" rel="noopener noreferrer">shop it ↗</a>}
              </p>
            </div>
          )}
        </div>
      </figure>
    </div>
  )
}

function wear(section, mode, ui) {
  const items = realItems(section.items)
  return [
    <FittingRoom section={section} items={items} ui={ui} />,
    ...items.map((it, i) => <Look section={section} it={it} i={i} ui={ui} />),
  ]
}

/* ── The Assignment: a private reflection ──────────────── */
function Reflection({ section, ui }) {
  const r = ui.reader
  const qs = cleanList(section.questions)
  const answers = r.reflection.answers || []
  const setAnswer = (i, v) => { const a = [...answers]; a[i] = v; r.setReflection({ answers: a }) }
  const started = r.reflection.want || answers.some(Boolean)
  return (
    <div className="np-pagecol np-reflect">
      <Kicker section={section} />
      <h2 className="np-h">{section.title}</h2>
      {clean(section.intro) && <p className="np-dek">{clean(section.intro)}</p>}
      <label className="np-reflect__want">
        <span>One thing I want right now</span>
        <input value={r.reflection.want} maxLength={60} placeholder="e.g. a film camera" onChange={(e) => r.setReflection({ want: e.target.value })} />
      </label>
      <ol className="np-reflect__qs">
        {qs.map((q, i) => (
          <li key={i}>
            <label>
              <span className="q">{q}</span>
              <textarea rows={2} maxLength={240} value={answers[i] || ''} onChange={(e) => setAnswer(i, e.target.value)} placeholder="a few honest words…" />
            </label>
          </li>
        ))}
      </ol>
      <p className="np-reflect__status">
        {started
          ? <>Kept privately on this device. <button className="np-textbtn" onClick={() => { if (confirm('Clear your answers?')) r.setReflection({ want: '', answers: [] }) }}>Clear my answers</button></>
          : 'Nothing you write here leaves this device.'}
      </p>
    </div>
  )
}

function assignment(section, mode, ui) {
  return [<Reflection section={section} ui={ui} />]
}

/* ── The Keepsake: The Want Receipt ────────────────────── */
const RECEIPT_KEYS = ['own', 'experience', 'become']

function ReceiptPreview({ section, ui, issue }) {
  const r = ui.reader
  const prompts = section.prompts || []
  const items = RECEIPT_KEYS.map((k, i) => ({ label: prompts[i]?.label || k, value: (r.receipt[k] || '').trim() }))
  const done = items.every((it) => it.value)
  const [busy, setBusy] = useState('')
  const dl = async (format) => { setBusy(format); await downloadReceipt({ format, items, name: r.name, issue }); setBusy('') }
  return (
    <div className="np-pagecol np-receipt-page">
      <div className={`np-receipt ${done ? 'is-printed' : ''}`} aria-label="Your Want Receipt">
        <p className="np-receipt__brand">Curated by Mochi</p>
        <p className="np-receipt__title">The Want Receipt</p>
        {section.subtitle && <p className="np-receipt__sub">{section.subtitle}</p>}
        <p className="np-receipt__issue">No. {issue.number} · {issue.month} {issue.year}</p>
        <hr />
        {r.name && <><p className="np-receipt__row"><span>Issued to</span><em className="np-hand">{r.name}</em></p><hr /></>}
        {items.map((it, i) => (
          <div key={i} className="np-receipt__item">
            <span>{String(i + 1).padStart(2, '0')} · {it.label}</span>
            <em className={it.value ? '' : 'is-blank'}>{it.value || '________________'}</em>
          </div>
        ))}
        <hr className="is-solid" />
        <p className="np-receipt__row"><span>Total</span><em>everything you wanted</em></p>
        <p className="np-receipt__bar" aria-hidden="true">||| || ||||| | ||| || |||| || ||| |</p>
        <p className="np-receipt__thanks">thank you · come back in December</p>
        {done && <span className="np-receipt__stamp" aria-hidden="true">printed ✓</span>}
      </div>
      <div className="np-receipt__actions" aria-live="polite">
        {done ? (
          <>
            <button className="np-btn" disabled={!!busy} onClick={() => dl('wallpaper')}>{busy === 'wallpaper' ? 'Saving…' : 'Save as phone wallpaper'}</button>
            <button className="np-btn is-ghost" disabled={!!busy} onClick={() => dl('card')}>{busy === 'card' ? 'Saving…' : 'Save as printable card'}</button>
          </>
        ) : <p className="np-receipt__hint np-hand">fill in all three wants to print it</p>}
      </div>
    </div>
  )
}

function keepsake(section, mode, ui, issue) {
  const r = ui.reader
  const prompts = section.prompts || []
  const form = (
    <div className="np-pagecol np-keep">
      <Kicker section={section} />
      <h2 className="np-h">{section.title}</h2>
      {clean(section.subtitle) && <p className="np-keep__sub">{clean(section.subtitle)}</p>}
      {clean(section.blurb) && <p className="np-dek">{clean(section.blurb)}</p>}
      <form className="np-keep__form" onSubmit={(e) => e.preventDefault()}>
        {RECEIPT_KEYS.map((k, i) => (
          <label key={k}>
            <span>{String(i + 1).padStart(2, '0')} · {prompts[i]?.label || k}</span>
            <input value={r.receipt[k]} maxLength={48} placeholder={prompts[i]?.example ? `e.g. ${prompts[i].example}` : ''} onChange={(e) => r.setReceipt(k, e.target.value)} />
          </label>
        ))}
        <label>
          <span>Name on the receipt (optional)</span>
          <input value={r.name} maxLength={24} placeholder="you" onChange={(e) => r.setName(e.target.value)} />
        </label>
      </form>
      <p className="np-keep__note">{spread(mode) ? 'Your receipt prints on the facing page as you type.' : 'Turn the page to see your receipt and save it →'}</p>
    </div>
  )
  return [form, <ReceiptPreview section={section} ui={ui} issue={issue} />]
}

export const CHAPTER_PAGES = {
  note, wantlist, assignment, keepsake,
  essay: longread, money: longread, guest: longread,
  watch, read, listen: curated, play: curated, wear, internet: curated,
  ...EXTRA_PAGES,
  ...CARD_PAGES,
}
// the receipt form must face its preview
export const FACING = new Set(['keepsake', 'notesapp', 'cards'])

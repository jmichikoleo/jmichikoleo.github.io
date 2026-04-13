// Everything a reader makes in No. 002, kept privately in their own browser.
// No account, nothing sent anywhere. resetAll() forgets all of it.
import useStoredState from '../../../primitives/useStoredState.js'

const NAME_KEY = 'cbm-reader-name'
const DATA_KEY = 'cbm-002-reader'
const EMPTY = { saved: {}, receipt: { own: '', experience: '', become: '' }, reflection: { want: '', answers: [] }, notes: { title: '', date: '', entries: [] }, reply: { text: '', sealed: false }, letterOpen: false, watch: { seen: {}, pick: '' }, reading: { pick: '', done: {} }, wear: { going: '', open: {} } }

// The name from October's bookplate carries over, so the magazine already knows you.
function initialName() {
  try {
    return JSON.parse(localStorage.getItem(NAME_KEY) || 'null') ?? JSON.parse(localStorage.getItem('cbm-001-owner') || '""') ?? ''
  } catch { return '' }
}

export default function useReader() {
  const [name, setName] = useStoredState(NAME_KEY, initialName())
  const [data, setData] = useStoredState(DATA_KEY, EMPTY)
  const d = { ...EMPTY, ...data }

  return {
    name, setName,
    saved: d.saved,
    isSaved: (key) => !!d.saved[key],
    toggleSave: (key, item) => setData((x) => {
      const saved = { ...(x.saved || {}) }
      if (saved[key]) delete saved[key]
      else saved[key] = { ...item, savedAt: Date.now() }
      return { ...EMPTY, ...x, saved }
    }),
    removeSaved: (key) => setData((x) => { const saved = { ...(x.saved || {}) }; delete saved[key]; return { ...EMPTY, ...x, saved } }),
    clearSaved: () => setData((x) => ({ ...EMPTY, ...x, saved: {} })),
    receipt: { ...EMPTY.receipt, ...d.receipt },
    setReceipt: (k, v) => setData((x) => ({ ...EMPTY, ...x, receipt: { ...EMPTY.receipt, ...(x.receipt || {}), [k]: v } })),
    reflection: { ...EMPTY.reflection, ...d.reflection },
    setReflection: (patch) => setData((x) => ({ ...EMPTY, ...x, reflection: { ...EMPTY.reflection, ...(x.reflection || {}), ...patch } })),
    // The It-Girl's Notes App
    notes: { ...EMPTY.notes, ...d.notes },
    setNotes: (patch) => setData((x) => ({ ...EMPTY, ...x, notes: { ...EMPTY.notes, ...(x.notes || {}), ...(typeof patch === 'function' ? patch({ ...EMPTY.notes, ...(x.notes || {}) }) : patch) } })),
    clearNotes: () => setData((x) => ({ ...EMPTY, ...x, notes: EMPTY.notes })),
    // Wear: where they're going tonight, and which curtains they've drawn
    wear: { ...EMPTY.wear, ...d.wear },
    setWear: (patch) => setData((x) => ({ ...EMPTY, ...x, wear: { ...EMPTY.wear, ...(x.wear || {}), ...patch } })),
    openLook: (key) => setData((x) => {
      const w = { ...EMPTY.wear, ...(x.wear || {}) }
      return { ...EMPTY, ...x, wear: { ...w, open: { ...w.open, [key]: true } } }
    }),
    // Read: the book on the desk, and which ones they've finished
    reading: { ...EMPTY.reading, ...d.reading },
    setReadPick: (key) => setData((x) => ({ ...EMPTY, ...x, reading: { ...EMPTY.reading, ...(x.reading || {}), pick: key } })),
    toggleRead: (key) => setData((x) => {
      const rd = { ...EMPTY.reading, ...(x.reading || {}) }
      const done = { ...rd.done }
      if (done[key]) delete done[key]
      else done[key] = true
      return { ...EMPTY, ...x, reading: { ...rd, done } }
    }),
    // Watch: which films they've seen, and tonight's pick
    watch: { ...EMPTY.watch, ...d.watch },
    toggleSeen: (key) => setData((x) => {
      const w = { ...EMPTY.watch, ...(x.watch || {}) }
      const seen = { ...w.seen }
      if (seen[key]) delete seen[key]
      else seen[key] = true
      return { ...EMPTY, ...x, watch: { ...w, seen } }
    }),
    setPick: (key) => setData((x) => ({ ...EMPTY, ...x, watch: { ...EMPTY.watch, ...(x.watch || {}), pick: key } })),
    // The Editor's Note arrives sealed; the reader opens it when they like
    letterOpen: !!d.letterOpen,
    setLetterOpen: (v) => setData((x) => ({ ...EMPTY, ...x, letterOpen: v })),
    // A reply to the Editor's Note
    reply: { ...EMPTY.reply, ...d.reply },
    setReply: (patch) => setData((x) => ({ ...EMPTY, ...x, reply: { ...EMPTY.reply, ...(x.reply || {}), ...patch } })),
    resetAll: () => { setName(''); setData(EMPTY) },
  }
}

export const savedList = (saved) => Object.entries(saved || {}).map(([key, it]) => ({ key, ...it })).sort((a, b) => (a.savedAt || 0) - (b.savedAt || 0))

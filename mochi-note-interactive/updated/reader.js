// Everything a reader makes in No. 002, kept privately in their own browser.
// No account, nothing sent anywhere. resetAll() forgets all of it.
import useStoredState from '../../../primitives/useStoredState.js'

const NAME_KEY = 'cbm-reader-name'
const DATA_KEY = 'cbm-002-reader'
const EMPTY = { saved: {}, receipt: { own: '', experience: '', become: '' }, reflection: { want: '', answers: [] }, notes: { title: '', date: '', entries: [] }, reply: { text: '', sealed: false }, letterOpen: false }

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

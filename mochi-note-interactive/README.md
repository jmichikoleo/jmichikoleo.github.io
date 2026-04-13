# Interactive Editor's Note — No. 002 "More, Please"

Margin notes you tap to reveal, plus a "Dear Mochi," reply page after the letter.

## Install (on the computer that runs the Studio)

Copy the three files in `updated/` over these, inside the curated-by-mochi project:

| from `updated/` | to |
|---|---|
| `Sections.jsx` | `src/issues/002-more-please/pages/Sections.jsx` |
| `book.css`     | `src/issues/002-more-please/book.css` |
| `reader.js`    | `src/issues/002-more-please/parts/reader.js` |

`original/` holds the versions these were made from (as of 2026-10-25). If you've
edited any of those files since then, don't overwrite them. Copy over only the changed parts:

- **Sections.jsx**: the whole `/* ── Editor's Note */` block (`ASIDE`, `Aside`, `NoteText`, `NoteReply`, `note`)
- **book.css**: everything from `.np-note { position: relative; }` to `.np-reply__actions .np-btn`
- **reader.js**: `reply: { text: '', sealed: false }` in `EMPTY`, and the `reply` / `setReply` lines

## Writing margin notes in the Studio

In the Editor's Note body, wrap a phrase like this:

    {{Memang ya, manusia itu tidak pernah puas|my mum said this every single week}}

Before the `|` is the phrase readers see underlined. After it is the handwritten note
that pops up when they tap the phrase. Keep notes short (a line or two). A "psst — tap the
underlined bits" hint appears automatically once the letter has at least one.

## The reply page

It always appears right after the letter. Readers write to you, then tap **Seal it ♡**,
and it shows as a sealed note signed with their name (from the bookplate). It's kept on
their device only, like the other things readers write in this issue, so it never reaches you.
Clearing their saved things in the issue clears it as well.

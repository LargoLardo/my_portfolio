import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'

// Subsequence match: consecutive letters and word starts score higher. Returns matched indices.
function fuzzy(text, query) {
  const haystack = text.toLowerCase()
  let from = 0
  let previous = -2
  let score = 0
  const hits = []
  for (const letter of query.toLowerCase().replace(/\s+/g, '')) {
    const found = haystack.indexOf(letter, from)
    if (found < 0) return null
    score += found === previous + 1 ? 3 : 1
    if (found === 0 || haystack[found - 1] === ' ') score += 2
    hits.push(found)
    previous = found
    from = found + 1
  }
  return { score: score - haystack.length * 0.01, hits }
}

function rank(actions, query) {
  if (!query.trim()) return actions.map(action => ({ action, hits: [] }))
  return actions
    .map((action) => {
      const label = fuzzy(action.label, query)
      const extra = label ? null : fuzzy(`${action.group} ${action.keywords ?? ''}`, query)
      if (!label && !extra) return null
      return { action, hits: label?.hits ?? [], score: label ? label.score + 4 : extra.score }
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
}

function Highlight({ text, hits }) {
  if (!hits.length) return text
  const marked = new Set(hits)
  return [...text].map((letter, index) => marked.has(index) ? <mark key={index}>{letter}</mark> : letter)
}

export default function CommandPalette({ open, onClose, actions }) {
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const listId = useId()
  const results = useMemo(() => rank(actions, query), [actions, query])
  const selected = Math.min(cursor, results.length - 1)

  // The parent remounts the palette (via `key`) each time it opens, so the query starts empty.
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (open && !dialog.open) {
      dialog.showModal()
      inputRef.current.focus()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  useLayoutEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  const close = onClose

  const run = (action) => {
    close()
    // Let the dialog leave the top layer first so scrolling and focus land on the page.
    requestAnimationFrame(() => action.run())
  }

  return (
    <dialog
      ref={dialogRef}
      className="palette"
      aria-label="Command menu"
      onClose={() => { if (open) close() }}
      onClick={(event) => { if (event.target === event.currentTarget) close() }}
    >
      <div className="palette-head">
        <span className="palette-prompt" aria-hidden="true">›</span>
        <input
          ref={inputRef}
          className="palette-input"
          value={query}
          placeholder="type a command or search…"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={results[selected] ? `${listId}-${results[selected].action.id}` : undefined}
          aria-autocomplete="list"
          spellCheck={false}
          onChange={(event) => {
            setQuery(event.target.value)
            setCursor(0)
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              const direction = event.key === 'ArrowDown' ? 1 : -1
              setCursor((selected + direction + results.length) % Math.max(results.length, 1))
            } else if (event.key === 'Enter' && results[selected]) {
              event.preventDefault()
              run(results[selected].action)
            } else if (event.key === 'Escape') {
              event.preventDefault()
              close()
            }
          }}
        />
        <kbd className="palette-esc">esc</kbd>
      </div>

      <ul className="palette-list" id={listId} role="listbox" ref={listRef} aria-label="Commands">
        {results.map(({ action, hits }, index) => (
          <li
            key={action.id}
            id={`${listId}-${action.id}`}
            role="option"
            aria-selected={index === selected}
            className="palette-item"
            onPointerMove={() => { if (index !== selected) setCursor(index) }}
            onClick={() => run(action)}
          >
            <span className="palette-icon" aria-hidden="true">{action.icon}</span>
            <span className="palette-label"><Highlight text={action.label} hits={hits} /></span>
            <span className="palette-group">{action.group}</span>
          </li>
        ))}
        {!results.length && <li className="palette-empty" role="presentation">no command matches “{query}”</li>}
      </ul>

      <footer className="palette-foot" aria-hidden="true">
        <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
        <span><kbd>↵</kbd> run</span>
        <span><kbd>esc</kbd> close</span>
        <span className="palette-count">{results.length} / {actions.length}</span>
      </footer>
    </dialog>
  )
}

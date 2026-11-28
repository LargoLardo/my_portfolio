import { useEffect, useRef } from 'react'
import { pad } from './format.js'

// Project notes in a right-hand side sheet: ←/→ step through projects, Esc or the backdrop closes.
export default function ProjectSheet({ dialogRef, projects, index, onNavigate }) {
  const panelRef = useRef(null)
  const project = projects[index]
  const previous = projects[(index + projects.length - 1) % projects.length]
  const next = projects[(index + 1) % projects.length]
  const tags = project.stack.split(' / ')

  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 })
  }, [index])

  const close = () => dialogRef.current.close()

  const keys = (event) => {
    if (event.key === 'ArrowLeft') onNavigate(index - 1)
    else if (event.key === 'ArrowRight') onNavigate(index + 1)
    // Close explicitly so Esc animates out like the button does.
    else if (event.key === 'Escape') close()
    else return
    event.preventDefault()
  }

  return (
    <dialog
      ref={dialogRef}
      className="sheet"
      aria-labelledby="sheet-title"
      onKeyDown={keys}
      onClick={event => event.target === event.currentTarget && close()}
    >
      <div ref={panelRef} className="sheet-panel">
        <header className="sheet-bar">
          <span className="sheet-count">
            <span className="sheet-dot" aria-hidden="true" />
            notes {pad(index + 1)} / {pad(projects.length)}
          </span>
          <button type="button" className="sheet-close" onClick={close}>
            <span className="key" aria-hidden="true">esc</span> close
          </button>
        </header>

        <article key={index} className="sheet-body">
          <p className="sheet-kicker">fig. {pad(index + 1)} — {tags.join(' · ').toLowerCase()}</p>
          <h2 id="sheet-title" className="sheet-title">{project.title}</h2>
          <p className="sheet-lede">{project.detail}</p>
          <figure className="sheet-figure">
            <img src={project.image} alt={`Screenshot of ${project.title}`} />
          </figure>
          <section className="note" aria-labelledby="sheet-built">
            <h3 id="sheet-built" className="note-heading">what i built:</h3>
            <ul className="bullets">
              {project.highlights.map(highlight => <li key={highlight}>{highlight}</li>)}
            </ul>
          </section>
          <section className="note" aria-labelledby="sheet-stack">
            <h3 id="sheet-stack" className="note-heading">built with:</h3>
            <ul className="card-tags sheet-tags">
              {tags.map(tag => <li key={tag} className="tag">{tag.toLowerCase()}</li>)}
            </ul>
          </section>
          <a className="sheet-link" href={project.href} target="_blank" rel="noreferrer">
            view on github <span aria-hidden="true">↗</span>
          </a>
        </article>

        <nav className="sheet-nav" aria-label="Other projects">
          <button type="button" onClick={() => onNavigate(index - 1)}>
            <span className="key" aria-hidden="true">←</span>
            <span><small>previous</small>{previous.title}</span>
          </button>
          <button type="button" onClick={() => onNavigate(index + 1)}>
            <span><small>next</small>{next.title}</span>
            <span className="key" aria-hidden="true">→</span>
          </button>
        </nav>
      </div>
    </dialog>
  )
}

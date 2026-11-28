import { useEffect, useRef } from 'react'
import DitherImage from './DitherImage.jsx'

const pad = number => String(number).padStart(2, '0')

// A full-page case study that slides up over the index. Its content stays mounted while it slides away.
export default function CaseStudy({ projects, index, open, onChange, onClose }) {
  const dialogRef = useRef(null)
  const project = projects[index]
  const count = projects.length

  useEffect(() => {
    const dialog = dialogRef.current
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    if (open) dialogRef.current.scrollTop = 0
  }, [open, index])

  const step = direction => onChange((index + direction + count) % count)

  const keys = (event) => {
    if (event.key === 'ArrowRight') step(1)
    else if (event.key === 'ArrowLeft') step(-1)
    else return
    event.preventDefault()
  }

  const previous = projects[(index - 1 + count) % count]
  const next = projects[(index + 1) % count]

  return (
    <dialog
      id="case-study"
      ref={dialogRef}
      className="case"
      aria-labelledby="case-title"
      onClose={onClose}
      onKeyDown={open ? keys : undefined}
    >
      <header className="case-bar">
        <p className="label">
          Case study <strong>Nº {pad(index + 1)}</strong> / {pad(count)}
        </p>
        <p className="label case-hint" aria-hidden="true"><kbd>←</kbd><kbd>→</kbd> browse · <kbd>Esc</kbd> close</p>
        <button type="button" className="case-close" onClick={onClose} autoFocus>
          Close <span aria-hidden="true">×</span>
        </button>
      </header>

      {/* Keyed so the entrance replays when browsing to another project. */}
      <article className="case-body" key={project.title}>
        <div className="case-head">
          <p className="label case-kicker">Fig. {pad(index + 1)} — {project.stack.split(' / ').join(' · ')}</p>
          <h2 id="case-title" className="case-title">
            <span className="mask"><span>{project.title}</span></span>
          </h2>
          <p className="case-deck">{project.detail}</p>
        </div>

        <figure className="case-figure">
          <DitherImage src={project.image} alt={`${project.title} screenshot`} revealed={open} delay={320} width={480} ratio={16 / 9} />
          <figcaption className="label">Fig. {pad(index + 1)} — {project.title}</figcaption>
        </figure>

        <div className="case-columns">
          <div className="case-copy">
            {project.highlights.map(highlight => <p key={highlight}>{highlight}</p>)}
          </div>
          <aside className="case-aside" aria-label="Project facts">
            <dl>
              <dt className="label">Stack</dt>
              <dd>{project.stack.split(' / ').map(tag => <span key={tag} className="tag">{tag}</span>)}</dd>
              <dt className="label">Source</dt>
              <dd>
                <a className="case-source" href={project.href} target="_blank" rel="noreferrer">
                  {project.href.replace('https://', '')} <span aria-hidden="true">↗</span>
                </a>
              </dd>
            </dl>
          </aside>
        </div>

        <nav className="case-nav" aria-label="Other case studies">
          <button type="button" onClick={() => step(-1)}>
            <span className="label">← Previous</span>
            <span className="case-nav-title">{previous.title}</span>
          </button>
          <button type="button" onClick={() => step(1)}>
            <span className="label">Next →</span>
            <span className="case-nav-title">{next.title}</span>
          </button>
        </nav>
      </article>
    </dialog>
  )
}

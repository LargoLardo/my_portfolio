import { useLayoutEffect, useRef } from 'react'
import { projects } from '../../content.js'

const code = index => `P-${String(index + 1).padStart(2, '0')}`

/**
 * Full-screen project panel. It stays mounted so view transitions can capture it, and only
 * claims the shared `view-transition-name`s while open so they never clash with a tile's.
 */
export default function ProjectDialog({ index, open, morph, onClose, onNavigate }) {
  const dialogRef = useRef(null)
  const closeRef = useRef(null)
  const project = projects[index]
  const named = open && morph

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (open && !dialog.open) {
      dialog.showModal()
      dialog.scrollTop = 0
      closeRef.current.focus()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      className="project-dialog"
      data-morph={morph || undefined}
      aria-labelledby="project-dialog-title"
      aria-describedby="project-dialog-detail"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={() => { if (open) onClose() }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight') onNavigate(1)
        if (event.key === 'ArrowLeft') onNavigate(-1)
        if (event.key === 'Escape') {
          // Handled here so every Esc animates the close (Chrome may skip `cancel` on repeat presses).
          event.preventDefault()
          onClose()
        }
      }}
    >
      <div className="pd-bar">
        <p className="pd-code">{code(index)} <span>/ {code(projects.length - 1)}</span></p>
        <div className="pd-nav">
          <button type="button" onClick={() => onNavigate(-1)} aria-label="Previous project" aria-keyshortcuts="ArrowLeft">←</button>
          <button type="button" onClick={() => onNavigate(1)} aria-label="Next project" aria-keyshortcuts="ArrowRight">→</button>
        </div>
        <button type="button" className="pd-close" ref={closeRef} onClick={onClose} aria-keyshortcuts="Escape">
          close <kbd>esc</kbd>
        </button>
      </div>

      <div className="pd-body">
        <figure className="pd-media" style={{ viewTransitionName: named ? 'project-media' : 'none' }}>
          <img src={project.image} alt={`Screenshot of ${project.title}`} />
        </figure>

        <div className="pd-copy">
          <p className="pd-kicker">project {code(index)}</p>
          <h2 id="project-dialog-title" className="pd-title" style={{ viewTransitionName: named ? 'project-title' : 'none' }}>
            {project.title}
          </h2>
          <p id="project-dialog-detail" className="pd-detail">{project.detail}</p>

          <h3 className="pd-heading">highlights</h3>
          <ol className="pd-highlights">
            {project.highlights.map(item => <li key={item}>{item}</li>)}
          </ol>

          <h3 className="pd-heading">stack</h3>
          <ul className="pd-stack">
            {project.stack.split(' / ').map(item => <li key={item}>{item.toLowerCase()}</li>)}
          </ul>

          <a className="pd-link" href={project.href} target="_blank" rel="noreferrer">
            view source on github <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </dialog>
  )
}

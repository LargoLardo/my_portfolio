import { useEffect, useRef } from 'react'
import { projects } from '../content.js'
import PixelIcon from './PixelIcon.jsx'
import PixelImage from './PixelImage.jsx'

const pad = (value) => String(value).padStart(2, '0')

// Project detail in a native modal. It stays mounted so it can animate out and so the
// browser restores focus to the card that opened it.
export default function ProjectDialog({ index, open, onClose, onStep }) {
  const ref = useRef(null)
  const closeRef = useRef(null)
  const project = projects[index]

  useEffect(() => {
    const dialog = ref.current
    if (open && !dialog.open) {
      dialog.showModal()
      closeRef.current.focus()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="project-dialog"
      aria-labelledby="project-dialog-title"
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') onStep(-1)
        if (event.key === 'ArrowRight') onStep(1)
      }}
    >
      <div className="pd-bar">
        <span className="pd-count">{pad(index + 1)} / {pad(projects.length)}</span>
        <div className="pd-nav">
          <button type="button" className="icon-button" onClick={() => onStep(-1)} aria-label="Previous project">
            <PixelIcon name="prev" size={1.5} />
          </button>
          <button type="button" className="icon-button" onClick={() => onStep(1)} aria-label="Next project">
            <PixelIcon name="next" size={1.5} />
          </button>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close" ref={closeRef}>
            <PixelIcon name="close" size={1.5} />
          </button>
        </div>
      </div>
      <article className="pd-body" key={index}>
        <PixelImage className="pd-image" src={project.image} alt={`${project.title} screenshot`} />
        <h2 id="project-dialog-title" className="pd-title">{project.title}</h2>
        <p className="pd-detail">{project.detail}</p>
        <ul className="pd-highlights">
          {project.highlights.map(line => <li key={line}>{line}</li>)}
        </ul>
        <ul className="pd-stack" aria-label="Stack">
          {project.stack.split(' / ').map(item => <li key={item} className="chip">{item.toLowerCase()}</li>)}
        </ul>
        <div className="pd-links">
          {project.site && (
            <a className="pd-link" href={project.site} target="_blank" rel="noreferrer">
              <PixelIcon name="play" size={1.25} />
              <span>try it live</span>
              <PixelIcon name="arrow" size={1.5} />
            </a>
          )}
          <a className={`pd-link${project.site ? ' pd-link-quiet' : ''}`} href={project.href} target="_blank" rel="noreferrer">
            <PixelIcon name="github" size={1.25} />
            <span>view source on github</span>
            <PixelIcon name="arrow" size={1.5} />
          </a>
        </div>
      </article>
      <p className="pd-hint" aria-hidden="true"><kbd>←</kbd><kbd>→</kbd> browse · <kbd>esc</kbd> close</p>
    </dialog>
  )
}

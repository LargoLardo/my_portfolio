import { useEffect, useRef, useState } from 'react'
import DitherArt from './DitherArt.jsx'
import { pad } from './format.js'

const CENTRE = [0.5, 0.5]
const clamp = value => Math.min(1, Math.max(0, value))

// A project as a dithered plate that develops into colour on hover, focus, or (on touch) when centred on screen.
export default function ProjectCard({ project, index, art, onOpen }) {
  const cardRef = useRef(null)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [centred, setCentred] = useState(false)
  const [origin, setOrigin] = useState(CENTRE)

  useEffect(() => {
    if (!matchMedia('(hover: none)').matches) return
    const observer = new IntersectionObserver(([entry]) => setCentred(entry.isIntersecting), { rootMargin: '-38% 0px -38% 0px' })
    observer.observe(cardRef.current)
    return () => observer.disconnect()
  }, [])

  // Develop outward from wherever the cursor entered the plate.
  const enter = (event) => {
    if (event.pointerType !== 'mouse') return
    const rect = event.currentTarget.querySelector('.art').getBoundingClientRect()
    setOrigin([clamp((event.clientX - rect.left) / rect.width), clamp((event.clientY - rect.top) / rect.height)])
    setHovered(true)
  }

  const focus = (event) => {
    if (!event.currentTarget.matches(':focus-visible')) return
    setOrigin(CENTRE)
    setFocused(true)
  }

  const developed = hovered || focused || centred
  const tags = project.stack.split(' / ')

  return (
    <article ref={cardRef} className={`card ${developed ? 'is-developed' : ''}`} style={{ '--index': index }}>
      <button
        type="button"
        className="card-hit"
        aria-haspopup="dialog"
        aria-label={`${project.title}: ${project.detail} Open project notes.`}
        onClick={() => onOpen(index)}
        onPointerEnter={enter}
        onPointerLeave={() => setHovered(false)}
        onFocus={focus}
        onBlur={() => setFocused(false)}
      >
        <span className="card-plate">
          <DitherArt project={project} art={art} developed={developed} origin={origin} />
          <span className="card-fig" aria-hidden="true">fig. {pad(index + 1)}</span>
          <span className="card-open" aria-hidden="true">open notes ↗</span>
        </span>
        <span className="card-caption" aria-hidden="true">
          <span className="card-head">
            <span className="card-title"><span className="card-index">{pad(index + 1)}</span>{project.title}</span>
            <span className="card-tagline">{project.detail}</span>
          </span>
          <span className="card-tags">
            {tags.map(tag => <span key={tag} className="tag">{tag.toLowerCase()}</span>)}
          </span>
        </span>
      </button>
    </article>
  )
}

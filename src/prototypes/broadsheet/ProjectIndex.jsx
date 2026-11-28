import { useEffect, useRef, useState } from 'react'
import DitherImage from './DitherImage.jsx'
import { useMediaQuery } from './hooks.js'

const pad = number => String(number).padStart(2, '0')
const PREVIEW_WIDTH = 360
const PREVIEW_HEIGHT = 300

// Mobile rows print their figure inline and resolve it to colour once it scrolls into view.
function InlineFigure({ project }) {
  const ref = useRef(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setSeen(true)
      observer.disconnect()
    }, { threshold: 0.6 })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return (
    <span className="index-thumb" ref={ref}>
      <DitherImage src={project.image} revealed={seen} delay={200} width={180} />
    </span>
  )
}

export default function ProjectIndex({ projects, onOpen }) {
  const hoverPreview = useMediaQuery('(hover: hover) and (pointer: fine)')
  const [shown, setShown] = useState(0)
  const [visible, setVisible] = useState(false)
  const previewRef = useRef(null)
  const pointerRef = useRef(null)

  // The preview trails the cursor with a little lag and leans into horizontal movement.
  useEffect(() => {
    if (!visible) return
    const preview = previewRef.current
    let frame = 0
    let x = null
    let y = 0
    let lean = 0
    const tick = () => {
      const target = pointerRef.current
      if (target) {
        if (x === null) {
          x = target.x
          y = target.y
        }
        const nextX = x + (target.x - x) * 0.16
        y += (target.y - y) * 0.16
        lean += (Math.max(-6, Math.min(6, (nextX - x) * 0.4)) - lean) * 0.18
        x = nextX
        preview.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${lean}deg)`
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [visible])

  const track = (event) => {
    if (event.pointerType !== 'mouse') return
    const right = event.clientX + 32 + PREVIEW_WIDTH < innerWidth - 16
    pointerRef.current = {
      x: right ? event.clientX + 32 : event.clientX - 32 - PREVIEW_WIDTH,
      y: Math.min(innerHeight - PREVIEW_HEIGHT - 16, Math.max(16, event.clientY - PREVIEW_HEIGHT / 2)),
    }
  }

  return (
    <div className="index">
      <div className="index-head" aria-hidden="true">
        <span>Nº</span>
        <span>Project</span>
        <span>Summary</span>
        <span>Stack</span>
        <span>Source</span>
      </div>
      <ol className="index-list" onPointerMove={track} onPointerLeave={() => setVisible(false)}>
        {projects.map((project, index) => (
          <li
            key={project.title}
            className="index-row"
            data-reveal
            style={{ '--row': index }}
            onPointerEnter={(event) => {
              if (event.pointerType !== 'mouse') return
              setShown(index)
              setVisible(true)
            }}
          >
            <span className="index-number">{pad(index + 1)}</span>
            <h3 className="index-title">
              <button type="button" aria-haspopup="dialog" aria-controls="case-study" onClick={() => onOpen(index)}>
                <span className="mask"><span>{project.title}</span></span>
              </button>
            </h3>
            <p className="index-summary">{project.detail}</p>
            <p className="index-stack">{project.stack.split(' / ').map(tag => <span key={tag}>{tag}</span>)}</p>
            <a className="index-source" href={project.href} target="_blank" rel="noreferrer" aria-label={`${project.title} source on GitHub`}>
              Source <span aria-hidden="true">↗</span>
            </a>
            {!hoverPreview && <InlineFigure project={project} />}
          </li>
        ))}
      </ol>

      {hoverPreview && (
        <div className={`index-preview${visible ? ' is-visible' : ''}`} ref={previewRef} aria-hidden="true">
          <DitherImage key={projects[shown].title} src={projects[shown].image} revealed={visible} delay={130} width={180} />
          <p className="index-preview-caption">
            <span>Fig. {pad(shown + 1)}</span>
            <span>{projects[shown].title}</span>
          </p>
        </div>
      )}
    </div>
  )
}

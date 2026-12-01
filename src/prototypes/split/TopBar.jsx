import { useEffect, useRef, useState } from 'react'
import { nextGeneration } from '../../life.js'
import { links, profile } from '../../content.js'
import { prefersReducedMotion } from './canvas.js'
import { CHECK, GITHUB, LINKEDIN, MAIL, SATURN, SATURN_PALETTE } from './icons.js'
import PixelIcon from './PixelIcon.jsx'

const NOISE = '!<>-_\\/[]{}—=+*^?#01'
const email = links.find(link => link.label === 'Email')
const github = links.find(link => link.label === 'GitHub')
const linkedin = links.find(link => link.label === 'LinkedIn')

// A glider looping forever on a 5×5 torus: the site's mark.
function Glider() {
  const [cells, setCells] = useState(() => Uint8Array.from([0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))
  useEffect(() => {
    if (prefersReducedMotion()) return
    const timer = setInterval(() => !document.hidden && setCells(current => nextGeneration(current, 5, 5)), 420)
    return () => clearInterval(timer)
  }, [])
  return (
    <svg className="glider" viewBox="0 0 5 5" aria-hidden="true" shapeRendering="crispEdges">
      {[...cells].map((alive, index) => (
        <rect key={index} x={index % 5 + 0.12} y={Math.floor(index / 5) + 0.12} width="0.76" height="0.76" className={alive ? 'is-alive' : ''} />
      ))}
    </svg>
  )
}

// The name decodes left to right out of noise characters on hover or focus.
function useScramble(text) {
  const [shown, setShown] = useState(text)
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  const run = () => {
    if (prefersReducedMotion()) return
    cancelAnimationFrame(frame.current)
    let start = 0
    const tick = (time) => {
      start ||= time
      const settled = ((time - start) / 520) * text.length
      setShown([...text].map((letter, index) => (
        letter === ' ' || index < settled ? letter : NOISE[Math.floor(Math.random() * NOISE.length)]
      )).join(''))
      if (settled < text.length) frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }
  return [shown, run]
}

function Pill({ icon, label, className = '', ...props }) {
  const Tag = props.href ? 'a' : 'button'
  return (
    <Tag className={`pill ${className}`} {...(Tag === 'button' && { type: 'button' })} {...props}>
      {icon}
      <span className="pill-label"><span><span>{label}</span></span></span>
    </Tag>
  )
}

export default function TopBar() {
  const name = profile.name.toLowerCase()
  const [shown, scramble] = useScramble(name)
  const [copied, setCopied] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email.value)
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1600)
    } catch {
      location.href = email.href
    }
  }

  return (
    <header className="bar">
      <a className="brand" href="#top" onPointerEnter={scramble} onFocus={scramble}>
        <Glider />
        <span className="sr-only">{profile.name}, back to top</span>
        <span className="brand-name" aria-hidden="true">
          {[...name].map((letter, index) => (
            <span key={index} className="brand-letter" data-noise={shown[index] === letter ? undefined : shown[index]}>{letter}</span>
          ))}
        </span>
      </a>
      <nav className="bar-nav" aria-label="Elsewhere">
        <a className="icon-link" href={github.href} target="_blank" rel="noreferrer" aria-label="GitHub">
          <PixelIcon map={GITHUB} scale={1.3} />
        </a>
        <a className="icon-link" href={linkedin.href} target="_blank" rel="noreferrer" aria-label="LinkedIn">
          <PixelIcon map={LINKEDIN} scale={1.3} />
        </a>
        <Pill
          className={`pill-email ${copied ? 'is-copied' : ''}`}
          icon={<PixelIcon map={copied ? CHECK : MAIL} scale={1.3} />}
          label={copied ? 'copied!' : email.value}
          onClick={copy}
          aria-label={`Copy email address, ${email.value}`}
        />
        <span className="sr-only" aria-live="polite">{copied ? 'Email address copied' : ''}</span>
        <Pill
          className="pill-orbit"
          href={profile.space}
          icon={<PixelIcon map={SATURN} palette={SATURN_PALETTE} scale={1.25} />}
          label="enter orbit"
          aria-label="Enter orbit: my journal, with a thought on every planet"
        />
      </nav>
    </header>
  )
}

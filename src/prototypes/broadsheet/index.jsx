import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { education, experience, links, profile, projects } from '../../content.js'
import CaseStudy from './CaseStudy.jsx'
import LifeIndex from './LifeIndex.jsx'
import LifeTrail from './LifeTrail.jsx'
import ProjectIndex from './ProjectIndex.jsx'
import { useActiveSection, useFitText, useNow, useReveal } from './hooks.js'
import './styles.css'

const SECTIONS = [
  { id: 'about', label: 'About' },
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects' },
  { id: 'education', label: 'Education' },
]
const SECTION_IDS = SECTIONS.map(section => section.id)

const HEADLINES = [
  'Joins Shopify Payments & Onboarding',
  'Advolve evolves ads at Hack the North 2026',
  'Self-play chess engine reaches 2000 Elo',
  'iPhone video to Gaussian splats in under two minutes',
  'Poker solver trains 10× faster on eight cores',
  'QA app checks 3,000+ reports an hour',
  'Systems Design, Waterloo · 3.9 GPA',
  'B3/S23 remains in effect',
]

const NUMBERS = [
  { figure: '3.9', label: 'GPA, Systems Design Engineering' },
  { figure: '2000', label: 'Elo, reached through self-play' },
  { figure: '<2m', label: 'iPhone video to Gaussian splats' },
  { figure: '10×', label: 'faster poker solver training' },
  { figure: '3k+', label: 'government reports validated an hour' },
]

const email = links.find(link => link.label === 'Email')
const pad = number => String(number).padStart(2, '0')
const shortMonths = date => date.replace(/([A-Z][a-z]{2})[a-z]+/g, '$1')

const dateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: profile.timeZone, weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
})
const timeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: profile.timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZoneName: 'short',
})

function Clock({ withDate = false }) {
  const now = useNow()
  return (
    <time dateTime={now.toISOString()} className="clock">
      {withDate && <span className="wide-only">{dateFormat.format(now)} · </span>}
      {timeFormat.format(now)}
    </time>
  )
}

// Letters that rise into place one after another; `offset` continues the stagger across words.
function Letters({ text, offset = 0 }) {
  return [...text].map((letter, index) => (
    <span key={index} className="letter" style={{ '--i': offset + index }}>{letter}</span>
  ))
}

function Saturn() {
  return (
    <svg className="saturn" viewBox="0 0 16 12" width="16" height="12" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M6 2h4v1h1v1h1v4h-1v1h-1v1H6V9H5V8H4V4h1V3h1z" fill="currentColor" />
      <path d="M0 8h4v1H0zM12 3h4v1h-4z" fill="currentColor" />
    </svg>
  )
}

function Glider() {
  return (
    <svg className="glider" viewBox="0 0 3 3" width="9" height="9" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M1 0h1v1H1zM2 1h1v1H2zM0 2h3v1H0z" fill="currentColor" />
    </svg>
  )
}

function Masthead({ plateRef }) {
  useFitText(plateRef)
  return (
    <header className="masthead" id="top">
      <div className="dateline grid">
        <p className="label dateline-issue"><span className="wide-only">Portfolio edition · </span>Nº 04</p>
        <p className="dateline-motto">“All the code that’s fit to ship.”</p>
        <p className="label dateline-time">{profile.location.split(',')[0]} — <Clock withDate /></p>
      </div>
      <h1 className="nameplate" ref={plateRef} aria-label={profile.name}>
        <span className="nameplate-fit" aria-hidden="true">
          <span className="word"><Letters text="LOGAN" /></span>
          {' '}
          <span className="word"><Letters text="ZHAO" offset={5} /></span>
        </span>
      </h1>
      <div className="subline grid">
        <div className="ear ear-left">
          <a className="ear-school" href={profile.program} target="_blank" rel="noreferrer">
            <img src={profile.crest} alt="" width="34" height="40" />
            <span className="label">Systems Design Engineering<br />University of Waterloo</span>
          </a>
          <ul className="ear-links">
            {links.map(link => (
              <li key={link.label}>
                <a className="label" href={link.href} {...(link.href.startsWith('http') && { target: '_blank', rel: 'noreferrer' })}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <p className="deck">
          Machine learning, creative tools, and interactive systems, <em>reported from Waterloo, Ontario.</em>
        </p>
        <div className="ear ear-right">
          <LifeIndex />
        </div>
      </div>
    </header>
  )
}

function Nav({ compact, active, gridOn, onToggleGrid }) {
  return (
    <nav className={`strip${compact ? ' is-compact' : ''}`} aria-label="Sections">
      <a className="strip-mark" href="#top" aria-label="Back to the top">
        <span className="strip-mark-slot">
          <span className="label">In this issue</span>
          <span className="strip-mark-name">LOGAN ZHAO</span>
        </span>
      </a>
      <ol className="strip-links">
        {SECTIONS.map((section, index) => (
          <li key={section.id}>
            <a href={`#${section.id}`} aria-current={active === section.id ? 'location' : undefined}>
              <span className="strip-number">{pad(index + 1)}</span> {section.label}
            </a>
          </li>
        ))}
      </ol>
      <div className="strip-tools">
        <button type="button" className="grid-toggle" aria-pressed={gridOn} onClick={onToggleGrid}>
          <span className="grid-toggle-icon" aria-hidden="true" /> Grid <kbd aria-hidden="true">G</kbd>
        </button>
        <a className="orbit" href={profile.space}>
          <Saturn /> Enter orbit <span aria-hidden="true">↗</span>
        </a>
      </div>
    </nav>
  )
}

function Ticker() {
  const items = HEADLINES.map(headline => (
    <li key={headline}><Glider /> {headline}</li>
  ))
  return (
    <section className="ticker" aria-label="Headlines">
      <div className="ticker-track">
        <ul>{items}</ul>
        <ul aria-hidden="true">{items}</ul>
      </div>
    </section>
  )
}

function SectionHead({ number, id, title, kicker }) {
  return (
    <header className="section-head" data-reveal>
      <p className="section-number" aria-hidden="true">§{pad(number)}</p>
      <h2 className="section-title" id={id}>
        <span className="mask"><span>{title}</span></span>
      </h2>
      <p className="label section-kicker">{kicker}</p>
    </header>
  )
}

function About() {
  const [before, after] = profile.about.split('uwaterloo')
  return (
    <section className="section grid" id="about" aria-labelledby="about-title">
      <SectionHead number={1} id="about-title" title="About" kicker="The subject, in brief" />
      <div className="section-body about">
        <p className="lede" data-reveal>
          {before}
          <a className="uw" href={profile.program} target="_blank" rel="noreferrer">
            <img src={profile.crest} alt="" width="26" height="30" />uwaterloo
          </a>
          {after}
        </p>
        <aside className="numbers" aria-labelledby="numbers-title" data-reveal>
          <h3 className="label numbers-title" id="numbers-title">By the numbers</h3>
          <dl>
            {NUMBERS.map((item, index) => (
              <div key={item.label} style={{ '--row': index }}>
                <dt>{item.figure}</dt>
                <dd>{item.label}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </section>
  )
}

function PullQuote() {
  const words = profile.tagline.split(' ')
  return (
    <figure className="pull grid" data-reveal>
      <blockquote>
        <p>
          <span className="pull-mark" aria-hidden="true">“</span>
          {words.map((word, index) => (
            <Fragment key={index}>
              <span className="mask" style={{ '--i': index }}><span>{word}</span></span>{' '}
            </Fragment>
          ))}
        </p>
      </blockquote>
      <figcaption className="label">— L. Zhao, on the record</figcaption>
    </figure>
  )
}

function Role({ role, index }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const [lede, ...rest] = role.detail
  return (
    <article className="role" data-reveal style={{ '--row': index }}>
      <p className="label role-kicker">
        <span>{index === 0 ? 'Latest' : 'Previously'}</span>
        <span>{shortMonths(role.date)}</span>
      </p>
      <div className="role-head">
        <img className="role-logo" src={role.logo} alt={`${role.company} logo`} width="44" height="44" />
        <div>
          <h3 className="role-title">{role.title}</h3>
          <p className="role-company">{role.company}</p>
        </div>
      </div>
      <p className="role-lede">{lede}</p>
      <div className="role-more" id={id} data-open={open || undefined} inert={!open}>
        <ul>{rest.map(detail => <li key={detail}>{detail}</li>)}</ul>
      </div>
      <button type="button" className="role-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
        <span className="role-toggle-icon" aria-hidden="true" />
        {open ? 'Fewer details' : `${rest.length} more ${rest.length === 1 ? 'detail' : 'details'}`}
      </button>
    </article>
  )
}

function Experience() {
  return (
    <section className="section grid" id="experience" aria-labelledby="experience-title">
      <SectionHead number={2} id="experience-title" title="Experience" kicker="Where the work happened" />
      <div className="section-body roles">
        {experience.map((role, index) => <Role key={role.company} role={role} index={index} />)}
      </div>
    </section>
  )
}

function Projects({ onOpen }) {
  return (
    <section className="section section-wide grid" id="projects" aria-labelledby="projects-title">
      <SectionHead number={3} id="projects-title" title="Projects" kicker={`Index · ${pad(projects.length)} entries · select for the full story`} />
      <div className="section-body">
        <ProjectIndex projects={projects} onOpen={onOpen} />
      </div>
    </section>
  )
}

function Education() {
  return (
    <section className="section grid" id="education" aria-labelledby="education-title">
      <SectionHead number={4} id="education-title" title="Education" kicker="Schooling, on the record" />
      <div className="section-body education" data-reveal>
        <img className="education-crest" src={education.logo} alt="University of Waterloo crest" width="96" height="112" />
        <div>
          <h3 className="education-school">{education.school}</h3>
          <p className="education-detail">{education.detail}</p>
          <a className="label education-link" href={profile.program} target="_blank" rel="noreferrer">
            About the program <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  const sayRef = useRef(null)
  useFitText(sayRef)
  return (
    <footer className="footer">
      <div className="footer-top grid">
        <p className="label">Correspondence</p>
        <p className="footer-deck">Letters to the editor, collaborations, and plain hellos are all welcome.</p>
      </div>
      <a className="say-hi" href={email.href} ref={sayRef} aria-label={`Say hi: email ${email.value}`}>
        <span className="say-hi-fit" aria-hidden="true">
          <Letters text="SAY HI" />
          <span className="say-hi-arrow">→</span>
        </span>
      </a>
      <div className="footer-meta grid">
        <ul className="footer-links">
          {links.map(link => (
            <li key={link.label}>
              <a href={link.href} {...(link.href.startsWith('http') && { target: '_blank', rel: 'noreferrer' })}>
                <span className="label">{link.label}</span>
                <span>{link.value ?? link.href.replace(/^https:\/\/(www\.)?/, '')}</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="footer-clock">
          <span className="label">Local time, Waterloo</span>
          <Clock />
        </p>
        <div className="footer-actions">
          <a className="orbit" href={profile.space}><Saturn /> Enter orbit <span aria-hidden="true">↗</span></a>
          <a className="to-top" href="#top">Back to top <span aria-hidden="true">↑</span></a>
        </div>
      </div>
      <p className="colophon label">
        © {new Date().getFullYear()} {profile.name} · Set in Geist Pixel, Instrument Serif &amp; Departure Mono · Cells obey B3/S23
      </p>
    </footer>
  )
}

export default function Broadsheet() {
  const pageRef = useRef(null)
  const plateRef = useRef(null)
  const [compact, setCompact] = useState(false)
  const [gridOn, setGridOn] = useState(false)
  const [caseIndex, setCaseIndex] = useState(0)
  const [caseOpen, setCaseOpen] = useState(false)
  const active = useActiveSection(SECTION_IDS)
  useReveal(pageRef)

  // The strip shows the small wordmark once the nameplate has scrolled away.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setCompact(!entry.isIntersecting && entry.boundingClientRect.top < 0)
    })
    observer.observe(plateRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const toggle = (event) => {
      if (event.key.toLowerCase() !== 'g' || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]')) return
      if (document.querySelector('dialog[open]')) return
      setGridOn(on => !on)
    }
    addEventListener('keydown', toggle)
    return () => removeEventListener('keydown', toggle)
  }, [])

  const openCase = (index) => {
    setCaseIndex(index)
    setCaseOpen(true)
  }

  return (
    <div className={`broadsheet${gridOn ? ' is-grid' : ''}`} ref={pageRef}>
      <a className="skip" href="#about">Skip to content</a>
      <Masthead plateRef={plateRef} />
      <Nav compact={compact} active={active} gridOn={gridOn} onToggleGrid={() => setGridOn(on => !on)} />
      <main id="content">
        <Ticker />
        <About />
        <PullQuote />
        <Experience />
        <Projects onOpen={openCase} />
        <Education />
      </main>
      <Footer />

      <CaseStudy
        projects={projects}
        index={caseIndex}
        open={caseOpen}
        onChange={setCaseIndex}
        onClose={() => setCaseOpen(false)}
      />

      <div className="guides grid" aria-hidden="true">
        {Array.from({ length: 12 }, (_, index) => <span key={index} />)}
      </div>
      <LifeTrail gridOn={gridOn} />
      {gridOn && (
        <p className="grid-legend label" role="status">
          12 columns · 12 px cells · B3/S23 <span>Press G to close</span>
        </p>
      )}
    </div>
  )
}

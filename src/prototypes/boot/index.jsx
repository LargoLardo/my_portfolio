// "Boot": phosphor's intro on cartridge's page. A full-screen Life board opens the site and, as you
// scroll, shrinks into the sidebar's life player, where it keeps running. Everything after the
// intro is cartridge's layout, reusing its components and styles.
import '../cartridge/styles.css'
import './styles.css'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { education, experience, links, profile, projects } from '../../content.js'
import Controls from '../cartridge/Controls.jsx'
import NameCells from '../cartridge/NameCells.jsx'
import PixelIcon from '../cartridge/PixelIcon.jsx'
import PixelImage from '../cartridge/PixelImage.jsx'
import ProjectDialog from '../cartridge/ProjectDialog.jsx'
import StepUnderline from '../cartridge/StepUnderline.jsx'
import Wordmark from '../cartridge/Wordmark.jsx'
import { pixelWipe } from '../cartridge/pixelWipe.js'
import BootScreen from './BootScreen.jsx'
import LifePlayer from './LifePlayer.jsx'

const sections = ['me', 'experience', 'projects', 'education']
const NARROW = '(max-width: 959px)'
// Page colours for each look, used to flood the screen during a theme change.
const backgrounds = { paper: '#f3f0e7', night: '#0e1110', 'handheld-paper': '#9bbc0f', 'handheld-night': '#0f380f' }
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']

function read(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}

function store(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Storage can be blocked; the look just won't persist.
  }
}

const parseMonth = (text) => {
  const [month, year] = text.toLowerCase().split(' ')
  return { month: months.indexOf(month), year: Number(year) }
}
const shortDate = (range) => range.split(' — ').map((part) => {
  const { month, year } = parseMonth(part)
  return `${months[month].slice(0, 3)} ’${String(year).slice(2)}`
}).join(' – ')
// Project spans read 'apr – jun ’26', with the year once when both ends share it.
const projectDate = (range) => {
  const [start, end] = range.split(' — ').map(parseMonth)
  const month = ({ month: index }) => months[index].slice(0, 3)
  const year = ({ year: value }) => `’${String(value).slice(2)}`
  if (!end) return `${month(start)} ${year(start)}`
  if (start.year === end.year) return `${month(start)} – ${month(end)} ${year(end)}`
  return `${month(start)} ${year(start)} – ${month(end)} ${year(end)}`
}
const isCurrent = (range) => {
  const [start, end] = range.split(' — ').map(parseMonth)
  const today = new Date()
  const now = today.getFullYear() * 12 + today.getMonth()
  return now >= start.year * 12 + start.month && now <= end.year * 12 + end.month
}
const localTime = () => new Intl.DateTimeFormat('en-US', { timeZone: profile.timeZone, hour: 'numeric', minute: '2-digit' })
  .format(new Date())
  .toLowerCase()
const centre = (element) => {
  const rect = element.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

function Marker({ tone, href, onClick, children }) {
  if (onClick) return <button type="button" className={`marker marker-${tone}`} onClick={onClick}>{children}</button>
  return <a className={`marker marker-${tone}`} href={href} target="_blank" rel="noreferrer">{children}</a>
}

function SectionHead({ index, label, children }) {
  return (
    <header className="section-head" data-reveal>
      <p className="eyebrow"><span>{String(index).padStart(2, '0')}</span> {label}</p>
      <h2>{children}</h2>
    </header>
  )
}

// Types a line out a character at a time once `start` turns on; screen readers get it whole.
function TypedLine({ text, start }) {
  const [count, setCount] = useState(reducedMotion ? text.length : 0)
  useEffect(() => {
    if (!start || count >= text.length) return
    const timer = setTimeout(() => setCount(value => value + 1), count === 0 ? 420 : 24)
    return () => clearTimeout(timer)
  }, [start, count, text])
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{text.slice(0, count)}</span>
    </>
  )
}

function Role({ role, open, onToggle }) {
  const id = `role-${role.company.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <li className="role" data-open={open || undefined} data-reveal>
      <button type="button" className="role-head" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <img className="role-logo" src={role.logo} alt="" width="40" height="40" />
        <span className="role-name">
          <span className="role-title">{role.title}</span>
          <span className="role-company">{role.company}</span>
        </span>
        <span className="role-meta">
          {isCurrent(role.date) && <span className="now-badge">now</span>}
          <span className="pixel-box">{shortDate(role.date)}</span>
        </span>
        <span className="role-toggle" aria-hidden="true" />
      </button>
      <div className="role-body" id={id} inert={!open}>
        <div>
          <p className="role-dates">{role.date.toLowerCase()}</p>
          <ul className="carets">
            {role.detail.map(line => <li key={line}>{line}</li>)}
          </ul>
        </div>
      </div>
    </li>
  )
}

// Reloads start back at the intro rather than part-way down the page.
history.scrollRestoration = 'manual'

export default function Boot() {
  const [theme, setTheme] = useState(() => (read('boot-theme', 'night') === 'paper' ? 'paper' : 'night'))
  const [handheld, setHandheld] = useState(() => read('boot-handheld', 'off') === 'on')
  const [docked, setDocked] = useState(false)
  const [booted, setBooted] = useState(reducedMotion)
  const trackRef = useRef(null)
  const playerRef = useRef(null)
  const nameRef = useRef(null)
  const [active, setActive] = useState('me')
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches)
  const [drawer, setDrawer] = useState(false)
  const [openRole, setOpenRole] = useState(0)
  const [dialog, setDialog] = useState({ index: 0, open: false })
  const [time, setTime] = useState(localTime)
  const palette = `${handheld ? 'handheld-' : ''}${theme}`

  // The look lives on <html> so the page background, scrollbar, and dialog backdrop all follow it.
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    if (handheld) root.dataset.handheld = 'on'
    else delete root.dataset.handheld
    store('boot-theme', theme)
    store('boot-handheld', handheld ? 'on' : 'off')
  }, [theme, handheld])

  const changeLook = (next, origin) => {
    const key = `${next.handheld ? 'handheld-' : ''}${next.theme}`
    pixelWipe({
      ...origin,
      color: backgrounds[key],
      onCovered: () => flushSync(() => {
        setTheme(next.theme)
        setHandheld(next.handheld)
      }),
    })
  }
  const toggleTheme = (event) => changeLook({ theme: theme === 'paper' ? 'night' : 'paper', handheld }, centre(event.currentTarget))
  const toggleHandheld = (origin) => changeLook({ theme, handheld: !handheld }, origin)

  useEffect(() => {
    const onKey = (event) => {
      if (!event.shiftKey || event.metaKey || event.ctrlKey || event.altKey || event.key !== 'G') return
      if (event.target.closest?.('input, textarea, [contenteditable]')) return
      toggleHandheld(centre(document.getElementById('handheld-toggle')))
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  // Scroll spy: the active section is the last one whose top has passed 35% of the viewport.
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const line = innerHeight * 0.35
      let current = sections[0]
      for (const id of sections) {
        if (document.getElementById(id).getBoundingClientRect().top < line) current = id
      }
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 8) current = sections.at(-1)
      setActive(current)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    frame = requestAnimationFrame(update)
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
    }
  }, [])

  useEffect(() => {
    const query = matchMedia(NARROW)
    const onChange = () => {
      setNarrow(query.matches)
      if (!query.matches) setDrawer(false)
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (!drawer) return
    const onKey = (event) => event.key === 'Escape' && setDrawer(false)
    document.documentElement.classList.add('is-locked')
    document.querySelector('.nav a')?.focus()
    addEventListener('keydown', onKey)
    return () => {
      document.documentElement.classList.remove('is-locked')
      removeEventListener('keydown', onKey)
      // The drawer goes inert when it closes, so hand focus back to the button that opened it.
      if (document.getElementById('sidebar').contains(document.activeElement)) document.getElementById('menu-toggle').focus()
    }
  }, [drawer])

  // Each new section drops a glider into the player, so the sidebar answers the reading.
  const firstSection = useRef(true)
  useEffect(() => {
    if (firstSection.current) {
      firstSection.current = false
      return
    }
    playerRef.current?.spark()
  }, [active])

  useEffect(() => {
    const timer = setInterval(() => setTime(localTime()), 15000)
    return () => clearInterval(timer)
  }, [])

  // Lists rise in as they scroll into view, staggered by their --i.
  useEffect(() => {
    const items = document.querySelectorAll('.cartridge [data-reveal]')
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      items.forEach(item => item.setAttribute('data-shown', ''))
      return
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.setAttribute('data-shown', '')
        observer.unobserve(entry.target)
      }
    }, { rootMargin: '0px 0px -8% 0px' })
    items.forEach(item => observer.observe(item))
    return () => observer.disconnect()
  }, [])

  const openProject = (title) => setDialog({ index: projects.findIndex(project => project.title === title), open: true })
  const stepProject = (direction) => setDialog(({ index }) => ({ index: (index + direction + projects.length) % projects.length, open: true }))
  const [shopify, ontario] = experience
  const player = <LifePlayer ref={playerRef} palette={palette} live={docked} className={narrow ? 'is-inline' : ''} />

  const bullets = [
    { tone: 'green', body: <>now a software engineer at <Marker tone="green" href="https://www.shopify.com">Shopify</Marker>, building rails + sql tools for merchant verification and onboarding safeguards</> },
    { tone: 'red', body: <>previously an application programmer at the <Marker tone="red" href="https://www.ontario.ca">Ontario Government</Marker>, where I co-built a QA app that validates 3,000+ reports an hour</> },
    { tone: 'purple', body: <>built <Marker tone="purple" onClick={() => openProject('Advolve')}>Advolve</Marker> at hack the north 2026: ad creatives that evolve against predicted brain responses</> },
    { tone: 'blue', body: <>trained a <Marker tone="blue" onClick={() => openProject('Chess Engine')}>chess engine</Marker> to 2000 elo through self-play</> },
    { tone: 'yellow', body: <>turned iPhone video into VR-ready gaussian splats in under two minutes with <Marker tone="yellow" onClick={() => openProject('Reminiscence')}>Reminiscence</Marker></> },
    { tone: 'green', body: <>taught a <Marker tone="green" onClick={() => openProject('Hold’em AI')}>poker solver</Marker> to beat heuristic agents by 10+ big blinds an hour</> },
    { tone: 'red', body: <>3.9 GPA and the President’s Scholarship of Distinction at <Marker tone="red" href={profile.program}>UWaterloo</Marker></> },
  ]

  return (
    <div className="cartridge boot">
      <svg className="filters" aria-hidden="true" focusable="false">
        {/* Handheld mode: greyscale, a touch of noise for dithering, then quantise to the four-shade palette. */}
        <filter id="dmg" colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
          <feColorMatrix in="SourceGraphic" type="saturate" values="0" />
          <feComponentTransfer result="grey">
            <feFuncR type="gamma" exponent="0.55" />
            <feFuncG type="gamma" exponent="0.55" />
            <feFuncB type="gamma" exponent="0.55" />
          </feComponentTransfer>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="3" result="noise" />
          <feColorMatrix in="noise" type="saturate" values="0" result="greyNoise" />
          <feComposite in="grey" in2="greyNoise" operator="arithmetic" k1="0" k2="1.08" k3="0.28" k4="-0.17" />
          <feComponentTransfer>
            <feFuncR type="discrete" tableValues="0.059 0.188 0.545 0.608" />
            <feFuncG type="discrete" tableValues="0.220 0.384 0.675 0.737" />
            <feFuncB type="discrete" tableValues="0.059 0.188 0.059 0.059" />
          </feComponentTransfer>
        </filter>
      </svg>

      <a className="skip-link" href="#me">skip to content</a>

      <BootScreen trackRef={trackRef} playerRef={playerRef} nameRef={nameRef} palette={palette} reducedMotion={reducedMotion} onDock={(value) => {
        setDocked(value)
        if (value) setBooted(true)
      }} />

      <div className="mobile-bar">
        <button
          type="button"
          id="menu-toggle"
          className="ctl"
          aria-expanded={drawer}
          aria-controls="sidebar"
          aria-label={drawer ? 'Close menu' : 'Open menu'}
          onClick={() => setDrawer(value => !value)}
        >
          <PixelIcon name={drawer ? 'close' : 'menu'} size={1.75} />
        </button>
      </div>

      <Controls theme={theme} handheld={handheld} onTheme={toggleTheme} onHandheld={event => toggleHandheld(centre(event.currentTarget))} />

      <div className="shell">
        <aside id="sidebar" className="sidebar" data-open={drawer || undefined} inert={narrow && !drawer}>
          <a className="mark" href="#me" onClick={() => setDrawer(false)} aria-label="Logan Zhao, back to top">lz</a>
          <nav className="nav" aria-label="Sections" style={{ '--active': sections.indexOf(active) }}>
            <ul>
              {sections.map(id => (
                <li key={id}>
                  <a href={`#${id}`} aria-current={active === id ? 'location' : undefined} onClick={() => setDrawer(false)}>{id}</a>
                </li>
              ))}
            </ul>
            <span className="nav-cursor" aria-hidden="true"><PixelIcon name="cursor" size={2} /></span>
          </nav>
          {!narrow && player}
          <p className="sidebar-hint">
            <kbd>⇧ shift + G</kbd>
            <span>for handheld mode</span>
          </p>
        </aside>
        <button type="button" className="drawer-backdrop" data-open={drawer || undefined} tabIndex={-1} aria-hidden="true" onClick={() => setDrawer(false)} />

        <main id="main">
          <div className="boot-track" ref={trackRef} aria-hidden="true" />
          <section id="me" className="hero" aria-labelledby="hero-name">
            {narrow && player}
            <p className="eyebrow eyebrow-live">
              <span className="led" aria-hidden="true" />
              {profile.location.toLowerCase()} · <time>{time}</time>
            </p>
            <div id="hero-name" ref={nameRef}><NameCells /></div>
            <p className="hero-hint" aria-hidden="true" />
            <p className="hero-role">
              studying{' '}
              <a className="marker marker-yellow marker-crest" href={profile.program} target="_blank" rel="noreferrer">
                <img src={profile.crest} alt="" width="15" height="18" />
                Systems Design Engineering @UWaterloo
              </a>
            </p>
            <p className="hero-tagline"><span className="caret" aria-hidden="true">&gt;</span> <TypedLine text={profile.tagline.toLowerCase()} start={booted} /><span className="block-cursor" aria-hidden="true" /></p>

            <div className="about">
              <SectionHead index={1} label="me">
                i build at the intersection of{' '}
                <StepUnderline text="machine learning">machine learning</StepUnderline>,{' '}
                <StepUnderline text="creative tools" delay={160}>creative tools</StepUnderline>, and{' '}
                <StepUnderline text="interactive systems" delay={320}>interactive systems</StepUnderline>.
              </SectionHead>
              <ul className="bullets">
                {bullets.map((bullet, index) => (
                  <li key={index} data-reveal style={{ '--tone': `var(--marker-${bullet.tone}-hot)`, '--i': index }}>{bullet.body}</li>
                ))}
              </ul>
            </div>
          </section>

          <section id="experience" aria-labelledby="experience-title">
            <SectionHead index={2} label="experience">
              <span id="experience-title">where I’ve been <StepUnderline text="shipping">shipping</StepUnderline> lately.</span>
            </SectionHead>
            <ul className="roles">
              {[shopify, ontario].map((role, index) => (
                <Role key={role.company} role={role} open={openRole === index} onToggle={() => setOpenRole(value => (value === index ? -1 : index))} />
              ))}
            </ul>
          </section>

          <section id="projects" aria-labelledby="projects-title">
            <SectionHead index={3} label="projects">
              <span id="projects-title">a few things I’ve <StepUnderline text="built">built</StepUnderline>.</span>
            </SectionHead>
            <ul className="projects">
              {projects.map((project, index) => (
                <li key={project.title} data-reveal style={{ '--i': index % 2 }}>
                  <button
                    type="button"
                    className="project-card draws-underline"
                    onClick={() => setDialog({ index, open: true })}
                    aria-haspopup="dialog"
                  >
                    <PixelImage className="project-image" src={project.image} alt="" />
                    <span className="project-row">
                      <span className="project-index">{String(index + 1).padStart(2, '0')}</span>
                      <StepUnderline text={project.title} trigger="hover"><span className="project-title">{project.title}</span></StepUnderline>
                      <time className="project-date">{projectDate(project.date)}</time>
                      <PixelIcon name="arrow" size={1.5} className="project-arrow" />
                    </span>
                    <span className="project-detail">{project.detail}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section id="education" aria-labelledby="education-title">
            <SectionHead index={4} label="education">
              <span id="education-title">where I’m <StepUnderline text="learning">learning</StepUnderline>.</span>
            </SectionHead>
            <a className="school" href={profile.program} target="_blank" rel="noreferrer" data-reveal>
              <img className="school-crest" src={education.logo} alt="University of Waterloo crest" width="56" height="66" />
              <span className="school-text">
                <span className="school-name">{education.school}</span>
                <span className="school-chips">
                  {education.detail.replace(/\.$/, '').split(' · ').map(item => <span key={item} className="pixel-box">{item}</span>)}
                </span>
              </span>
              <PixelIcon name="arrow" size={1.5} className="school-arrow" />
            </a>
          </section>

          <section id="contact" className="contact" aria-labelledby="contact-title">
            <SectionHead index={5} label="contact">
              <span id="contact-title">say <StepUnderline text="hi">hi</StepUnderline>. the inbox is open.</span>
            </SectionHead>
            <ul className="contact-links">
              {links.map(link => (
                <li key={link.label}>
                  <a href={link.href} target={link.href.startsWith('mailto:') ? undefined : '_blank'} rel="noreferrer">
                    <PixelIcon name={{ Email: 'mail', GitHub: 'github', LinkedIn: 'linkedin' }[link.label]} size={link.label === 'Email' ? 1.5 : 1.75} />
                    <span className="contact-label">{link.label.toLowerCase()}</span>
                    <span className="contact-value">{link.value ?? link.href.replace(/^https:\/\/(www\.)?/, '')}</span>
                  </a>
                </li>
              ))}
            </ul>
            <a className="orbit" href={profile.space} data-reveal>
              <PixelIcon name="saturn" size={3} />
              <span>
                <span className="orbit-title">enter orbit</span>
                <span className="orbit-detail">the immersive, space-bound version of this site</span>
              </span>
              <PixelIcon name="arrow" size={2} className="orbit-arrow" />
            </a>
          </section>
        </main>
      </div>

      <footer className="footer">
        <div className="footer-inner">
          <Wordmark palette={palette} />
          <div className="footer-bar">
            <p><span className="copyright">©</span> 2026 logan zhao</p>
            <p className="colophon">set in Geist &amp; Departure Mono · built with React + Vite · rule B3/S23</p>
            <p><a href="#me">back to top ↑</a></p>
          </div>
        </div>
      </footer>

      <ProjectDialog
        index={dialog.index}
        open={dialog.open}
        onClose={() => setDialog(value => ({ ...value, open: false }))}
        onStep={stepProject}
      />
    </div>
  )
}

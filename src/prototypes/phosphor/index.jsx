import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { education, experience, links, profile, projects } from '../../content.js'
import CommandPalette from './CommandPalette.jsx'
import HeroScreen from './HeroScreen.jsx'
import LifeLab from './LifeLab.jsx'
import ProjectDialog from './ProjectDialog.jsx'
import Stats from './Stats.jsx'
import './styles.css'

const SECTIONS = [
  { id: 'overview', label: 'overview', meta: profile.location.toLowerCase() },
  { id: 'work', label: 'work', meta: `${experience.length} roles` },
  { id: 'projects', label: 'projects', meta: `${projects.length} builds` },
  { id: 'lab', label: 'lab', meta: 'life-like rules' },
  { id: 'contact', label: 'contact', meta: `${links.length} channels` },
]

const email = links.find(link => link.label === 'Email')
const github = links.find(link => link.label === 'GitHub')
const linkedin = links.find(link => link.label === 'LinkedIn')
const [current] = experience
const supportsViewTransitions = typeof document !== 'undefined' && 'startViewTransition' in document
const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.userAgentData?.platform ?? navigator.platform)
const shortcut = isMac ? '⌘K' : 'Ctrl K'
const shortDate = date => date.replace(/\b([A-Z][a-z]{2})[a-z]+/g, '$1')
const code = index => `P-${String(index + 1).padStart(2, '0')}`

const motionQuery = '(prefers-reduced-motion: reduce)'
const subscribeMotion = (callback) => {
  const media = matchMedia(motionQuery)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}
const usePrefersReducedMotion = () => useSyncExternalStore(subscribeMotion, () => matchMedia(motionQuery).matches, () => false)

function useLocalTime(timeZone) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 20_000)
    return () => clearInterval(id)
  }, [])
  return new Intl.DateTimeFormat('en-CA', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false, timeZoneName: 'short' }).format(now)
}

// The section whose top has passed 45% of the viewport, or null while on the hero.
function useActiveSection() {
  const [active, setActive] = useState(null)
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const line = innerHeight * 0.45
      let found = null
      for (const { id } of SECTIONS) {
        if (document.getElementById(id)?.getBoundingClientRect().top <= line) found = id
      }
      setActive(found)
    }
    const schedule = () => { frame ||= requestAnimationFrame(update) }
    schedule()
    addEventListener('scroll', schedule, { passive: true })
    addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('scroll', schedule)
      removeEventListener('resize', schedule)
    }
  }, [])
  return active
}

// A bento tile: cursor-following glow border, optional 3D tilt, staggered reveal.
function Tile({ as = 'section', className = '', tilt = false, reveal = true, children, ...rest }) {
  const Element = as
  const move = (event) => {
    if (event.pointerType !== 'mouse') return
    const tile = event.currentTarget
    const rect = tile.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    const y = (event.clientY - rect.top) / rect.height
    tile.style.setProperty('--mx', `${(x * 100).toFixed(2)}%`)
    tile.style.setProperty('--my', `${(y * 100).toFixed(2)}%`)
    if (tilt) {
      tile.style.setProperty('--rx', `${((0.5 - y) * 6).toFixed(2)}deg`)
      tile.style.setProperty('--ry', `${((x - 0.5) * 8).toFixed(2)}deg`)
    }
  }
  const leave = (event) => {
    if (!tilt) return
    event.currentTarget.style.setProperty('--rx', '0deg')
    event.currentTarget.style.setProperty('--ry', '0deg')
  }
  return (
    <Element
      className={`tile ${className}`}
      data-reveal={reveal ? '' : undefined}
      data-tilt={tilt ? '' : undefined}
      onPointerMove={move}
      onPointerLeave={leave}
      {...rest}
    >
      {children}
    </Element>
  )
}

function TileHead({ label, children, id }) {
  return (
    <div className="tile-head">
      <h3 className="tile-label" id={id}>{label}</h3>
      {children && <span className="tile-meta">{children}</span>}
    </div>
  )
}

function SectionHead({ index, id }) {
  const section = SECTIONS[index]
  return (
    <div className="section-head">
      <h2 className="section-title" id={`${id}-title`}>
        <span className="section-num">{String(index + 1).padStart(2, '0')}</span>
        <span className="section-slash" aria-hidden="true">/</span>
        {section.label}
      </h2>
      <span className="section-rule" aria-hidden="true" />
      <span className="section-meta">{section.meta}</span>
    </div>
  )
}

function Nav({ active, onOpenPalette }) {
  const trackRef = useRef(null)
  const indicatorRef = useRef(null)

  // Slide the indicator under the active link; measured from the DOM so labels can change width.
  useLayoutEffect(() => {
    const place = () => {
      const link = trackRef.current.querySelector(`[data-id="${active}"]`)
      const bar = indicatorRef.current
      bar.style.opacity = link ? '1' : '0'
      if (!link) return
      bar.style.width = `${link.offsetWidth}px`
      bar.style.transform = `translateX(${link.offsetLeft}px)`
    }
    place()
    document.fonts?.ready.then(place)
    addEventListener('resize', place)
    return () => removeEventListener('resize', place)
  }, [active])

  const label = SECTIONS.find(section => section.id === active)?.label ?? 'home'

  return (
    <nav className="nav" aria-label="Primary">
      <a className="nav-brand" href="#top" aria-label="Logan Zhao, back to top">
        <span className="nav-glyph" aria-hidden="true"><i /><i /><i /><i /><i /></span>
        LZ
      </a>
      <div className="nav-track" ref={trackRef}>
        <span className="nav-indicator" ref={indicatorRef} aria-hidden="true" />
        <ul className="nav-links">
          {SECTIONS.map(section => (
            <li key={section.id}>
              <a href={`#${section.id}`} data-id={section.id} aria-current={active === section.id ? 'location' : undefined}>
                {section.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
      <span className="nav-current" aria-hidden="true"><span className="live-dot" />{label}</span>
      <button type="button" className="nav-command" onClick={onOpenPalette} aria-label="Open command menu" aria-keyshortcuts="Meta+K Control+K /">
        <kbd className="nav-kbd">{shortcut}</kbd>
        <span className="nav-menu">menu</span>
      </button>
    </nav>
  )
}

function Role({ role, open, onToggle, id }) {
  return (
    <li className="role" data-open={open || undefined}>
      <h4 className="role-head">
        <button type="button" aria-expanded={open} aria-controls={`${id}-panel`} id={`${id}-button`} onClick={onToggle}>
          <img className="role-logo" src={role.logo} alt="" />
          <span className="role-name">
            <span className="role-title">{role.title}</span>
            <span className="role-company">{role.company}</span>
          </span>
          <span className="role-date">{shortDate(role.date)}</span>
          <span className="role-toggle" aria-hidden="true" />
        </button>
      </h4>
      <div className="role-panel" id={`${id}-panel`} role="region" aria-labelledby={`${id}-button`} inert={!open}>
        <ul className="role-detail">
          {role.detail.map(item => <li key={item}>{item}</li>)}
        </ul>
      </div>
    </li>
  )
}

function ProjectTile({ project, index, named, onOpen }) {
  return (
    <Tile as="article" className={`t-project t-p${index}`} tilt data-project={index} aria-labelledby={`project-${index}-title`}>
      <div className="project-media" style={{ viewTransitionName: named ? 'project-media' : 'none' }}>
        <img src={project.image} alt={`Screenshot of ${project.title}`} loading="lazy" />
      </div>
      <div className="project-body">
        <p className="project-meta">
          <span className="project-code">{code(index)}</span>
          <span className="project-stack">{project.stack.toLowerCase()}</span>
        </p>
        <h3 className="project-title" id={`project-${index}-title`} style={{ viewTransitionName: named ? 'project-title' : 'none' }}>
          <button type="button" className="project-open" onClick={() => onOpen(index)} aria-haspopup="dialog">
            {project.title}
          </button>
        </h3>
        <p className="project-detail">{project.detail}</p>
        <span className="project-cta" aria-hidden="true">open <span>↗</span></span>
      </div>
    </Tile>
  )
}

export default function Phosphor() {
  const reducedMotion = usePrefersReducedMotion()
  const active = useActiveSection()
  const time = useLocalTime(profile.timeZone)
  const slotRef = useRef(null)
  const heroRef = useRef(null)
  const [heroRunning, setHeroRunning] = useState(() => !matchMedia(motionQuery).matches)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [paletteKey, setPaletteKey] = useState(0)
  const [openRole, setOpenRole] = useState(0)
  const [openIndex, setOpenIndex] = useState(null)
  const [shownIndex, setShownIndex] = useState(0)
  const [morphIndex, setMorphIndex] = useState(null)
  const [toast, setToast] = useState(null)
  const morph = supportsViewTransitions && !reducedMotion

  const notify = text => setToast({ text, id: performance.now() })
  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 2400)
    return () => clearTimeout(timer)
  }, [toast])

  const openPalette = () => {
    setPaletteKey(key => key + 1)
    setPaletteOpen(true)
  }

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email.value)
      notify(`copied ${email.value}`)
    } catch {
      notify(`copy blocked — ${email.value}`)
    }
  }

  const jump = (id) => {
    const behavior = reducedMotion ? 'auto' : 'smooth'
    if (id === 'top') scrollTo({ top: 0, behavior })
    else document.getElementById(id)?.scrollIntoView({ behavior, block: 'start' })
  }

  // Tile → panel morph. Only one element owns each view-transition-name at a time:
  // the tile while closed, the dialog while open.
  const openProject = (index) => {
    if (!morph) {
      setShownIndex(index)
      setOpenIndex(index)
      return
    }
    flushSync(() => setMorphIndex(index))
    document.startViewTransition(() => flushSync(() => {
      setShownIndex(index)
      setOpenIndex(index)
    }))
  }

  const closeProject = () => {
    const index = shownIndex
    if (!morph) {
      setOpenIndex(null)
      return
    }
    document.startViewTransition(() => {
      flushSync(() => {
        setMorphIndex(index)
        setOpenIndex(null)
      })
      const tile = document.querySelector(`[data-project="${index}"]`)
      const rect = tile?.getBoundingClientRect()
      if (rect && (rect.bottom < 0 || rect.top > innerHeight)) tile.scrollIntoView({ block: 'center', behavior: 'instant' })
    })
  }

  const navigateProject = (delta) => {
    const index = (shownIndex + delta + projects.length) % projects.length
    const apply = () => {
      setShownIndex(index)
      setMorphIndex(index)
      setOpenIndex(index)
    }
    if (morph) document.startViewTransition(() => flushSync(apply))
    else apply()
  }

  const actions = [
    ...SECTIONS.map(section => ({ id: `jump-${section.id}`, group: 'jump', icon: '§', label: `Go to ${section.label}`, run: () => jump(section.id) })),
    { id: 'jump-top', group: 'jump', icon: '↑', label: 'Back to the top', keywords: 'home hero', run: () => jump('top') },
    ...projects.map((project, index) => ({
      id: `project-${index}`, group: 'project', icon: '◧', label: `Open ${project.title}`, keywords: `${project.stack} ${project.detail}`, run: () => openProject(index),
    })),
    { id: 'copy-email', group: 'action', icon: '⧉', label: 'Copy email address', keywords: email.value, run: copyEmail },
    { id: 'toggle-life', group: 'life', icon: heroRunning ? '‖' : '▸', label: heroRunning ? 'Pause life' : 'Play life', keywords: 'game of life board hero', run: () => setHeroRunning(value => !value) },
    { id: 'reseed', group: 'life', icon: '✳', label: 'Reseed the board', keywords: 'random game of life', run: () => heroRef.current?.reseed() },
    { id: 'github', group: 'link', icon: '↗', label: 'Open GitHub', keywords: profile.handle, run: () => open(github.href, '_blank', 'noopener') },
    { id: 'linkedin', group: 'link', icon: '↗', label: 'Open LinkedIn', run: () => open(linkedin.href, '_blank', 'noopener') },
    { id: 'email', group: 'link', icon: '@', label: 'Write an email', keywords: email.value, run: () => { location.href = email.href } },
    { id: 'space', group: 'link', icon: '◍', label: 'Enter orbit', keywords: 'space /space immersive saturn', run: () => { location.href = profile.space } },
  ]

  const onShortcut = useEffectEvent((event) => {
    if (openIndex !== null) return
    const typing = event.target.closest?.('input, textarea, select, [contenteditable="true"]')
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      if (paletteOpen) setPaletteOpen(false)
      else openPalette()
    } else if (event.key === '/' && !typing && !paletteOpen) {
      event.preventDefault()
      openPalette()
    }
  })
  useEffect(() => {
    const handle = event => onShortcut(event)
    addEventListener('keydown', handle)
    return () => removeEventListener('keydown', handle)
  }, [])

  // Staggered reveal: tiles that enter together fan in by their order within the batch.
  useEffect(() => {
    const tiles = document.querySelectorAll('[data-reveal]')
    const observer = new IntersectionObserver((entries) => {
      entries.filter(entry => entry.isIntersecting).forEach((entry, order) => {
        entry.target.style.setProperty('--d', order)
        entry.target.dataset.in = ''
        observer.unobserve(entry.target)
      })
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 })
    tiles.forEach(tile => observer.observe(tile))
    return () => observer.disconnect()
  }, [])

  const [aboutBefore, aboutAfter] = profile.about.split('uwaterloo')

  return (
    <div className="phosphor">
      <a className="skip-link" href="#overview">Skip to content</a>
      <Nav active={active} onOpenPalette={openPalette} />

      <HeroScreen
        ref={heroRef}
        slotRef={slotRef}
        running={heroRunning}
        onToggleRunning={() => setHeroRunning(value => !value)}
        reducedMotion={reducedMotion}
      />

      <main className="bento">
        <section className="bento-section section-overview" id="overview" aria-labelledby="overview-title">
          <SectionHead index={0} id="overview" />
          <div className="grid">
            <div className="tile t-screen" ref={slotRef} aria-hidden="true">
              <span className="slot-label">awaiting signal…</span>
            </div>

            <Tile className="t-about" aria-labelledby="about-label">
              <TileHead label="about" id="about-label"><span className="live-dot" />{time}</TileHead>
              <p className="about-name" aria-hidden="true">{profile.name}</p>
              <p className="about-text">
                {aboutBefore}
                <a className="inline-link" href={profile.program} target="_blank" rel="noreferrer">
                  <img src={profile.crest} alt="University of Waterloo crest" className="inline-crest" />uwaterloo
                </a>
                {aboutAfter}
              </p>
              <dl className="about-facts">
                <div><dt>based in</dt><dd>{profile.location}</dd></div>
                <div><dt>handle</dt><dd>@{profile.handle}</dd></div>
                <div><dt>now</dt><dd>{current.title}, {current.company}</dd></div>
              </dl>
            </Tile>

            <Tile className="t-now" aria-labelledby="now-label">
              <TileHead label="now" id="now-label">{shortDate(current.date)}</TileHead>
              <div className="now-role">
                <img src={current.logo} alt={`${current.company} logo`} className="now-logo" />
                <div>
                  <p className="now-title">{current.title}</p>
                  <p className="now-company">{current.company} · payments & onboarding</p>
                </div>
              </div>
              <p className="now-detail">{current.detail[0]}</p>
              <p className="now-status"><span className="now-prompt" aria-hidden="true">&gt;</span> status: shipping<span className="cursor" aria-hidden="true" /></p>
            </Tile>

            <Tile className="t-stats" aria-labelledby="stats-label">
              <TileHead label="by the numbers" id="stats-label">verified in content.js</TileHead>
              <Stats reducedMotion={reducedMotion} />
            </Tile>
          </div>
        </section>

        <section className="bento-section" id="work" aria-labelledby="work-title">
          <SectionHead index={1} id="work" />
          <div className="grid">
            <Tile className="t-experience" aria-labelledby="experience-label">
              <TileHead label="experience" id="experience-label">click a role to expand</TileHead>
              <ol className="roles">
                {experience.map((role, index) => (
                  <Role
                    key={role.company}
                    role={role}
                    id={`role-${index}`}
                    open={openRole === index}
                    onToggle={() => setOpenRole(value => (value === index ? null : index))}
                  />
                ))}
              </ol>
            </Tile>

            <Tile className="t-education" aria-labelledby="education-label">
              <TileHead label="education" id="education-label">uwaterloo</TileHead>
              <div className="education">
                <img src={education.logo} alt="University of Waterloo crest" className="education-crest" />
                <div>
                  <p className="education-school">{education.school}</p>
                  <p className="education-detail">{education.detail}</p>
                  <a className="inline-link" href={profile.program} target="_blank" rel="noreferrer">about the program ↗</a>
                </div>
              </div>
            </Tile>

            <Tile as="a" className="t-space" href={profile.space} aria-label="Enter orbit: the immersive space version of this portfolio">
              <span className="saturn" aria-hidden="true">
                <span className="saturn-ring" />
                <span className="saturn-planet" />
              </span>
              <span className="space-copy">
                <span className="space-title">enter orbit</span>
                <span className="space-sub">the immersive version <span aria-hidden="true">→</span></span>
              </span>
            </Tile>
          </div>
        </section>

        <section className="bento-section" id="projects" aria-labelledby="projects-title">
          <SectionHead index={2} id="projects" />
          <div className="grid">
            {projects.map((project, index) => (
              <ProjectTile
                key={project.title}
                project={project}
                index={index}
                named={morph && openIndex === null && morphIndex === index}
                onOpen={openProject}
              />
            ))}
          </div>
        </section>

        <section className="bento-section" id="lab" aria-labelledby="lab-title">
          <SectionHead index={3} id="lab" />
          <div className="grid">
            <Tile className="t-lab" aria-labelledby="lab-label">
              <TileHead label="life lab" id="lab-label">same board, different physics</TileHead>
              <LifeLab reducedMotion={reducedMotion} />
            </Tile>
          </div>
        </section>

        <section className="bento-section" id="contact" aria-labelledby="contact-title">
          <SectionHead index={4} id="contact" />
          <div className="grid">
            <Tile className="t-contact" aria-labelledby="contact-label">
              <TileHead label="contact" id="contact-label">replies from {profile.location.toLowerCase()}</TileHead>
              <p className="contact-big" aria-hidden="true">say hi<span className="cursor" /></p>
              <div className="contact-row">
                <div className="contact-email">
                  <a href={email.href}>{email.value}</a>
                  <button type="button" onClick={copyEmail} aria-label={`Copy ${email.value}`}>copy</button>
                </div>
                <ul className="contact-links">
                  <li><a href={github.href} target="_blank" rel="noreferrer">github <span aria-hidden="true">↗</span></a></li>
                  <li><a href={linkedin.href} target="_blank" rel="noreferrer">linkedin <span aria-hidden="true">↗</span></a></li>
                  <li><a href={profile.space}>/space <span aria-hidden="true">◍</span></a></li>
                </ul>
              </div>
            </Tile>
          </div>
        </section>
      </main>

      <footer className="footer">
        <span>© 2026 {profile.name}</span>
        <span>rendered in B3/S23</span>
        <button type="button" className="footer-command" onClick={openPalette}>press <kbd>{shortcut}</kbd></button>
      </footer>

      <div className="toast" role="status" aria-live="polite">
        {toast && <span key={toast.id} className="toast-body">{toast.text}</span>}
      </div>

      <CommandPalette key={paletteKey} open={paletteOpen} onClose={() => setPaletteOpen(false)} actions={actions} />
      <ProjectDialog
        index={shownIndex}
        open={openIndex !== null}
        morph={morph}
        onClose={closeProject}
        onNavigate={navigateProject}
      />

      <div className="crt" aria-hidden="true" />
    </div>
  )
}

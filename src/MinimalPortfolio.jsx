import { useEffect, useRef, useState } from 'react'
import { damp, nextGeneration } from './life.js'
import ExperienceList from './ExperienceEntry.jsx'

const sections = ['about', 'experience', 'projects', 'education']

const projects = [
  {
    title: 'Reminiscence',
    detail: 'iPhone video to VR-ready Gaussian splats in under two minutes.',
    stack: 'PYTORCH / SWIFT / UNITY / FASTAPI',
    href: 'https://github.com/LargoLardo/reminiscence',
    image: '/reminiscence.png',
    highlights: [
      'Built a nine-stage pipeline that turns iPhone video into VR-ready Gaussian splats, connecting SwiftUI, FastAPI, COLMAP, FastGS, and Unity.',
      'Brought reconstruction time under two minutes by streamlining frame extraction, sparse reconstruction, training, and Unity prefab generation.',
    ],
  },
  {
    title: "Hold’em AI",
    detail: 'An MCCFR poker solver that learned to beat heuristic agents.',
    stack: 'NUMPY / REACT / FLASK',
    href: 'https://github.com/LargoLardo/lard_plays_poker',
    image: '/poker.png',
    highlights: [
      'Built a heads-up no-limit Texas Hold’em solver using external-sampling MCCFR with regret matching, training a policy that won more than 10 big blinds per hour against basic heuristics.',
      'Used Monte Carlo equity and potential calculations to group similar hands, reaching roughly 80% similarity to known solvers.',
      'Made training more than 10 times faster on an eight-core CPU with a multiprocessing chunk-and-merge pipeline.',
    ],
  },
  {
    title: 'Chess Engine',
    detail: 'A policy/value network paired with MCTS, trained through self-play.',
    stack: 'PYTORCH / MCTS / VITE',
    href: 'https://github.com/LargoLardo/lard_plays_chess',
    image: '/chess.png',
    highlights: [
      'Built a hybrid reinforcement- and supervised-learning chess engine from scratch, pairing a policy/value network with MCTS/PUCT search to reach expert-level 2000 Elo strength through self-play.',
      'Improved runtime search speed by more than eight times using lazy inference batching, transposition tables, and cached board encodings for deeper searches within a fixed time budget.',
    ],
  },
  {
    title: 'Advolve',
    detail: 'Evolving ad creatives with generative AI and predicted brain responses.',
    stack: 'NEXT.JS / PYTORCH / CLOUDFLARE / BASETEN',
    href: 'https://github.com/LargoLardo/advolve',
    image: '/advolve.jpg',
    highlights: [
      'Built with a team at Hack the North 2026, Advolve turns a product image and brief into generations of ad creatives through selection, crossover, and mutation.',
      'Uses TRIBE v2 to predict cortical responses and score candidates, guiding each round of creative evolution.',
      'An interactive family tree tracks each ad’s ancestry, traits, and scores, backed by durable Cloudflare workflows and GPU inference on Baseten.',
    ],
  },
]

const experience = [
  {
    title: 'Software Engineer',
    date: 'September 2026 — December 2026',
    detail: [
      'Built Ruby on Rails and SQL tools for merchant verification, data repair, and onboarding safeguards.',
      'Created PayPal remediation workflows on Shopify’s Payments and Onboarding team.',
    ],
    logo: '/shopify-cropped.png',
    company: 'Shopify',
  },
  {
    title: 'Application Programmer',
    date: 'January 2026 — May 2026',
    detail: [
      'Co-developed a QA app with a team of 4 using the IBM Cognos API and Playwright; it validates 3,000+ reports/hour and protects database integrity.',
      'Built a Redshift star schema with SQL in DBeaver, helping organize 50,000+ reports.',
      'Supported AWS Lambda ETL of Cognos audit logs into Redshift for BI monitoring.',
    ],
    logo: '/govicon-cropped.png',
    company: 'Ontario Government',
  }
]

function crossesRect(from, to, rect) {
  let start = 0
  let end = 1
  for (const [position, movement, min, max] of [
    [from.x, to.x - from.x, rect.left, rect.right],
    [from.y, to.y - from.y, rect.top, rect.bottom],
  ]) {
    if (!movement) {
      if (position < min || position > max) return false
      continue
    }
    const first = (min - position) / movement
    const last = (max - position) / movement
    start = Math.max(start, Math.min(first, last))
    end = Math.min(end, Math.max(first, last))
  }
  return start <= end
}

// Five-row pixel glyphs, small enough for "LOGAN" to fit across a phone's 23 columns.
const glyphs = {
  L: ['#..', '#..', '#..', '#..', '###'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  G: ['.##', '#..', '#.#', '#.#', '.##'],
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  Z: ['###', '..#', '.#.', '#..', '###'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  ' ': ['.', '.', '.', '.', '.'],
}

// Cell indices spelling the name in the middle of the board.
function nameCells(columns, rows) {
  const lines = columns < 43 ? ['LOGAN', 'ZHAO'] : ['LOGAN ZHAO']
  const top = Math.floor(rows / 2) - Math.ceil((lines.length * 7 - 2) / 2)
  return lines.flatMap((line, lineIndex) => {
    const width = [...line].reduce((sum, letter) => sum + glyphs[letter][0].length + 1, -1)
    let left = Math.floor((columns - width) / 2)
    return [...line].flatMap((letter) => {
      const cells = glyphs[letter].flatMap((row, y) => [...row].flatMap((pixel, x) => (
        pixel === '#' ? [(top + lineIndex * 7 + y) * columns + left + x] : []
      )))
      left += glyphs[letter][0].length + 1
      return cells
    })
  })
}

function LifeCanvas({ running, boardRef }) {
  const canvasRef = useRef(null)
  const drawingRef = useRef(false)
  const runningRef = useRef(running)

  useEffect(() => {
    runningRef.current = running
  }, [running])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    let frame
    let lastStep = 0
    let lastDraw = 0
    let wokeAt = 0
    let wasRunning = false

    const resize = () => {
      const cellSize = innerWidth < 700 ? 17 : 22
      const columns = Math.ceil(innerWidth / cellSize)
      const rows = Math.ceil(innerHeight / cellSize)
      const cells = new Uint8Array(columns * rows)
      for (let i = 0; i < cells.length; i += 1) cells[i] = Math.random() < 0.14 ? 1 : 0
      const opacity = Float32Array.from(cells, (_, i) => {
        const x = ((i % columns + 0.5) * cellSize - innerWidth / 2) / (innerWidth / 2)
        const y = ((Math.floor(i / columns) + 0.5) * cellSize - innerHeight / 2) / (innerHeight / 2)
        const distance = Math.hypot(x, y)
        const amount = Math.min(1, Math.max(0, (distance - 0.35) / 0.65))
        return 0.55 + 0.45 * amount * amount * (3 - 2 * amount)
      })
      boardRef.current = { cells, levels: Float32Array.from(cells), opacity, columns, rows, cellSize }
      canvas.width = innerWidth * devicePixelRatio
      canvas.height = innerHeight * devicePixelRatio
      canvas.style.width = `${innerWidth}px`
      canvas.style.height = `${innerHeight}px`
      context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
      const gradient = context.createRadialGradient(
        innerWidth / 2, innerHeight / 2, 0,
        innerWidth / 2, innerHeight / 2, Math.hypot(innerWidth, innerHeight) / 2,
      )
      gradient.addColorStop(0.34, '#315f3d')
      gradient.addColorStop(1, '#53d66f')
      context.fillStyle = gradient
    }

    const draw = (time = 0) => {
      const state = boardRef.current
      if (!state) return
      // Ease out of a standstill: slower steps with longer cross-fades for the first 1.2s.
      if (runningRef.current && !wasRunning) wokeAt = time
      wasRunning = runningRef.current
      const warmup = Math.max(0, 1 - (time - wokeAt) / 1200) ** 2
      const fade = 1 - Math.exp(-Math.min(time - (lastDraw || time), 50) / (90 + 210 * warmup))
      lastDraw = time
      if (runningRef.current && time - lastStep > 163 + 240 * warmup) {
        state.cells = nextGeneration(state.cells, state.columns, state.rows)
        lastStep = time
      }
      context.clearRect(0, 0, innerWidth, innerHeight)
      for (let i = 0; i < state.cells.length; i += 1) {
        const level = damp(state.levels[i], state.cells[i], fade)
        state.levels[i] = level
        if (level < 0.01) continue
        const x = (i % state.columns) * state.cellSize
        const y = Math.floor(i / state.columns) * state.cellSize
        context.globalAlpha = level * state.opacity[i]
        context.fillRect(x + 1, y + 1, state.cellSize - 2, state.cellSize - 2)
      }
      context.globalAlpha = 1
      frame = requestAnimationFrame(draw)
    }

    resize()
    addEventListener('resize', resize)
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('resize', resize)
    }
  }, [boardRef])

  const paint = (event) => {
    if (!drawingRef.current && event.type !== 'pointerdown') return
    const state = boardRef.current
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.floor((event.clientX - rect.left) / state.cellSize)
    const y = Math.floor((event.clientY - rect.top) / state.cellSize)
    if (x >= 0 && x < state.columns && y >= 0 && y < state.rows) state.cells[y * state.columns + x] = 1
  }

  return (
    <canvas
      ref={canvasRef}
      className="life-canvas"
      aria-label="Interactive Conway's Game of Life. Click or drag to add living cells."
      onPointerDown={(event) => {
        drawingRef.current = true
        event.currentTarget.setPointerCapture(event.pointerId)
        paint(event)
      }}
      onPointerMove={paint}
      onPointerUp={() => { drawingRef.current = false }}
      onPointerCancel={() => { drawingRef.current = false }}
    />
  )
}

export default function MinimalPortfolio() {
  const [running, setRunning] = useState(true)
  // The name assembles alone on the board, then life spreads out from it.
  const [opening, setOpening] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'done' : 'name')
  const intro = opening === 'name'
  const [projectIndex, setProjectIndex] = useState(null)
  const [activeSection, setActiveSection] = useState(sections[0])
  const activeProject = projects[projectIndex]
  const boardRef = useRef(null)
  const pageRef = useRef(null)
  const cardRef = useRef(null)
  const titleRef = useRef(null)
  const orbitLinkRef = useRef(null)
  const projectDialogRef = useRef(null)

  // Content stays mounted after closing so the dialog can fade out with it.
  const openProject = (index) => {
    const dialog = projectDialogRef.current
    setProjectIndex((index + projects.length) % projects.length)
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
  }

  useEffect(() => {
    if (opening === 'done') return
    const state = boardRef.current
    const { columns, rows, cellSize } = state
    const position = index => [(index % columns + 0.5) * cellSize, (Math.floor(index / columns) + 0.5) * cellSize]
    let births = []
    if (opening === 'name') {
      state.cells.fill(0)
      state.levels.fill(0)
      // Sweep the name in left to right with a ragged edge.
      births = nameCells(columns, rows).map(index => [index, (position(index)[0] / innerWidth + Math.random() * 0.12) * 700])
    } else {
      // Seed the usual random board in a ring that grows out from the centre.
      for (let index = 0; index < columns * rows; index += 1) {
        if (Math.random() >= 0.14) continue
        const [x, y] = position(index)
        births.push([index, Math.hypot(x - innerWidth / 2, y - innerHeight / 2) / Math.hypot(innerWidth, innerHeight) * 1750 + Math.random() * 100])
      }
    }
    births.sort((a, b) => a[1] - b[1])
    let frame
    let hold
    let start
    let next = 0
    const step = (time) => {
      if (boardRef.current !== state) return setOpening('spread')
      start ??= time
      while (next < births.length && births[next][1] <= time - start) state.cells[births[next++][0]] = 1
      if (next < births.length) frame = requestAnimationFrame(step)
      else if (opening === 'name') hold = setTimeout(() => setOpening('spread'), 550)
    }
    frame = requestAnimationFrame(step)
    const skip = () => setOpening('spread')
    const skipEvents = opening === 'name' ? ['pointerdown', 'keydown', 'wheel', 'touchmove'] : []
    skipEvents.forEach(type => addEventListener(type, skip, { passive: true }))
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(hold)
      skipEvents.forEach(type => removeEventListener(type, skip))
    }
  }, [opening])

  useEffect(() => {
    if (intro) return
    const link = orbitLinkRef.current
    const ring = link.querySelector('.saturn-attention-ring')
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
    let revealed = false
    let visited = false
    let animations = []
    const cancel = () => animations.forEach(animation => animation.cancel())
    const checkVisit = () => {
      try {
        visited ||= localStorage.getItem('portfolio-space-visited') === 'true'
      } catch {
        // Keep the link usable when browser storage is unavailable.
      }
      if (visited) {
        observer.disconnect()
        cancel()
      }
      return visited
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) revealed = false
      if (entry.intersectionRatio < 0.5 || revealed || checkVisit()) return
      revealed = true
      if (reducedMotion.matches) return
      cancel()
      animations = [
        link.animate([
          { scale: 1 },
          { scale: 1.14, offset: 0.3 },
          { scale: 1 },
        ], { duration: 750, easing: 'ease-in-out' }),
        ring.animate([
          { transform: 'scale(0.65)', opacity: 0 },
          { transform: 'scale(0.9)', opacity: 0.75, offset: 0.15 },
          { transform: 'scale(1.8)', opacity: 0 },
        ], { duration: 1100, easing: 'ease-out' }),
      ]
    }, { root: pageRef.current, threshold: [0, 0.5] })
    if (!checkVisit()) observer.observe(link)
    window.addEventListener('pageshow', checkVisit)
    window.addEventListener('storage', checkVisit)
    reducedMotion.addEventListener('change', cancel)
    return () => {
      observer.disconnect()
      cancel()
      window.removeEventListener('pageshow', checkVisit)
      window.removeEventListener('storage', checkVisit)
      reducedMotion.removeEventListener('change', cancel)
    }
  }, [intro])

  // The current section is the last one whose top has passed 20% of the viewport.
  useEffect(() => {
    const page = pageRef.current
    const rows = sections.map(id => document.getElementById(id))
    const update = () => {
      const atBottom = page.scrollTop + page.clientHeight >= page.scrollHeight - 4
      const current = atBottom ? rows.at(-1) : rows.findLast(row => row.getBoundingClientRect().top < innerHeight * 0.2)
      setActiveSection((current ?? rows[0]).id)
    }
    update()
    page.addEventListener('scroll', update, { passive: true })
    return () => page.removeEventListener('scroll', update)
  }, [])

  useEffect(() => {
    const page = pageRef.current
    const card = cardRef.current
    const layers = card.querySelectorAll('[data-scroll-layer]')
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    let target = page.scrollTop
    let positions = Array.from(layers, () => target)
    let frame

    const animate = () => {
      let moving = false
      positions = positions.map((position, index) => {
        const next = damp(position, target, 0.28 - index * 0.035)
        const inertia = Math.max(-140, Math.min(140, target - next))
        const parallax = Math.min(180, target * index * 0.03)
        layers[index].style.setProperty('--drag-y', `${parallax + inertia}px`)
        if (Math.abs(target - next) > 0.1) moving = true
        return next
      })
      frame = moving ? requestAnimationFrame(animate) : 0
    }

    const addMomentum = () => {
      target = page.scrollTop
      if (!reducedMotion && !frame) frame = requestAnimationFrame(animate)
    }

    if (!reducedMotion) frame = requestAnimationFrame(animate)
    page.addEventListener('scroll', addMomentum, { passive: true })
    return () => {
      page.removeEventListener('scroll', addMomentum)
      cancelAnimationFrame(frame)
    }
  }, [])

  useEffect(() => {
    const title = titleRef.current
    const page = pageRef.current
    const letters = title.querySelectorAll('.title-letter')
    const animations = new WeakMap()
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    let previous = null

    const move = (event) => {
      if (event.pointerType === 'touch') return
      const point = { x: event.clientX, y: event.clientY }
      if (previous && !reducedMotion && crossesRect(previous, point, title.getBoundingClientRect())) {
        for (const letter of letters) {
          const rect = letter.getBoundingClientRect()
          const face = letter.firstElementChild
          if (rect.left <= point.x && point.x <= rect.right && rect.top <= point.y && point.y <= rect.bottom) {
            animations.get(face)?.cancel()
          } else if (crossesRect(previous, point, rect)) {
            animations.get(face)?.cancel()
            animations.set(face, face.animate([
              { transform: 'translate(5px, 5px)', opacity: 0.5 },
              { transform: 'none', opacity: 1 },
            ], { duration: 110, easing: 'ease-out' }))
          }
        }
      }
      previous = point
    }
    const reset = () => { previous = null }
    window.addEventListener('pointermove', move, { passive: true })
    page.addEventListener('scroll', reset, { passive: true })
    return () => {
      window.removeEventListener('pointermove', move)
      page.removeEventListener('scroll', reset)
      for (const letter of letters) animations.get(letter.firstElementChild)?.cancel()
    }
  }, [])

  return (
    <main className={`minimal-portfolio${intro ? ' is-intro' : ''}`} ref={pageRef}>
      <LifeCanvas running={running && !intro} boardRef={boardRef} />
      <div className="life-shade" />

      <section className="portfolio-card" ref={cardRef}>
        <header data-scroll-layer>
          <div className="title-row">
            <h1 ref={titleRef} aria-label="Logan Zhao">
              {'Logan Zhao'.split('').map((letter, index) => letter === ' ' ? ' ' : (
                <span className="title-letter" aria-hidden="true" key={index}><span className="title-letter-face">{letter}</span></span>
              ))}
            </h1>
            <a className="saturn-link" href="/space" ref={orbitLinkRef} aria-label="Enter Logan's immersive space portfolio">
              <span className="saturn-attention-ring" aria-hidden="true" />
              <span className="saturn-ring" />
              <span className="saturn-planet" />
              <span className="saturn-label">enter orbit</span>
            </a>
          </div>
          <p className="intro">One of the builders of all time for sure.</p>
          <nav className="top-links" aria-label="Contact links">
            <a href="mailto:logan.zhao@uwaterloo.ca">EMAIL</a>
            <a href="https://github.com/LargoLardo" target="_blank" rel="noreferrer">GITHUB</a>
            <a href="https://www.linkedin.com/in/logan-zhao-328653232" target="_blank" rel="noreferrer">LINKEDIN</a>
          </nav>
        </header>

        <div className="section-row" id="about" data-scroll-layer>
          <h2>ABOUT</h2>
          <p className="about-copy">
            Systems Design Engineering student <a className="waterloo-inline" href="https://uwaterloo.ca/future-students/programs/systems-design-engineering">@
              <img className="waterloo-crest" src="/uwaterloo-crest-cropped.png" alt="" />
              <span className="waterloo-wordmark">uwaterloo</span>
            </a>, working across machine learning, creative tools, and interactive systems.
          </p>
        </div>

        <div className="section-row" id="experience" data-scroll-layer>
          <h2>EXPERIENCE</h2>
          <ExperienceList items={experience} />
        </div>

        <div className="section-row" id="projects" data-scroll-layer>
          <h2>PROJECTS</h2>
          <div className="entries project-grid">
            {projects.map((project, index) => (
              <button
                key={project.title}
                type="button"
                className="entry project"
                aria-haspopup="dialog"
                aria-controls="project-dialog"
                onClick={() => openProject(index)}
                onPointerMove={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect()
                  event.currentTarget.style.setProperty('--x', `${(event.clientX - rect.left) / rect.width * 100}%`)
                  event.currentTarget.style.setProperty('--y', `${(event.clientY - rect.top) / rect.height * 100}%`)
                }}
              >
                <span className="project-media">
                  <img className="project-image" src={project.image} alt="" loading="lazy" decoding="async" />
                </span>
                <span className="project-caption">
                  <span className="project-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  <span className="project-title">{project.title}<span aria-hidden="true">+</span></span>
                  <span className="project-detail">{project.detail}</span>
                  <span className="project-tags">{project.stack.split(' / ').map(tag => <span key={tag}>{tag}</span>)}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="section-row" id="education" data-scroll-layer>
          <h2>EDUCATION</h2>
          <div className="entries">
            <article className="entry education-entry">
              <img className="company-logo" src="/uwaterloo-crest-cropped.png" alt="" />
              <div>
                <div className="entry-heading"><h3>Systems Design Engineering, Waterloo</h3></div>
                <p>B.A.Sc. candidate · 3.9 GPA · President’s Scholarship of Distinction.</p>
              </div>
            </article>
          </div>
        </div>

        <footer className="site-footer" data-scroll-layer>
          <a href="mailto:logan.zhao@uwaterloo.ca">logan.zhao@uwaterloo.ca</a>
          <button type="button" onClick={() => pageRef.current.scrollTo({ top: 0 })}>BACK TO TOP ↑</button>
        </footer>
      </section>

      <dialog
        id="project-dialog"
        ref={projectDialogRef}
        className="project-dialog"
        aria-labelledby="project-dialog-title"
        aria-describedby="project-dialog-summary"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') openProject(projectIndex - 1)
          if (event.key === 'ArrowRight') openProject(projectIndex + 1)
        }}
      >
        {activeProject && (<>
          <div className="project-dialog-content">
            <header className="project-dialog-header">
              <div key={activeProject.title}>
                <h2 id="project-dialog-title">{activeProject.title}</h2>
                <p id="project-dialog-summary">{activeProject.detail}</p>
              </div>
              <button type="button" className="project-dialog-close" aria-label="Close project details" onClick={() => projectDialogRef.current.close()}>×</button>
            </header>
            <div className="project-dialog-body" key={activeProject.title}>
              <img className="project-dialog-image" src={activeProject.image} alt={`${activeProject.title} preview`} />
              <h3>What I built</h3>
              {activeProject.highlights.map((highlight) => <p key={highlight}>{highlight}</p>)}
              <h3>Built with</h3>
              <p className="project-tags">{activeProject.stack.split(' / ').map(tag => <span key={tag}>{tag}</span>)}</p>
              <a className="project-source" href={activeProject.href} target="_blank" rel="noreferrer">View on GitHub <span aria-hidden="true">↗</span></a>
            </div>
          </div>
          <nav className="project-dialog-nav" aria-label="Other projects">
            <button type="button" onClick={() => openProject(projectIndex - 1)}>← PREV</button>
            <span>{String(projectIndex + 1).padStart(2, '0')} / {String(projects.length).padStart(2, '0')}</span>
            <button type="button" onClick={() => openProject(projectIndex + 1)}>NEXT →</button>
          </nav>
        </>)}
      </dialog>

      <nav className="section-nav" aria-label="Sections">
        {sections.map((id, index) => (
          <a key={id} href={`#${id}`} aria-current={activeSection === id ? 'location' : undefined}>
            <span className="section-nav-cell" aria-hidden="true" />
            <span className="section-nav-label">{String(index + 1).padStart(2, '0')} {id.toUpperCase()}</span>
          </a>
        ))}
      </nav>

      <div className="life-controls" aria-label="Game of Life controls">
        <button
          type="button"
          aria-label={running ? 'Pause Game of Life' : 'Play Game of Life'}
          title={running ? 'Pause Game of Life' : 'Play Game of Life'}
          onClick={() => setRunning((value) => !value)}
        >
          <span className={`life-toggle-icon ${running ? 'is-pause' : 'is-play'}`} aria-hidden="true" />
        </button>
      </div>
    </main>
  )
}

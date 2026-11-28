import { useRef, useState } from 'react'
import { profile, projects } from '../../content.js'
import Backdrop from './Backdrop.jsx'
import FooterReveal from './FooterReveal.jsx'
import Panel from './Panel.jsx'
import ProjectCard from './ProjectCard.jsx'
import ProjectSheet from './ProjectSheet.jsx'
import TopBar from './TopBar.jsx'
import { pad } from './format.js'
import './styles.css'

// Plate shapes and crop focus per project, so the masonry columns stagger.
const ART = [
  { ratio: '3 / 2', focus: [0.5, 0.5] },
  { ratio: '5 / 4', focus: [0.5, 0.5] },
  { ratio: '4 / 3', focus: [0.3, 0.5] },
  { ratio: '16 / 10', focus: [0.5, 0.5] },
]

// "Field notes": a sticky bio on the left, developing project plates on the right, Life underneath it all.
export default function Split() {
  const sheetRef = useRef(null)
  const [active, setActive] = useState(0)

  const openProject = (index) => {
    setActive((index + projects.length) % projects.length)
    if (!sheetRef.current.open) sheetRef.current.showModal()
  }

  const card = index => (
    <ProjectCard key={projects[index].title} project={projects[index]} index={index} art={ART[index]} onOpen={openProject} />
  )

  return (
    <div className="split" id="top">
      <a className="skip-link" href="#work">Skip to projects</a>
      <Backdrop />
      <TopBar />
      <main className="page">
        <Panel />
        <section id="work" className="work" aria-labelledby="work-title">
          <header className="work-head">
            <p className="lede">{profile.tagline.toLowerCase()}</p>
            <div className="work-index">
              <h2 id="work-title" className="note-heading">projects <span className="count">({pad(projects.length)})</span></h2>
              <p className="work-hint"><span className="hint-hover">hover to develop · click for notes</span><span className="hint-touch">scroll to develop · tap for notes</span></p>
            </div>
          </header>
          <div className="masonry">
            <div className="masonry-column">{[0, 2].map(card)}</div>
            <div className="masonry-column is-offset">{[1, 3].map(card)}</div>
          </div>
        </section>
      </main>
      <FooterReveal />
      <ProjectSheet dialogRef={sheetRef} projects={projects} index={active} onNavigate={openProject} />
    </div>
  )
}

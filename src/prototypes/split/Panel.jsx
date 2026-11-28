import { useEffect, useState } from 'react'
import { education, experience, links, profile } from '../../content.js'
import { shortRange } from './format.js'
import NameSeed from './NameSeed.jsx'

const TINTS = { Shopify: '#e1f0d2', 'Ontario Government': '#fde2d4' }
const SCHOOL_TINT = '#fbefba'

function Chip({ logo, tint, children, href }) {
  const Tag = href ? 'a' : 'span'
  return (
    <Tag className="chip" style={{ '--tint': tint }} {...(href && { href, target: '_blank', rel: 'noreferrer' })}>
      <img src={logo} alt="" />
      {children}
    </Tag>
  )
}

function Role({ role, open, onToggle }) {
  const id = `role-${role.company.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <div className={`role ${open ? 'is-open' : ''}`}>
      <button type="button" className="role-toggle" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <span className="role-line">
          {role.title.toLowerCase()}{' '}
          <span className="nowrap"><span className="role-at">@</span> <Chip logo={role.logo} tint={TINTS[role.company]}>{role.company}</Chip></span>
        </span>
        <span className="role-meta">
          <span className="role-date">{shortRange(role.date)}</span>
          <span className="role-sign" aria-hidden="true" />
        </span>
      </button>
      <div id={id} className="role-details" inert={!open}>
        <div>
          <ul className="dashes">
            {role.detail.map(line => <li key={line}>{line}</li>)}
          </ul>
        </div>
      </div>
    </div>
  )
}

const clock = new Intl.DateTimeFormat('en-CA', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: profile.timeZone, timeZoneName: 'short' })
const localTime = () => clock.format(new Date()).toLowerCase()

function LocalTime() {
  const [time, setTime] = useState(localTime)
  useEffect(() => {
    const timer = setInterval(() => setTime(localTime()), 20_000)
    return () => clearInterval(timer)
  }, [])
  return <time>{time}</time>
}

// The sticky left column: the name as a Life seed, then the bio written as field notes.
export default function Panel() {
  const [open, setOpen] = useState(null)
  const [current, ...previous] = experience
  const [beforeSchool, afterSchool] = profile.about.split('@ uwaterloo')
  const toggle = company => setOpen(value => (value === company ? null : company))

  return (
    <aside className="panel" aria-label="About Logan">
      <div className="panel-inner">
        <h1 className="sr-only">{profile.name}</h1>
        <NameSeed />

        <p className="bio">
          {beforeSchool}
          <span className="nowrap">@ <Chip logo={profile.crest} tint={SCHOOL_TINT} href={profile.program}>uwaterloo</Chip></span>
          {afterSchool}
        </p>

        <section className="note" aria-labelledby="note-currently">
          <h2 id="note-currently" className="note-heading">currently:</h2>
          <Role role={current} open={open === current.company} onToggle={() => toggle(current.company)} />
        </section>

        <section className="note" aria-labelledby="note-previously">
          <h2 id="note-previously" className="note-heading">previously:</h2>
          {previous.map(role => (
            <Role key={role.company} role={role} open={open === role.company} onToggle={() => toggle(role.company)} />
          ))}
        </section>

        <section className="note" aria-labelledby="note-education">
          <h2 id="note-education" className="note-heading">education:</h2>
          <p className="note-line">
            {education.school.split(',')[0].toLowerCase()} @{' '}
            <Chip logo={education.logo} tint={SCHOOL_TINT} href={profile.program}>Waterloo</Chip>
          </p>
          <ul className="bullets is-compact">
            {education.detail.replace(/\.$/, '').split(' · ').map(item => <li key={item}>{item}</li>)}
          </ul>
        </section>

        <section className="note" aria-labelledby="note-page">
          <h2 id="note-page" className="note-heading">about this page:</h2>
          <ul className="bullets is-compact">
            <li>
              the grid behind everything is conway’s game of life.{' '}
              <span className="hint-hover">move your cursor to seed it.</span>
              <span className="hint-touch">tap the name to add cells.</span>
            </li>
            <li>prefer three dimensions? <a className="inline-link" href={profile.space}>enter orbit ↗</a></li>
          </ul>
        </section>

        <p className="contact">
          {links.map((link, index) => (
            <span key={link.label}>
              {index > 0 && <span className="contact-dot" aria-hidden="true">·</span>}
              <a className="inline-link" href={link.href} {...(!link.href.startsWith('mailto:') && { target: '_blank', rel: 'noreferrer' })}>
                {link.label.toLowerCase()}
              </a>
            </span>
          ))}
          <span className="contact-place">{profile.location.toLowerCase()} · <LocalTime /></span>
        </p>
      </div>
    </aside>
  )
}

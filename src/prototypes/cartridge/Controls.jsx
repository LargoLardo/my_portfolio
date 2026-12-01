import { useEffect, useRef, useState } from 'react'
import { links, profile } from '../../content.js'
import PixelIcon from './PixelIcon.jsx'
import { leaveForSpace } from './leaveForSpace.js'

const socialIcons = { Email: 'mail', GitHub: 'github', LinkedIn: 'linkedin' }

// Top-right cluster: a socials pill that unfolds into icons, the theme toggle, the handheld
// toggle (when the page has one), and a pixel Saturn that leaves for the journal in orbit.
export default function Controls({ theme, handheld, onTheme, onHandheld }) {
  const [open, setOpen] = useState(false)
  const socialRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (event) => !socialRef.current.contains(event.target) && setOpen(false)
    const onKey = (event) => event.key === 'Escape' && setOpen(false)
    addEventListener('pointerdown', onPointer)
    addEventListener('keydown', onKey)
    return () => {
      removeEventListener('pointerdown', onPointer)
      removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="controls">
      <div className="social" ref={socialRef} data-open={open || undefined}>
        <div className="social-tray" id="social-links" inert={!open}>
          <ul>
            {links.map((link, index) => (
              <li key={link.label} style={{ '--i': links.length - 1 - index }}>
                <a
                  className="ctl"
                  href={link.href}
                  target={link.href.startsWith('mailto:') ? undefined : '_blank'}
                  rel="noreferrer"
                  aria-label={link.label}
                  title={link.label}
                >
                  <PixelIcon name={socialIcons[link.label]} size={link.label === 'LinkedIn' ? 1.75 : 1.5} />
                </a>
              </li>
            ))}
          </ul>
        </div>
        <button
          type="button"
          className="social-toggle"
          aria-expanded={open}
          aria-controls="social-links"
          onClick={() => setOpen(value => !value)}
        >
          {/* Open, the word folds away and only the × is left; the button keeps its name. */}
          <span className="social-label">socials</span>
          <span className="social-plus" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        className="ctl"
        onClick={onTheme}
        aria-label={theme === 'paper' ? 'Switch to night theme' : 'Switch to paper theme'}
        title={theme === 'paper' ? 'Night' : 'Paper'}
      >
        <PixelIcon name={theme === 'paper' ? 'moon' : 'sun'} size={1.75} />
      </button>

      {onHandheld && (
        <button
          type="button"
          id="handheld-toggle"
          className="ctl ctl-handheld"
          onClick={onHandheld}
          aria-pressed={handheld}
          aria-label="Handheld mode"
          aria-keyshortcuts="Shift+G"
        >
          <PixelIcon name="handheld" size={1.75} />
          <span className="ctl-tip" aria-hidden="true"><kbd>⇧ shift + G</kbd></span>
        </button>
      )}

      <a className="ctl ctl-saturn" href={profile.space} onClick={event => leaveForSpace(event, profile.space)} aria-label="Enter orbit: my journal, with a thought on every planet">
        <PixelIcon name="saturn" size={1.5} />
        <span className="ctl-tip" aria-hidden="true">enter orbit</span>
      </a>
    </div>
  )
}

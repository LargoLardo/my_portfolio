// The hero's terminal: the typed tagline, and a message prompt for visitors who have read to the
// bottom of the page and come back up. One block cursor moves to wherever the terminal is at.
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { links } from '../../content.js'

const QUESTION = 'wanna type me a msg? :)'
const MAX_LENGTH = 500
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const email = links.find(link => link.label === 'Email').href

// Types a line out a character at a time, `delay` ms after `start` turns on; screen readers get it whole.
function TypedLine({ text, start, delay = 200 }) {
  const [count, setCount] = useState(reducedMotion ? text.length : 0)
  useEffect(() => {
    if (!start || count >= text.length) return
    const timer = setTimeout(() => setCount(value => value + 1), count === 0 ? delay : 22)
    return () => clearTimeout(timer)
  }, [start, count, text, delay])
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{text.slice(0, count)}</span>
    </>
  )
}

const Cursor = () => <span className="block-cursor" aria-hidden="true" />

export default function HeroTerminal({ tagline, start }) {
  // hidden → invite (the question) → typing → sending → sent, or failed (still editable).
  const [stage, setStage] = useState('hidden')
  const [text, setText] = useState('')
  const blockRef = useRef(null)
  const inputRef = useRef(null)
  const questionRef = useRef(null)

  // The question shows once the visitor has hit the bottom of the page and the hero is back in view.
  useEffect(() => {
    if (stage !== 'hidden') return
    let sawBottom = false
    let inView = false
    const check = () => {
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 8) sawBottom = true
      if (sawBottom && inView) setStage('invite')
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      check()
    }, { rootMargin: '0px 0px -15% 0px' })
    observer.observe(blockRef.current)
    addEventListener('scroll', check, { passive: true })
    return () => {
      observer.disconnect()
      removeEventListener('scroll', check)
    }
  }, [stage])

  // Render the prompt before focusing it, inside the tap itself, so phones raise their keyboard.
  const open = () => {
    flushSync(() => setStage('typing'))
    inputRef.current.focus()
  }

  // Escape hands focus back to the question; clicking away leaves it wherever the click put it.
  const close = ({ refocus = false } = {}) => {
    flushSync(() => {
      setText('')
      setStage('invite')
    })
    if (refocus) questionRef.current.focus()
  }

  const send = async (event) => {
    event.preventDefault()
    const message = text.trim()
    if (!message || stage === 'sending') return
    setStage('sending')
    try {
      const response = await fetch('/api/message', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: message }),
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      setStage('sent')
    } catch {
      setStage('failed')
    }
  }

  // The visible line is a mirror with the cursor at its end, so keep the real caret there too.
  const pinCaret = ({ currentTarget: input }) => {
    if (input.selectionStart === input.selectionEnd && input.selectionEnd !== input.value.length) {
      input.setSelectionRange(input.value.length, input.value.length)
    }
  }

  const prompting = ['typing', 'sending', 'failed'].includes(stage)
  const mailto = `${email}?subject=${encodeURIComponent('a msg from your site')}&body=${encodeURIComponent(text.trim())}`

  return (
    <>
      <p className="hero-tagline">
        <span className="caret" aria-hidden="true">&gt;</span> <TypedLine text={tagline} start={start} delay={520} />
        {['hidden', 'invite'].includes(stage) && <Cursor />}
      </p>

      <div className="hero-message" ref={blockRef} data-stage={stage}>
        {stage === 'invite' && (
          <button type="button" className="msg-question" ref={questionRef} onClick={open}>
            <TypedLine text={QUESTION} start />
          </button>
        )}
        {stage !== 'hidden' && stage !== 'invite' && <p className="msg-question">{QUESTION}</p>}

        {stage !== 'hidden' && stage !== 'invite' && (
          <form className="msg-line" onSubmit={send}>
            <span className="caret" aria-hidden="true">&gt;</span>{' '}
            <span className="msg-text" aria-hidden="true">{text}</span>
            {prompting && <Cursor />}
            {prompting && !text && <span className="msg-ghost" aria-hidden="true">enter to send</span>}
            {stage !== 'sent' && (
              <input
                ref={inputRef}
                className="msg-input"
                aria-label="A message for Logan"
                value={text}
                maxLength={MAX_LENGTH}
                readOnly={stage === 'sending'}
                enterKeyHint="send"
                autoComplete="off"
                spellCheck="false"
                onChange={event => setText(event.target.value)}
                onSelect={pinCaret}
                onKeyDown={(event) => {
                  if (event.key !== 'Escape') return
                  if (text) event.currentTarget.blur()
                  else close({ refocus: true })
                }}
                onBlur={() => stage === 'typing' && !text.trim() && close()}
              />
            )}
          </form>
        )}

        <p className="msg-status" role="status">
          {stage === 'sending' && 'sending…'}
          {stage === 'sent' && <>sent. thanks for the msg :)<Cursor /></>}
          {stage === 'failed' && <>that didn’t go through. press enter to retry, or <a href={mailto}>email it to me</a>.</>}
        </p>
      </div>
    </>
  )
}

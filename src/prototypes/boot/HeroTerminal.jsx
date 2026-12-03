// The hero's terminal. Its tagline asks for a message; clicking it opens a prompt on the next line
// to type one into. One block cursor moves to wherever the terminal is at.
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { links } from '../../content.js'

const QUESTION = 'wanna shoot me a msg? js type here :)'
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

export default function HeroTerminal({ start }) {
  // idle (the question) → typing → sending → sent, or failed (still editable). It opens any time.
  const [stage, setStage] = useState('idle')
  const [text, setText] = useState('')
  const inputRef = useRef(null)
  const questionRef = useRef(null)

  // Render the prompt before focusing it, inside the tap itself, so phones raise their keyboard.
  // A sent message clears for the next one; one that failed stays, ready to retry.
  const open = () => {
    flushSync(() => {
      if (stage === 'sent') setText('')
      if (stage === 'idle' || stage === 'sent') setStage('typing')
    })
    inputRef.current.focus()
  }

  // Escape hands focus back to the question; clicking away leaves it wherever the click put it.
  const close = ({ refocus = false } = {}) => {
    flushSync(() => {
      setText('')
      setStage('idle')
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
        <button type="button" className="msg-ask" ref={questionRef} onClick={open}>
          <span className="caret" aria-hidden="true">&gt;</span>{' '}
          <TypedLine text={QUESTION} start={start} delay={520} />
          {stage === 'idle' && <Cursor />}
        </button>
      </p>

      <div className="hero-message" data-stage={stage}>
        {stage !== 'idle' && (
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

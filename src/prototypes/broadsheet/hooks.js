import { useEffect, useLayoutEffect, useState } from 'react'

// The current time, refreshed every `interval` ms.
export function useNow(interval = 1000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), interval)
    return () => clearInterval(timer)
  }, [interval])
  return now
}

// Scale an element's font so its inline-block child exactly spans the element's content box.
export function useFitText(ref) {
  useLayoutEffect(() => {
    const element = ref.current
    const content = element.firstElementChild
    let width = 0
    const fit = () => {
      const styles = getComputedStyle(element)
      const available = element.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight)
      if (available === width) return
      width = available
      element.style.fontSize = '100px'
      const natural = content.getBoundingClientRect().width
      if (natural) element.style.fontSize = `${Math.floor((100 * width * 100) / natural) / 100}px`
    }
    const refit = () => {
      width = 0
      fit()
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    document.fonts?.ready.then(refit)
    document.fonts?.addEventListener('loadingdone', refit)
    return () => {
      observer.disconnect()
      document.fonts?.removeEventListener('loadingdone', refit)
    }
  }, [ref])
}

// Marks [data-reveal] elements once they scroll into view so CSS can play their entrance.
export function useReveal(rootRef) {
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.dataset.revealed = ''
        observer.unobserve(entry.target)
      }
    }, { rootMargin: '0px 0px -12% 0px' })
    rootRef.current.querySelectorAll('[data-reveal]').forEach(element => observer.observe(element))
    return () => observer.disconnect()
  }, [rootRef])
}

// The id of the last section whose top has passed 30% of the viewport.
export function useActiveSection(ids) {
  const [active, setActive] = useState(ids[0])
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 4
      const passed = ids.filter(id => document.getElementById(id)?.getBoundingClientRect().top < innerHeight * 0.3)
      setActive(atBottom ? ids.at(-1) : passed.at(-1) ?? ids[0])
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    schedule()
    addEventListener('scroll', schedule, { passive: true })
    addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('scroll', schedule)
      removeEventListener('resize', schedule)
    }
  }, [ids])
  return active
}

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const list = matchMedia(query)
    const change = () => setMatches(list.matches)
    list.addEventListener('change', change)
    return () => list.removeEventListener('change', change)
  }, [query])
  return matches
}

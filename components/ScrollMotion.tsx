'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

export function ScrollMotion() {
  const pathname = usePathname()
  const progress = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const animations = new Set<Animation>()
    let observer: IntersectionObserver | undefined
    let pointerFrame = 0
    let scrollFrame = 0
    let activeCard: HTMLElement | null = null

    function resetCard() {
      activeCard?.style.removeProperty('--rx')
      activeCard?.style.removeProperty('--ry')
      activeCard = null
    }
    function stop() {
      observer?.disconnect()
      animations.forEach(animation => animation.cancel())
      animations.clear()
      cancelAnimationFrame(pointerFrame)
      resetCard()
    }
    function start() {
      stop()
      if (preference.matches || !('IntersectionObserver' in window)) return
      observer = new IntersectionObserver(entries => {
        const visible = entries.filter(entry => entry.isIntersecting)
        visible.forEach((entry, index) => {
          observer?.unobserve(entry.target)
          if (entry.target.contains(document.activeElement)) return
          const animation = entry.target.animate([
            { opacity: 0.12, transform: 'translateY(36px) scale(.985)' },
            { opacity: 1, transform: 'translateY(0) scale(1)' },
          ], { duration: 900, delay: Math.min(index * 85, 255), fill: 'backwards', easing: 'cubic-bezier(.16,1,.3,1)' })
          animations.add(animation)
          animation.onfinish = () => animations.delete(animation)
        })
      }, { threshold: 0.06, rootMargin: '0px 0px -20px 0px' })
      document.querySelectorAll(
        'main .signature-stage, main .sec-head, main .home-work-row, main .home-cert, main .heatmap-glass, main .activity-glass, main .home-cta, main .services-entry, main .work-entry, main .certs-row, main .contact-channel, main .services-process-step',
      ).forEach(element => observer?.observe(element))
    }
    function handleFocus() {
      animations.forEach(animation => animation.finish())
    }
    function onPointerMove(event: PointerEvent) {
      if (preference.matches || event.pointerType !== 'mouse') return
      cancelAnimationFrame(pointerFrame)
      const card = (event.target as Element).closest<HTMLElement>('.signature-stage, .home-work-row')
      if (activeCard !== card) resetCard()
      if (!card) return
      activeCard = card
      pointerFrame = requestAnimationFrame(() => {
        const bounds = card.getBoundingClientRect()
        const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width))
        const y = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height))
        card.style.setProperty('--mx', `${x * 100}%`)
        card.style.setProperty('--my', `${y * 100}%`)
        card.style.setProperty('--rx', `${(0.5 - y) * 3}deg`)
        card.style.setProperty('--ry', `${(x - 0.5) * 3}deg`)
      })
    }
    function updateProgress() {
      cancelAnimationFrame(scrollFrame)
      scrollFrame = requestAnimationFrame(() => {
        const distance = document.documentElement.scrollHeight - window.innerHeight
        const value = distance > 0 ? Math.max(0, Math.min(1, window.scrollY / distance)) : 0
        if (progress.current) progress.current.style.transform = `scaleX(${value})`
      })
    }
    start()
    updateProgress()
    preference.addEventListener('change', start)
    document.addEventListener('pointermove', onPointerMove, { passive: true })
    document.addEventListener('focusin', handleFocus)
    window.addEventListener('scroll', updateProgress, { passive: true })
    window.addEventListener('resize', updateProgress)
    return () => {
      stop()
      cancelAnimationFrame(scrollFrame)
      preference.removeEventListener('change', start)
      document.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('focusin', handleFocus)
      window.removeEventListener('scroll', updateProgress)
      window.removeEventListener('resize', updateProgress)
    }
  }, [pathname])

  return <div ref={progress} className="scroll-progress" aria-hidden="true" />
}
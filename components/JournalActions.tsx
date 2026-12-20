'use client'
import { useState, useEffect } from 'react'
export function Copy({ text, label }: { text: string; label: string }) {
  const [status, set] = useState('')
  return (
    <button
      type="button"
      aria-live="polite"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          set('Copied')
        } catch {
          set('Clipboard unavailable')
        }
        setTimeout(() => set(''), 2200)
      }}
    >
      {status || label}
    </button>
  )
}
export function Actions({ id, title, url }: { id: string; title: string; url: string }) {
  const [share, set] = useState(false)
  useEffect(() => {
    set(!!navigator.share)
    let visitor = ''
    try {
      visitor = localStorage.getItem('journal-visitor') || crypto.randomUUID()
      localStorage.setItem('journal-visitor', visitor)
    } catch {
      return
    }
    function send(kind: string) {
      return fetch('/api/journal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitor, id, kind }),
        keepalive: true,
      }).catch(() => {})
    }
    const article = document.getElementById('story-body')
    let complete = false
    const seen = send('view')
    function check() {
      if (!article || complete || article.getBoundingClientRect().bottom > innerHeight + 30) return
      complete = true
      void seen.then(() => send('finish'))
    }
    const timer = setTimeout(() => {
      check()
      window.addEventListener('scroll', check, { passive: true })
    }, 8000)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('scroll', check)
    }
  }, [id])
  const link = encodeURIComponent(url)
  return (
    <div className="j-share">
      <Copy label="Copy link" text={url} />
      <a
        href={'https://www.linkedin.com/sharing/share-offsite/?url=' + link}
        target="_blank"
        rel="noreferrer"
      >
        LinkedIn ↗
      </a>
      <a
        href={'https://twitter.com/intent/tweet?url=' + link + '&text=' + encodeURIComponent(title)}
        target="_blank"
        rel="noreferrer"
      >
        X ↗
      </a>
      <a href={'https://wa.me/?text=' + link} target="_blank" rel="noreferrer">
        WhatsApp ↗
      </a>
      {share && <button onClick={() => navigator.share({ title, url }).catch(() => {})}>Share ↗</button>}
    </div>
  )
}

'use client'
import { useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { dateLabel } from '@/lib/journal'
type Frame = {
  src: string
  alt: string
  title?: string
  caption?: string
  location?: string
  date?: string
  story?: string
  slug?: string
}
export function Gallery({ items, preview = false }: { items: Frame[]; preview?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [open, show] = useState(false)
  const start = useRef(0)
  const [index, set] = useState(0)
  const active = items[index] || items[0]
  function step(n: number) {
    set((i) => (i + n + items.length) % items.length)
  }
  if (!active) return null
  return (
    <div className={items.length > 1 ? 'j-gallery' : 'j-photo'}>
      {items.map((p, i) => (
        <figure key={i}>
          <button
            type="button"
            onClick={() => {
              show(true)
              set(i)
              ref.current?.showModal()
            }}
            aria-label={'Enlarge ' + p.alt}
          >
            <Image
              src={p.src}
              alt={p.alt}
              width={1500}
              height={1000}
              unoptimized={preview}
              sizes={
                items.length > 1 ? '(max-width:700px) 94vw, 480px' : '(max-width:760px) 94vw, 840px'
              }
            />
          </button>
          <figcaption>
            {p.date && (
              <div className="journal-meta">
                {dateLabel(p.date)} · {p.location}
              </div>
            )}
            {p.title && <h3>{p.title}</h3>}
            {p.caption}
            {p.story && <p>{p.story}</p>}
            {p.slug && <Link href={`/blog/${p.slug}`}>Read story →</Link>}
          </figcaption>
        </figure>
      ))}
      <dialog
        ref={ref}
        onClose={() => show(false)}
        aria-label="Image viewer"
        className="j-viewer"
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') step(1)
          if (e.key === 'ArrowLeft') step(-1)
        }}
        onTouchStart={(e) => {
          start.current = e.touches[0].clientX
        }}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - start.current
          if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1)
        }}
      >
        <div className="j-line">
          {items.length > 1 && (
            <>
              <button aria-label="Previous photograph" onClick={() => step(-1)}>
                ←
              </button>
              <span>
                {index + 1} / {items.length}
              </span>
              <button aria-label="Next photograph" onClick={() => step(1)}>
                →
              </button>
            </>
          )}
          <button onClick={() => ref.current?.close()}>Close ×</button>
        </div>
        {open && <Image src={active.src} alt={active.alt} width={2000} height={1400} unoptimized />}
        <p>
          {active.title} {active.caption || active.alt}
        </p>
      </dialog>
    </div>
  )
}

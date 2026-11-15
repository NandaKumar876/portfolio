import type { CSSProperties } from 'react'

/** Original CSS/SVG smoke reveal; no React Bits code or license required. */
export function SmokeHeadline({ id, lines }: { id: string; lines: string[] }) {
  let offset = 0
  return (
    <h1 id={id} className="smoke-headline" aria-label={lines.join(' ')}>
      <svg className="smoke-filter-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          <filter id={`${id}-smoke`} x="-30%" y="-100%" width="160%" height="300%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.035" numOctaves="2" seed="8" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="28" xChannelSelector="R" yChannelSelector="G" />
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>
      </svg>
      {lines.map((line, lineIndex) => {
        const lineOffset = offset
        return (
          <span key={lineIndex} className="smoke-line" aria-hidden="true">
            <span className="smoke-cloud" style={{ filter: `url(#${id}-smoke)`, '--smoke-delay': `${0.12 + lineOffset * 0.034}s` } as CSSProperties}>{line}</span>
            {line.split(' ').map((word, wordIndex) => (
              <span className="smoke-word" key={wordIndex}>
                {Array.from(word).map((letter, letterIndex) => {
                  const index = offset++
                  return <span key={letterIndex} className="smoke-letter" style={{ '--smoke-delay': `${0.2 + index * 0.034}s`, '--smoke-drift': `${index % 2 === 0 ? -0.16 : 0.16}em` } as CSSProperties}>{letter}</span>
                })}
                {wordIndex < line.split(' ').length - 1 && ' '}
              </span>
            ))}
          </span>
        )
      })}
    </h1>
  )
}
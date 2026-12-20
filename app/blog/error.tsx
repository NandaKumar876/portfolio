'use client'
export default function Problem({ reset }: { reset: () => void }) {
  return (
    <section className="page">
      <h1 className="sec-heading">Journal unavailable.</h1>
      <button className="btn-ghost" onClick={reset}>
        Try again
      </button>
    </section>
  )
}

import Link from 'next/link'
import { published } from '@/lib/journal-store'
import { Gallery } from '@/components/JournalGallery'
import { origin } from '@/lib/journal'
export const metadata = {
  title: 'Moments · Between Commits',
  alternates: { canonical: origin + '/blog/moments' },
}
export default async function Moments({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const { photos, posts } = await published()
  const { year } = await searchParams
  const years = ['All', ...new Set(photos.map((p) => p.date.slice(0, 4)))]
  const items = photos
    .filter((p) => !year || p.date.slice(0, 4) === year)
    .map(({ src, alt, title, caption, date, location, story, article }) => ({
      src,
      alt,
      title,
      caption,
      date,
      location,
      story,
      slug: posts.find((p) => p.id === article)?.slug,
    }))
  return (
    <section className="page work-page journal">
      <Link href="/blog" className="sec-head-link">
        ← Journal
      </Link>
      <h1 className="work-hero-title">
        <em>Moments.</em>
      </h1>
      <nav className="work-filter-row j-filters" aria-label="Year">
        {years.map((y, i) => (
          <Link
            key={y}
            href={i ? `/blog/moments?year=${y}` : '/blog/moments'}
            aria-current={(year || 'All') === y ? 'page' : undefined}
            className={'work-filter-btn ' + ((year || 'All') === y ? 'is-active' : '')}
          >
            {y}
          </Link>
        ))}
      </nav>
      {items.length ? <Gallery key={year || 'All'} items={items} /> : <p>No photographs here yet.</p>}
    </section>
  )
}

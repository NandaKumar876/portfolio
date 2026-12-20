import Link from 'next/link'
import Image from 'next/image'
import { dateLabel, type Story } from '@/lib/journal'
export function JournalRows({ posts }: { posts: Story[] }) {
  return (
    <div className="home-work-list">
      {posts.map((p, i) => (
        <Link key={p.id} href={`/blog/${p.slug}`} className="home-work-row journal-row">
          <span className="home-work-row-index">{String(i + 1).padStart(2, '0')}</span>
          <div className="home-work-row-body">
            {p.cover && (
              <Image className="journal-thumb" src={p.cover} alt={p.alt} width={112} height={82} />
            )}
            <h3 className="home-work-row-title">{p.title}</h3>
            <p className="home-work-row-desc">{p.excerpt}</p>
            <p className="journal-meta">
              {p.categories.join(' · ')} · {dateLabel(p.publishedAt)} · {p.minutes} min read
            </p>
          </div>
          <span className="home-work-row-arrow" aria-hidden>
            →
          </span>
        </Link>
      ))}
    </div>
  )
}

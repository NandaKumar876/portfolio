import Link from 'next/link'
import { Suspense } from 'react'
import JournalLoading from '@/components/JournalLoading'
import Image from 'next/image'
import { dateLabel, slugify, origin, type Story } from '@/lib/journal'
import { read, published, search } from '@/lib/journal-store'
import { canPreview } from '@/lib/journal-preview'
import type { Metadata } from 'next'

type Props = {
  searchParams: Promise<{ category?: string; q?: string; page?: string; preview?: string }>
}
const description = 'A collection of things I build, lessons I learn, and moments worth remembering.'
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams
  const title = 'Between Commits.'
  return {
    title,
    description,
    openGraph: { title, description, url: origin + '/blog' },
    twitter: { title, description },
    robots: params.preview || params.q ? { index: false, follow: false } : undefined,
    alternates: {
      canonical: origin + '/blog',
      types: { 'application/rss+xml': origin + '/blog/rss.xml' },
    },
  }
}
function Card({ post: p, lead, preview }: { post: Story; lead?: boolean; preview: boolean }) {
  return (
    <Link
      href={preview ? `/dashboard-nanda7/preview/${p.key}` : `/blog/${p.slug}`}
      className={'j-card fade-in' + (lead ? ' j-lead' : '')}
    >
      {p.cover && (
        <div className="j-landscape">
          <Image
            src={p.cover}
            alt={p.alt}
            fill
            sizes="(max-width: 720px) 94vw, 520px"
            priority={lead}
            unoptimized={preview}
          />
        </div>
      )}
      <div>
        <p className="journal-meta">
          {lead ? 'Featured article · ' : ''}
          {p.categories.join(' · ')}
        </p>
        <h2 className="work-entry-title">{p.title || 'Untitled'}</h2>
        <p className="work-entry-desc">{p.excerpt}</p>
        <div className="j-line">
          <span className="journal-meta">
            {dateLabel(p.publishedAt || p.updated)} · {p.minutes} min read
          </span>
          <span className="work-entry-cta">
            Read story <span aria-hidden>→</span>
          </span>
        </div>
      </div>
    </Link>
  )
}
export default function Journal(props: Props) {
  return <Suspense fallback={<JournalLoading />}><Collection {...props} /></Suspense>
}

async function Collection({ searchParams }: Props) {
  const params = await searchParams
  const preview =
    process.env.NODE_ENV === 'development' && params.preview === '1' && (await canPreview())
  const category = String(params.category || '')
  const q = String(params.q || '')
    .trim()
    .slice(0, 120)
  const page = Math.max(1, Math.floor(Number(params.page) || 1))
  const data = await published().catch(() => null)
  const source = preview ? (await read()).db.entries.map((e) => e.draft) : data?.posts || []
  const filtered = await search(
    source.filter((p) => !category || p.categories.some((c) => slugify(c) === category)),
    q,
  )
  const featured = filtered.find((p) => p.featured) || filtered[0]
  const remaining = filtered.filter((p) => p !== featured)
  const url = (c: string, n = 1) =>
    ('/blog?' +
      new URLSearchParams({
        ...(c ? { category: c } : {}),
        ...(q ? { q } : {}),
        ...(preview ? { preview: '1' } : {}),
        ...(n > 1 ? { page: String(n) } : {}),
      })) as `/blog?${string}`
  return (
    <section className="page work-page journal">
      <header className="work-hero">
        <p className="work-hero-eyebrow">
          <span className="work-hero-mark">§</span> Personal Journal {preview && ' · Private drafts'}
        </p>
        <h1 className="work-hero-title">
          Between <em>Commits.</em>
        </h1>
        <p className="work-hero-lede">{description}</p>
      </header>
      {featured && page === 1 && <Card post={featured} lead preview={preview} />}
      <div className="j-line">
        <form className="j-search" action="/blog">
          {category && <input type="hidden" name="category" value={category} />}
          {preview && <input type="hidden" name="preview" value="1" />}
          <input
            type="search"
            key={q}
            name="q"
            placeholder="Search writings"
            defaultValue={q}
            maxLength={120}
            aria-label="Search writings"
          />
          <button aria-label="Search">→</button>
        </form>
        <span className="journal-meta">
          {filtered.length} {filtered.length === 1 ? 'article' : 'articles'} ·{' '}
          <a href="/blog/rss.xml">RSS ↗</a>
        </span>
      </div>
      <nav className="work-filter-row j-filters" aria-label="Journal categories">
        {['All', ...(data?.categories || [])].map((name, i) => {
          const c = i ? slugify(name) : ''
          return (
            <Link
              key={name}
              href={url(c)}
              scroll={false}
              className={'work-filter-btn' + (category === c ? ' is-active' : '')}
              aria-current={category === c ? 'page' : undefined}
            >
              {name}
            </Link>
          )
        })}
      </nav>
      {!featured && (
        <p className="work-empty">
          {!data
            ? 'Journal temporarily unavailable. Please try again later.'
            : q || category
              ? 'No matching articles.'
              : 'No stories published yet.'}{' '}
          {(q || category) && <Link href="/blog">Clear filters</Link>}
        </p>
      )}
      <div className="j-grid">
        {remaining.slice((page - 1) * 6, page * 6).map((p) => (
          <Card key={p.key} post={p} preview={preview} />
        ))}
      </div>
      <div className="j-line">
        {page > 1 && (
          <Link className="btn-ghost" href={url(category, page - 1)}>
            ← Newer
          </Link>
        )}
        {remaining.length > page * 6 && (
          <Link className="btn-ghost" href={url(category, page + 1)}>
            Older writings →
          </Link>
        )}
      </div>
      {!!data?.photos.length && (
        <Link href="/blog/moments" className="j-moments">
          <h2 className="sec-head-title">
            Moments <em>→</em>
          </h2>
          <div>
            {data.photos.slice(0, 3).map((p) => (
              <Image key={p.id} src={p.src} alt={p.alt} width={360} height={240} />
            ))}
          </div>
        </Link>
      )}
    </section>
  )
}

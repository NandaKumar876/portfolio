import { JournalRows } from '@/components/JournalRows'
import { optionalPosts } from '@/lib/journal-store'
import Image from 'next/image'
import { SmokeHeadline } from '@/components/SmokeHeadline'
import Link from 'next/link'
import { LiquidGlass }       from '@/components/LiquidGlass'
import { GitHubHeatmap }     from '@/components/GitHubHeatmap'
import { RepoStars }         from '@/components/RepoStars'
import { RecentActivity }    from '@/components/RecentActivity'
import { getGitHubCalendar, getRecentActivity } from '@/lib/github'
import { getPortfolioData }  from '@/lib/portfolio'
import { getProjects }       from '@/lib/projects'

export const dynamic = 'force-dynamic'

const STARTED_BUILDING = 2022

function SectionHead({
  index, eyebrow, title, link,
}: {
  index: string
  eyebrow: string
  title: React.ReactNode
  link?: { href: string; label: string }
}) {
  return (
    <div className="sec-head">
      <p className="sec-head-eyebrow">
        <span className="sec-head-num">{index}</span>
        {eyebrow}
      </p>
      <div className="sec-head-row">
        <h2 className="sec-head-title">{title}</h2>
        {link && (
          <Link href={link.href as never} className="sec-head-link">
            {link.label} <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
    </div>
  )
}

export default async function Home() {
  const [content, calendar, projects, activity, posts] = await Promise.all([
    getPortfolioData(),
    getGitHubCalendar(),
    getProjects(),
    getRecentActivity(4),
    optionalPosts(),
  ])

  const { profile, resume, certificates } = content
  const resumeHref    = `/api/resume?v=${encodeURIComponent(resume?.uploadedAt || Date.now())}`
  const yearsBuilding = new Date().getFullYear() - STARTED_BUILDING
  const featured      = projects.slice(0, 4)
  const cleanLocation = profile.location.replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, '').trim()

  /* Contiguous section numbering — only sections that render get a number.
     Order is intentional: capability (work) → qualifications (credentials)
     → activity signals (field notes, live feed) → contact. */
  const order = [
    featured.length > 0     ? 'selected-work' : null,
    posts.length ? 'journal' : null,
    certificates.length > 0 ? 'credentials'    : null,
    'field-notes',
    activity.length > 0     ? 'live-feed'      : null,
    'reach-out',
  ].filter(Boolean) as string[]
  const idx = (id: string) => String(order.indexOf(id) + 1).padStart(2, '0')

  return (
    <>
      {/* ═════════════ HERO — two-column: identity card | annotated intro ═════════════ */}
      <section className="signature-hero" aria-labelledby="signature-title">
        <p className="signature-kicker">Nanda Kumar R <span>Full Stack Developer</span></p>
        <SmokeHeadline id="signature-title" lines={['Full stack developer.', 'Detail in every layer.']} />
        <p className="signature-lede">I&rsquo;m Nanda. I design and build web applications<br />with clear interfaces and dependable foundations.</p>
        <div className="signature-actions">
          <a className="signature-primary" href={featured.length > 0 ? "#selected-work" : "/work"}>Explore my work <span aria-hidden="true">↗</span></a>
          <Link className="signature-secondary" href="/contact">Let&rsquo;s talk <span aria-hidden="true">›</span></Link>
        </div>
        <div className="signature-stage">
          <div className="signature-portrait">
            <Image src="/images/profile.png" alt="Nanda Kumar R" fill priority sizes="(max-width: 700px) 88vw, 360px" className="signature-photo" />
            <span className="signature-photo-label">Nanda Kumar R · Developer</span>
          </div>
          <div className="signature-story">
            <span className="signature-status"><span /> Open to work</span>
            <h2>From the first idea.<br />To the final interaction.</h2>
            <p>I&rsquo;m Nanda, a full stack developer based in {cleanLocation}. I build for the web with an eye for the interface and care for everything behind it.</p>
            <p>From APIs and databases to fast, accessible front ends. {yearsBuilding}+ years of turning ideas into software that feels right.</p>
            <div className="signature-stack">TypeScript · React · Next.js · Node · Python</div>
            <div className="signature-links">
              <a href={resumeHref} target="_blank" rel="noreferrer">View résumé ↗</a>
              <a href={profile.githubUrl} target="_blank" rel="noreferrer">GitHub ↗</a>
              <a href={profile.linkedinUrl} target="_blank" rel="noreferrer">LinkedIn ↗</a>
              <a href={profile.xUrl} target="_blank" rel="noreferrer">X ↗</a>
            </div>
          </div>
        </div>
      </section>

      {/* ═════════════ SELECTED WORK ═════════════ */}
      {featured.length > 0 && (
        <section id="selected-work" className="home-section">
          <SectionHead
            index={idx('selected-work')}
            eyebrow="Selected Work"
            title={<>Selected <em>projects.</em></>}
            link={{ href: '/work', label: 'View all work' }}
          />
          <div className="home-work-list">
            {featured.map(p => (
              <Link key={p.id} href={`/work/${p.slug}` as never} className="home-work-row">
                <span className="home-work-row-index">{p.index}</span>
                <div className="home-work-row-body">
                  <div className="home-work-row-head">
                    <h3 className="home-work-row-title">{p.title}</h3>
                    <span className="home-work-row-meta">
                      {p.year}
                      {p.repoUrl && <> &middot; <RepoStars repoUrl={p.repoUrl} /></>}
                    </span>
                  </div>
                  <p className="home-work-row-desc">
                    {p.description.length > 150
                      ? p.description.slice(0, 148).trim() + '…'
                      : p.description}
                  </p>
                  <div className="home-work-row-tags">
                    {p.tags.slice(0, 4).map(t => (
                      <span key={t} className="project-tag">{t}</span>
                    ))}
                  </div>
                </div>
                <span className="home-work-row-arrow" aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ═════════════ CREDENTIALS ═════════════ */}
      {posts.length > 0 && (
        <section id="journal" className="home-section">
          <SectionHead index={idx('journal')} eyebrow="Field Notes"
            title={<>Recently <em>written.</em></>}
            link={{ href: '/blog', label: 'View all writings' }} />
          <JournalRows posts={posts.slice(0, 3)} />
        </section>
      )}

      {certificates.length > 0 && (
        <section id="credentials" className="home-section">
          <SectionHead
            index={idx('credentials')}
            eyebrow="Credentials"
            title={<>Learning. <em>Put into practice.</em></>}
            link={{ href: '/certificates', label: 'View all certificates' }}
          />
          <ol className="home-certs">
            {certificates.slice(0, 4).map(c => {
              const inner = (
                <>
                  <span className="home-cert-year">{c.year}</span>
                  <div className="home-cert-body">
                    <h3 className="home-cert-title">{c.title}</h3>
                    <p className="home-cert-issuer">{c.issuer}</p>
                    {c.description && <p className="home-cert-desc">{c.description}</p>}
                  </div>
                  {c.fileUrl && (
                    <span className="home-cert-link">View <span aria-hidden="true">↗</span></span>
                  )}
                </>
              )
              return (
                <li key={c.id} className="home-cert">
                  {c.fileUrl ? (
                    <a
                      href={c.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="home-cert-row"
                      aria-label={`View ${c.title} certificate`}
                    >
                      {inner}
                    </a>
                  ) : (
                    <div className="home-cert-row">{inner}</div>
                  )}
                </li>
              )
            })}
          </ol>
        </section>
      )}

      {/* ═════════════ FIELD NOTES ═════════════ */}
      <section id="field-notes" className="home-section">
        <SectionHead
          index={idx('field-notes')}
          eyebrow="Developer Activity"
          title={<>A year, <em>day by day</em></>}
        />
        <LiquidGlass className="heatmap-glass" interactive={false}>
          <GitHubHeatmap
            weeks={calendar.weeks}
            totalContributions={calendar.totalContributions}
          />
        </LiquidGlass>
      </section>

      {/* ═════════════ LIVE FEED ═════════════ */}
      {activity.length > 0 && (
        <section id="live-feed" className="home-section">
          <SectionHead
            index={idx('live-feed')}
            eyebrow="Live from the keyboard"
            title={<>What I&rsquo;ve been <em>shipping</em></>}
          />
          <LiquidGlass className="activity-glass" interactive={false}>
            <RecentActivity initial={activity} />
          </LiquidGlass>
        </section>
      )}

      {/* ═════════════ REACH OUT ═════════════ */}
      <section id="reach-out" className="home-section">
        <SectionHead
          index={idx('reach-out')}
          eyebrow="Reach Out"
          title={<>Have a project in mind? <em>Let&rsquo;s talk.</em></>}
        />
        <LiquidGlass className="home-cta" interactive={false}>
          <p className="home-cta-body">
            A project that needs careful hands, a question I might help with, or
            just a hello &mdash; my inbox is open and I write back, usually
            within a day or two.
          </p>
          <div className="home-cta-actions">
            <Link href="/contact" className="btn-glass">Send a Message</Link>
            <a href={`mailto:${profile.email}`} className="btn-ghost">{profile.email}</a>
          </div>
        </LiquidGlass>
      </section>
    </>
  )
}

import { Fragment, type ReactNode } from 'react'
import type { JSONContent } from '@tiptap/react'
import Image from 'next/image'
import Link from 'next/link'
import hljs from 'highlight.js/lib/common'
import { getProjects } from '@/lib/projects'
import { body } from '@/lib/journal-store'
import { dateLabel, origin, plain, slugify, type Story } from '@/lib/journal'
import { Gallery } from './JournalGallery'
import { Copy, Actions } from './JournalActions'
import { JournalRows } from './JournalRows'

function frame(n: JSONContent) {
  return { src: n.attrs!.src as string, alt: n.attrs!.alt as string, caption: n.attrs!.title as string }
}
function renderDocument(doc: JSONContent, preview: boolean) {
  const headings: { id: string; text: string }[] = []
  function render(n: JSONContent): ReactNode {
    const a = n.attrs || {}
    const children = n.content?.map((child, i) => <Fragment key={i}>{render(child)}</Fragment>)
    switch (n.type) {
      case 'text':
        return (
          n.marks?.reduce<ReactNode>((text, m) => {
            switch (m.type) {
              case 'bold':
                return <strong>{text}</strong>
              case 'italic':
                return <em>{text}</em>
              case 'underline':
                return <u>{text}</u>
              case 'strike':
                return <s>{text}</s>
              case 'code':
                return <code>{text}</code>
              case 'link':
                return (
                  <a href={m.attrs?.href} rel="noopener noreferrer">
                    {text}
                  </a>
                )
              default:
                return text
            }
          }, n.text) ?? n.text
        )
      case 'paragraph':
        return <p>{children}</p>
      case 'heading': {
        const text = plain(n)
        const id = 'section-' + (headings.length + 1) + '-' + slugify(text)
        headings.push({ text, id })
        const H = a.level === 2 ? 'h2' : a.level === 3 ? 'h3' : 'h4'
        return (
          <H id={id}>
            <a href={'#' + id}>{children}</a>
          </H>
        )
      }
      case 'bulletList':
        return <ul>{children}</ul>
      case 'orderedList':
        return <ol start={a.start}>{children}</ol>
      case 'listItem':
        return <li>{children}</li>
      case 'blockquote':
        return <blockquote>{children}</blockquote>
      case 'callout':
        return <aside className="j-callout">{children}</aside>
      case 'horizontalRule':
        return <hr />
      case 'hardBreak':
        return <br />
      case 'table':
        return (
          <div className="j-table" role="region" aria-label="Table" tabIndex={0}>
            <table>
              <tbody>{children}</tbody>
            </table>
          </div>
        )
      case 'tableRow':
        return <tr>{children}</tr>
      case 'tableHeader':
        return (
          <th colSpan={a.colspan} rowSpan={a.rowspan}>
            {children}
          </th>
        )
      case 'tableCell':
        return (
          <td colSpan={a.colspan} rowSpan={a.rowspan}>
            {children}
          </td>
        )
      case 'codeBlock': {
        const text = plain(n)
        const language = a.language && hljs.getLanguage(a.language) ? a.language : 'plaintext'
        const html = hljs.highlight(text, { language, ignoreIllegals: true }).value
        return (
          <div className="j-code">
            <div className="j-line">
              {language}
              <Copy text={text} label="Copy code" />
            </div>
            <pre tabIndex={0}>
              <code dangerouslySetInnerHTML={{ __html: html }} />
            </pre>
          </div>
        )
      }
      case 'video':
        return (
          <iframe
            src={a.src}
            title={a.title || 'Embedded video'}
            loading="lazy"
            allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-presentation"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        )
      case 'gallery':
        return (
          <Gallery
            preview={preview}
            items={n.content?.filter((c) => c.type === 'image').map(frame) || []}
          />
        )
      case 'image':
        return (
          <div
            style={{
              width: (a.width || 100) + '%',
              marginLeft: a.align === 'left' ? 0 : 'auto',
              marginRight: a.align === 'right' ? 0 : 'auto',
            }}
          >
            <Gallery preview={preview} items={[frame(n)]} />
          </div>
        )
      default:
        return children
    }
  }
  const content = render(doc)
  return { headings, content }
}
export async function Article({
  post: p,
  posts = [],
  preview = false,
}: {
  post: Story
  posts?: Story[]
  preview?: boolean
}) {
  const { headings, content } = renderDocument(await body(p.key), preview)
  const projects = p.projects.length
    ? (await getProjects()).filter((project) => p.projects.includes(project.id))
    : []
  const related = posts
    .filter(
      (other) =>
        other.id !== p.id &&
        (other.categories.some((c) => p.categories.includes(c)) ||
          other.tags.some((t) => p.tags.includes(t))),
    )
    .slice(0, 3)
  const idx = posts.indexOf(p)
  const links = headings.map(({ id, text }) => (
    <a href={'#' + id} key={id}>
      {text}
    </a>
  ))
  return (
    <article className="page journal">
      <header className="j-header">
        <Link href="/blog" className="sec-head-link">
          ← Back to Journal
        </Link>
        <p className="journal-meta">
          {preview && 'Private preview · '}
          {p.categories.join(' · ')} · {dateLabel(p.publishedAt || p.updated)}
        </p>
        <h1 className="work-hero-title">{p.title}</h1>
        {p.subtitle && <p className="work-hero-lede">{p.subtitle}</p>}
        <div className="j-by">
          <Image src="/images/profile.png" width={46} height={46} alt="Nanda Kumar R" />
          <div>
            Nanda Kumar R<div className="journal-meta">Full Stack Developer · {p.minutes} min read</div>
          </div>
        </div>
      </header>
      {p.cover && <Gallery preview={preview} items={[{ src: p.cover, alt: p.alt }]} />}
      <div className="j-body">
        {headings.length >= 3 && (
          <>
            <nav className="j-toc" aria-label="Contents">
              Contents{links}
            </nav>
            <details className="j-mobile-toc">
              <summary>Contents</summary>
              {links}
            </details>
          </>
        )}
        <div className="j-prose" id="story-body">
          {content}
        </div>
        {projects.map((project) => (
          <Link key={project.id} className="j-project" href={`/work/${project.slug}`}>
            <span className="journal-meta">Related project</span>
            <h3 className="work-entry-title">{project.title} →</h3>
          </Link>
        ))}
        {!preview && <Actions id={p.id} title={p.title} url={origin + '/blog/' + p.slug} />}
      </div>
      {!!related.length && (
        <section>
          <h2 className="sec-head-title">
            Related <em>stories.</em>
          </h2>
          <JournalRows posts={related} />
        </section>
      )}
      {!preview && (
        <nav className="j-line" aria-label="Other writings">
          {posts[idx + 1] && (
            <Link href={`/blog/${posts[idx + 1].slug}`}>← Previous · {posts[idx + 1].title}</Link>
          )}
          {posts[idx - 1] && (
            <Link href={`/blog/${posts[idx - 1].slug}`}>Next · {posts[idx - 1].title} →</Link>
          )}
        </nav>
      )}
    </article>
  )
}

'use client'
import { useEffect, useRef, useState } from 'react'
import type { JSONContent } from '@tiptap/react'
import type { AdminProject } from '@/lib/projects'
import { slugify, counts, type Fields, type Library } from '@/lib/journal'
import { revision, type Write } from './JournalAdmin'
import Composer from './JournalComposer'

type Props = {
  post: Fields
  initialKey?: string
  db: Library
  projects: AdminProject[]
  write: Write
  close: () => void
  message: string
}
const localTime = (iso: string) =>
  iso
    ? new Date(Date.parse(iso) - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    : ''
export default function JournalEditor({ post, initialKey, db, projects, write, close, message }: Props) {
  const [p, set] = useState(post)
  const [content, body] = useState<JSONContent>()
  const [tags, tag] = useState(post.tags.join(', '))
  const [full, expand] = useState(false),
    [busy, lock] = useState(false)
  const [preview, show] = useState(''),
    [mobile, narrow] = useState(false)
  const [generation, reset] = useState(0)
  const [dirty, mark] = useState(false),
    [manual, custom] = useState(!!initialKey)
  const edits = useRef(0)
  const lastAttempt = useRef(-1)
  const entry = db.entries.find((e) => e.draft.id === post.id)
  function changed() {
    edits.current++
    mark(true)
    show('')
  }
  function patch(fields: Partial<Fields>) {
    changed()
    set((v) => ({ ...v, ...fields }))
  }
  useEffect(() => {
    if (initialKey)
      revision(initialKey)
        .then(body)
        .catch(() => alert('Unable to open this revision. Reload and try again.'))
    else body({ type: 'doc', content: [{ type: 'paragraph' }] })
  }, [initialKey])
  async function save(action = 'save', mode = '') {
    if (!content || busy) return
    const at = edits.current
    lastAttempt.current = at
    lock(true)
    try {
      const result = await write({
        action,
        content,
        post: {
          ...p,
          slug: p.slug || 'draft-' + p.id,
          tags: tags
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        },
      })
      if (action !== 'save') custom(true)
      if (edits.current === at) {
        mark(false)
        if (action === 'publish') set(result.db.entries.find((e) => e.draft.id === p.id)!.draft)
        if (mode) {
          show(result.key)
          narrow(mode === 'mobile')
        }
      }
    } catch {
      /* dashboard reports failed writes */
    } finally {
      lock(false)
    }
  }
  useEffect(() => {
    const timer = dirty && !busy && edits.current !== lastAttempt.current ? setTimeout(() => save(), 2500) : undefined
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void save()
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', key)
    }
  }, [p, content, tags, dirty, busy])
  async function upload(file: File) {
    return (await write(file)).key
  }
  function field(
    k: 'title' | 'slug' | 'subtitle' | 'excerpt' | 'alt' | 'seoTitle' | 'seoDescription',
    label: string,
  ) {
    const props = {
      value: p[k],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const value = e.target.value
        if (k === 'slug') custom(!!value)
        patch({ [k]: value, ...(k === 'title' && !manual ? { slug: slugify(value) } : {}) })
      },
    }
    return (
      <label>
        {label}
        {k === 'excerpt' || k === 'seoDescription' ? <textarea {...props} /> : <input {...props} />}
      </label>
    )
  }
  function image(k: 'cover' | 'ogImage', label: string) {
    return (
      <div>
        <label>
          {label}
          <input
            type="file"
            accept="image/jpeg,image/webp,image/png,image/avif"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (f)
                try {
                  patch({ [k]: await upload(f) })
                } catch {}
            }}
          />
        </label>
        {p[k] && <button onClick={() => patch({ [k]: '' })}>Remove {label}</button>}
        <div className="ja-media">
          {db.media.map((src) => (
            <button key={src} onClick={() => patch({ [k]: src })} aria-pressed={src === p[k]}>
              <img alt={'Use as ' + label} src={src} loading="lazy" />
            </button>
          ))}
        </div>
      </div>
    )
  }
  function choices(k: 'projects' | 'categories', items: { id: string; title: string }[]) {
    return (
      <fieldset>
        <legend>{k}</legend>
        <div className="ja-row">
          {items.map(({ id, title }) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={p[k].includes(id)}
                onChange={(e) =>
                  patch({ [k]: e.target.checked ? [...p[k], id] : p[k].filter((v) => v !== id) })
                }
              />{' '}
              {title}
            </label>
          ))}
        </div>
      </fieldset>
    )
  }
  const count = content && counts(content)
  return (
    <div
      className={'admin-form ja-editor' + (full ? ' ja-full' : '')}
      data-journal-dirty={dirty || busy}
    >
      <div className="ja-row ja-save">
        <button
          disabled={busy}
          onClick={() => {
            if (!dirty || confirm('Discard unsaved changes?')) close()
          }}
        >
          ← Articles
        </button>
        <button onClick={() => expand(!full)}>{full ? 'Exit fullscreen' : 'Fullscreen'}</button>
        <button disabled={!content || busy} onClick={() => save()}>
          Save draft
        </button>
        {['Desktop', 'Mobile'].map((m) => (
          <button key={m} disabled={!content || busy} onClick={() => save('save', m.toLowerCase())}>
            {m} preview
          </button>
        ))}
        <span role="status">
          {dirty ? 'Unsaved · ' : ''}
          {message} {count && ' · ' + count.words + ' words · ' + count.minutes + ' min'}
        </span>
      </div>
      {preview && (
        <>
          <button onClick={() => show('')}>Close preview</button>
          <iframe
            className="ja-preview"
            style={{ width: mobile ? 390 : '100%' }}
            title="Private article preview"
            src={'/dashboard-nanda7/preview/' + preview}
          />
        </>
      )}
      {field('title', 'Article title')}
      <div className="ja-fields">
        {field('slug', 'Slug')}
        {field('subtitle', 'Subtitle')}
      </div>
      {field('excerpt', 'Short description')}
      <p>Type / at the beginning of a block for commands. Drop or paste images into the article.</p>
      {content && (
        <Composer
          key={generation}
          initial={content}
          change={(v) => {
            body(v)
            changed()
          }}
          upload={upload}
          media={db.media}
        />
      )}
      <div className="ja-fields">
        <div>
          {image('cover', 'Cover image')}
          {field('alt', 'Cover alternative text')}
        </div>
        <div>
          {image('ogImage', 'Social image')}
          {field('seoTitle', 'SEO title')}
          {field('seoDescription', 'SEO description')}
        </div>
      </div>
      {choices(
        'categories',
        db.categories.map((id) => ({ id, title: id })),
      )}
      <label>
        Tags separated by commas
        <input
          value={tags}
          onChange={(e) => {
            changed()
            tag(e.target.value)
          }}
        />
      </label>
      {choices('projects', projects)}
      <label>
        <input
          type="checkbox"
          checked={p.featured}
          onChange={(e) => patch({ featured: e.target.checked })}
        />{' '}
        Featured article
      </label>
      <label>
        Publication date (local time, blank for now)
        <input
          type="datetime-local"
          value={localTime(p.publishedAt)}
          onChange={(e) =>
            patch({ publishedAt: e.target.value ? new Date(e.target.value).toISOString() : '' })
          }
        />
      </label>
      <div className="ja-row">
        <span>
          {entry?.archived
            ? 'Archived'
            : entry?.scheduled && Date.parse(entry.scheduled.publishedAt) > Date.now()
              ? 'Scheduled ' + new Date(entry.scheduled.publishedAt).toLocaleString()
              : entry?.live || entry?.scheduled
                ? 'Published'
                : 'Draft'}
        </span>
        <button disabled={!content || busy} onClick={() => save('publish')}>
          Publish article
        </button>
        <button disabled={!content || busy || !p.publishedAt} onClick={() => save('schedule')}>
          Schedule
        </button>
      </div>
      {!!entry?.history.length && (
        <details>
          <summary>Restore a previous version as draft</summary>
          {entry.history.map((s) => (
            <button
              key={s.key}
              onClick={async () => {
                if (!confirm('Replace the working draft?')) return
                try {
                  const v = await revision(s.key)
                  body(v)
                  reset((n) => n + 1)
                  set(s)
                  tag(s.tags.join(', '))
                  changed()
                } catch {
                  alert('Revision unavailable')
                }
              }}
            >
              {new Date(s.updated).toLocaleString()} · {s.title}
            </button>
          ))}
        </details>
      )}
    </div>
  )
}

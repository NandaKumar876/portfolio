'use client'
import { useEffect, useRef, useState } from 'react'
import type { AdminProject } from '@/lib/projects'
import {
  blank,
  visible,
  matches,
  type Fields,
  type Library,
  type Metrics,
  type Photo,
  type Entry,
} from '@/lib/journal'
import JournalEditor from './JournalEditor'
import './journal-admin.css'

const endpoint = '/api/admin/journal'
export type Write = (payload: object) => Promise<{ db: Library; key: string }>
export async function revision(key: string) {
  const r = await fetch(endpoint + '?key=' + key)
  if (!r.ok) throw Error('Revision unavailable')
  return r.json()
}
function newPhoto(): Photo {
  return {
    id: crypto.randomUUID(),
    title: '',
    src: '',
    alt: '',
    caption: '',
    date: '',
    location: '',
    story: '',
    article: '',
    published: false,
  }
}
function Moments({ db, write }: { db: Library; write: Write }) {
  const [photo, set] = useState(newPhoto)
  const [dirty, mark] = useState(false)
  function change(v: Partial<Photo>) {
    mark(true)
    set({ ...photo, ...v })
  }
  return (
    <div className="admin-form" data-journal-dirty={dirty}>
      <h2 className="admin-card-title">Moments</h2>
      <label>
        Upload photograph
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/avif"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (file)
              try {
                change({ src: (await write(file)).key })
              } catch {}
          }}
        />
      </label>
      <div className="ja-media">
        {db.media.map((src) => (
          <button key={src} aria-pressed={src === photo.src} onClick={() => change({ src })}>
            <img src={src} alt="Select photograph" loading="lazy" />
          </button>
        ))}
      </div>
      {(['title', 'alt', 'caption', 'location', 'date', 'story'] as const).map((k) => (
        <label key={k}>
          {k === 'alt' ? 'Alternative text' : k}
          {k === 'story' ? (
            <textarea value={photo.story} onChange={(e) => change({ story: e.target.value })} />
          ) : (
            <input
              type={k === 'date' ? 'date' : 'text'}
              value={photo[k]}
              onChange={(e) => change({ [k]: e.target.value })}
            />
          )}
        </label>
      ))}
      <label>
        Related article
        <select value={photo.article} onChange={(e) => change({ article: e.target.value })}>
          <option value="">None</option>
          {db.entries.map(({ draft: p }) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={photo.published}
          onChange={(e) => change({ published: e.target.checked })}
        />{' '}
        Published
      </label>
      <div className="ja-row">
        <button
          disabled={!photo.alt || !photo.src || !photo.date}
          onClick={async () => {
            try {
              await write({ action: 'photo', photo })
              set(newPhoto())
              mark(false)
            } catch {}
          }}
        >
          Save photograph
        </button>
        <button
          onClick={() => {
            set(newPhoto())
            mark(false)
          }}
        >
          Clear
        </button>
      </div>
      {db.photos.map((p) => (
        <div className="ja-row" key={p.id}>
          <button
            onClick={() => {
              if (!dirty || confirm('Discard unsaved changes?')) {
                set(p)
                mark(false)
              }
            }}
          >
            Edit · {p.title || p.alt} · {p.published ? 'Published' : 'Private'}
          </button>
          <button
            onClick={async () => {
              if (confirm('Remove this Moment?'))
                try {
                  await write({ action: 'removePhoto', id: p.id })
                  if (photo.id === p.id) {
                    set(newPhoto())
                    mark(false)
                  }
                } catch {}
            }}
          >
            Remove
          </button>
        </div>
      ))}
    </div>
  )
}
function Report({ db, metrics }: { db: Library; metrics: Metrics }) {
  const sorted = [...db.entries].sort(
    (a, b) => (metrics[b.draft.id]?.views || 0) - (metrics[a.draft.id]?.views || 0),
  )
  const days = new Map<string, number>(),
    categories = new Map<string, number>()
  for (const { draft, live } of sorted) {
    const row = metrics[draft.id] || {}
    for (const c of (live || draft).categories)
      categories.set(c, (categories.get(c) || 0) + (row.views || 0))
    for (const [day, n] of Object.entries(row))
      if (day.startsWith('20')) days.set(day, (days.get(day) || 0) + n)
  }
  if (!days.size) return <p>No reading data available.</p>
  return (
    <div className="admin-form">
      <h2>Most viewed</h2>
      {sorted.map(({ draft: p }) => {
        const m = metrics[p.id] || {}
        return (
          <p key={p.id}>
            {p.title} · {m.views || 0} views · ≈{m.unique || 0} readers · {m.finished || 0} reached the
            end
          </p>
        )
      })}
      <h3>Popular categories</h3>
      {[...categories]
        .sort((a, b) => b[1] - a[1])
        .map(([c, n]) => (
          <p key={c}>
            {c} · {n}
          </p>
        ))}
      <h3>Views by day (UTC)</h3>
      {[...days]
        .sort()
        .reverse()
        .map(([d, n]) => (
          <p key={d}>
            {d} · {n}
          </p>
        ))}
    </div>
  )
}
export default function JournalAdmin({ projects }: { projects: AdminProject[] }) {
  const [db, set] = useState<Library>()
  const [metrics, stats] = useState<Metrics>({})
  const [tab, show] = useState('Articles')
  const [current, edit] = useState<{ post: Fields; key?: string }>()
  const [message, say] = useState('Opening Journal…')
  const [query, search] = useState(''),
    [filter, select] = useState('All'),
    [sort, order] = useState('Recently edited')
  const version = useRef(-1)
  const queue = useRef(Promise.resolve())
  useEffect(() => {
    const controller = new AbortController()
    fetch(endpoint, { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw Error(data.error)
        version.current = data.db.version
        set(data.db)
        stats(data.metrics)
        say('')
      })
      .catch((e) => {
        if (!controller.signal.aborted) say(e.message)
      })
    function guard(e: BeforeUnloadEvent) {
      if (document.querySelector('[data-journal-dirty="true"]')) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    function guardLink(event: MouseEvent) {
      const link = event.target instanceof Element && event.target.closest('a')
      if (link && link.target !== '_blank' && !event.ctrlKey && !event.metaKey &&
          document.querySelector('[data-journal-dirty="true"]') && !confirm('Discard unsaved changes?')) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    document.addEventListener('click', guardLink, true)
    window.addEventListener('beforeunload', guard)
    return () => {
      controller.abort()
      document.removeEventListener('click', guardLink, true)
      window.removeEventListener('beforeunload', guard)
    }
  }, [])
  const write: Write = (payload) => {
    const task = queue.current.then(async () => {
      const file = payload instanceof File
      say(file ? 'Uploading…' : 'Saving…')
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'if-match': String(version.current),
          'content-type': file ? payload.type : 'application/json',
        },
        body: file ? payload : JSON.stringify(payload),
      })
      const data = await r.json().catch(() => {
        throw Error(r.status === 413 ? 'Maximum upload is 4 MB' : 'Save failed. Check your session.')
      })
      if (!r.ok) throw Error(data.error || 'Save failed')
      version.current = data.db.version
      set(data.db)
      say('Saved')
      return data
    })
    queue.current = task.then(
      () => {},
      (e) => say(e.message),
    )
    return task
  }
  if (!db) return <p role="status">{message}</p>
  const live = visible(db)
  function status(e: Entry) {
    return e.archived
      ? 'Archived'
      : e.scheduled && Date.parse(e.scheduled.publishedAt) > Date.now()
        ? 'Scheduled'
        : live.some((p) => p.id === e.draft.id)
          ? 'Published'
          : 'Draft'
  }
  const list = db.entries
    .filter((e) => (filter === 'All' || status(e) === filter) && matches(e.draft, query))
    .sort((a, b) =>
      sort === 'Title'
        ? a.draft.title.localeCompare(b.draft.title)
        : sort === 'Views'
          ? (metrics[b.draft.id]?.views || 0) - (metrics[a.draft.id]?.views || 0)
          : b.draft.updated.localeCompare(a.draft.updated),
    )
  const run = (payload: object) => void write(payload).catch(() => {})
  const sections = ['Articles', 'Categories', 'Moments', 'Media', 'Analytics']
  return (
    <section className="admin-card ja">
      {current ? (
        <JournalEditor
          post={current.post}
          initialKey={current.key}
          db={db}
          write={write}
          projects={projects}
          close={() => edit(undefined)}
          message={message}
        />
      ) : (
        <>
          <div className="ja-row">
            {sections.map((t) => (
              <button
                aria-pressed={tab === t}
                key={t}
                onClick={() => {
                  if (
                    !document.querySelector('[data-journal-dirty="true"]') ||
                    confirm('Discard unsaved changes?')
                  )
                    show(t)
                }}
              >
                {t}
              </button>
            ))}
          </div>
          <p role="status">{message}</p>
          {tab === 'Articles' && (
            <>
              <p>
                {db.entries.length} articles · {live.length} published ·{' '}
                {db.entries.filter((e) => status(e) === 'Draft').length} drafts ·{' '}
                {db.entries.filter((e) => status(e) === 'Scheduled').length} scheduled ·{' '}
                {Object.values(metrics).reduce((n, m) => n + (m.views || 0), 0)} views ·{' '}
                {db.photos.length} photographs
              </p>
              <div className="ja-row">
                <button onClick={() => edit({ post: blank() })}>New article</button>
                {process.env.NODE_ENV === 'development' && (
                  <>
                    <button
                      onClick={async () => {
                        if (!confirm('Add six private drafts to the configured development Redis?'))
                          return
                        const { samples } = await import('@/data/journal-samples')
                        try {
                          for (const item of samples(db.categories))
                            if (!db.entries.some((e) => e.draft.slug === item.post.slug))
                              await write({ action: 'save', ...item })
                        } catch {}
                      }}
                    >
                      Add sample drafts
                    </button>
                    <a href="/blog?preview=1" target="_blank" rel="noreferrer">
                      Preview collection ↗
                    </a>
                  </>
                )}
              </div>
              <div className="ja-row">
                <input
                  type="search"
                  placeholder="Find articles"
                  aria-label="Find articles"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <select aria-label="Status" value={filter} onChange={(e) => select(e.target.value)}>
                  {['All', 'Published', 'Draft', 'Scheduled', 'Archived'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <select aria-label="Sort" value={sort} onChange={(e) => order(e.target.value)}>
                  {['Recently edited', 'Title', 'Views'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              {list.map((e) => {
                const p = e.draft
                return (
                  <div className="ja-entry" key={p.id}>
                    <h3>{p.title || 'Untitled'}</h3>
                    <p>
                      {status(e)} · {new Date(p.updated).toLocaleString()} · {metrics[p.id]?.views || 0}{' '}
                      views
                    </p>
                    <div className="ja-row">
                      <button onClick={() => edit({ post: p, key: p.key })}>Edit</button>
                      <button
                        onClick={async () => {
                          try {
                            await write({
                              action: 'save',
                              post: {
                                ...p,
                                id: crypto.randomUUID(),
                                title: (p.title + ' copy').slice(0, 200),
                                slug: p.slug.slice(0, 100) + '-copy-' + crypto.randomUUID().slice(0, 6),
                                publishedAt: '',
                                featured: false,
                              },
                              content: await revision(p.key),
                            })
                          } catch (err) {
                            say(String(err))
                          }
                        }}
                      >
                        Duplicate
                      </button>
                      {status(e) === 'Scheduled' && (
                        <button onClick={() => run({ action: 'cancel', id: p.id })}>
                          Cancel schedule
                        </button>
                      )}
                      {(e.live || e.scheduled || e.archived) && (
                        <button onClick={() => run({ action: 'unpublish', id: p.id })}>
                          {e.archived ? 'Restore draft' : 'Unpublish'}
                        </button>
                      )}
                      {!e.archived && (
                        <button
                          onClick={() => {
                            if (confirm('Archive and remove from publication?'))
                              run({ action: 'archive', id: p.id })
                          }}
                        >
                          Archive
                        </button>
                      )}
                      <button
                        onClick={() => {
                          if (confirm('Delete this article and its revisions permanently?'))
                            run({ action: 'delete', id: p.id })
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )
              })}
            </>
          )}
          {tab === 'Categories' && (
            <form
              className="admin-form"
              onSubmit={(e) => {
                e.preventDefault()
                run({
                  action: 'categories',
                  names: String(new FormData(e.currentTarget).get('names'))
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }}
            >
              <label>
                Categories, one per line
                <textarea rows={9} name="names" defaultValue={db.categories.join('\n')} />
              </label>
              <button>Save categories</button>
            </form>
          )}
          {tab === 'Moments' && <Moments write={write} db={db} />}
          {tab === 'Media' && (
            <div className="ja-media">
              {db.media.length === 0 && 'No uploads yet.'}
              {db.media.map((src) => (
                <button
                  key={src}
                  onClick={() => {
                    if (confirm('Permanently remove this unused image?'))
                      run({ action: 'removeMedia', src })
                  }}
                >
                  <img src={src} alt="Uploaded media" loading="lazy" />
                  Remove
                </button>
              ))}
            </div>
          )}
          {tab === 'Analytics' && <Report db={db} metrics={metrics} />}
        </>
      )}
    </section>
  )
}

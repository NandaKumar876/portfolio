import { z } from 'zod'
import type { JSONContent } from '@tiptap/react'
import {
  counts,
  fields,
  documentSchema,
  photoSchema,
  snapshots,
  slugify,
  type Library,
  type Story,
} from './journal'

export const mutation = z.discriminatedUnion('action', [
  z.object({ action: z.enum(['save', 'publish', 'schedule']), post: fields, content: documentSchema }),
  z.object({
    action: z.enum(['archive', 'delete', 'unpublish', 'removePhoto', 'cancel']),
    id: z.string().uuid(),
  }),
  z.object({ action: z.literal('categories'), names: z.array(z.string().trim().min(1).max(80)).max(50) }),
  z.object({ action: z.literal('photo'), photo: photoSchema }),
  z.object({ action: z.literal('removeMedia'), src: z.string().max(100) }),
])
function embeddedImages(node: JSONContent): string[] {
  if (node.type === 'image') return [node.attrs!.src]
  return node.content?.flatMap(embeddedImages) ?? []
}
export class Invalid extends Error {}
function check(value: unknown, message: string): asserts value {
  if (!value) throw new Invalid(message)
}
export function update(db: Library, m: z.infer<typeof mutation>, now = new Date().toISOString()) {
  for (const e of db.entries) {
    if (e.scheduled && e.scheduled.publishedAt <= now) {
      e.live = e.scheduled
      delete e.scheduled
    }
  }
  if ('post' in m) {
    const { post: p, content } = m
    const entry = db.entries.find((e) => e.draft.id === p.id)
    check(
      !db.entries.some(
        (e) => e !== entry && [e.draft, e.live, e.scheduled].some((v) => v?.slug === p.slug),
      ),
      'Slug already taken',
    )
    check(
      p.categories.every((c) => db.categories.includes(c)),
      'Select an existing category',
    )
    const embedded = embeddedImages(content)
    const images = [...new Set([p.cover, p.ogImage, ...embedded].filter(Boolean))]
    if (p.publishedAt) p.publishedAt = new Date(p.publishedAt).toISOString()
    check(
      images.every((src) => db.media.includes(src)),
      'Unknown image',
    )
    if (m.action !== 'save') {
      check(
        p.title.trim() &&
          p.excerpt.trim() &&
          p.categories.length &&
          (!p.cover || p.alt.trim()) &&
          (counts(content).words || embedded.length || content.content?.some((n) => n.type === 'video')),
        'Add a title, excerpt, category, body and cover alt text',
      )
      check(
        m.action === 'schedule' ? p.publishedAt > now : p.publishedAt <= now,
        'Check the publication date',
      )
      if (p.featured)
        for (const other of db.entries)
          if (other !== entry) {
            if (other.live && m.action === 'publish') other.live.featured = false
            if (other.scheduled) other.scheduled.featured = false
          }
    }
    const next: Story = {
      ...p,
      images,
      minutes: counts(content).minutes,
      key: crypto.randomUUID(),
      updated: now,
      publishedAt: p.publishedAt || (m.action === 'publish' ? entry?.live?.publishedAt || now : ''),
    }
    const target = entry ?? {
      draft: next,
      created: now,
      archived: false,
      history: [],
      live: undefined,
      scheduled: undefined,
    }
    if (!entry) db.entries.unshift(target)
    else if (
      m.action !== 'save' ||
      Date.parse(now) - Date.parse(entry.history[0]?.updated || entry.created) > 60000 ||
      !entry.history.length
    )
      entry.history = [entry.draft, ...entry.history].slice(0, 8)
    target.draft = next
    if (m.action !== 'save') target.archived = false
    if (m.action === 'publish') {
      target.live = next
      delete target.scheduled
    }
    if (m.action === 'schedule') target.scheduled = next
    return { key: next.key, content }
  }
  if (m.action === 'categories') {
    const slugs = m.names.map(slugify)
    check(
      !slugs.includes('') && !slugs.includes('all') && new Set(slugs).size === slugs.length,
      'Use unique category names with distinct URL slugs',
    )
    check(
      db.entries.every((e) =>
        [e.live, e.scheduled, e.draft].every(
          (s) => !s || s.categories.every((c) => m.names.includes(c)),
        ),
      ),
      'Reassign articles before removing a category',
    )
    db.categories = m.names
  } else if (m.action === 'photo') {
    check(
      db.media.includes(m.photo.src) &&
        (!m.photo.article || db.entries.some((e) => e.draft.id === m.photo.article)),
      'Select a valid image and article',
    )
    db.photos = [m.photo, ...db.photos.filter((p) => p.id !== m.photo.id)]
  } else if (m.action === 'removePhoto') db.photos = db.photos.filter((p) => p.id !== m.id)
  else if (m.action === 'removeMedia') {
    check(
      db.media.includes(m.src) &&
        !db.entries.some((e) => snapshots(e).some((s) => s.images.includes(m.src))) &&
        !db.photos.some((p) => p.src === m.src),
      'Media still referenced by an article, revision or photograph',
    )
    db.media = db.media.filter((s) => s !== m.src)
  } else if ('id' in m) {
    const e = db.entries.find((e) => e.draft.id === m.id)
    check(e, 'Unknown article')
    if (m.action === 'delete') {
      db.entries = db.entries.filter((v) => v !== e)
      for (const p of db.photos) if (p.article === m.id) p.article = ''
    } else {
      delete e.scheduled
      if (m.action !== 'cancel') {
        delete e.live
        e.archived = m.action === 'archive'
      }
    }
  }
}

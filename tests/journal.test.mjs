import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === './journal' ? './journal.ts' : specifier, context)
  },
})
const { update, mutation } = await import('../lib/journal-write.ts')
const { emptyLibrary, blank, visible, counts, documentSchema } = await import('../lib/journal.ts')
const article = () => ({
  ...blank(),
  title: 'Testing',
  slug: 'testing',
  excerpt: 'Example',
  categories: ['Engineering'],
})
const content = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A short note' }] }],
}
const now = '2026-01-01T12:00:00.000Z'
const future = '2026-01-02T12:00:00.000Z'
test('draft saves never alter a released or scheduled snapshot', () => {
  const db = emptyLibrary(),
    post = article()
  function submit(action, title, publishedAt = '') {
    update(db, mutation.parse({ action, post: { ...post, title, publishedAt }, content }), now)
  }
  submit('save', 'Private')
  assert.deepEqual(visible(db), [])
  submit('publish', 'Released')
  submit('schedule', 'Tomorrow', future)
  submit('save', 'Unfinished')
  assert.equal(visible(db, Date.parse(now))[0].title, 'Released')
  assert.equal(visible(db, Date.parse(future))[0].title, 'Tomorrow')
  assert.equal(db.entries[0].draft.title, 'Unfinished')
  update(db, { action: 'unpublish', id: post.id }, future)
  assert.equal(visible(db).length, 0)
})
test('reserved routes, duplicate slugs and unknown categories are rejected', () => {
  const db = emptyLibrary(),
    post = article()
  const save = { action: 'save', post, content }
  update(db, save)
  assert.throws(() => update(db, { ...save, post: article() }))
  assert.throws(() => mutation.parse({ ...save, post: { ...post, slug: 'moments' } }))
  assert.throws(() => update(db, { action: 'categories', names: ['Personal'] }))
  assert.throws(() => update(db, { ...save, post: { ...post, categories: ['Missing'] } }))
})
test('untrusted markup, scripts, external images and unsafe embeds are rejected', () => {
  for (const n of [
    { type: 'script' },
    { type: 'image', attrs: { src: 'http://external', alt: 'x' } },
    { type: 'video', attrs: { src: 'https://example.com' } },
    { type: 'text', text: 'bad', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] },
  ]) {
    assert.equal(documentSchema.safeParse({ type: 'doc', content: [n] }).success, false)
  }
  assert.deepEqual(counts(content), { words: 3, minutes: 1 })
})
test('media retained by an older revision cannot be deleted', () => {
  const db = emptyLibrary(),
    post = article(),
    src = '/api/journal/media/' + crypto.randomUUID()
  db.media.push(src)
  update(db, { action: 'save', content, post: { ...post, cover: src } })
  update(db, { action: 'save', content, post })
  assert.throws(() => update(db, { action: 'removeMedia', src }))
  update(db, { action: 'delete', id: post.id })
  update(db, { action: 'removeMedia', src })
  assert.equal(db.media.length, 0)
})
test('table cells allow unset alignment and prose does not grant image access', () => {
  const db = emptyLibrary()
  const src = '/api/journal/media/' + crypto.randomUUID()
  db.media.push(src)
  const paragraph = { type: 'paragraph', content: [{ type: 'text', text: src }] }
  const cell = { type: 'tableCell', attrs: { align: null }, content: [paragraph] }
  const table = { type: 'table', content: [{ type: 'tableRow', content: [cell] }] }
  const input = { action: 'publish', post: article(), content: { type: 'doc', content: [table] } }
  update(db, mutation.parse(input), now)
  assert.deepEqual(visible(db, Date.parse(now))[0].images, [])
})

import { cache } from 'react'
import { getRedisClient } from './redis'
import { emptyLibrary, visible, matches, plain, snapshots, type Library, type Releases, type Story } from './journal'
import type { JSONContent } from '@tiptap/react'

export const prefix = 'portfolio:{journal-v1}:'
export async function database() {
  const r = await getRedisClient()
  if (!r) throw Error('Journal unavailable')
  return r
}
export async function read() {
  const raw = await (await database()).get(prefix + 'index')
  const db: Library = raw ? JSON.parse(raw) : emptyLibrary()
  return { db, raw }
}
export const published = cache(async () => {
  const raw = await (await database()).get(prefix + 'releases')
  const db: Releases = raw ? JSON.parse(raw) : (await read()).db
  return {
    posts: visible(db),
    photos: db.photos.filter((p) => p.published).sort((a, b) => b.date.localeCompare(a.date)),
    categories: db.categories,
  }
})
export async function optionalPosts() {
  return (await published().catch(() => null))?.posts ?? []
}
export async function body(key: string): Promise<JSONContent> {
  const raw = await (await database()).get(prefix + key)
  if (!raw) throw Error('Revision unavailable')
  return JSON.parse(raw)
}
export async function search(posts: Story[], q: string) {
  if (!q) return posts
  const r = await database()
  const result: Story[] = []
  for (let i = 0; i < posts.length; i += 20) {
    const batch = posts.slice(i, i + 20)
    const missing = batch.filter((s) => !matches(s, q))
    const docs = missing.length ? await r.mget(...missing.map((s) => prefix + s.key)) : []
    for (const s of batch) {
      const raw = docs[missing.indexOf(s)]
      if (matches(s, q) || (raw && plain(JSON.parse(raw)).toLowerCase().includes(q.toLowerCase())))
        result.push(s)
    }
  }
  return result
}
const resources = (db: Library) =>
  new Set([...db.media, ...db.entries.flatMap((e) => snapshots(e).map((s) => s.key))])
// Compare the original serialized index inside Redis. No WATCH state leaks across pooled requests.
export async function commit(db: Library, raw: string | null, key = '', value: Buffer | string = '') {
  const retained = resources(db)
  const obsolete = raw ? [...resources(JSON.parse(raw))].filter((k) => !retained.has(k)) : []
  db.version++
  const index = JSON.stringify(db)
  // Keep drafts, archived items, private photographs and revision history off the public read path.
  const releases: Releases = {
    categories: db.categories,
    photos: db.photos.filter((p) => p.published),
    entries: db.entries
      .filter((e) => !e.archived && (e.live || e.scheduled))
      .map(({ live, scheduled, archived }) => ({ live, scheduled, archived })),
  }
  if (Buffer.byteLength(index) > 4_000_000) throw Error('Journal index capacity reached')
  return await (
    await database()
  ).eval(
    `
if (redis.call('get',KEYS[1]) or '') ~= ARGV[1] then return 0 end
if ARGV[3] ~= '' then
  redis.call('mset',KEYS[1],ARGV[2],KEYS[2],ARGV[3],KEYS[3],ARGV[4])
else
  redis.call('mset',KEYS[1],ARGV[2],KEYS[3],ARGV[4])
end
for i=4,#KEYS do redis.call('del',KEYS[i]) end
return 1`,
    3 + obsolete.length,
    prefix + 'index',
    prefix + key,
    prefix + 'releases',
    ...obsolete.map((k) => prefix + k),
    raw || '',
    index,
    value,
    JSON.stringify(releases),
  )
}

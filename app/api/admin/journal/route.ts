import { NextRequest } from 'next/server'
import sharp from 'sharp'
import { isAdminRequest } from '@/lib/admin-auth'
import { body, read, database, prefix, commit } from '@/lib/journal-store'
import { snapshots } from '@/lib/journal'
import { mutation, update, Invalid } from '@/lib/journal-write'

const result = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' },
  })
const fail = (error: string, status = 400) => result({ error }, status)
export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return fail('Unauthorized', 401)
  try {
    const { db } = await read()
    const key = req.nextUrl.searchParams.get('key')
    if (key)
      return db.entries.some((e) => snapshots(e).some((s) => s.key === key))
        ? result(await body(key))
        : fail('Missing revision', 404)
    const metrics = await Promise.all(
      db.entries.map(async (e) => {
        const id = e.draft.id
        const row = await (await database()).hgetall(prefix + 'stats:' + id)
        return [id, Object.fromEntries(Object.entries(row).map(([k, v]) => [k, Number(v)]))]
      }),
    ).catch(() => [])
    return result({ db, metrics: Object.fromEntries(metrics) })
  } catch {
    return fail('Journal storage unavailable. Check Redis.', 503)
  }
}
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return fail('Unauthorized', 401)
  if (req.headers.get('origin') !== req.nextUrl.origin) return fail('Invalid origin', 403)
  try {
    const { db, raw } = await read()
    const conflict = () => fail('Library changed. Copy unsaved work and reload before editing.', 409)
    if (req.headers.get('if-match') !== String(db.version)) return conflict()
    const mime = req.headers.get('content-type')?.split(';')[0]
    const length = Number(req.headers.get('content-length'))
    if (!length || length > 4000000) return fail('Maximum upload is 4 MB', 413)
    let key = '',
      value: Buffer | string = ''
    if (mime === 'application/json') {
      if (length > 350000) return fail('Article exceeds 350 KB', 413)
      const parsed = mutation.safeParse(await req.json().catch(() => null))
      if (!parsed.success)
        return fail(parsed.error.issues[0].path.join('.') + ' ' + parsed.error.issues[0].message)
      const saved = update(db, parsed.data)
      if (saved) {
        key = saved.key
        value = JSON.stringify(saved.content)
      }
    } else {
      if (!['image/png', 'image/webp', 'image/jpeg', 'image/avif'].includes(mime || ''))
        return fail('Choose JPEG, PNG, AVIF or WebP')
      try {
        const image = sharp(Buffer.from(await req.arrayBuffer()), {
          limitInputPixels: 32000000,
          failOn: 'warning',
        })
        const info = await image.metadata()
        if (
          !['png', 'webp', 'jpeg', 'heif'].includes(info.format || '') ||
          (info.pages && info.pages > 1)
        )
          return fail('Unsupported image')
        value = await image
          .rotate()
          .resize(2200, 2200, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 85 })
          .toBuffer()
      } catch {
        return fail('Invalid or oversized image')
      }
      key = '/api/journal/media/' + crypto.randomUUID()
      db.media.unshift(key)
    }
    if (!(await commit(db, raw, key, value))) return conflict()
    return result({ db, key })
  } catch (e) {
    return e instanceof Invalid ? fail(e.message) : fail('Unable to save to Redis', 503)
  }
}

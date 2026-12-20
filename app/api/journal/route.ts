import { NextRequest } from 'next/server'
import { z } from 'zod'
import { database, prefix, published, search } from '@/lib/journal-store'
import { createHmac } from 'node:crypto'
export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get('q')?.trim()
  if (!query || query.length > 120) return Response.json([])
  try {
    const found = await search((await published()).posts, query)
    return Response.json(
      found.slice(0, 10).map(({ title, slug, excerpt }) => ({ title, slug, excerpt })),
    )
  } catch {
    return Response.json([], { status: 503 })
  }
}
const event = z.object({
  id: z.string().uuid(),
  visitor: z.string().uuid(),
  kind: z.enum(['view', 'finish']),
})
export async function POST(req: NextRequest) {
  const secret = process.env.ADMIN_SESSION_SECRET
  if (
    !secret ||
    req.headers.get('origin') !== req.nextUrl.origin ||
    req.headers.get('content-type') !== 'application/json' ||
    !(Number(req.headers.get('content-length')) <= 512 && Number(req.headers.get('content-length')) > 0)
  )
    return new Response(null, { status: 403 })
  const parsed = event.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return new Response(null, { status: 400 })
  try {
    const { visitor, id, kind } = parsed.data
    const r = await database()
    const hash = (s: string) => createHmac('sha256', secret).update(s).digest('hex')
    const bucket =
      prefix + 'limit:' + hash(req.headers.get('x-real-ip') || 'local') + Math.floor(Date.now() / 60000)
    const hits = await r.incr(bucket)
    if (hits === 1) await r.expire(bucket, 90)
    if (hits > 60) return new Response(null, { status: 429 })
    if (!(await published()).posts.some((p) => p.id === id)) return new Response(null, { status: 404 })
    const key = prefix + 'stats:' + id
    const user = hash(id + visitor)
    const day = new Date().toISOString().slice(0, 10)
    await r.eval(
      `
 if ARGV[1]=='view' then
 redis.call('hincrby',KEYS[1],'views',1)
 redis.call('hincrby',KEYS[1],ARGV[2],1)
 redis.call('pfadd',KEYS[2],ARGV[3])
 redis.call('hset',KEYS[1],'unique',redis.call('pfcount',KEYS[2]))
 redis.call('set',KEYS[3],'1','EX',14400)
 elseif redis.call('del',KEYS[3])==1 then redis.call('hincrby',KEYS[1],'finished',1) end
 return 1`,
      3,
      key,
      key + ':unique',
      key + ':' + user,
      kind,
      day,
      user,
    )
    return new Response(null, { status: 204 })
  } catch {
    return new Response(null, { status: 503 })
  }
}

import { NextRequest } from 'next/server'
import { isAdminRequest } from '@/lib/admin-auth'
import { read, database, prefix, published } from '@/lib/journal-store'
import { mediaPath } from '@/lib/journal'
export async function GET(req: NextRequest) {
  const path = req.nextUrl.pathname
  if (!mediaPath.safeParse(path).success) return new Response(null, { status: 404 })
  try {
    const { posts, photos } = await published()
    const live = posts.some((p) => p.images.includes(path)) || photos.some((p) => p.src === path)
    if (!live && (!(await isAdminRequest(req)) || !(await read()).db.media.includes(path)))
      return new Response(null, { status: 404 })
    const bytes = await (await database()).getBuffer(prefix + path)
    return bytes
      ? new Response(new Uint8Array(bytes), {
          headers: {
            'Content-Type': 'image/webp',
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': live ? 'public,max-age=60' : 'private,no-store',
          },
        })
      : new Response(null, { status: 404 })
  } catch {
    return new Response(null, { status: 503 })
  }
}

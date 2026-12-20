import { NextRequest } from 'next/server'
import { isAdminRequest } from '@/lib/admin-auth'
import { read, database, prefix } from '@/lib/journal-store'
import { visible, mediaPath } from '@/lib/journal'
export async function GET(req: NextRequest) {
  const path = req.nextUrl.pathname
  if (!mediaPath.safeParse(path).success) return new Response(null, { status: 404 })
  try {
    const { db } = await read()
    const live =
      visible(db).some((p) => p.images.includes(path)) ||
      db.photos.some((p) => p.published && p.src === path)
    if (!db.media.includes(path) || (!live && !(await isAdminRequest(req))))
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

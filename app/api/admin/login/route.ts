import { NextRequest, NextResponse } from 'next/server'
import { createAdminSessionToken } from '@/lib/admin-session'

const SESSION_COOKIE = 'nanda_admin_session'

export async function POST(request: NextRequest) {
  const formData = await request.formData()
  const username = String(formData.get('username') ?? '')
  const password = String(formData.get('password') ?? '')
  const expectedUser = process.env.ADMIN_USERNAME
  const expectedPassword = process.env.ADMIN_PASSWORD

  if (!expectedUser || !expectedPassword || username !== expectedUser || password !== expectedPassword) {
    return NextResponse.redirect(new URL('/dashboard-nanda7/login?error=1', request.url), 303)
  }

  const secret = process.env.ADMIN_SESSION_SECRET
  if (!secret) return new NextResponse(null, { status: 503 })
  const token = await createAdminSessionToken(secret)
  const nextPath = String(request.nextUrl.searchParams.get('next') ?? '/dashboard-nanda7')
  const safeNext = nextPath.startsWith('/dashboard-nanda7') ? nextPath : '/dashboard-nanda7'

  const response = NextResponse.redirect(new URL(safeNext, request.url), 303)
  response.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24,
  })
  return response
}

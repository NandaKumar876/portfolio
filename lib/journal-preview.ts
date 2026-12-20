import { cookies } from 'next/headers'
import { verifyAdminSessionToken } from './admin-session'
export async function canPreview() {
  const token = (await cookies()).get('nanda_admin_session')?.value
  const secret = process.env.ADMIN_SESSION_SECRET
  return !!(secret && token && (await verifyAdminSessionToken(token, secret)))
}

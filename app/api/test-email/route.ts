import { NextRequest, NextResponse } from 'next/server'
import { isAdminRequest } from '@/lib/admin-auth'
import { sendEmail, validateEmailConfig } from '@/lib/email'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json(
      { success: false, message: 'Unauthorized' },
      { status: 401 }
    )
  }

  const config = validateEmailConfig()

  if (!config.valid) {
    return NextResponse.json(
      {
        success: false,
        message: 'Email service configuration invalid or incomplete.',
      },
      { status: 400 }
    )
  }

  try {
    const timestamp = new Date().toISOString()
    const provider = escapeHtml(config.provider || 'None')
    const recipient = escapeHtml(config.emailTo || '')
    const sender = escapeHtml(config.emailFrom || '')
    const result = await sendEmail({
      subject: `[Portfolio Test] Debug Email - ${timestamp}`,
      text: `This is a test email sent from the portfolio website contact form debug endpoint to verify email delivery.\nSent at: ${timestamp}`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #3b82f6; border-radius: 8px;">
          <h3 style="color: #2563eb; margin-top: 0;">Portfolio Test Email</h3>
          <p>This is a test email sent to verify that contact form email notifications are working correctly.</p>
          <p><strong>Sent at:</strong> ${escapeHtml(new Date().toLocaleString())}</p>
          <p><strong>Configured Provider:</strong> ${provider}</p>
          <p><strong>Recipient:</strong> ${recipient}</p>
          <p><strong>Sender:</strong> ${sender}</p>
        </div>
      `,
    })

    return NextResponse.json({
      success: true,
      message: 'Test email sent successfully.',
      provider: result.provider,
    })
  } catch (err) {
    console.error('[TestEmailAPI] Test email failed:', err)
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to send test email.',
      },
      { status: 500 }
    )
  }
}

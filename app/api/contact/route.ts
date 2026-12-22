import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { saveContactSubmission } from '@/lib/contacts'
import { ContactSchema } from '@/lib/contact-types'
import { sendEmail } from '@/lib/email'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export async function POST(request: Request) {
  const timestamp = new Date().toISOString()

  const forwardedFor = request.headers.get('x-forwarded-for')
  const realIp = request.headers.get('x-real-ip')
  const ipAddress = forwardedFor?.split(',')[0].trim() || realIp || '127.0.0.1'

  try {
    const rawData = await request.json()

    const result = ContactSchema.safeParse(rawData)
    if (!result.success) {
      const errors: Record<string, string> = {}
      result.error.issues.forEach(i => {
        errors[i.path[0] as string] = i.message
      })
      return NextResponse.json({ ok: false, errors }, { status: 400 })
    }

    const data = result.data
    const submissionId = randomUUID()
    const submission = {
      ...data,
      id: submissionId,
      createdAt: timestamp,
    }

    const formattedSubject = `New Contact Form Submission from ${data.name}`
    const submittedAtFormatted = new Date().toLocaleString('en-US', {
      timeZoneName: 'short',
    })

    const safeName = escapeHtml(data.name)
    const safeEmail = escapeHtml(data.email)
    const safePhone = escapeHtml(data.phone || 'Not provided')
    const safeCompany = escapeHtml(data.company || 'Not provided')
    const safeInquiryType = escapeHtml(data.inquiryType)
    const safeTimeline = escapeHtml(data.timeline)
    const safeSubject = escapeHtml(data.subject)
    const safeMessage = escapeHtml(data.message)
    const safeIp = escapeHtml(ipAddress)

    const textBody = [
      `New Contact Form Submission from ${data.name}`,
      `==========================================`,
      `Name: ${data.name}`,
      `Email: ${data.email}`,
      `Phone: ${data.phone || 'Not provided'}`,
      `Company: ${data.company || 'Not provided'}`,
      `Inquiry Type: ${data.inquiryType}`,
      `Timeline: ${data.timeline}`,
      `Subject: ${data.subject}`,
      ``,
      `Message:`,
      `${data.message}`,
      ``,
      `------------------------------------------`,
      `Submitted at: ${submittedAtFormatted} (${timestamp})`,
      `IP Address: ${ipAddress}`,
    ].join('\n')

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #2563eb; margin-top: 0;">New Contact Form Submission</h2>
        <p>You have received a new contact inquiry from your portfolio website.</p>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <tr>
            <td style="padding: 8px 0; font-weight: bold; width: 130px;">Name:</td>
            <td style="padding: 8px 0;">${safeName}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: bold;">Email:</td>
            <td style="padding: 8px 0;"><a href="mailto:${safeEmail}">${safeEmail}</a></td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: bold;">Phone:</td>
            <td style="padding: 8px 0;">${safePhone}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: bold;">Company:</td>
            <td style="padding: 8px 0;">${safeCompany}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: bold;">Inquiry type:</td>
            <td style="padding: 8px 0;">${safeInquiryType}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: bold;">Timeline:</td>
            <td style="padding: 8px 0;">${safeTimeline}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: bold;">Subject:</td>
            <td style="padding: 8px 0;">${safeSubject}</td>
          </tr>
        </table>
        
        <div style="background-color: #f8fafc; padding: 16px; border-radius: 6px; border-left: 4px solid #2563eb; margin-bottom: 20px;">
          <h4 style="margin-top: 0; margin-bottom: 8px; color: #1e293b;">Message:</h4>
          <p style="white-space: pre-wrap; margin: 0; color: #334155;">${safeMessage}</p>
        </div>
        
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        
        <p style="font-size: 12px; color: #64748b; margin-bottom: 4px;">
          <strong>Submitted at:</strong> ${escapeHtml(submittedAtFormatted)} (${escapeHtml(timestamp)})
        </p>
        <p style="font-size: 12px; color: #64748b; margin-top: 0;">
          <strong>IP Address:</strong> ${safeIp}
        </p>
      </div>
    `

    try {
      await sendEmail({
        to: 'nandakumarr3030@gmail.com',
        replyTo: data.email,
        subject: formattedSubject,
        text: textBody,
        html: htmlBody,
      })

    } catch (emailErr) {
      console.error('[API contact] Email delivery failed:', submissionId, emailErr)
      return NextResponse.json({
        ok: false,
        errors: { _global: 'Email delivery failed. Please try again or email nandakumarr3030@gmail.com directly.' },
      }, { status: 502 })
    }

    try {
      await saveContactSubmission(submission)
    } catch (dbErr) {
      console.error('[API contact] Could not archive the emailed submission:', submissionId, dbErr)
    }
    return NextResponse.json({ ok: true, id: submissionId })
  } catch (err: any) {
    console.error('[API contact] Unexpected controller error:', err?.stack || err)
    return NextResponse.json(
      {
        ok: false,
        errors: { _global: 'An unexpected server error occurred.' },
      },
      { status: 500 }
    )
  }
}

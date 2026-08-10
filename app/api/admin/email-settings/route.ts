import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-auth";
import { sendEmail } from "@/lib/email-server";

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth.response) return auth.response;

  return NextResponse.json({
    hasResend: !!process.env.RESEND_API_KEY,
    resendFrom: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
    hasSMTP: !!(
      process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
    ),
    smtpHost: process.env.SMTP_HOST || "Not Set",
    smtpPort: process.env.SMTP_PORT || "Not Set",
    smtpUser: process.env.SMTP_USER || "Not Set",
    smtpFrom: process.env.SMTP_FROM || "Not Set",
    appUrl: process.env.NEXT_PUBLIC_APP_URL || "https://www.skccaterers.in",
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth.response) return auth.response;

  try {
    const body = await request.json().catch(() => ({}));
    const { to, subject, message } = body;

    if (!to || !to.includes("@")) {
      return NextResponse.json(
        { error: "A valid recipient email address is required" },
        { status: 400 }
      );
    }

    const testSubject = subject || "Test Email - SKC Caterers Email Manager";
    const testMessage = message || "This is a test email sent from the SKC Caterers Email Configuration Page to verify your SMTP settings.";

    const html = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; border-bottom: 2px solid #f59e0b; padding-bottom: 16px; margin-bottom: 20px;">
          <h2 style="color: #b45309; margin: 0;">SKC Caterers</h2>
          <p style="color: #6b7280; font-size: 12px; margin: 4px 0 0 0;">System Connection Test</p>
        </div>
        <p style="font-size: 15px; color: #1f2937;">Hello,</p>
        <p style="font-size: 14px; color: #4b5563; line-height: 1.6;">${testMessage}</p>
        
        <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 16px; margin: 24px 0;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td style="color: #14532d; font-weight: bold; font-size: 14px;">✓ Connection Status</td>
              <td align="right" style="color: #166534; font-weight: bold; font-size: 14px;">SUCCESSFUL</td>
            </tr>
          </table>
          <p style="margin: 8px 0 0 0; font-size: 12px; color: #15803d;">Your email configuration is working correctly and can send notifications to your system users and customers.</p>
        </div>
        
        <p style="font-size: 12px; color: #9ca3af; text-align: center; margin-top: 32px; border-top: 1px solid #f3f4f6; padding-top: 16px;">
          This is an automated test notification from your catering management system.
        </p>
      </div>
    `;

    const sent = await sendEmail({
      to,
      subject: testSubject,
      html,
    });

    if (!sent) {
      return NextResponse.json(
        { error: "Failed to send email. Check your SMTP server credentials in server logs." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, message: "Test email sent successfully!" });
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to process request", details: error.message },
      { status: 500 }
    );
  }
}

/**
 * Password reset email delivery.
 *
 * Uses the Resend HTTP API via plain `fetch` (no extra dependency).
 * Delivery is only possible when BOTH of these env vars are set:
 *   RESEND_API_KEY — API key from resend.com (the sending domain in
 *                    EMAIL_FROM must be verified in Resend)
 *   EMAIL_FROM     — e.g. "SocialScaleBooster <no-reply@yourdomain>"
 *
 * When they are not set this module returns { sent: false, reason:
 * 'not_configured' } and logs a warning. It NEVER pretends an email was
 * sent — callers must not tell the user otherwise based on hope; the
 * forgot-password endpoint deliberately uses neutral response copy for
 * exactly this reason (and to avoid account enumeration).
 */

export type SendPasswordResetEmailResult =
  | { sent: true }
  | { sent: false; reason: 'not_configured' | 'send_failed'; error?: string };

export function isPasswordResetEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export async function sendPasswordResetEmail(params: {
  to: string;
  resetUrl: string;
}): Promise<SendPasswordResetEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    console.warn(
      '[password-reset] Email transport not configured (RESEND_API_KEY / EMAIL_FROM unset) — reset email NOT sent.'
    );
    return { sent: false, reason: 'not_configured' };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: 'Reset your SocialScaleBooster password',
        text: [
          'We received a request to reset your SocialScaleBooster password.',
          '',
          'Open this link within 60 minutes to choose a new password:',
          params.resetUrl,
          '',
          'If you did not request this, you can ignore this email — your password will not change.',
        ].join('\n'),
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      console.error(`[password-reset] Resend send failed (${response.status}): ${body.slice(0, 300)}`);
      return { sent: false, reason: 'send_failed', error: `Resend responded ${response.status}` };
    }

    return { sent: true };
  } catch (error: any) {
    console.error('[password-reset] Resend send error:', error?.message ?? error);
    return { sent: false, reason: 'send_failed', error: error?.message ?? 'unknown error' };
  }
}

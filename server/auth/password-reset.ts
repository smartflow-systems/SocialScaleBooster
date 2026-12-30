import { Express } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import crypto from 'crypto';
import { z } from 'zod';
import { storage as defaultStorage, type IStorage } from '../storage';
import {
  sendPasswordResetEmail as defaultSendEmail,
  type SendPasswordResetEmailResult,
} from '../services/password-reset-email';

/**
 * Password recovery flow.
 *
 * POST /api/auth/forgot-password { email }
 *   - Always answers with the same neutral success body, whether or not
 *     the email belongs to an account (no account enumeration).
 *   - When a user matches: a fresh token is generated, only its SHA-256
 *     hash is stored, it expires after 60 minutes, and the user's other
 *     outstanding tokens are invalidated. The raw token only ever leaves
 *     the server inside the emailed reset link.
 *   - When email delivery is not configured the token is still created
 *     (so the flow works the moment RESEND_API_KEY / EMAIL_FROM are set)
 *     and the miss is logged honestly — the neutral response copy never
 *     claims an email was sent.
 *
 * POST /api/auth/reset-password { token, newPassword }
 *   - Missing, already-used and expired tokens all get the same generic
 *     error. On success the password is re-hashed (bcrypt, cost 10, same
 *     as register/change-password), the token is marked used and every
 *     other outstanding token for that user is invalidated.
 *   - NOTE: sessions are stateless JWTs (see server/middleware/auth.ts),
 *     so a password reset cannot revoke tokens already issued — existing
 *     sessions stay valid until they expire. That is a known design
 *     limitation of the current auth setup, not something this flow can
 *     fix on its own.
 */

export const PASSWORD_RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 60 minutes

export function generatePasswordResetToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashPasswordResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1),
  // Same 8+ rule (and wording) as register and Settings change-password.
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

export interface PasswordResetDeps {
  storage?: IStorage;
  sendEmail?: (params: { to: string; resetUrl: string }) => Promise<SendPasswordResetEmailResult>;
  /** Test hook: override the forgot-password rate limit. */
  forgotPasswordMaxRequests?: number;
}

export function registerPasswordResetRoutes(app: Express, deps: PasswordResetDeps = {}) {
  const store = deps.storage ?? defaultStorage;
  const sendEmail = deps.sendEmail ?? defaultSendEmail;

  // Stricter than the login limiter (10 failed / 15 min): every request
  // counts here, success or failure, because each one can trigger an
  // outbound email and an enumeration probe.
  const forgotPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: deps.forgotPasswordMaxRequests ?? 5,
    message: { error: 'Too many password reset requests. Please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
  });

  const resetPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { error: 'Too many password reset attempts. Please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.post('/api/auth/forgot-password', forgotPasswordLimiter, async (req, res) => {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Validation error', errors: parsed.error.issues });
    }
    const { email } = parsed.data;

    try {
      const user = await store.getUserByEmail(email);
      if (user) {
        const rawToken = generatePasswordResetToken();
        const tokenHash = hashPasswordResetToken(rawToken);
        // One live token per user: a new request kills the previous ones.
        await store.invalidatePasswordResetTokensForUser(user.id);
        await store.createPasswordResetToken({
          userId: user.id,
          tokenHash,
          expiresAt: new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MS),
        });

        const appUrl = (process.env.APP_URL || process.env.CLIENT_URL || '').replace(/\/+$/, '');
        const resetUrl = `${appUrl}/reset-password?token=${rawToken}`;
        const result = await sendEmail({ to: email, resetUrl });
        if (!result.sent) {
          console.warn(
            `[password-reset] Reset token created for user ${user.id} but email not sent (${result.reason}).`
          );
        }
      }
    } catch (error: any) {
      // Even on an internal error the response stays neutral — the
      // caller learns nothing about whether the account exists.
      console.error('[password-reset] forgot-password error:', error?.message ?? error);
    }

    // Identical body for known and unknown emails — no enumeration, and
    // the copy never claims an email was definitely sent.
    return res.json({
      success: true,
      message: 'If an account matches that email, reset instructions will be sent.',
    });
  });

  app.post('/api/auth/reset-password', resetPasswordLimiter, async (req, res) => {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Validation error', errors: parsed.error.issues });
    }
    const { token, newPassword } = parsed.data;

    try {
      const tokenHash = hashPasswordResetToken(token);
      const stored = await store.getPasswordResetTokenByHash(tokenHash);

      // One generic error for missing, used and expired tokens alike.
      if (!stored || stored.usedAt !== null || stored.expiresAt.getTime() <= Date.now()) {
        return res.status(400).json({ message: 'This reset link is invalid or has expired.' });
      }

      const hashed = await bcrypt.hash(newPassword, 10);
      await store.updateUser(stored.userId, { password: hashed });
      await store.markPasswordResetTokenUsed(stored.id);
      await store.invalidatePasswordResetTokensForUser(stored.userId, stored.id);

      return res.json({ success: true, message: 'Password updated. You can now sign in.' });
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });
}

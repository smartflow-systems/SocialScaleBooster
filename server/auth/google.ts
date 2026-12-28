import { Express, Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { storage } from '../storage';
import { generateToken } from '../middleware/auth';

/**
 * Google OAuth 2.0 sign-in, alongside the email/password flow in ./index.ts.
 *
 * Accounts live in the SAME store the password flow uses (`storage`, the
 * `users` table in @shared/schema): a Google sign-in is matched to an
 * existing account by verified email, or creates a new account in that
 * store. A successful callback issues the SAME JWT the password flow
 * issues (see generateToken in ../middleware/auth) and hands it to the
 * client the same way the login page expects (see login.tsx, which reads
 * the token from the URL fragment — fragments are never sent to a server,
 * so the token stays out of access logs).
 *
 * Fail-safe: everything here is inert unless GOOGLE_CLIENT_ID and
 * GOOGLE_CLIENT_SECRET are both set. The config route reports
 * { enabled: false } so the client hides the Google button, and the
 * sign-in routes bounce back to /login with an error instead of failing.
 */

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo';
const STATE_COOKIE = 'google_oauth_state';
export const GOOGLE_CALLBACK_PATH = '/api/auth/google/callback';

export function isGoogleAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

function getRedirectUri(req: Request): string {
  const appUrl = process.env.APP_URL?.replace(/\/+$/, '');
  const origin = appUrl || `${req.protocol}://${req.get('host')}`;
  return `${origin}${GOOGLE_CALLBACK_PATH}`;
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) {
      cookies[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return cookies;
}

function errorRedirect(res: Response, message: string) {
  return res.redirect(`/login#google_error=${encodeURIComponent(message)}`);
}

/** The user object shape the login/register responses (and client) use. */
function buildUserResponse(user: any) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    isPremium: user.isPremium,
    isAdmin: user.isAdmin,
    botCount: user.botCount,
    onboardingComplete: user.onboardingComplete ?? false,
    businessName: user.businessName ?? null,
    niche: user.niche ?? null,
  };
}

function successRedirect(res: Response, user: any) {
  const token = generateToken({
    userId: user.id,
    username: user.username,
    email: user.email || '',
    isPremium: user.isPremium ?? false,
    isAdmin: user.isAdmin ?? false,
  });
  const fragment =
    `token=${encodeURIComponent(token)}` +
    `&user=${encodeURIComponent(JSON.stringify(buildUserResponse(user)))}`;
  return res.redirect(`/login#${fragment}`);
}

/** Derive a unique username from the email, the way sign-up would read. */
async function deriveUsername(email: string): Promise<string> {
  const base =
    (email.split('@')[0] || 'user')
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '')
      .slice(0, 40) || 'user';
  let candidate =
    base.length >= 3 ? base : `${base}${Math.floor(100 + Math.random() * 900)}`;
  let suffix = 2;
  while (await storage.getUserByUsername(candidate)) {
    candidate = `${base}${suffix++}`;
  }
  return candidate;
}

export function registerGoogleAuthRoutes(app: Express) {
  /**
   * Lets the client show the Google button only when it can work.
   */
  app.get('/api/auth/google/config', (_req, res) => {
    res.json({ enabled: isGoogleAuthConfigured() });
  });

  /**
   * Start the flow: set a state cookie (CSRF) and redirect to Google.
   */
  app.get('/api/auth/google', (req, res) => {
    if (!isGoogleAuthConfigured()) {
      return errorRedirect(res, 'Google sign-in is not configured yet.');
    }
    const state = crypto.randomBytes(32).toString('hex');
    res.cookie(STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 10 * 60 * 1000,
      path: '/api/auth/google',
    });
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID as string,
      redirect_uri: getRedirectUri(req),
      response_type: 'code',
      scope: 'openid email profile',
      state,
      access_type: 'online',
      prompt: 'select_account',
    });
    return res.redirect(`${GOOGLE_AUTH_URL}?${params.toString()}`);
  });

  /**
   * Callback: verify state, exchange the code, verify the ID token with
   * Google, then find-or-create the account by verified email and sign in.
   */
  app.get(GOOGLE_CALLBACK_PATH, async (req, res) => {
    try {
      if (!isGoogleAuthConfigured()) {
        return errorRedirect(res, 'Google sign-in is not configured yet.');
      }

      const code = typeof req.query.code === 'string' ? req.query.code : null;
      const state = typeof req.query.state === 'string' ? req.query.state : null;
      const expectedState = parseCookies(req)[STATE_COOKIE];
      res.clearCookie(STATE_COOKIE, { path: '/api/auth/google' });

      if (!code) {
        return errorRedirect(res, 'Google sign-in was cancelled or failed. Please try again.');
      }
      if (!state || !expectedState || state !== expectedState) {
        return errorRedirect(res, 'Google sign-in could not be verified. Please try again.');
      }

      // Exchange the authorization code for tokens
      const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: process.env.GOOGLE_CLIENT_ID as string,
          client_secret: process.env.GOOGLE_CLIENT_SECRET as string,
          redirect_uri: getRedirectUri(req),
          grant_type: 'authorization_code',
        }),
      });
      if (!tokenResponse.ok) {
        return errorRedirect(res, 'Google sign-in failed. Please try again.');
      }
      const tokens: any = await tokenResponse.json();
      if (!tokens.id_token) {
        return errorRedirect(res, 'Google sign-in failed. Please try again.');
      }

      // Verify the ID token with Google and read its claims
      const infoResponse = await fetch(
        `${GOOGLE_TOKENINFO_URL}?id_token=${encodeURIComponent(tokens.id_token)}`
      );
      if (!infoResponse.ok) {
        return errorRedirect(res, 'Google sign-in could not be verified. Please try again.');
      }
      const info: any = await infoResponse.json();
      if (info.aud !== process.env.GOOGLE_CLIENT_ID) {
        return errorRedirect(res, 'Google sign-in could not be verified. Please try again.');
      }
      const email = typeof info.email === 'string' ? info.email.toLowerCase() : null;
      if (!email || info.email_verified !== 'true') {
        return errorRedirect(res, 'Google did not return a verified email address.');
      }

      // Same account store as email/password sign-up: match on email
      let user = await storage.getUserByEmail(email);
      if (!user) {
        const username = await deriveUsername(email);
        // The password column is required; a Google-created account gets a
        // random, unknown password hash — it signs in with Google, not a
        // password, until a password flow exists for it.
        const unknownPassword = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
        user = await storage.createUser({
          username,
          email,
          password: unknownPassword,
          isPremium: false,
          botCount: 0,
        });
      }

      return successRedirect(res, user);
    } catch (error) {
      return errorRedirect(res, 'Google sign-in failed. Please try again.');
    }
  });
}

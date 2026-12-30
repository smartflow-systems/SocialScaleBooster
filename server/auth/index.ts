import { Express } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { storage } from '../storage';
import { generateToken, authenticateToken, type AuthRequest } from '../middleware/auth';
import { registerGoogleAuthRoutes } from './google';
import { registerPasswordResetRoutes } from './password-reset';
import { z } from 'zod';

const registerSchema = z.object({
  username: z.string().min(3).max(50),
  email: z.string().email(),
  // Same 8+ rule (and wording) as Settings change-password, so an account
  // can no longer be created with a password the app itself calls too weak.
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

// Strict per-endpoint rate limiters for the login/register front door,
// following the adminClaimLimiter pattern in server/routes.ts: only failed
// attempts count (skipSuccessfulRequests), so legitimate users are never
// throttled for signing in successfully — the limit exists to stop brute
// force. The admin-claim cap is 5 because that endpoint guards one shared
// secret; the front door is shared by every customer behind the same NAT
// or office IP, so it gets a little more headroom: 10 failed attempts per
// 15 minutes per IP, per endpoint.
const authLimiterOptions = {
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many authentication attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
};
const loginLimiter = rateLimit(authLimiterOptions);
const registerLimiter = rateLimit(authLimiterOptions);

// Accept email OR username for login
const loginSchema = z.object({
  email: z.string().email().optional(),
  username: z.string().optional(),
  password: z.string(),
}).refine((d) => d.email || d.username, {
  message: 'Provide email or username to log in',
});

export function registerAuthRoutes(app: Express) {
  /**
   * Register new user
   */
  app.post('/api/auth/register', registerLimiter, async (req, res) => {
    try {
      const { username, email, password } = registerSchema.parse(req.body);

      // Check if user already exists
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(400).json({ message: 'User already exists with this email' });
      }

      // Hash password
      const passwordHash = await bcrypt.hash(password, 10);

      // Create user
      const user = await storage.createUser({
        username,
        email,
        password: passwordHash,
        isPremium: false,
        botCount: 0,
      });

      // Generate token
      const token = generateToken({
        userId: user.id,
        username: user.username,
        email: user.email || "",
        isPremium: user.isPremium ?? false,
        isAdmin: user.isAdmin ?? false,
      });

      res.status(201).json({
        success: true,
        message: 'User registered successfully',
        token,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          isPremium: user.isPremium,
          isAdmin: user.isAdmin,
          botCount: user.botCount,
          onboardingComplete: (user as any).onboardingComplete ?? false,
          businessName: (user as any).businessName ?? null,
          niche: (user as any).niche ?? null,
        },
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.issues });
      }
      res.status(500).json({ message: error.message });
    }
  });

  /**
   * Login user — accepts email or username
   */
  app.post('/api/auth/login', loginLimiter, async (req, res) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: 'Validation error', errors: parsed.error.issues });
      }
      const { email, username, password } = parsed.data;

      // Look up by email first, then username
      let user = email ? await storage.getUserByEmail(email) : undefined;
      if (!user && username) {
        user = await storage.getUserByUsername(username);
      }

      if (!user) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      // Verify password
      const validPassword = await bcrypt.compare(password, user.password);
      if (!validPassword) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      // Generate token
      const token = generateToken({
        userId: user.id,
        username: user.username,
        email: user.email || "",
        isPremium: user.isPremium ?? false,
        isAdmin: user.isAdmin ?? false,
      });

      res.json({
        success: true,
        message: 'Login successful',
        token,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          isPremium: user.isPremium,
          isAdmin: user.isAdmin,
          botCount: user.botCount,
          onboardingComplete: (user as any).onboardingComplete ?? false,
          businessName: (user as any).businessName ?? null,
          niche: (user as any).niche ?? null,
        },
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  /**
   * Get current user info
   */
  app.get('/api/auth/me', authenticateToken, async (req: AuthRequest, res) => {
    try {
      const user = await storage.getUser(req.userId!);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      // Same public field selection as GET /api/user/profile — never the
      // password hash or anything token-related.
      res.json({
        id: user.id,
        username: user.username,
        email: user.email ?? '',
        businessName: user.businessName ?? '',
        isPremium: user.isPremium,
        isAdmin: user.isAdmin,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  /**
   * Logout (client-side token removal)
   */
  app.post('/api/auth/logout', (req, res) => {
    res.json({ success: true, message: 'Logout successful' });
  });

  // Google OAuth sign-in (inert unless GOOGLE_CLIENT_ID/SECRET are set)
  registerGoogleAuthRoutes(app);

  // Password recovery: POST /api/auth/forgot-password + /reset-password
  registerPasswordResetRoutes(app);
}

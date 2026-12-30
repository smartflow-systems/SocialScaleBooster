import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import express from "express";
import bcrypt from "bcryptjs";
import http from "http";
import type { AddressInfo } from "net";

// server/db.ts throws at import time when no database credentials are
// configured. These tests run entirely against MemStorage, so stub the
// db module out — no database is ever touched.
vi.mock("../server/db", () => ({ db: {}, pool: {} }));

import { MemStorage, storage } from "../server/storage";
import { registerAuthRoutes } from "../server/auth/index";
import {
  registerPasswordResetRoutes,
  generatePasswordResetToken,
  hashPasswordResetToken,
} from "../server/auth/password-reset";
import type { SendPasswordResetEmailResult } from "../server/services/password-reset-email";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface RunningApp {
  base: string;
  close: () => Promise<void>;
}

async function startApp(register: (app: express.Express) => void): Promise<RunningApp> {
  const app = express();
  app.use(express.json());
  register(app);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    base: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

async function postJson(base: string, path: string, body: unknown) {
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as any;
  return { status: res.status, body: json };
}

let userCounter = 0;
async function seedUser(mem: MemStorage, password: string) {
  userCounter += 1;
  const email = `reset-user-${userCounter}@example.com`;
  const user = await mem.createUser({
    username: `resetuser${userCounter}`,
    email,
    password: await bcrypt.hash(password, 10),
    isPremium: false,
    botCount: 0,
  });
  return { user, email };
}

/** Registers the reset routes with a mailer stub that captures the link. */
function startResetApp(mem: MemStorage, captured: { resetUrl?: string; to?: string }) {
  return startApp((app) =>
    registerPasswordResetRoutes(app, {
      storage: mem,
      forgotPasswordMaxRequests: 100,
      sendEmail: async ({ to, resetUrl }): Promise<SendPasswordResetEmailResult> => {
        captured.to = to;
        captured.resetUrl = resetUrl;
        return { sent: true };
      },
    })
  );
}

function tokenFromUrl(resetUrl: string): string {
  // APP_URL is unset in tests, so the reset URL may be relative
  // ("/reset-password?token=...") — parse the query without requiring
  // an absolute URL.
  const query = resetUrl.split("?")[1] ?? "";
  return new URLSearchParams(query).get("token") ?? "";
}

// ---------------------------------------------------------------------------
// Token primitives
// ---------------------------------------------------------------------------

describe("password reset token primitives", () => {
  it("generates unique tokens and stores only their SHA-256 hash", () => {
    const a = generatePasswordResetToken();
    const b = generatePasswordResetToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(40);
    const hash = hashPasswordResetToken(a);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toBe(a);
    expect(hashPasswordResetToken(a)).toBe(hash);
  });
});

// ---------------------------------------------------------------------------
// Endpoint behaviour against MemStorage
// ---------------------------------------------------------------------------

describe("password reset endpoints (MemStorage)", () => {
  it("stores the token hash, never the raw token", async () => {
    const mem = new MemStorage();
    const { email } = await seedUser(mem, "old-password-1");
    const captured: { resetUrl?: string } = {};
    const app = await startResetApp(mem, captured);
    try {
      const res = await postJson(app.base, "/api/auth/forgot-password", { email });
      expect(res.status).toBe(200);
      const raw = tokenFromUrl(captured.resetUrl!);
      expect(raw).toBeTruthy();
      const stored = await mem.getPasswordResetTokenByHash(hashPasswordResetToken(raw));
      expect(stored).toBeDefined();
      expect(stored!.tokenHash).toBe(hashPasswordResetToken(raw));
      expect(stored!.tokenHash).not.toBe(raw);
      expect(stored!.usedAt).toBeNull();
      expect(stored!.expiresAt.getTime()).toBeGreaterThan(Date.now());
      expect(stored!.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 60 * 60 * 1000);
    } finally {
      await app.close();
    }
  });

  it("is enumeration-safe: identical response for known and unknown emails", async () => {
    const mem = new MemStorage();
    const { email } = await seedUser(mem, "old-password-1");
    const app = await startResetApp(mem, {});
    try {
      const known = await postJson(app.base, "/api/auth/forgot-password", { email });
      const unknown = await postJson(app.base, "/api/auth/forgot-password", {
        email: "nobody-here@example.com",
      });
      expect(known.status).toBe(200);
      expect(unknown.status).toBe(known.status);
      expect(unknown.body).toEqual(known.body);
      expect(known.body.message).toBe(
        "If an account matches that email, reset instructions will be sent."
      );
    } finally {
      await app.close();
    }
  });

  it("rejects a wrong token with the generic error", async () => {
    const mem = new MemStorage();
    await seedUser(mem, "old-password-1");
    const app = await startResetApp(mem, {});
    try {
      const res = await postJson(app.base, "/api/auth/reset-password", {
        token: generatePasswordResetToken(),
        newPassword: "brand-new-password",
      });
      expect(res.status).toBe(400);
      expect(res.body.message).toBe("This reset link is invalid or has expired.");
    } finally {
      await app.close();
    }
  });

  it("rejects an expired token with the generic error", async () => {
    const mem = new MemStorage();
    const { user } = await seedUser(mem, "old-password-1");
    const raw = generatePasswordResetToken();
    await mem.createPasswordResetToken({
      userId: user.id,
      tokenHash: hashPasswordResetToken(raw),
      expiresAt: new Date(Date.now() - 60_000),
    });
    const app = await startResetApp(mem, {});
    try {
      const res = await postJson(app.base, "/api/auth/reset-password", {
        token: raw,
        newPassword: "brand-new-password",
      });
      expect(res.status).toBe(400);
      expect(res.body.message).toBe("This reset link is invalid or has expired.");
    } finally {
      await app.close();
    }
  });

  it("rejects a new password shorter than 8 characters", async () => {
    const mem = new MemStorage();
    const { email } = await seedUser(mem, "old-password-1");
    const captured: { resetUrl?: string } = {};
    const app = await startResetApp(mem, captured);
    try {
      await postJson(app.base, "/api/auth/forgot-password", { email });
      const raw = tokenFromUrl(captured.resetUrl!);
      const res = await postJson(app.base, "/api/auth/reset-password", {
        token: raw,
        newPassword: "short",
      });
      expect(res.status).toBe(400);
    } finally {
      await app.close();
    }
  });

  it("a new reset request invalidates the previous token", async () => {
    const mem = new MemStorage();
    const { email } = await seedUser(mem, "old-password-1");
    const captured: { resetUrl?: string } = {};
    const app = await startResetApp(mem, captured);
    try {
      await postJson(app.base, "/api/auth/forgot-password", { email });
      const first = tokenFromUrl(captured.resetUrl!);
      await postJson(app.base, "/api/auth/forgot-password", { email });
      const second = tokenFromUrl(captured.resetUrl!);
      expect(second).not.toBe(first);

      const stale = await postJson(app.base, "/api/auth/reset-password", {
        token: first,
        newPassword: "brand-new-password",
      });
      expect(stale.status).toBe(400);

      const fresh = await postJson(app.base, "/api/auth/reset-password", {
        token: second,
        newPassword: "brand-new-password",
      });
      expect(fresh.status).toBe(200);
    } finally {
      await app.close();
    }
  });
});

// ---------------------------------------------------------------------------
// Full flow through the real auth routes: request → reset → login
// ---------------------------------------------------------------------------

describe("password reset full flow (real auth routes + MemStorage singleton)", () => {
  // authApp uses the production wiring exactly as the server registers it
  // (registerAuthRoutes, default mailer — unconfigured in tests, so no
  // real email is ever sent). resetApp registers the same reset routes
  // against the same storage singleton but with a capturing mailer stub,
  // so the test can read the raw token out of the "email".
  let authApp: RunningApp;
  let resetApp: RunningApp;
  const email = "full-flow@example.com";
  const oldPassword = "old-password-1";
  const newPassword = "new-password-99";
  let rawToken = "";

  beforeAll(async () => {
    // The auth routes use the exported `storage` singleton; with the db
    // module stubbed and no DB env it is a MemStorage instance.
    const mem = storage as MemStorage;
    await mem.createUser({
      username: "fullflowuser",
      email,
      password: await bcrypt.hash(oldPassword, 10),
      isPremium: false,
      botCount: 0,
    });

    authApp = await startApp((a) => registerAuthRoutes(a));
    resetApp = await startApp((a) =>
      registerPasswordResetRoutes(a, {
        storage: mem,
        forgotPasswordMaxRequests: 100,
        sendEmail: async ({ resetUrl }): Promise<SendPasswordResetEmailResult> => {
          rawToken = tokenFromUrl(resetUrl);
          return { sent: true };
        },
      })
    );
  });

  afterAll(async () => {
    await authApp.close();
    await resetApp.close();
  });

  it("logs in with the old password before the reset", async () => {
    const res = await postJson(authApp.base, "/api/auth/login", { email, password: oldPassword });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("production-wired forgot-password stays neutral even with mail unconfigured", async () => {
    const known = await postJson(authApp.base, "/api/auth/forgot-password", { email });
    const unknown = await postJson(authApp.base, "/api/auth/forgot-password", {
      email: "ghost@example.com",
    });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(unknown.body).toEqual(known.body);
  });

  it("runs request → reset → old login fails, new login succeeds, token is single-use", async () => {
    const forgot = await postJson(resetApp.base, "/api/auth/forgot-password", { email });
    expect(forgot.status).toBe(200);
    expect(rawToken).toBeTruthy();

    const reset = await postJson(resetApp.base, "/api/auth/reset-password", {
      token: rawToken,
      newPassword,
    });
    expect(reset.status).toBe(200);
    expect(reset.body.success).toBe(true);

    const oldLogin = await postJson(authApp.base, "/api/auth/login", { email, password: oldPassword });
    expect(oldLogin.status).toBe(401);

    const newLogin = await postJson(authApp.base, "/api/auth/login", { email, password: newPassword });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.success).toBe(true);

    // Single-use: replaying the same token must fail.
    const replay = await postJson(resetApp.base, "/api/auth/reset-password", {
      token: rawToken,
      newPassword: "another-password-1",
    });
    expect(replay.status).toBe(400);
    expect(replay.body.message).toBe("This reset link is invalid or has expired.");
  });
});

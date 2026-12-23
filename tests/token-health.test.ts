import { describe, it, expect } from "vitest";
import { getTokenHealth, formatSafeSocialAccount, EXPIRING_SOON_WINDOW_MS } from "../server/utils/token-health";

describe("token-health helper", () => {
  const now = new Date("2026-12-23T12:00:00.000Z");

  it("returns 'ok' when tokenExpiresAt is more than 7 days in the future", () => {
    const future = new Date(now.getTime() + EXPIRING_SOON_WINDOW_MS + 60_000).toISOString();
    expect(getTokenHealth({ metadata: { tokenExpiresAt: future } }, now)).toBe("ok");
  });

  it("returns 'expiring_soon' when tokenExpiresAt is within 7 days", () => {
    const withinThreeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const atBoundary = new Date(now.getTime() + EXPIRING_SOON_WINDOW_MS).toISOString();
    expect(getTokenHealth({ metadata: { tokenExpiresAt: withinThreeDays } }, now)).toBe("expiring_soon");
    expect(getTokenHealth({ metadata: { tokenExpiresAt: atBoundary } }, now)).toBe("expiring_soon");
  });

  it("returns 'expired' when tokenExpiresAt is in the past or equal to now", () => {
    const past = new Date(now.getTime() - 1_000).toISOString();
    expect(getTokenHealth({ metadata: { tokenExpiresAt: past } }, now)).toBe("expired");
    expect(getTokenHealth({ metadata: { tokenExpiresAt: now.toISOString() } }, now)).toBe("expired");
  });

  it("returns 'unknown' when metadata or tokenExpiresAt is missing or invalid", () => {
    expect(getTokenHealth(null, now)).toBe("unknown");
    expect(getTokenHealth({}, now)).toBe("unknown");
    expect(getTokenHealth({ metadata: null }, now)).toBe("unknown");
    expect(getTokenHealth({ metadata: {} }, now)).toBe("unknown");
    expect(getTokenHealth({ metadata: { tokenExpiresAt: "" } }, now)).toBe("unknown");
    expect(getTokenHealth({ metadata: { tokenExpiresAt: "not-a-date" } }, now)).toBe("unknown");
  });

  it("formatSafeSocialAccount exposes reconnect-needed state for expired tokens without mutating the account", () => {
    const past = new Date(now.getTime() - 60_000).toISOString();
    const account = {
      id: 1,
      platform: "facebook",
      accountName: "Test Page",
      status: "active",
      encryptedCredentials: "iv:tag:cipher",
      metadata: { tokenExpiresAt: past },
    };

    const safe = formatSafeSocialAccount(account, now);
    expect(safe.tokenHealth).toBe("expired");
    expect(safe.reconnectRequired).toBe(true);
    expect(safe.status).toBe("needs_reconnect");
    expect(safe.encryptedCredentials).toBeUndefined();
    expect(safe.hasCredentials).toBe(true);
    // Original object and stored token remain untouched
    expect(account.status).toBe("active");
    expect(account.encryptedCredentials).toBe("iv:tag:cipher");
  });

  it("formatSafeSocialAccount preserves status for non-expired tokens", () => {
    const soon = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString();
    const account = {
      id: 2,
      platform: "facebook",
      accountName: "Soon Expiring Page",
      status: "active",
      encryptedCredentials: "iv:tag:cipher",
      metadata: { tokenExpiresAt: soon },
    };

    const safe = formatSafeSocialAccount(account, now);
    expect(safe.tokenHealth).toBe("expiring_soon");
    expect(safe.reconnectRequired).toBe(false);
    expect(safe.status).toBe("active");
    expect(safe.hasCredentials).toBe(true);
  });
});

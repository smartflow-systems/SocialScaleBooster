export type TokenHealth = "ok" | "expiring_soon" | "expired" | "unknown";

export const EXPIRING_SOON_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function getTokenHealth(
  account: { metadata?: unknown } | null | undefined,
  now: Date = new Date()
): TokenHealth {
  const metadata = account?.metadata;
  if (!metadata || typeof metadata !== "object") {
    return "unknown";
  }

  const rawExpiresAt = (metadata as Record<string, unknown>).tokenExpiresAt;
  if (rawExpiresAt === null || rawExpiresAt === undefined || rawExpiresAt === "") {
    return "unknown";
  }

  if (
    typeof rawExpiresAt !== "string" &&
    typeof rawExpiresAt !== "number" &&
    !(rawExpiresAt instanceof Date)
  ) {
    return "unknown";
  }

  const expiresAtMs = new Date(rawExpiresAt).getTime();
  if (!Number.isFinite(expiresAtMs)) {
    return "unknown";
  }

  const nowMs = now.getTime();
  if (expiresAtMs <= nowMs) {
    return "expired";
  }

  if (expiresAtMs - nowMs <= EXPIRING_SOON_WINDOW_MS) {
    return "expiring_soon";
  }

  return "ok";
}

export function formatSafeSocialAccount<
  T extends {
    status: string | null;
    encryptedCredentials?: string | null;
    metadata?: unknown;
  }
>(account: T, now: Date = new Date()) {
  const tokenHealth = getTokenHealth(account, now);
  const reconnectRequired = tokenHealth === "expired";

  return {
    ...account,
    status: reconnectRequired ? "needs_reconnect" : account.status,
    tokenHealth,
    reconnectRequired,
    encryptedCredentials: undefined,
    hasCredentials: !!account.encryptedCredentials,
  };
}

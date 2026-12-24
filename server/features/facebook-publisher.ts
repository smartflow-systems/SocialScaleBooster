import { storage } from "../storage";
import { decrypt } from "../utils/encryption";
import { getTokenHealth } from "../utils/token-health";
import { log } from "../vite";
import type { ScheduledPost } from "@shared/schema";

const GRAPH_API_BASE = "https://graph.facebook.com/v21.0";

interface StoredFacebookCredentials {
  accessToken?: string;
  pageId?: string;
}

interface GraphFeedResponse {
  id?: string;
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
  };
}

function getPageId(account: { metadata?: unknown }): string | undefined {
  const metadata = account.metadata as { pageId?: unknown } | null | undefined;
  return typeof metadata?.pageId === "string" ? metadata.pageId : undefined;
}

/**
 * Publishes a scheduled text post to the connected Facebook Page via the
 * Graph API (`POST /{pageId}/feed`). Returns the platform post ID.
 *
 * Only accounts whose token health is "ok" or "expiring_soon" are used.
 * The access token is decrypted in memory and is never logged.
 */
export async function publishFacebookPost(post: ScheduledPost): Promise<string> {
  const facebookAccounts = await storage.getSocialAccountsByPlatform(post.userId, "facebook");
  const account = facebookAccounts.find((candidate) => {
    const health = getTokenHealth(candidate);
    return health === "ok" || health === "expiring_soon";
  });
  if (!account) {
    throw new Error(
      "No connected Facebook account with a valid token was found for this post."
    );
  }
  if (!account.encryptedCredentials) {
    throw new Error("The connected Facebook account has no stored credentials.");
  }
  let credentials: StoredFacebookCredentials;
  try {
    credentials = JSON.parse(decrypt(account.encryptedCredentials)) as StoredFacebookCredentials;
  } catch {
    throw new Error("Could not decrypt the stored Facebook account credentials.");
  }
  const accessToken = credentials.accessToken;
  if (!accessToken) {
    throw new Error("The stored Facebook account credentials contain no access token.");
  }
  const pageId = getPageId(account) ?? credentials.pageId;
  if (!pageId) {
    throw new Error("The connected Facebook account has no Page ID.");
  }
  const params = new URLSearchParams({
    message: post.content,
    access_token: accessToken,
  });
  let response: Response;
  try {
    response = await fetch(`${GRAPH_API_BASE}/${encodeURIComponent(pageId)}/feed`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params,
    });
  } catch (error) {
    throw new Error(
      `Could not reach the Facebook Graph API: ${error instanceof Error ? error.message : String(error)}`
    );
  }
  let data: GraphFeedResponse;
  try {
    data = (await response.json()) as GraphFeedResponse;
  } catch {
    throw new Error(`Facebook Graph API returned an unreadable response (HTTP ${response.status}).`);
  }
  if (!response.ok || data.error) {
    const detail = data.error?.message ?? response.statusText;
    const code = data.error?.code !== undefined ? ` (code ${data.error.code})` : "";
    throw new Error(`Facebook Graph API error: ${detail}${code}`);
  }
  if (!data.id || typeof data.id !== "string") {
    throw new Error("Facebook Graph API did not return a post ID.");
  }
  log(`[facebook-publisher] Published scheduled post ${post.id} to Facebook page ${pageId}`);
  return data.id;
}

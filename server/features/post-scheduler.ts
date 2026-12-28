import cron from "node-cron";
import { storage } from "../storage";
import { log } from "../vite";
import { getAnalyticsWS } from "../websocket";
import { getTokenHealth } from "../utils/token-health";
import { publishFacebookPost } from "./facebook-publisher";

async function processDuePostsForDemo(): Promise<void> {
  try {
    const duePosts = await storage.getDueScheduledPosts();
    if (duePosts.length === 0) return;

    log(`[scheduler] Found ${duePosts.length} queued post(s) due for demo processing`);

    for (const post of duePosts) {
      const accounts = await storage.getSocialAccountsByPlatform(post.userId, post.platform);
      if (accounts.length > 0) {
        const usableAccounts = [];
        for (const account of accounts) {
          if (getTokenHealth(account) === "expired") {
            log(
              `[scheduler] Skipping account ${account.id} (${account.accountName}, platform: ${account.platform}) for post ${post.id} — token expired, account needs reconnecting`
            );
          } else {
            usableAccounts.push(account);
          }
        }

        if (usableAccounts.length === 0) {
          // Every connected account for this platform has an expired token.
          // Don't leave the post sitting at "scheduled" to be silently
          // re-skipped every minute forever — mark it failed with the reason
          // so the user sees it once, honestly, on the post itself.
          const reason = "The connected account needs to be reconnected";
          try {
            await storage.markScheduledPostFailed(post.id, reason);
            log(
              `[scheduler] Post ${post.id} (platform: ${post.platform}, user: ${post.userId}) marked failed (${reason}) — all connected ${post.platform} accounts have expired tokens`
            );
          } catch (failErr) {
            log(`[scheduler] Could not mark post ${post.id} as failed: ${failErr}`);
          }
          continue;
        }
      }

      let published = false;
      try {
        if (
          process.env.PUBLISHING_ENABLED === "true" &&
          post.platform === "facebook"
        ) {
          const platformPostId = await publishFacebookPost(post);
          await storage.markScheduledPostPublished(post.id, platformPostId);
          published = true;
          log(`[scheduler] Published post ${post.id} to facebook (platform post ${platformPostId})`);
        } else {
          // Publishing is only real for Facebook while PUBLISHING_ENABLED is
          // "true". Anything else must NOT be recorded as published: mark it
          // failed with the reason so it surfaces honestly in the UI (a
          // failed post can be rescheduled once publishing exists for it).
          const reason =
            post.platform === "facebook"
              ? "Publishing is switched off"
              : "Publishing is not enabled for this platform yet";
          await storage.markScheduledPostFailed(post.id, reason);
          log(`[scheduler] Post ${post.id} not published (${reason}) — marked failed`);
        }
      } catch (err) {
        log(`[scheduler] Failed to process queued post ${post.id}: ${err}`);
        try {
          await storage.markScheduledPostFailed(post.id, err instanceof Error ? err.message : String(err));
          log(`[scheduler] Marked post ${post.id} as failed`);
          try {
            const ws = getAnalyticsWS();
            if (ws) {
              ws.broadcastPostFailed({
                id: post.id,
                platform: post.platform,
                content: post.content,
                userId: post.userId,
              });
            }
          } catch (wsErr) {
            log(`[scheduler] WebSocket broadcast failed for post ${post.id}: ${wsErr}`);
          }
        } catch (failErr) {
          log(`[scheduler] Could not mark post ${post.id} as failed: ${failErr}`);
        }
      }

      if (published) {
        try {
          const ws = getAnalyticsWS();
          if (ws) {
            ws.broadcastPostPublished({
              id: post.id,
              platform: post.platform,
              content: post.content,
              userId: post.userId,
            });
          }
        } catch (wsErr) {
          log(`[scheduler] WebSocket broadcast failed for post ${post.id}: ${wsErr}`);
        }
      }
    }
  } catch (err) {
    log(`[scheduler] Error checking due posts: ${err}`);
  }
}

export async function startPostScheduler(): Promise<void> {
  await processDuePostsForDemo();

  cron.schedule("* * * * *", processDuePostsForDemo);

  log(
    process.env.PUBLISHING_ENABLED === "true"
      ? "[scheduler] Queue processor started — real Facebook publishing enabled"
      : "[scheduler] Demo queue processor started — no platform publishing enabled"
  );
}

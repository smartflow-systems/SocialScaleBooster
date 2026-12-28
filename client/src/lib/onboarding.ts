// Onboarding completion state.
//
// The server has no "onboarding complete" flag to store: the users table
// has no such column, and PATCH /api/user/profile accepts only username,
// email and businessName. Completion is therefore derived from the
// profile itself — a user whose businessName is set has finished the
// saveable part of onboarding, and that state is read fresh from the
// sign-in response (and, after saving, from the PATCH response).
//
// The one piece of onboarding state that is genuinely client-only is
// "this user clicked Skip": there is nowhere on the server to record it,
// so it is kept in localStorage, per user id. It only controls whether
// sign-in routes the user into onboarding again on this browser; it is
// never presented as account data.

const SKIP_KEY = "sfs_onboarding_skipped";

type ProfileLike = {
  id?: number;
  businessName?: string | null;
};

function readSkippedIds(): number[] {
  try {
    const raw = localStorage.getItem(SKIP_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((n): n is number => typeof n === "number")
      : [];
  } catch {
    return [];
  }
}

export function hasSkippedOnboarding(userId: number): boolean {
  return readSkippedIds().includes(userId);
}

export function markOnboardingSkipped(userId: number): void {
  try {
    const ids = readSkippedIds();
    if (!ids.includes(userId)) {
      localStorage.setItem(SKIP_KEY, JSON.stringify([...ids, userId]));
    }
  } catch {
    // Storage unavailable (e.g. private browsing): skipping still works
    // for this session; the user may simply be offered onboarding again
    // on a later sign-in.
  }
}

export function hasCompletedProfile(user: ProfileLike | null | undefined): boolean {
  return (
    typeof user?.businessName === "string" &&
    user.businessName.trim().length > 0
  );
}

/**
 * Where to send a user immediately after a successful sign-in/sign-up.
 * Onboarding is offered while the profile is incomplete; a user who has
 * completed it (business name saved on the server) or skipped it (local
 * marker above) goes straight to the dashboard, so returning users are
 * not routed back into it on every sign-in.
 */
export function routeAfterAuth(user: ProfileLike | null | undefined): string {
  if (!user) return "/dashboard";
  if (hasCompletedProfile(user)) return "/dashboard";
  if (typeof user.id === "number" && hasSkippedOnboarding(user.id)) {
    return "/dashboard";
  }
  return "/onboarding";
}

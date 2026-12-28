import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth-context";
import { apiRequest } from "@/lib/queryClient";
import { markOnboardingSkipped } from "@/lib/onboarding";
import { Bot, ArrowRight } from "lucide-react";
import { GlassCard, GoldButton, GoldHeading, SfsContainer } from "@/components/sfs";

// Onboarding asks only for what the account can actually store.
// PATCH /api/user/profile accepts username, email and businessName —
// business name is the one onboarding answer with a server home, so it
// is the whole flow. (Earlier versions also asked for account type,
// niche and goals; none of those have anywhere to be saved — the users
// table has no columns for them and the profile endpoint does not
// accept them — so the questions were removed rather than pretend to
// save the answers.)
export default function Onboarding() {
  const [, setLocation] = useLocation();
  const { user, isLoading, updateUser } = useAuth();
  const [businessName, setBusinessName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // The /onboarding route is public in App.tsx, but the flow only makes
  // sense signed in — the save goes to the signed-in user's profile.
  useEffect(() => {
    if (!isLoading && !user) setLocation("/login");
  }, [isLoading, user, setLocation]);

  // Prefill from the account if a business name is already saved.
  useEffect(() => {
    if (user?.businessName) setBusinessName(user.businessName);
  }, [user?.businessName]);

  const canSave = businessName.trim().length > 0 && !saving;

  const handleFinish = async () => {
    const name = businessName.trim();
    if (!name || saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await apiRequest("PATCH", "/api/user/profile", {
        businessName: name,
      });
      const saved = (await res
        .json()
        .catch(() => null)) as { businessName?: string } | null;
      // The business name now lives on the server profile; mirror the
      // confirmed value into the local session copy the app reads
      // (dashboard greeting, sidebar workspace name).
      updateUser({
        businessName: saved?.businessName ?? name,
        onboardingComplete: true,
      });
      setLocation("/dashboard");
    } catch {
      // Nothing was saved — say so and stay here so the user can retry,
      // instead of the old behaviour of writing to localStorage only
      // and carrying on as if the account had been updated.
      setError(
        "We couldn't save your business name just now. Check your connection and try again — nothing was saved."
      );
      setSaving(false);
    }
  };

  const handleSkip = () => {
    // Skipping is recorded per user in localStorage (see
    // client/src/lib/onboarding.ts): the server has no onboarding flag
    // to store it against. Sign-in checks that marker, so a user who
    // skips is not routed back here on every login.
    if (user) markOnboardingSkipped(user.id);
    setLocation("/dashboard");
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10" style={{ fontFamily: "'Inter', sans-serif" }}>
      <SfsContainer className="max-w-lg w-full">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-3">
            <div className="w-9 h-9 rounded-xl bg-[var(--sf-gold)]/10 border border-[var(--sf-gold)]/30 flex items-center justify-center">
              <Bot className="w-5 h-5 text-[var(--sf-gold)]" />
            </div>
            <GoldHeading level={1} className="text-lg">SmartFlow Systems</GoldHeading>
          </div>
          <GoldHeading level={2} className="text-2xl mb-1">
            Let&apos;s set you up
          </GoldHeading>
          <p className="text-sm text-neutral-500">
            Tell us your business name — it&apos;s saved to your account and
            used across your workspace.
          </p>
        </div>

        {/* Card */}
        <GlassCard className="p-7 mb-5">
          <div>
            <label className="block text-xs text-neutral-400 font-medium uppercase tracking-widest mb-1.5">
              Business Name
            </label>
            <input
              type="text"
              placeholder="e.g. The Golden Barbers"
              value={businessName}
              maxLength={100}
              onChange={(e) => setBusinessName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && canSave) handleFinish();
              }}
              className="w-full bg-[var(--sf-black)] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-neutral-600 focus:outline-none focus:border-[var(--sf-gold)]/50 transition-colors"
            />
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-sm text-red-400 mt-5">
              {error}
            </div>
          )}
        </GlassCard>

        {/* Navigation */}
        <GoldButton
          onClick={handleFinish}
          disabled={!canSave}
          className="w-full disabled:opacity-40"
        >
          {saving ? "Saving..." : "Save and go to Dashboard"}
          {!saving && <ArrowRight className="ml-2 w-4 h-4" />}
        </GoldButton>

        <button
          onClick={handleSkip}
          className="block w-full text-center text-xs text-neutral-600 hover:text-neutral-400 mt-4 transition-colors"
        >
          Skip for now →
        </button>
      </SfsContainer>
    </div>
  );
}

import { useState } from "react";
import { Check, Crown, Zap, Bot, BarChart3, Infinity, ArrowLeft, Star, Loader2 } from "lucide-react";
import { useLocation, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { GlassCard, GoldButton, GhostButton, GoldHeading, GoldText, SfsContainer, SfsSection } from "@/components/sfs";

const plans = [
  {
    id: "free",
    name: "Starter",
    price: "£0",
    period: "/month",
    badge: null,
    description: "Get started with essential tools — no card required.",
    highlight: false,
    titleGold: false,
    features: [
      { text: "Up to 3 AI generations/day", icon: Bot },
      { text: "Caption & hashtag generator", icon: BarChart3 },
      { text: "Post builder & scheduler", icon: Zap },
      { text: "Free marketplace templates", icon: Star },
      { text: "Email support", icon: Check },
    ],
    cta: "Current Plan",
    ctaDisabled: true,
    stripePlan: null,
  },
  {
    id: "pro",
    name: "Pro",
    price: "£49",
    period: "/month",
    badge: "MOST POPULAR",
    description: "Unlimited AI content and internal scheduling tools. 14-day free trial.",
    highlight: true,
    titleGold: true,
    features: [
      { text: "Unlimited AI generations", icon: Infinity },
      { text: "Post builder & scheduler", icon: Zap },
      { text: "Premium templates", icon: Crown },
      { text: "Caption & hashtag generator", icon: BarChart3 },
      { text: "Email support", icon: Check },
    ],
    cta: "Start 14-Day Free Trial",
    ctaDisabled: false,
    stripePlan: "pro",
  },
  {
    id: "agency",
    name: "Agency",
    price: "£149",
    period: "/month",
    badge: "BEST VALUE",
    description: "Everything in Pro — the full premium toolkit in a single plan.",
    highlight: false,
    titleGold: false,
    features: [
      { text: "Everything in Pro", icon: Crown },
      { text: "Unlimited AI generations", icon: Infinity },
      { text: "Premium templates", icon: Star },
      { text: "Post builder & scheduler", icon: Zap },
      { text: "Email support", icon: Check },
    ],
    cta: "Start 14-Day Free Trial",
    ctaDisabled: false,
    stripePlan: "agency",
  },
];

interface UserProfile {
  id: number;
  username: string;
  email: string;
  businessName: string;
  isPremium: boolean;
  isAdmin: boolean;
}

export default function Subscribe() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);

  // The "Current Plan" marker follows the signed-in user's real plan
  // state, read from the same profile endpoint the Settings "Plan &
  // Billing" section uses. Signed-out visitors have no current plan, so
  // nothing is marked for them. Premium is a single state in the
  // product (both paid tiers set isPremium and unlock the same
  // features), so for a premium user both paid cards are their current
  // plan state — the profile cannot, and does not claim to, distinguish
  // Pro from Agency.
  const { data: profile, isLoading: profileLoading } = useQuery<UserProfile | null>({
    queryKey: ["/api/user/profile"],
    enabled: !!user,
  });
  const planState: "free" | "premium" | null = !user
    ? null
    : profileLoading
      ? null
      : profile
        ? profile.isPremium
          ? "premium"
          : "free"
        : user.isPremium
          ? "premium"
          : "free";
  const isCurrentPlan = (plan: (typeof plans)[0]) =>
    planState === "free"
      ? plan.id === "free"
      : planState === "premium"
        ? plan.stripePlan !== null
        : false;

  const handleCta = async (plan: typeof plans[0]) => {
    if (!plan.stripePlan || plan.ctaDisabled) return;

    // Buying requires a signed-in account — the payment is tied to the
    // account so the plan can be applied to it after checkout.
    if (!user) {
      setLocation("/login");
      return;
    }

    setLoadingPlan(plan.id);
    try {
      const res = await apiRequest("POST", "/api/billing/simple/create-checkout", {
        plan: plan.stripePlan,
      });
      const data = await res.json();
      window.location.href = data.url;
    } catch (err: any) {
      toast({ title: "Checkout failed", description: err.message, variant: "destructive" });
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <div className="min-h-screen" style={{ fontFamily: "'Inter', sans-serif" }}>
      <SfsSection>
        <SfsContainer className="max-w-6xl">

          <div className="mb-10">
            <GhostButton
              onClick={() => setLocation(user ? "/dashboard" : "/")}
              className="gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              {user ? "Back to Dashboard" : "Back to Home"}
            </GhostButton>
          </div>

          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 bg-[var(--sf-gold)]/10 text-[var(--sf-gold)] border border-[var(--sf-gold)]/30 rounded-full px-4 py-1.5 mb-4 text-xs font-semibold uppercase tracking-widest">
              Simple, Transparent Pricing
            </div>
            <GoldHeading level={1} className="text-4xl sm:text-5xl mb-4">
              Choose Your <GoldText>Plan</GoldText>
            </GoldHeading>
            <p className="text-lg text-neutral-400 max-w-2xl mx-auto">
              Start free, scale as you grow. All paid plans include a 14-day free trial — no card charged upfront.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {plans.map((plan) => (
              <GlassCard
                key={plan.name}
                className={`relative flex flex-col ${
                  plan.highlight
                    ? "ring-1 ring-[var(--sf-gold)]/40 shadow-[0_0_40px_rgba(255,215,0,0.1)] border-[var(--sf-gold)]/40"
                    : ""
                }`}
              >
                {plan.badge && (
                  <div className="absolute -top-3 left-0 right-0 flex justify-center">
                    <span className="bg-[var(--sf-gold)] text-[var(--sf-black)] font-bold px-4 py-1 text-xs rounded-full">
                      {plan.badge}
                    </span>
                  </div>
                )}

                <div className="pt-4 pb-4">
                  <GoldHeading
                    level={3}
                    className={`text-xl flex items-center gap-2 mb-1 font-bold ${plan.titleGold ? "" : "!text-white !bg-none"}`}
                    style={plan.titleGold ? undefined : { WebkitTextFillColor: "var(--sf-white)", backgroundClip: "initial" }}
                  >
                    <Crown className="w-5 h-5" />
                    {plan.name}
                  </GoldHeading>
                  <div className="flex items-end gap-1 mt-2">
                    <span className="text-4xl font-extrabold text-white">{plan.price}</span>
                    <span className="text-neutral-500 mb-1">{plan.period}</span>
                  </div>
                  <p className="text-neutral-400 text-sm mt-2">{plan.description}</p>
                </div>

                <div className="flex flex-col flex-1 gap-6">
                  <ul className="space-y-3 flex-1">
                    {plan.features.map(({ text, icon: Icon }) => (
                      <li key={text} className="flex items-center gap-3">
                        <Icon className="w-4 h-4 text-[var(--sf-gold)] flex-shrink-0" />
                        <span className="text-neutral-300 text-sm">{text}</span>
                      </li>
                    ))}
                  </ul>

                  {isCurrentPlan(plan) ? (
                    <button
                      disabled
                      className="w-full py-4 text-base bg-white/5 text-neutral-500 border border-white/10 rounded-xl cursor-default"
                    >
                      Current Plan
                    </button>
                  ) : plan.id === "free" ? (
                    planState === "premium" ? (
                      <button
                        disabled
                        className="w-full py-4 text-base bg-white/5 text-neutral-500 border border-white/10 rounded-xl cursor-default"
                      >
                        Free plan
                      </button>
                    ) : user ? (
                      <button
                        disabled
                        className="w-full py-4 text-base bg-white/5 text-neutral-500 border border-white/10 rounded-xl cursor-default"
                      >
                        Loading…
                      </button>
                    ) : (
                      <GoldButton
                        onClick={() => setLocation("/login")}
                        className="w-full py-4 text-base"
                      >
                        Get Started
                      </GoldButton>
                    )
                  ) : (
                    <GoldButton
                      onClick={() => handleCta(plan)}
                      disabled={loadingPlan !== null}
                      className={`w-full py-4 text-base disabled:opacity-60 ${plan.highlight ? "" : "!opacity-90 hover:!opacity-100"}`}
                    >
                      {loadingPlan === plan.id ? (
                        <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Redirecting...</>
                      ) : (
                        plan.cta
                      )}
                    </GoldButton>
                  )}
                </div>
              </GlassCard>
            ))}
          </div>

          <div className="mt-12 text-center space-y-2">
            <p className="text-neutral-500 text-sm">
              Secured by Stripe. SSL-encrypted billing. Cancel anytime.
            </p>
            <p className="text-neutral-600 text-sm">
              Need a custom quote?{" "}
              <button
                onClick={() => {
                  setLocation("/");
                  setTimeout(() => {
                    const el = document.getElementById("contact");
                    if (el) el.scrollIntoView({ behavior: "smooth" });
                  }, 100);
                }}
                className="text-[var(--sf-gold)]/70 underline hover:no-underline hover:text-[var(--sf-gold)] transition-colors"
              >
                Talk to us
              </button>
            </p>
            <p className="text-neutral-600 text-xs pt-2">
              <Link href="/terms" className="hover:text-[var(--sf-gold)] transition-colors">
                Terms of Service
              </Link>
              {" · "}
              <Link href="/privacy" className="hover:text-[var(--sf-gold)] transition-colors">
                Privacy Policy
              </Link>
            </p>
          </div>
        </SfsContainer>
      </SfsSection>
    </div>
  );
}

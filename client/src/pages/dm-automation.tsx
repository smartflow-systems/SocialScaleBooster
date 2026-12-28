import { Link } from "wouter";
import { MessageSquare, ArrowLeft, MessagesSquare, Bot, HelpCircle } from "lucide-react";
import { GlassCard, GoldHeading, SfsContainer, FadeInUp, type FadeStagger } from "@/components/sfs";

const FLOWS = [
  { id: "welcome", name: "Welcome Message", description: "Send a friendly greeting to every new follower.", Icon: MessagesSquare },
  { id: "keyword", name: "Keyword Reply", description: "Auto-respond when a DM contains words like 'price' or 'order'.", Icon: Bot },
  { id: "faq", name: "FAQ Bot", description: "Answer common questions instantly using your saved replies.", Icon: HelpCircle },
];

export default function DMAutomation() {
  return (
    <div className="min-h-screen bg-[var(--sf-black)] text-white">
      <SfsContainer className="max-w-4xl mx-auto px-4 py-8">
        <Link href="/dashboard" className="inline-flex items-center gap-2 text-[var(--sf-gold)] hover:text-[var(--sf-gold-2)] transition-colors mb-8">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </Link>
        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 bg-gradient-to-br from-[var(--sf-gold)] to-[var(--sf-gold-2)] rounded-xl flex items-center justify-center shadow-[var(--sf-glow-gold-sm)]">
            <MessageSquare className="w-6 h-6 text-[var(--sf-black)]" />
          </div>
          <div>
            <GoldHeading level={1} className="text-2xl font-bold">DM Automation</GoldHeading>
            <p className="text-neutral-400 text-sm">Automated direct-message replies — not yet available</p>
          </div>
        </div>
        <GlassCard className="p-6 mb-6">
          <GoldHeading level={2} className="text-lg font-semibold mb-2">Not yet available</GoldHeading>
          <p className="text-sm text-neutral-400">
            DM Automation doesn't run yet. The flows below are a preview of what's planned — nothing here
            sends or replies to messages, and no settings are saved.
          </p>
        </GlassCard>
        <div className="space-y-4">
          {FLOWS.map((f, i) => {
            const stagger = (Math.min(i + 1, 6) as FadeStagger);
            const Icon = f.Icon;
            return (
              <FadeInUp key={f.id} stagger={stagger}>
                <GlassCard className="p-5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-[var(--sf-gold)]/15 border border-[var(--sf-gold)]/30 flex items-center justify-center flex-shrink-0">
                        <Icon className="w-5 h-5 text-[var(--sf-gold)]" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-white">{f.name}</h3>
                        <p className="text-sm text-neutral-400">{f.description}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled
                      className="px-4 py-2 rounded-lg border border-white/10 text-neutral-500 cursor-not-allowed text-sm whitespace-nowrap"
                    >
                      Enable (not yet available)
                    </button>
                  </div>
                </GlassCard>
              </FadeInUp>
            );
          })}
        </div>
      </SfsContainer>
    </div>
  );
}

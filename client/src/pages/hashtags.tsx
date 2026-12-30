import { useState } from "react";
import { Link } from "wouter";
import { Hash, ArrowLeft, Send, Copy, Loader2, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { aiGenerateRequest, toastAiGenerateError } from "@/lib/ai-generate";
import { GlassCard, GoldButton, GhostButton, GoldHeading, SfsContainer } from "@/components/sfs";

const PLATFORMS = [
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "twitter", label: "Twitter / X" },
  { value: "tiktok", label: "TikTok" },
  { value: "linkedin", label: "LinkedIn" },
];

const INDUSTRIES = [
  "E-commerce", "Beauty & Skincare", "Fashion", "Fitness & Health",
  "Technology", "Real Estate", "Food & Restaurant", "Travel",
  "Finance", "Education", "Entertainment", "Other"
];

export default function Hashtags() {
  const { toast } = useToast();
  const [topic, setTopic] = useState("");
  const [platform, setPlatform] = useState("instagram");
  const [count, setCount] = useState(15);
  const [industry, setIndustry] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [tokensUsed, setTokensUsed] = useState(0);

  const handleGenerate = async () => {
    if (!topic.trim()) {
      toast({ title: "Please enter a topic", variant: "destructive" });
      return;
    }
    setLoading(true);
    setResult("");
    try {
      const data = await aiGenerateRequest("/api/ai/simple/generate-hashtags", { topic, count, platform, industry: industry || undefined });
      setResult(data.content);
      setTokensUsed(data.tokensUsed);
    } catch (err: any) {
      toastAiGenerateError(toast, err);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(result);
    toast({ title: "Copied to clipboard" });
  };

  return (
    <div className="min-h-screen bg-[var(--sf-black)] text-[#f3eee6]">
      <SfsContainer className="max-w-5xl mx-auto px-4 py-8">
        <Link href="/dashboard" className="inline-flex items-center gap-2 text-[var(--sf-gold)] hover:text-[var(--sf-gold-2)] transition-colors mb-8">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </Link>

        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 bg-gradient-to-br from-[var(--sf-gold)] to-[var(--sf-gold-2)] rounded-xl flex items-center justify-center shadow-[var(--sf-glow-gold-sm)]">
            <Hash className="w-6 h-6 text-[var(--sf-black)]" />
          </div>
          <div>
            <GoldHeading level={1} className="text-2xl font-bold">Hashtag Research</GoldHeading>
            <p className="text-[#a89e8d] text-sm">AI-powered hashtag suggestions to maximize your reach</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <GlassCard className="p-6">
            <h2 className="text-[#f3eee6] font-semibold mb-4 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--sf-gold)]" />
              Find Hashtags
            </h2>

            <div className="space-y-4">
              <div>
                <label className="text-sm text-[#a89e8d] mb-1 block">Topic / Niche</label>
                <textarea
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="What is your content about? e.g. 'Organic skincare products for sensitive skin'"
                  className="w-full bg-[var(--sf-black)] border border-[var(--sf-gold)]/20 rounded-lg px-4 py-3 text-[#f3eee6] placeholder:text-[#8a8071] focus:outline-none focus:border-[var(--sf-gold)]/50 resize-none h-24"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-[#a89e8d] mb-1 block">Platform</label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    className="w-full bg-[var(--sf-black)] border border-[var(--sf-gold)]/20 rounded-lg px-4 py-2.5 text-[#f3eee6] focus:outline-none focus:border-[var(--sf-gold)]/50"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm text-[#a89e8d] mb-1 block">Number of Hashtags</label>
                  <select
                    value={count}
                    onChange={(e) => setCount(Number(e.target.value))}
                    className="w-full bg-[var(--sf-black)] border border-[var(--sf-gold)]/20 rounded-lg px-4 py-2.5 text-[#f3eee6] focus:outline-none focus:border-[var(--sf-gold)]/50"
                  >
                    <option value={5}>5 hashtags</option>
                    <option value={10}>10 hashtags</option>
                    <option value={15}>15 hashtags</option>
                    <option value={20}>20 hashtags</option>
                    <option value={30}>30 hashtags</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-sm text-[#a89e8d] mb-1 block">Industry (optional)</label>
                <select
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="w-full bg-[var(--sf-black)] border border-[var(--sf-gold)]/20 rounded-lg px-4 py-2.5 text-[#f3eee6] focus:outline-none focus:border-[var(--sf-gold)]/50"
                >
                  <option value="">Select industry...</option>
                  {INDUSTRIES.map((i) => (
                    <option key={i} value={i}>{i}</option>
                  ))}
                </select>
              </div>

              <GoldButton
                onClick={handleGenerate}
                disabled={loading || !topic.trim()}
                className="w-full py-3 disabled:opacity-50"
              >
                {loading ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Researching...</>
                ) : (
                  <><Send className="w-4 h-4 mr-2" /> Find Hashtags</>
                )}
              </GoldButton>
            </div>
          </GlassCard>

          <GlassCard className="p-6 min-h-[350px] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[#f3eee6] font-semibold">Suggested Hashtags</h2>
              {result && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#a89e8d]">{tokensUsed} tokens</span>
                  <GhostButton onClick={copyToClipboard} className="!py-1.5 !px-3 text-xs">
                    <Copy className="w-3.5 h-3.5 mr-1" /> Copy All
                  </GhostButton>
                </div>
              )}
            </div>

            {loading ? (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center">
                  <Loader2 className="w-8 h-8 text-[var(--sf-gold)] animate-spin mx-auto mb-3" />
                  <p className="text-[#a89e8d] text-sm">Finding the best hashtags...</p>
                </div>
              </div>
            ) : result ? (
              <div className="flex-1">
                <div className="bg-[var(--sf-black)] rounded-lg p-4 border border-[var(--sf-gold)]/10">
                  <p className="text-[var(--sf-gold)] whitespace-pre-wrap leading-loose text-lg">{result}</p>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center">
                  <Hash className="w-12 h-12 text-[var(--sf-gold)]/30 mx-auto mb-3" />
                  <p className="text-[#a89e8d] text-sm">Your hashtags will appear here</p>
                  <p className="text-[#8a8071] text-xs mt-1">Enter a topic and click Find Hashtags</p>
                </div>
              </div>
            )}
          </GlassCard>
        </div>
      </SfsContainer>
    </div>
  );
}

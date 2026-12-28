import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import {
  Globe, ArrowLeft, Plus, CheckCircle2, XCircle, AlertCircle,
  Trash2, RefreshCw, Loader2, ChevronDown, ChevronUp, KeyRound, AtSign, Linkedin,
  ExternalLink,
} from "lucide-react";
import { SiInstagram, SiTiktok, SiFacebook, SiX, SiYoutube } from "react-icons/si";
import { GlassCard, GoldButton, GhostButton, GoldHeading, SfsContainer } from "@/components/sfs";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { SocialAccount } from "@shared/schema";

const PLATFORMS = [
  { value: "instagram", label: "Instagram", Icon: SiInstagram, color: "#E1306C" },
  { value: "tiktok", label: "TikTok", Icon: SiTiktok, color: "#ffffff" },
  { value: "facebook", label: "Facebook", Icon: SiFacebook, color: "#1877F2" },
  { value: "twitter", label: "Twitter / X", Icon: SiX, color: "#ffffff" },
  { value: "youtube", label: "YouTube", Icon: SiYoutube, color: "#FF0000" },
  { value: "linkedin", label: "LinkedIn", Icon: Linkedin, color: "#0A66C2" },
];

function getPlatform(value: string) {
  return PLATFORMS.find((p) => p.value === value) ?? {
    value,
    label: value,
    Icon: Globe,
    color: "#FFD700",
  };
}

type TokenHealth = "ok" | "expiring_soon" | "expired" | "unknown";
type SafeAccount = SocialAccount & {
  hasCredentials?: boolean;
  tokenHealth?: TokenHealth;
  reconnectRequired?: boolean;
};

function MetaConnectButton() {
  const { toast } = useToast();
  const [connecting, setConnecting] = useState(false);

  const handleConnect = async () => {
    setConnecting(true);
    try {
      const res = await fetch("/api/oauth/meta/connect", {
        headers: { Authorization: `Bearer ${localStorage.getItem("sfs_token")}` },
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message ?? "Failed to start OAuth");
      }
      const { url } = await res.json();
      window.location.href = url;
    } catch (err: any) {
      setConnecting(false);
      toast({ title: "Couldn't connect Facebook", description: err.message, variant: "destructive" });
    }
  };

  return (
    <button
      onClick={handleConnect}
      disabled={connecting}
      className="flex items-center gap-3 w-full px-4 py-3 rounded-xl border border-[#1877F2]/40 bg-[#1877F2]/8 hover:bg-[#1877F2]/15 hover:border-[#1877F2]/60 transition-all group disabled:opacity-60"
    >
      <div className="w-9 h-9 rounded-lg bg-[#1877F2]/20 border border-[#1877F2]/30 flex items-center justify-center flex-shrink-0">
        {connecting ? (
          <Loader2 className="w-4 h-4 text-[#1877F2] animate-spin" />
        ) : (
          <SiFacebook size={18} style={{ color: "#1877F2" }} />
        )}
      </div>
      <div className="text-left flex-1">
        <p className="text-white text-sm font-semibold">Connect with Meta</p>
        <p className="text-neutral-400 text-xs">Facebook Pages</p>
      </div>
      <ExternalLink className="w-3.5 h-3.5 text-neutral-500 group-hover:text-[#1877F2] transition-colors" />
    </button>
  );
}

function StatusBadge({ status, tokenHealth }: { status: string | null; tokenHealth?: TokenHealth }) {
  if (status === "needs_reconnect" || tokenHealth === "expired") {
    return (
      <span className="flex items-center gap-1.5 text-xs font-medium text-red-400">
        <AlertCircle className="w-3.5 h-3.5" /> Reconnect needed
      </span>
    );
  }
  if (tokenHealth === "expiring_soon") {
    return (
      <span className="flex items-center gap-1.5 text-xs font-medium text-amber-400">
        <AlertCircle className="w-3.5 h-3.5" /> Expiring soon
      </span>
    );
  }
  if (status === "active") {
    return (
      <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
        <CheckCircle2 className="w-3.5 h-3.5" /> Connected
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="flex items-center gap-1.5 text-xs font-medium text-red-400">
        <XCircle className="w-3.5 h-3.5" /> Error
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-xs font-medium text-neutral-400">
      <AlertCircle className="w-3.5 h-3.5" /> Disconnected
    </span>
  );
}

function AddAccountModal({ onClose }: { onClose: () => void }) {
  const { toast } = useToast();
  const [platform, setPlatform] = useState("facebook");
  const [accountName, setAccountName] = useState("");
  const [accountHandle, setAccountHandle] = useState("");
  const [credentialType, setCredentialType] = useState("api_key");
  const [apiKey, setApiKey] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [showCreds, setShowCreds] = useState(false);

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/social-accounts", {
        platform,
        accountName,
        accountHandle: accountHandle || undefined,
        credentialType,
        apiKey: credentialType === "api_key" ? apiKey : undefined,
        accessToken: credentialType === "access_token" ? accessToken : undefined,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/social-accounts"] });
      toast({ title: "Account connected!", description: `${getPlatform(platform).label} account added successfully.` });
      onClose();
    },
    onError: (err: any) => {
      toast({ title: "Failed to add account", description: err.message, variant: "destructive" });
    },
  });

  const canSubmit = accountName.trim() && (credentialType === "api_key" ? apiKey.trim() : accessToken.trim());

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <GlassCard className="p-6 w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[var(--sf-gold)]/10 border border-[var(--sf-gold)]/30 flex items-center justify-center">
              <Globe className="w-4 h-4 text-[var(--sf-gold)]" />
            </div>
            <h2 className="text-white font-semibold text-lg">Connect Account</h2>
          </div>
          <button onClick={onClose} className="text-neutral-500 hover:text-white transition-colors text-xl leading-none">&times;</button>
        </div>

        <div className="space-y-4">
          {/* Platform */}
          <div>
            <label className="text-xs text-neutral-400 uppercase tracking-wider mb-2 block">Platform</label>
            <div className="grid grid-cols-3 gap-2">
              {PLATFORMS.map(({ value, label, Icon, color }) => {
                const available = value === "facebook";
                return (
                  <button
                    key={value}
                    onClick={() => setPlatform(value)}
                    disabled={!available}
                    className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-all text-xs font-medium ${
                      !available
                        ? "border-white/5 text-neutral-600 cursor-not-allowed opacity-60"
                        : platform === value
                          ? "border-[var(--sf-gold)]/60 bg-[var(--sf-gold)]/10 text-white"
                          : "border-white/10 text-neutral-400 hover:border-white/20 hover:text-white"
                    }`}
                  >
                    <Icon size={18} style={{ color: available && platform === value ? color : undefined }} />
                    {label}
                    {!available && (
                      <span className="text-[10px] font-normal text-neutral-500">(not yet available)</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Account name */}
          <div>
            <label className="text-sm text-neutral-400 mb-1.5 block">Account Label *</label>
            <input
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="e.g. Main Store, Personal Brand"
              className="w-full bg-[var(--sf-black)] border border-[var(--sf-gold)]/20 rounded-lg px-4 py-2.5 text-white placeholder:text-neutral-400/50 focus:outline-none focus:border-[var(--sf-gold)]/50"
            />
          </div>

          {/* Handle */}
          <div>
            <label className="text-sm text-neutral-400 mb-1.5 flex items-center gap-1.5">
              <AtSign className="w-3.5 h-3.5" /> Username / Handle <span className="text-neutral-400/50 text-xs">(optional)</span>
            </label>
            <input
              value={accountHandle}
              onChange={(e) => setAccountHandle(e.target.value)}
              placeholder="@yourbrand"
              className="w-full bg-[var(--sf-black)] border border-[var(--sf-gold)]/20 rounded-lg px-4 py-2.5 text-white placeholder:text-neutral-400/50 focus:outline-none focus:border-[var(--sf-gold)]/50"
            />
          </div>

          {/* Credentials */}
          <div>
            <button
              onClick={() => setShowCreds((v) => !v)}
              className="flex items-center gap-2 text-sm text-[var(--sf-gold)] hover:text-[var(--sf-gold-2)] transition-colors mb-2"
            >
              <KeyRound className="w-4 h-4" />
              API Credentials
              {showCreds ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            {showCreds && (
              <div className="space-y-3 bg-[var(--sf-black)]/50 border border-[var(--sf-gold)]/10 rounded-xl p-4">
                <div>
                  <label className="text-sm text-neutral-400 mb-1.5 block">Credential Type</label>
                  <select
                    value={credentialType}
                    onChange={(e) => setCredentialType(e.target.value)}
                    className="w-full bg-[var(--sf-black)] border border-[var(--sf-gold)]/20 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-[var(--sf-gold)]/50"
                  >
                    <option value="api_key">API Key</option>
                    <option value="access_token">Access Token</option>
                    <option value="oauth">OAuth</option>
                  </select>
                </div>
                {credentialType === "api_key" && (
                  <div>
                    <label className="text-sm text-neutral-400 mb-1.5 block">API Key *</label>
                    <input
                      type="password"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="Paste your API key here"
                      className="w-full bg-[var(--sf-black)] border border-[var(--sf-gold)]/20 rounded-lg px-4 py-2.5 text-white placeholder:text-neutral-400/50 focus:outline-none focus:border-[var(--sf-gold)]/50 font-mono text-sm"
                    />
                  </div>
                )}
                {credentialType === "access_token" && (
                  <div>
                    <label className="text-sm text-neutral-400 mb-1.5 block">Access Token *</label>
                    <input
                      type="password"
                      value={accessToken}
                      onChange={(e) => setAccessToken(e.target.value)}
                      placeholder="Paste your access token here"
                      className="w-full bg-[var(--sf-black)] border border-[var(--sf-gold)]/20 rounded-lg px-4 py-2.5 text-white placeholder:text-neutral-400/50 focus:outline-none focus:border-[var(--sf-gold)]/50 font-mono text-sm"
                    />
                  </div>
                )}
                {credentialType === "oauth" && (
                  <p className="text-xs text-neutral-400 bg-neutral-900/60 rounded-lg px-4 py-3">
                    OAuth connections will be set up via the platform's authorisation flow. Credentials will be stored securely after you complete the flow.
                  </p>
                )}
                <p className="text-[10px] text-neutral-400/50">
                  Credentials are encrypted with AES-256-GCM before storage and never exposed in plain text.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <GhostButton onClick={onClose} className="flex-1">
            Cancel
          </GhostButton>
          <GoldButton
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || !canSubmit}
            className="flex-1 inline-flex items-center justify-center disabled:opacity-50"
          >
            {mutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Connect Account"}
          </GoldButton>
        </div>
      </GlassCard>
    </div>
  );
}

function AccountCard({ account }: { account: SafeAccount }) {
  const { toast } = useToast();
  const plat = getPlatform(account.platform);
  const { Icon, color } = plat;

  const verifyMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/social-accounts/${account.id}/verify`);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/social-accounts"] });
      toast({ title: data.status === "active" ? "Connection verified!" : "Verification failed", description: data.message, variant: data.status === "active" ? "default" : "destructive" });
    },
    onError: (err: any) => {
      toast({ title: "Verification failed", description: err.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/social-accounts/${account.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/social-accounts"] });
      toast({ title: "Account disconnected" });
    },
    onError: (err: any) => {
      toast({ title: "Failed to disconnect", description: err.message, variant: "destructive" });
    },
  });

  return (
    <GlassCard className="p-5 hover:!border-[var(--sf-gold)]/30 transition-all">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4 flex-1 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-black/40 border border-white/10 flex items-center justify-center flex-shrink-0">
            <Icon size={22} style={{ color }} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-white font-semibold text-sm truncate">{account.accountName}</p>
            {account.accountHandle && (
              <p className="text-neutral-400 text-xs mt-0.5 truncate">@{account.accountHandle.replace(/^@/, "")}</p>
            )}
            <div className="flex items-center gap-3 mt-1.5">
              <StatusBadge status={account.status} tokenHealth={account.tokenHealth} />
              <span className="text-neutral-400/50 text-xs">{plat.label}</span>
              {account.lastVerified && (
                <span className="text-neutral-400/40 text-xs hidden sm:block">
                  Verified {new Date(account.lastVerified).toLocaleDateString()}
                </span>
              )}
            </div>
            {account.lastError && account.status === "error" && (
              <p className="text-red-400/80 text-xs mt-1.5 bg-red-500/5 border border-red-500/10 rounded px-2 py-1">{account.lastError}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <GhostButton
            onClick={() => verifyMutation.mutate()}
            disabled={verifyMutation.isPending}
            className="inline-flex items-center justify-center text-xs px-3"
          >
            {verifyMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span className="ml-1.5 hidden sm:inline">Test</span>
          </GhostButton>
          <GhostButton
            onClick={() => deleteMutation.mutate()}
            disabled={deleteMutation.isPending}
            className="inline-flex items-center justify-center text-xs px-3 !text-red-400 hover:!text-red-300"
          >
            {deleteMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" />
            )}
            <span className="ml-1.5 hidden sm:inline">Remove</span>
          </GhostButton>
        </div>
      </div>
    </GlassCard>
  );
}

export default function Accounts() {
  const [showAdd, setShowAdd] = useState(false);
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const { data: accounts = [], isLoading } = useQuery<SafeAccount[]>({
    queryKey: ["/api/social-accounts"],
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const success = params.get("oauth_success");
    const error = params.get("oauth_error");

    if (success === "meta") {
      toast({
        title: "Meta account connected!",
        description: "Your Facebook Pages have been linked successfully.",
      });
      setLocation("/accounts");
    } else if (error) {
      toast({
        title: "Connection failed",
        description: decodeURIComponent(error),
        variant: "destructive",
      });
      setLocation("/accounts");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const byPlatform: Record<string, SafeAccount[]> = {};
  for (const acct of accounts) {
    if (!byPlatform[acct.platform]) byPlatform[acct.platform] = [];
    byPlatform[acct.platform].push(acct);
  }

  const activeCount = accounts.filter((a) => a.status === "active").length;

  return (
    <div className="min-h-screen bg-[var(--sf-black)] text-white">
      <SfsContainer className="max-w-4xl mx-auto px-4 py-8">
        <Link href="/dashboard" className="inline-flex items-center gap-2 text-[var(--sf-gold)] hover:text-[var(--sf-gold-2)] transition-colors mb-8">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </Link>

        {/* Header */}
        <div className="flex items-start justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-[var(--sf-gold)] to-[var(--sf-gold-2)] rounded-xl flex items-center justify-center shadow-[var(--sf-glow-gold-sm)]">
              <Globe className="w-6 h-6 text-[var(--sf-black)]" />
            </div>
            <div>
              <GoldHeading level={1} className="text-2xl font-bold">Connected Accounts</GoldHeading>
              <p className="text-neutral-400 text-sm">
                {accounts.length > 0
                  ? `${accounts.length} account${accounts.length !== 1 ? "s" : ""} · ${activeCount} active`
                  : "Link your social media profiles to get started"}
              </p>
            </div>
          </div>
          <GoldButton
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Connect Account</span>
            <span className="sm:hidden">Add</span>
          </GoldButton>
        </div>

        {/* Stats row */}
        {accounts.length > 0 && (
          <div className="grid grid-cols-3 gap-4 mb-8">
            {[
              { label: "Total Accounts", value: accounts.length },
              { label: "Active", value: accounts.filter((a) => a.status === "active").length },
              { label: "Platforms", value: Object.keys(byPlatform).length },
            ].map(({ label, value }) => (
              <GlassCard key={label} className="p-4 text-center">
                <p className="text-2xl font-bold text-[var(--sf-gold)]">{value}</p>
                <p className="text-neutral-400 text-xs mt-1">{label}</p>
              </GlassCard>
            ))}
          </div>
        )}

        {/* Quick-connect: Meta OAuth */}
        <div className="mb-6 border border-white/8 rounded-xl p-4 bg-white/[0.02]">
          <p className="text-xs text-neutral-500 uppercase tracking-wider mb-3 font-medium">One-click connect</p>
          <MetaConnectButton />
          <p className="text-[11px] text-neutral-600 mt-2 px-1">
            Securely authorise SmartFlow to manage your Facebook Pages via Meta's official OAuth.
          </p>
        </div>

        {/* Account list */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-[var(--sf-gold)] animate-spin" />
          </div>
        ) : accounts.length === 0 ? (
          <GlassCard className="p-12 text-center">
            <div className="flex justify-center gap-3 mb-5">
              {[SiInstagram, SiTiktok, SiFacebook, SiX].map((Icon, i) => (
                <div key={i} className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                  <Icon size={18} className="text-neutral-500" />
                </div>
              ))}
            </div>
            <GoldHeading level={2} className="text-xl font-semibold mb-2">No accounts connected yet</GoldHeading>
            <p className="text-neutral-400 max-w-sm mx-auto mb-6 text-sm">
              Use "Connect with Meta" above to link Facebook Pages instantly. Other platforms are not yet available.
            </p>
            <GoldButton
              onClick={() => setShowAdd(true)}
              className="inline-flex items-center justify-center"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Manually
            </GoldButton>
          </GlassCard>
        ) : (
          <div className="space-y-3">
            {accounts.map((account) => (
              <AccountCard key={account.id} account={account} />
            ))}
          </div>
        )}

        {/* Platform tiles */}
        {accounts.length > 0 && (
          <div className="mt-10">
            <h2 className="text-white font-semibold mb-4">Platforms</h2>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
              {PLATFORMS.map(({ value, label, Icon, color }) => {
                const connected = byPlatform[value]?.length ?? 0;
                const available = value === "facebook";
                return (
                  <button
                    key={value}
                    onClick={() => setShowAdd(true)}
                    disabled={!available}
                    className={available
                      ? "flex flex-col items-center gap-2 p-4 border border-white/10 rounded-xl hover:border-[var(--sf-gold)]/30 hover:bg-[var(--sf-gold)]/5 transition-all group"
                      : "flex flex-col items-center gap-2 p-4 border border-white/5 rounded-xl opacity-60 cursor-not-allowed"}
                  >
                    <Icon size={24} style={{ color }} className={available ? "opacity-80 group-hover:opacity-100 transition-opacity" : "opacity-50"} />
                    <span className={`text-xs ${available ? "text-neutral-400 group-hover:text-white transition-colors" : "text-neutral-500"}`}>{label}</span>
                    {!available && (
                      <span className="text-[10px] text-neutral-500">(not yet available)</span>
                    )}
                    {connected > 0 && (
                      <span className="text-[10px] text-emerald-400 font-medium">{connected} linked</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </SfsContainer>

      {showAdd && <AddAccountModal onClose={() => setShowAdd(false)} />}
    </div>
  );
}

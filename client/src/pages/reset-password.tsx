import { useState } from "react";
import { useLocation, Link } from "wouter";
import { Eye, EyeOff, ArrowRight, CheckCircle2 } from "lucide-react";
import { SfsContainer } from "@/components/sfs";
import { SsbLogo } from "@/components/public/PublicHeader";
import "@/styles/public.css";

function readTokenFromQuery(): string {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("token") ?? "";
}

export default function ResetPassword() {
  const [, setLocation] = useLocation();
  const [token] = useState(readTokenFromQuery);
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || data.error || "This reset link is invalid or has expired.");
      } else {
        setDone(true);
      }
    } catch {
      setError("Unable to connect. Please check your internet connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="em-page min-h-screen flex items-center justify-center px-4 py-10">
      <SfsContainer className="max-w-md w-full">
        <div className="text-center mb-8">
          <button onClick={() => setLocation("/")} className="inline-flex items-center justify-center" aria-label="SocialScaleBooster home">
            <SsbLogo />
          </button>
          <p className="text-[#a89e8d] text-sm mt-3">
            Choose a new password for your account.
          </p>
        </div>

        <div className="em-card p-8">
          {done ? (
            <div className="text-center space-y-4">
              <CheckCircle2 className="w-10 h-10 text-[#f4c20d] mx-auto" />
              <p className="text-sm text-[#f3eee6]">Your password has been updated.</p>
              <Link href="/login" className="em-btn-primary w-full py-3 text-base inline-flex items-center justify-center">
                Sign In
                <ArrowRight className="ml-2 w-4 h-4" />
              </Link>
            </div>
          ) : !token ? (
            <div className="text-center space-y-4">
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-sm text-red-400">
                This reset link is invalid or has expired.
              </div>
              <Link href="/forgot-password" className="em-btn-primary w-full py-3 text-base inline-flex items-center justify-center">
                Request a New Reset Link
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-[#a89e8d] font-medium uppercase tracking-widest mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="em-input !pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6f6656] hover:text-[#a89e8d]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-[#6f6656] mt-1.5">At least 8 characters</p>
              </div>

              {error && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-sm text-red-400">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="em-btn-primary w-full py-3 text-base mt-2 inline-flex items-center justify-center"
              >
                {loading ? "Please wait..." : "Set New Password"}
                {!loading && <ArrowRight className="ml-2 w-4 h-4" />}
              </button>
            </form>
          )}
        </div>
      </SfsContainer>
    </div>
  );
}

import { useState } from "react";
import { useLocation, Link } from "wouter";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { SfsContainer } from "@/components/sfs";
import { SsbLogo } from "@/components/public/PublicHeader";
import "@/styles/public.css";

export default function ForgotPassword() {
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || data.message || "Something went wrong. Please try again.");
      } else {
        // The server always answers the same way, whether or not the
        // email matches an account — mirror that neutrality here.
        setSubmitted(true);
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
            Forgot your password? Enter your account email and we will help you reset it.
          </p>
        </div>

        <div className="em-card p-8">
          {submitted ? (
            <div className="text-center space-y-4">
              <CheckCircle2 className="w-10 h-10 text-[#f4c20d] mx-auto" />
              <p className="text-sm text-[#f3eee6]">
                If an account matches that email, reset instructions will be sent.
              </p>
              <p className="text-xs text-[#a89e8d]">
                The link in that email works for 60 minutes and can only be used once.
              </p>
              <Link href="/login" className="em-btn-primary w-full py-3 text-base inline-flex items-center justify-center">
                Back to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-[#a89e8d] font-medium uppercase tracking-widest mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="em-input"
                />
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
                {loading ? "Please wait..." : "Send Reset Instructions"}
                {!loading && <ArrowRight className="ml-2 w-4 h-4" />}
              </button>

              <p className="text-center text-xs text-[#6f6656]">
                Remembered it after all?{" "}
                <Link href="/login" className="text-[#a89e8d] hover:text-[#f4c20d] underline underline-offset-2 decoration-[#3a352c] transition-colors">
                  Sign in
                </Link>
              </p>
            </form>
          )}
        </div>
      </SfsContainer>
    </div>
  );
}

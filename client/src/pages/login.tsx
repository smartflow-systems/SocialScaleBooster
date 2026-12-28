import { useState, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { useAuth } from "@/lib/auth-context";
import { routeAfterAuth } from "@/lib/onboarding";
import { Bot, Eye, EyeOff, ArrowRight, CheckCircle2 } from "lucide-react";
import { GlassCard, GoldButton, GoldHeading, SfsContainer } from "@/components/sfs";

function GoogleIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29a12 12 0 0 0 0 10.76l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42A11.98 11.98 0 0 0 12 0 12 12 0 0 0 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z" />
    </svg>
  );
}

export default function Login() {
  const [, setLocation] = useLocation();
  const { login } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [googleEnabled, setGoogleEnabled] = useState(false);
  // For sign-in we send email; for register we send username + email + password

  useEffect(() => {
    // Google sign-in handoff: the server redirects back to
    // /login#token=...&user=... (URL fragment, so it never reaches a
    // server log) or /login#google_error=... when it fails.
    const hash = window.location.hash.startsWith("#")
      ? window.location.hash.slice(1)
      : "";
    if (hash) {
      const params = new URLSearchParams(hash);
      const googleError = params.get("google_error");
      const token = params.get("token");
      const userJson = params.get("user");
      if (googleError || token || userJson) {
        window.history.replaceState(null, "", window.location.pathname);
      }
      if (googleError) {
        setError(googleError);
      } else if (token && userJson) {
        try {
          const googleUser = JSON.parse(userJson);
          login(token, googleUser);
          setLocation(routeAfterAuth(googleUser));
          return;
        } catch {
          setError("Google sign-in failed. Please try again.");
        }
      }
    }
    // Show the Google button only when the server has it configured
    fetch("/api/auth/google/config")
      .then((res) => res.json())
      .then((data) => setGoogleEnabled(Boolean(data.enabled)))
      .catch(() => setGoogleEnabled(false));
  }, [login, setLocation]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    // Registration enforces the same 8+ password rule as Settings
    // change-password; catch it here so the message is clear before the
    // server has to reject the attempt.
    if (!isLogin && form.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setLoading(true);

    const endpoint = isLogin ? "/api/auth/login" : "/api/auth/register";
    const body = isLogin
      ? { email: form.email, password: form.password }
      : { username: form.username, email: form.email, password: form.password };

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.message || data.error || "Something went wrong. Please try again.");
      } else {
        login(data.token, data.user);
        // First sign-ins with an incomplete profile (no business name
        // saved yet) are offered onboarding once; everyone else — and
        // anyone who skipped it — goes straight to the dashboard.
        // See client/src/lib/onboarding.ts.
        setLocation(routeAfterAuth(data.user));
      }
    } catch {
      setError("Unable to connect. Please check your internet connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10" style={{ fontFamily: "'Inter', sans-serif" }}>
      <SfsContainer className="max-w-md w-full">
        {/* Logo */}
        <div className="text-center mb-8">
          <button onClick={() => setLocation("/")} className="inline-flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-xl bg-[var(--sf-gold)]/10 border border-[var(--sf-gold)]/30 flex items-center justify-center">
              <Bot className="w-6 h-6 text-[var(--sf-gold)]" />
            </div>
            <GoldHeading level={1} className="text-xl">SmartFlow Systems</GoldHeading>
          </button>
          <p className="text-neutral-500 text-sm mt-2">
            {isLogin ? "Welcome back. Sign in to your account." : "Create your account and get started in minutes."}
          </p>
        </div>

        {/* Card */}
        <GlassCard className="p-8">
          {/* Tab toggle */}
          <div className="flex bg-[var(--sf-black)] rounded-xl p-1 mb-7">
            {["Sign In", "Create Account"].map((label, i) => (
              <button
                key={label}
                onClick={() => { setIsLogin(i === 0); setError(""); }}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                  (i === 0) === isLogin
                    ? "bg-[var(--sf-gold)] text-[var(--sf-black)]"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {googleEnabled && (
            <div className="mb-6">
              <a
                href="/api/auth/google"
                className="w-full py-3 rounded-xl bg-white text-neutral-800 text-sm font-semibold flex items-center justify-center gap-3 hover:bg-neutral-100 transition-colors"
              >
                <GoogleIcon />
                Continue with Google
              </a>
              <div className="flex items-center gap-3 mt-5">
                <div className="flex-1 h-px bg-white/10" />
                <span className="text-[11px] text-neutral-500 uppercase tracking-widest">or</span>
                <div className="flex-1 h-px bg-white/10" />
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <label className="block text-xs text-neutral-400 font-medium uppercase tracking-widest mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  placeholder="yourname"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="w-full bg-[var(--sf-black)] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-neutral-600 focus:outline-none focus:border-[var(--sf-gold)]/50 transition-colors"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-neutral-400 font-medium uppercase tracking-widest mb-1.5">
                Email
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="you@company.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full bg-[var(--sf-black)] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-neutral-600 focus:outline-none focus:border-[var(--sf-gold)]/50 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs text-neutral-400 font-medium uppercase tracking-widest mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full bg-[var(--sf-black)] border border-white/10 rounded-xl px-4 py-3 pr-11 text-sm text-white placeholder-neutral-600 focus:outline-none focus:border-[var(--sf-gold)]/50 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {!isLogin && (
                <p className="text-[11px] text-neutral-500 mt-1.5">At least 8 characters</p>
              )}
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-sm text-red-400">
                {error}
              </div>
            )}

            <GoldButton
              type="submit"
              disabled={loading}
              className="w-full py-3 text-base mt-2 disabled:opacity-60"
            >
              {loading ? "Please wait..." : isLogin ? "Sign In" : "Create Account"}
              {!loading && <ArrowRight className="ml-2 w-4 h-4" />}
            </GoldButton>
          </form>

          {!isLogin && (
            <div className="mt-5 space-y-2">
              {["No credit card required", "Free to get started", "Cancel any time"].map((item) => (
                <div key={item} className="flex items-center gap-2 text-xs text-neutral-500">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--sf-gold)]" />
                  {item}
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        <p className="text-center text-xs text-neutral-600 mt-6">
          By continuing you agree to our{" "}
          <Link href="/terms" className="text-neutral-400 hover:text-[var(--sf-gold)] underline underline-offset-2 decoration-neutral-700 transition-colors">Terms of Service</Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-neutral-400 hover:text-[var(--sf-gold)] underline underline-offset-2 decoration-neutral-700 transition-colors">Privacy Policy</Link>.
        </p>
      </SfsContainer>
    </div>
  );
}

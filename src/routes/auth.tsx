import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { Logo } from "@/components/Logo";
import { authReturnPath, postAuthDestination, rememberPartnerIntent } from "@/lib/auth-redirect";
import { seoHead } from "@/lib/seo";
import { track } from "@/lib/posthog";

export const Route = createFileRoute("/auth")({
  // Only one safe return target exists today: the partner
  // dashboard, linked from /partners ("Sign up / Sign in to become
  // a partner"). Anything else falls back to /dashboard.
  validateSearch: (search: Record<string, unknown>): { redirect?: "partner" | undefined } => ({
    redirect: search["redirect"] === "partner" ? "partner" : undefined,
  }),
  head: () => {
    const seo = seoHead({
      title: "Log in or sign up — izzy",
      description: "Create your free Izzy page — a menu card for your restaurant with a QR code, or a shop for products with WhatsApp orders.",
      path: "/auth",
      robots: "noindex",
    });
    return {
      ...seo,
      // Warm the connection to Google early so the GIS sign-in
      // script (loaded by GoogleSignInButton) arrives sooner —
      // the button area shows a same-size placeholder meanwhile.
      links: [...seo.links, { rel: "preconnect", href: "https://accounts.google.com" }],
    };
  },
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  // Partner intent is also remembered in sessionStorage (see
  // src/lib/auth-redirect.ts): the ?redirect=partner param alone
  // can be lost across Supabase OAuth/email redirects or the
  // _authenticated bounce to a bare /auth, which used to drop
  // fresh partner accounts into shop onboarding.
  const destination = postAuthDestination(redirect);
  const authReturnUrl = () => window.location.origin + authReturnPath(redirect);
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [formError, setFormError] = useState("");
  // Password recovery: a reset link lands here with a recovery session.
  // While recovery is in play the page must NOT bounce to /dashboard
  // (the recovery session would look like a normal sign-in) — it shows
  // the "Set a new password" form instead. The ref guards the async
  // session callbacks, which can resolve before the state updates.
  const [recovery, setRecovery] = useState(false);
  const recoveryRef = useRef(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showRecoveryPassword, setShowRecoveryPassword] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryDone, setRecoveryDone] = useState(false);

  function friendlyError(message: string, isSignup: boolean) {
    if (/weak password|pwned|easy to guess/i.test(message)) {
      return "That password is too common or has appeared in a data leak, so it was rejected. Please use a strong, unique password you have not used before.";
    }
    if (/not allowed|placeholder|reserved|mistyped/i.test(message)) {
      return "That email address was rejected — please use a real email address you can receive mail at, not a test or example address.";
    }
    if (/invalid login credentials/i.test(message)) {
      return isSignup
        ? "Could not create that account. If you already have an account, switch to Log in below."
        : "Invalid email or password. If you signed up with Google before, enter that Google email above, tap Forgot password, set a password, then log in here.";
    }
    if (/already registered|already exists|user already/i.test(message)) {
      return "That email already has an Izzy account. Switch to Log in below, or tap Forgot password if you do not remember your password.";
    }
    if (/email not confirmed|not confirmed/i.test(message)) {
      return "Your email is not confirmed yet. Open the confirmation email from Izzy, tap the link, then log in here.";
    }
    if (/rate limit|too many/i.test(message)) {
      return "Too many tries just now. Please wait a few minutes, then try again.";
    }
    if (/failed to fetch|network|load failed/i.test(message)) {
      return "Could not reach Izzy. Check your internet connection, then try again.";
    }
    if (/password.*(short|at least|characters)/i.test(message)) {
      return "Use a password of at least 8 characters that you have not used elsewhere.";
    }
    return message;
  }

  useEffect(() => {
    // Remember partner intent before anything async runs, so it
    // survives the OAuth/email round-trip and any bounce back to
    // a bare /auth (see src/lib/auth-redirect.ts).
    if (redirect === "partner") rememberPartnerIntent();
    // Recovery links arrive with #...&type=recovery — check the hash
    // synchronously so the session callbacks below are guarded from
    // the start, and also listen for Supabase's PASSWORD_RECOVERY
    // event, which is the canonical signal.
    if (new URLSearchParams(window.location.hash.replace(/^#/, "")).get("type") === "recovery") {
      recoveryRef.current = true;
      setRecovery(true);
    }
    supabase.auth.getSession().then(({ data }) => { if (data.session && !recoveryRef.current) navigate({ to: destination }); });
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") {
        recoveryRef.current = true;
        setRecovery(true);
        return;
      }
      if (s && !recoveryRef.current) navigate({ to: destination });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate, destination, redirect]);

  async function submitNewPassword(e: React.FormEvent) {
    e.preventDefault();
    // Same validation and messages as the Settings password form.
    if (newPassword.length < 8) {
      setRecoveryError("Use at least 8 characters — a strong, unique password you haven't used elsewhere.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setRecoveryError("The two passwords don't match.");
      return;
    }
    setRecoveryError("");
    setRecoveryBusy(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setRecoveryBusy(false);
    if (error) {
      // Supabase rejects common or leaked passwords server-side;
      // surface its message rather than guessing.
      setRecoveryError(error.message);
      return;
    }
    setRecoveryDone(true);
    toast.success("Password updated");
    window.setTimeout(() => navigate({ to: "/dashboard" }), 1200);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    if (mode === "signup") {
      // Confirm email is OFF in this project, so signUp returns a
      // session and the onAuthStateChange effect above navigates to
      // the dashboard. Only show "Check your email" when no session
      // was returned — i.e. confirmation is actually required.
      const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: authReturnUrl() } });
      if (error) { const msg = friendlyError(error.message, true); setFormError(msg); toast.error(msg); } else { track("signup", { method: "email" }); if (!data.session) setSent(true); }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) { const msg = friendlyError(error.message, false); setFormError(msg); toast.error(msg); }
    }
    setBusy(false);
  }

  async function forgotPassword() {
    if (!email) { setFormError("Enter your email first, then tap Forgot password."); return; }
    setBusy(true);
    setFormError("");
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/auth" });
    setBusy(false);
    if (error) { const msg = friendlyError(error.message, false); setFormError(msg); toast.error(msg); return; }
    toast.success("Password reset email sent", { description: `Check ${email} for a reset link.` });
    setFormError(`Password reset email sent to ${email}. Check spam too, then use the link to set a password and log in here.`);
  }

  // Resend cooldown: one resend per 30 seconds, so the button cannot
  // be hammered into a mail flood.
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  async function resendConfirmation() {
    if (resending || resendCooldown > 0 || !email) return;
    setResending(true);
    const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: authReturnUrl() } });
    setResending(false);
    if (error) { toast.error("The confirmation email could not be resent. Please try again."); return; }
    setResendCooldown(30);
    toast.success("Confirmation email sent", { description: `Check ${email} for the new link.` });
  }

  // Google sign-in, two flows (2026-12-06):
  // - Preferred: Google Identity Services on our own domain
  //   (GoogleSignInButton) — Google's chooser shows izzytag.shop,
  //   not the Supabase project URL. Needs VITE_GOOGLE_CLIENT_ID.
  // - Fallback (this function): the Supabase-hosted OAuth redirect,
  //   used until the env var is set or if the GIS script fails.
  // Either way a session lands here and the effect above sends the
  // user to /dashboard (new users then go through onboarding).
  async function signInWithGoogle() {
    if (googleBusy) return;
    setGoogleBusy(true);
    setFormError("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: authReturnUrl() },
    });
    if (error) {
      setGoogleBusy(false);
      const msg = "Google sign-in could not start. Please try again, or use email below.";
      setFormError(msg);
      toast.error(msg);
    }
    // On success the browser leaves for Google; nothing else to do here.
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background px-4 py-6">
      <Logo />
      <div className="mx-auto mt-8 w-full max-w-md rounded-[2rem] border bg-card p-6 shadow-pin sm:mt-12 sm:p-8">
        {recovery ? (
          <div>
            <h1 className="text-3xl font-bold">Set a new password</h1>
            <p className="mt-1 text-base text-muted-foreground">Choose a new password for your izzy account.</p>
            {recoveryDone ? (
              <p role="status" className="mt-4 rounded-xl bg-muted p-4 text-base font-medium leading-relaxed">
                Password updated — taking you to your dashboard…
              </p>
            ) : (
              <>
                {recoveryError && (
                  <p role="alert" className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-base font-medium leading-relaxed text-destructive">{recoveryError}</p>
                )}
                <form onSubmit={submitNewPassword} className="mt-4 space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="recovery-new-password" className="text-base font-medium">New password</Label>
                    <div className="relative">
                      <Input id="recovery-new-password" type={showRecoveryPassword ? "text" : "password"} autoComplete="new-password" enterKeyHint="next" value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 8 characters" className="pr-11" />
                      <button type="button" onClick={() => setShowRecoveryPassword((v) => !v)} aria-label={showRecoveryPassword ? "Hide password" : "Show password"} className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:text-foreground">
                        {showRecoveryPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="recovery-confirm-password" className="text-base font-medium">Type it again</Label>
                    <div className="relative">
                      <Input id="recovery-confirm-password" type={showRecoveryPassword ? "text" : "password"} autoComplete="new-password" enterKeyHint="done" value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)} className="pr-11" />
                      <button type="button" onClick={() => setShowRecoveryPassword((v) => !v)} aria-label={showRecoveryPassword ? "Hide password" : "Show password"} className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:text-foreground">
                        {showRecoveryPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>
                  <Button type="submit" disabled={recoveryBusy} className="min-h-[52px] w-full rounded-full text-lg">
                    {recoveryBusy ? "Updating…" : "Set new password"}
                  </Button>
                </form>
              </>
            )}
          </div>
        ) : sent ? (
          <div className="text-center">
            <h1 className="text-3xl font-bold">Check your email</h1>
            <p className="mt-2 text-base leading-relaxed text-muted-foreground">We sent a confirmation link to {email}. Click it to start building your page. If it does not arrive in a few minutes, check spam, and make sure you used a real email address.</p>
            <Button onClick={() => void resendConfirmation()} disabled={resending || resendCooldown > 0} className="mt-6 min-h-[52px] w-full rounded-full text-lg">
              {resending ? "Sending…" : resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend confirmation email"}
            </Button>
            <button className="mt-3 flex min-h-[48px] w-full items-center justify-center rounded-xl border text-base font-semibold" onClick={() => { setSent(false); setMode("signin"); }}>Already confirmed? Log in</button>
            <button className="mt-3 flex min-h-[48px] w-full items-center justify-center rounded-xl border text-base font-semibold" onClick={() => setSent(false)}>Use a different email</button>
          </div>
        ) : (
          <>
            <div className="flex rounded-full bg-muted p-1" role="tablist" aria-label="Sign up or log in">
              <button type="button" onClick={() => { setFormError(""); setMode("signup"); }} className={`min-h-[44px] flex-1 rounded-full text-base font-semibold ${mode === "signup" ? "bg-card shadow-sm" : "text-muted-foreground"}`}>Sign up</button>
              <button type="button" onClick={() => { setFormError(""); setMode("signin"); }} className={`min-h-[44px] flex-1 rounded-full text-base font-semibold ${mode === "signin" ? "bg-card shadow-sm" : "text-muted-foreground"}`}>Log in</button>
            </div>
            <h1 className="mt-6 text-3xl font-bold">{mode === "signup" ? "Create your page" : "Welcome back"}</h1>
            <p className="mt-1 text-base text-muted-foreground">{mode === "signup" ? "Free to start — no card needed. Your menu or shop works free until you start a Pro bill (₹99/month in India, $1/month elsewhere). Next, you'll choose: Menu Card or Shop." : "Log in to your Izzy dashboard."}</p>
            {formError && (
              <p role="alert" className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-base font-medium leading-relaxed text-destructive">{formError}</p>
            )}
            <GoogleSignInButton
              onError={(msg) => { setFormError(msg); toast.error(msg); }}
              fallback={
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={googleBusy}
              className="mt-5 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-full border bg-card text-base font-semibold shadow-sm transition hover:bg-muted disabled:opacity-60"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0">
                <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.7 2.9c2.2-2.1 3.7-5.1 3.7-8.8z" />
                <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.7-2.9c-1 .7-2.4 1.2-4.2 1.2-3.2 0-5.9-2.2-6.9-5.1L1.3 17.2C3.3 21.2 7.3 24 12 24z" />
                <path fill="#FBBC05" d="M5.1 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3L1.3 6.8C.5 8.4 0 10.1 0 12s.5 3.6 1.3 5.2l3.8-2.9z" />
                <path fill="#EA4335" d="M12 4.7c1.8 0 3 .8 3.7 1.4l3.3-3.2C17.9 1.1 15.2 0 12 0 7.3 0 3.3 2.8 1.3 6.8l3.8 2.9c1-2.9 3.7-5 6.9-5z" />
              </svg>
              {googleBusy ? "Opening Google…" : "Continue with Google"}
            </button>
              }
            />
            <div className="mt-5 flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-border" />
              <span className="text-sm text-muted-foreground">or with email</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <form onSubmit={submit} className="mt-4 space-y-4">
              <div className="space-y-2"><Label htmlFor="email" className="text-base font-medium">Email</Label><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} inputMode="email" enterKeyHint="next" /></div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="pw" className="text-base font-medium">Password</Label>
                  {mode === "signin" && (
                    <button type="button" onClick={forgotPassword} className="-mr-2 flex min-h-11 items-center rounded-full px-2 text-sm font-semibold text-primary">Forgot password?</button>
                  )}
                </div>
                <div className="relative">
                  <Input id="pw" type={showPassword ? "text" : "password"} minLength={mode === "signup" ? 8 : 6} required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} enterKeyHint="go" className="pr-11" />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:text-foreground">
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
                {mode === "signup" && (
                  <p className="text-sm text-muted-foreground">Use at least 8 characters, strong and unique — common or leaked passwords are rejected.</p>
                )}
              </div>
              <Button type="submit" disabled={busy} aria-busy={busy} className="min-h-[52px] w-full rounded-full text-lg">{busy ? "Please wait…" : mode === "signup" ? "Sign up" : "Log in"}</Button>
            </form>
            <button className="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-full border text-base text-muted-foreground" onClick={() => { setFormError(""); setMode(mode === "signup" ? "signin" : "signup"); }}>
              {mode === "signup" ? "Already have an account? Log in" : "New here? Sign up"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

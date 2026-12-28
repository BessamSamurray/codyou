import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { asActiveStore } from "@/lib/store-access";
import { supabase } from "@/integrations/supabase/client";
import { assignLocation } from "@/lib/browser-navigation";
import { BRAND_NAME } from "@/lib/coddz";
import { LoginShowcase } from "@/components/login-showcase";
import { CODYOU_LOGO } from "@/components/login-showcase-data";

const REMEMBER_EMAIL_KEY = "codyou.auth.rememberedEmail";
const REMEMBER_AT_KEY = "codyou.auth.rememberedAt";
const REMEMBER_DAYS = 30;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldErrors = { email: string; password: string };
const emptyFieldErrors: FieldErrors = { email: "", password: "" };

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({ meta: [{ title: `Sign in — ${BRAND_NAME}` }] }),
});

function readRememberedEmail() {
  try {
    const saved = window.localStorage.getItem(REMEMBER_EMAIL_KEY);
    const savedAt = Number(window.localStorage.getItem(REMEMBER_AT_KEY));
    const fresh = Number.isFinite(savedAt) && Date.now() - savedAt < REMEMBER_DAYS * 86_400_000;
    if (saved && fresh) return saved;
    window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
    window.localStorage.removeItem(REMEMBER_AT_KEY);
  } catch {
    // Storage can be blocked; the form still works without it.
  }
  return "";
}

function saveRememberedEmail(email: string) {
  try {
    window.localStorage.setItem(REMEMBER_EMAIL_KEY, email);
    window.localStorage.setItem(REMEMBER_AT_KEY, String(Date.now()));
  } catch {
    // Storage can be blocked; the form still works without it.
  }
}

function clearRememberedEmail() {
  try {
    window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
    window.localStorage.removeItem(REMEMBER_AT_KEY);
  } catch {
    // Storage can be blocked; the form still works without it.
  }
}

/** Only same-origin paths back to the OAuth consent page are honoured after sign-in. */
function readSafeAuthRedirect(): string | null {
  try {
    const raw = new URLSearchParams(window.location.search).get("redirect");
    if (!raw || !raw.startsWith("/oauth/authorize")) return null;
    const resolved = new URL(raw, window.location.origin);
    if (resolved.origin !== window.location.origin) return null;
    if (resolved.pathname !== "/oauth/authorize") return null;
    return `${resolved.pathname}${resolved.search}`;
  } catch {
    return null;
  }
}

/* Ported from the Stitch login design: fonts, collage drift, and the
 * white-to-emerald logo intro sequence. */
const PAGE_STYLES = `
  .lp-font {
    font-family: "IBM Plex Sans Arabic", "Alexandria", "Inter", -apple-system, BlinkMacSystemFont, sans-serif;
  }
  .font-en {
    font-family: "Inter", -apple-system, BlinkMacSystemFont, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .font-mono-num {
    font-family: "Inter", -apple-system, BlinkMacSystemFont, sans-serif;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.025em;
  }

  @keyframes collage-drift-a {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(-8px); }
  }
  @keyframes collage-drift-b {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(8px); }
  }
  @keyframes badge-bob {
    0%, 100% { transform: translateY(0px) rotate(4deg); }
    50% { transform: translateY(-6px) rotate(2deg); }
  }
  @keyframes bar-pulse {
    0%, 100% { transform: scaleY(0.92); }
    50% { transform: scaleY(1); }
  }
  .drift-a { animation: collage-drift-a 5.2s ease-in-out infinite; }
  .drift-b { animation: collage-drift-b 5.8s ease-in-out infinite; }
  .badge-bob { animation: badge-bob 4.4s ease-in-out infinite; }
  .bar-breath { transform-origin: bottom; animation: bar-pulse 3.2s ease-in-out infinite; }

  @keyframes emerald-reveal {
    0%, 14% { opacity: 0; clip-path: circle(0% at 50% 50%); }
    20% { opacity: 1; }
    44%, 100% { opacity: 1; clip-path: circle(120% at 50% 50%); }
  }
  @keyframes logo-intro-stage {
    0% { opacity: 0; transform: scale(0.76); filter: blur(4px); }
    14% { opacity: 1; transform: scale(1.02); filter: blur(0px); }
    26%, 64% { opacity: 1; transform: scale(1); filter: blur(0px); }
    88%, 100% { opacity: 0; transform: scale(1.38); filter: blur(10px); visibility: hidden; }
  }
  @keyframes intro-text-tone {
    0%, 22% { color: #064E3B; }
    38%, 100% { color: #FFFFFF; }
  }
  @keyframes intro-sub-tone {
    0%, 22% { color: #047857; }
    38%, 100% { color: #D1FAE5; }
  }
  @keyframes logo-ring-pulse {
    0% { transform: scale(0.8); opacity: 0.7; }
    100% { transform: scale(1.75); opacity: 0; }
  }
  @keyframes collage-reveal {
    0%, 58% { opacity: 0; transform: rotate(var(--collage-rot, -12deg)) scale(0.86) translateY(28px); }
    88% { opacity: 1; transform: rotate(var(--collage-rot, -12deg)) scale(1.015) translateY(0px); }
    100% { opacity: 1; transform: rotate(var(--collage-rot, -12deg)) scale(1) translateY(0px); }
  }
  @keyframes collage-pan {
    0%, 10% { transform: translateY(0) rotate(var(--collage-rot, 0deg)); }
    90%, 100% { transform: translateY(-68%) rotate(var(--collage-rot, 0deg)); }
  }
  @keyframes top-badge-reveal {
    0%, 68% { opacity: 0; transform: translateY(-8px); }
    100% { opacity: 1; transform: translateY(0); }
  }
  .animate-emerald-reveal { animation: emerald-reveal 2.6s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
  .animate-logo-intro { animation: logo-intro-stage 2.6s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
  .animate-intro-text { animation: intro-text-tone 2.6s ease forwards; }
  .animate-intro-sub { animation: intro-sub-tone 2.6s ease forwards; }
  .animate-ring-1 { animation: logo-ring-pulse 1.5s ease-out infinite; }
  .animate-ring-2 { animation: logo-ring-pulse 1.5s ease-out 0.5s infinite; }
  .animate-collage-reveal { animation: collage-reveal 2.6s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
  .animate-top-badge { animation: top-badge-reveal 2.6s cubic-bezier(0.22, 1, 0.36, 1) forwards; }

  /* Mobile: keep every animated card inside the viewport, add a gentle
     per-card tilt instead of cropping a 1460px diagonal grid, and pan slowly so
     all 26 cards cycle through the showcase. Desktop/tablet keeps the original
     4-column collage. */
  @media (max-width: 767px) {
    #collage-stage {
      --collage-rot: 0deg;
    }
    #collage-stage > div > div {
      padding: 12px;
      border-radius: 18px;
      box-shadow: 0 12px 26px -10px rgba(6, 78, 59, 0.32);
      transform: rotate(1.2deg);
    }
    #collage-stage > div > div:nth-child(even) {
      transform: rotate(-1.2deg);
    }
    #collage-stage .badge-bob {
      width: 56px;
      height: 56px;
      padding: 10px;
    }
    .animate-collage-reveal {
      animation: collage-reveal 2.6s cubic-bezier(0.22, 1, 0.36, 1) forwards,
                 collage-pan 30s ease-in-out 2.7s infinite alternate;
    }
  }
  @media (min-width: 640px) and (max-width: 767px) {
    #collage-stage > div > div {
      padding: 16px;
      border-radius: 22px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .drift-a,
    .drift-b,
    .badge-bob,
    .bar-breath,
    .animate-emerald-reveal,
    .animate-intro-text,
    .animate-intro-sub,
    .animate-ring-1,
    .animate-ring-2,
    .animate-collage-reveal,
    .animate-top-badge {
      animation: none;
    }
    .animate-logo-intro {
      animation: none;
      display: none;
    }
  }
`;

function AuthPage() {
  const { t } = useLanguage();
  const { user, onboardingCompleted, storeLoaded, refreshStore } = useAuth();
  const [googleLoading, setGoogleLoading] = useState(false);
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>(emptyFieldErrors);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [redirectTo, setRedirectTo] = useState<string | null>(null);

  useEffect(() => {
    setEmail(readRememberedEmail());
    setRedirectTo(readSafeAuthRedirect());
  }, []);

  useEffect(() => {
    if (loading) return;
    if (user && storeLoaded) {
      if (redirectTo) {
        assignLocation(redirectTo);
        return;
      }
      navigate({ to: onboardingCompleted ? "/dashboard" : "/onboarding", replace: true });
    }
  }, [user, storeLoaded, onboardingCompleted, loading, navigate, redirectTo]);

  const validateEmail = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return t.auth.emailRequired;
    if (!EMAIL_PATTERN.test(trimmed)) return t.auth.invalidEmail;
    return "";
  };

  const validatePassword = (value: string) => (value ? "" : t.auth.passwordRequired);

  const updateEmail = (value: string) => {
    setEmail(value);
    if (fieldErrors.email) {
      setFieldErrors((prev) => ({ ...prev, email: validateEmail(value) }));
    }
  };

  const updatePassword = (value: string) => {
    setPassword(value);
    if (fieldErrors.password) {
      setFieldErrors((prev) => ({ ...prev, password: validatePassword(value) }));
    }
  };

  const handleGoogle = async () => {
    setGoogleLoading(true);
    setFieldErrors(emptyFieldErrors);
    setError("");
    setNotice("");
    setResendMessage("");
    setNeedsConfirmation(false);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setError(error.message);
      setGoogleLoading(false);
    }
  };

  const handleApple = () => {
    setFieldErrors(emptyFieldErrors);
    setError("");
    setResendMessage("");
    setNeedsConfirmation(false);
    setNotice(t.auth.appleUnavailable);
  };

  const handleResendConfirmation = async () => {
    const emailError = validateEmail(email);
    if (emailError) {
      setFieldErrors((prev) => ({ ...prev, email: emailError }));
      return;
    }
    setFieldErrors((prev) => ({ ...prev, email: "" }));
    setResendLoading(true);
    setResendMessage("");
    setNotice("");
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setResendLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    setError("");
    setNeedsConfirmation(false);
    setResendMessage(t.auth.confirmationResent);
  };

  const handleSignIn = async () => {
    const nextErrors = {
      email: validateEmail(email),
      password: validatePassword(password),
    };
    setFieldErrors(nextErrors);
    if (nextErrors.email || nextErrors.password) {
      setError("");
      setNotice("");
      setResendMessage("");
      setNeedsConfirmation(false);
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");
    setResendMessage("");
    setNeedsConfirmation(false);
    try {
      const { data: signInData, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("invalid")) setError(t.auth.invalidCredentials);
        else if (msg.includes("email not confirmed")) {
          setError(t.auth.confirmEmailFirst);
          setNeedsConfirmation(true);
        } else if (msg.includes("too many")) setError(t.auth.tooManyAttempts);
        else setError(error.message);
        return;
      }
      if (remember) saveRememberedEmail(email.trim());
      else clearRememberedEmail();
      const { data: userData } = await supabase.auth.getUser();
      const userId = signInData.user?.id ?? userData.user?.id ?? null;
      const resolved = userId ? asActiveStore(await refreshStore(userId)) : null;
      // Only store owners go through merchant onboarding; team members land on the dashboard.
      const needsOnboarding = Boolean(
        resolved && resolved.isOwner && !resolved.onboardingCompleted,
      );
      if (redirectTo) {
        assignLocation(redirectTo);
        return;
      }
      navigate({ to: needsOnboarding ? "/onboarding" : "/dashboard", replace: true });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "";
      setError(msg || t.common.genericError);
    } finally {
      setLoading(false);
    }
  };

  const feedbackText =
    error ||
    notice ||
    resendMessage ||
    (googleLoading
      ? t.auth.oauthRedirecting.replace("{method}", "Google")
      : loading
        ? t.auth.signingIn
        : "");
  const feedbackIsError = Boolean(error || notice);

  return (
    <div className="lp-font bg-white text-ink antialiased">
      <style>{PAGE_STYLES}</style>
      <div
        className="grid min-h-screen w-full grid-cols-1 overflow-x-hidden bg-white lg:grid-cols-12"
        data-stitch-vh="min-h-[1024px]===min-h-screen"
      >
        {/* Right Half (RTL): ultra-clean white pill-input login form */}
        <section className="flex flex-col justify-between bg-white px-8 py-7 sm:px-14 lg:col-span-6">
          <div className="flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-[13px] font-medium text-ink-muted transition-colors hover:text-ink"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_forward
              </span>
              <span>{t.auth.backHome}</span>
            </Link>
            <span className="font-mono-num text-[12px] text-ink-muted">COD YOU · DZ</span>
          </div>

          <div className="mx-auto my-4 w-full max-w-[380px] space-y-5">
            <div className="space-y-2 text-center">
              <img
                src={CODYOU_LOGO}
                alt="COD YOU"
                className="mx-auto mb-2 h-24 w-24 object-contain"
              />
              <h1 className="text-[26px] font-bold tracking-tight text-ink sm:text-[28px]">
                {t.auth.signInHeading}
              </h1>
              <p className="text-[14px] text-ink-muted">{t.auth.signInSubtitle}</p>
            </div>

            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSignIn();
              }}
            >
              <div>
                <label htmlFor="login-email" className="sr-only">
                  {t.auth.email}
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  dir="ltr"
                  value={email}
                  placeholder={t.auth.email}
                  onChange={(e) => updateEmail(e.target.value)}
                  onBlur={() =>
                    setFieldErrors((prev) => ({ ...prev, email: validateEmail(email) }))
                  }
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
                  className={`h-12 w-full rounded-full border px-5 text-[14px] text-ink transition-all placeholder:text-ink-muted focus:bg-white focus:ring-4 focus:outline-none ${
                    fieldErrors.email
                      ? "border-red-300 bg-[#F3F4F6] focus:border-red-400 focus:ring-red-100"
                      : "border-transparent bg-[#F3F4F6] focus:border-emerald-brand focus:ring-emerald-brand/10"
                  }`}
                />
                {fieldErrors.email && (
                  <p
                    id="login-email-error"
                    role="alert"
                    className="mt-1.5 flex items-center gap-1 px-1 text-[12px] text-red-600"
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      error
                    </span>
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="login-password" className="sr-only">
                  {t.auth.password}
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    name="password"
                    type={showPw ? "text" : "password"}
                    autoComplete="current-password"
                    dir="ltr"
                    value={password}
                    placeholder={t.auth.password}
                    onChange={(e) => updatePassword(e.target.value)}
                    onBlur={() =>
                      setFieldErrors((prev) => ({ ...prev, password: validatePassword(password) }))
                    }
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
                    className={`h-12 w-full rounded-full border pr-5 pl-12 text-[14px] text-ink transition-all placeholder:text-ink-muted focus:bg-white focus:ring-4 focus:outline-none ${
                      fieldErrors.password
                        ? "border-red-300 bg-[#F3F4F6] focus:border-red-400 focus:ring-red-100"
                        : "border-transparent bg-[#F3F4F6] focus:border-emerald-brand focus:ring-emerald-brand/10"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? t.auth.hidePassword : t.auth.showPassword}
                    aria-pressed={showPw}
                    className="absolute top-1/2 left-4 -translate-y-1/2 text-ink-muted transition-colors hover:text-ink"
                  >
                    <span
                      id="eye-icon"
                      className="material-symbols-outlined text-[20px]"
                      aria-hidden="true"
                    >
                      {showPw ? "visibility" : "visibility_off"}
                    </span>
                  </button>
                </div>
                {fieldErrors.password && (
                  <p
                    id="login-password-error"
                    role="alert"
                    className="mt-1.5 flex items-center gap-1 px-1 text-[12px] text-red-600"
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      error
                    </span>
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between px-1 pt-0.5 text-[13px]">
                <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-ink select-none">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    aria-label={t.auth.rememberMe}
                    title={t.auth.rememberMe}
                    className="h-4 w-4 rounded-full border-gray-300 text-emerald-brand focus:ring-emerald-brand/20"
                  />
                  <span>{t.auth.rememberMeShort}</span>
                </label>
                <Link
                  to="/reset-password"
                  className="font-medium text-ink-muted underline underline-offset-4 transition-colors hover:text-emerald-brand"
                >
                  {t.auth.forgotLink}
                </Link>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="h-12 w-full rounded-full bg-emerald-brand text-[15px] font-semibold text-white shadow-[0_10px_25px_-8px_rgba(4,120,87,0.5)] transition-all hover:bg-emerald-brand-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? t.auth.signingIn : t.auth.signInBtn}
              </button>
            </form>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-gray-200"></div>
              <span className="mx-3 shrink text-[12px] text-ink-muted">{t.auth.orEmail}</span>
              <div className="flex-grow border-t border-gray-200"></div>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => void handleGoogle()}
                disabled={googleLoading}
                className="flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-gray-200 bg-white text-[14px] font-semibold text-ink transition-all hover:bg-gray-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  ></path>
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  ></path>
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  ></path>
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  ></path>
                </svg>
                <span>Google</span>
              </button>

              <button
                type="button"
                onClick={handleApple}
                className="flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-gray-200 bg-white text-[14px] font-semibold text-ink transition-all hover:bg-gray-50 active:scale-[0.99]"
              >
                <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z"></path>
                </svg>
                <span>Apple</span>
              </button>
            </div>

            {feedbackText && (
              <div
                id="auth-feedback"
                role={feedbackIsError ? "alert" : "status"}
                className={`flex items-center justify-center gap-2 rounded-2xl border p-3.5 text-[13px] font-semibold ${
                  feedbackIsError
                    ? "border-red-200 bg-red-50 text-red-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-brand-dark"
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[18px] ${
                    feedbackIsError ? "text-red-600" : "text-emerald-brand"
                  }`}
                  aria-hidden="true"
                >
                  {feedbackIsError ? "error" : "check_circle"}
                </span>
                <span id="auth-feedback-text">{feedbackText}</span>
              </div>
            )}

            {needsConfirmation && (
              <button
                type="button"
                onClick={() => void handleResendConfirmation()}
                disabled={resendLoading}
                className="h-11 w-full rounded-full border border-gray-200 bg-white text-[14px] font-semibold text-ink transition-all hover:bg-gray-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {resendLoading ? "..." : t.auth.resendConfirmation}
              </button>
            )}
          </div>

          <p className="text-center text-[13px] text-ink-muted">
            {t.auth.noAccount}{" "}
            <Link to="/signup" className="font-semibold text-emerald-brand hover:underline">
              {t.auth.createStoreFree}
            </Link>
          </p>
        </section>

        {/* Left Half: white-to-emerald animated showcase */}
        <LoginShowcase />
      </div>
    </div>
  );
}

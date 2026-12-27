import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { asActiveStore } from "@/lib/store-access";
import { supabase } from "@/integrations/supabase/client";
import { assignLocation } from "@/lib/browser-navigation";
import { BRAND_NAME } from "@/lib/coddz";
import {
  LOGIN_LOGO_DATA_URI,
  LOGIN_SLIDES,
  LOGIN_SLIDE_IMAGES,
} from "@/components/login-stitch-data";

const REMEMBER_EMAIL_KEY = "codyou.auth.rememberedEmail";
const REMEMBER_AT_KEY = "codyou.auth.rememberedAt";
const REMEMBER_DAYS = 30;
const CAROUSEL_AUTOPLAY_MS = 2000;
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
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [slide, setSlide] = useState(0);
  const [autoplayPaused, setAutoplayPaused] = useState(false);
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

  useEffect(() => {
    if (autoplayPaused) return;
    const timer = window.setInterval(
      () => setSlide((s) => (s + 1) % LOGIN_SLIDES.length),
      CAROUSEL_AUTOPLAY_MS,
    );
    return () => window.clearInterval(timer);
  }, [autoplayPaused]);

  const goToSlide = (index: number) => {
    setAutoplayPaused(true);
    setSlide(index % LOGIN_SLIDES.length);
  };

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

  const handleResendConfirmation = async () => {
    const emailError = validateEmail(email);
    if (emailError) {
      setFieldErrors((prev) => ({ ...prev, email: emailError }));
      return;
    }
    setFieldErrors((prev) => ({ ...prev, email: "" }));
    setResendLoading(true);
    setResendMessage("");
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
      setResendMessage("");
      setNeedsConfirmation(false);
      return;
    }
    setLoading(true);
    setError("");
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

  return (
    <div className="bg-surface text-on-surface font-body antialiased">
      <style>{`
        .photo-overlay-grad {
          background: linear-gradient(180deg, rgba(4, 47, 30, 0) 0%, rgba(4, 47, 30, 0) 50%, rgba(6, 78, 59, 0.68) 75%, rgba(4, 47, 30, 0.94) 100%);
        }
        @media (max-width: 1023px) {
          .photo-overlay-grad {
            background: linear-gradient(180deg, rgba(4, 47, 30, 0) 0%, rgba(4, 47, 30, 0.12) 36%, rgba(6, 78, 59, 0.84) 58%, rgba(4, 47, 30, 0.97) 88%);
          }
        }
        .auth-panel-bg {
          background: radial-gradient(circle at 88% 8%, rgba(16, 185, 129, 0.08) 0%, rgba(16, 185, 129, 0) 42%),
                      radial-gradient(circle at 10% 92%, rgba(245, 158, 11, 0.05) 0%, rgba(245, 158, 11, 0) 36%),
                      #ffffff;
        }
        .cta-emerald-grad {
          background: linear-gradient(135deg, #065f46 0%, #059669 100%);
          box-shadow: 0 10px 24px -6px rgba(5, 150, 105, 0.35);
        }
        .cta-emerald-grad:hover {
          background: linear-gradient(135deg, #047857 0%, #10b981 100%);
          box-shadow: 0 12px 28px -6px rgba(5, 150, 105, 0.45);
        }
        @keyframes login-progress {
          from { width: 0; }
          to { width: 100%; }
        }
        .login-slide-progress {
          animation-name: login-progress;
          animation-timing-function: linear;
          animation-fill-mode: forwards;
        }
        @keyframes login-route-flow {
          to { stroke-dashoffset: -44; }
        }
        .login-route-flow {
          stroke-dasharray: 6 16;
          animation: login-route-flow 2.4s linear infinite;
        }
        @keyframes login-card-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
        .login-float-card {
          animation: login-card-float 4.5s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .login-slide-progress,
          .login-route-flow,
          .login-float-card {
            animation: none;
          }
        }
      `}</style>
      <div
        className="grid min-h-screen w-full grid-cols-1 overflow-hidden bg-surface lg:grid-cols-12"
        data-stitch-vh="min-h-[1024px]===min-h-screen"
      >
        {/* Right Column (5 cols): Compact Auth Form */}
        <div className="order-1 flex min-w-0 flex-col justify-between border-outline-variant auth-panel-bg px-4 py-6 sm:px-10 sm:py-8 lg:order-1 lg:col-span-5 lg:border-l">
          <header className="flex items-center justify-between gap-4">
            <Link to="/" className="flex items-center gap-2.5">
              <img
                src={LOGIN_LOGO_DATA_URI}
                alt="COD YOU"
                className="h-10 w-10 shrink-0 object-contain"
                decoding="async"
              />
              <span
                className="font-headline text-title-lg text-on-surface"
                data-design-text-token="title-lg"
              >
                COD YOU
              </span>
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-11 items-center px-2 -my-2 font-headline text-label-md text-on-surface-variant hover:text-primary"
              data-design-text-token="label-md"
            >
              {t.nav.home}
            </Link>
          </header>

          <main className="mx-auto flex w-full max-w-[380px] flex-col gap-5 py-6 sm:py-8">
            <div className="flex flex-col gap-2">
              <h1
                className="font-display text-[34px] leading-[1.2] text-on-surface sm:text-headline-lg"
                data-design-text-token="headline-lg"
              >
                {t.auth.signInHeading}
              </h1>
              <p
                className="font-body text-body-md text-on-surface-variant"
                data-design-text-token="body-md"
              >
                {t.auth.signInSubtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleGoogle()}
              disabled={googleLoading}
              className="flex w-full items-center justify-center gap-3 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-3.5 shadow-sm transition-all hover:border-primary/50 hover:bg-primary-container/20 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="shrink-0"
              >
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                ></path>
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                ></path>
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                ></path>
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                ></path>
              </svg>
              <span
                className="font-headline text-label-lg text-on-surface"
                data-design-text-token="label-lg"
              >
                {googleLoading ? t.auth.signingIn : t.auth.continueWithGoogle}
              </span>
            </button>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-outline-variant"></div>
              <span
                className="font-body text-label-sm text-on-surface-variant"
                data-design-text-token="label-sm"
              >
                {t.auth.orEmail}
              </span>
              <div className="h-px flex-1 bg-outline-variant"></div>
            </div>

            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSignIn();
              }}
            >
              <div className="flex w-full flex-col gap-1.5">
                <label
                  htmlFor="auth-email"
                  className="font-headline text-label-md text-on-surface"
                  data-design-text-token="label-md"
                >
                  {t.auth.email}
                </label>
                <div className="relative flex items-center">
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => updateEmail(e.target.value)}
                    onBlur={() =>
                      setFieldErrors((prev) => ({ ...prev, email: validateEmail(email) }))
                    }
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? "auth-email-error" : undefined}
                    className={`w-full rounded-lg border bg-surface-container-low/60 py-3 ps-11 pe-4 text-right font-mono text-mono-md text-on-surface transition-colors focus:bg-surface-container-lowest focus:outline-none focus:ring-2 ${
                      fieldErrors.email
                        ? "border-error focus:border-error focus:ring-error/20"
                        : "border-outline-variant focus:border-primary focus:ring-primary/20"
                    }`}
                  />
                  <span className="pointer-events-none absolute start-3 flex items-center text-on-surface-variant">
                    <span
                      data-auth-input-icon
                      className="material-symbols-outlined text-[20px]"
                      aria-hidden="true"
                    >
                      mail
                    </span>
                  </span>
                </div>
                {fieldErrors.email && (
                  <p
                    id="auth-email-error"
                    role="alert"
                    className="flex items-center gap-1 text-label-sm text-error"
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      error
                    </span>
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div className="flex w-full flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="auth-password"
                    className="font-headline text-label-md text-on-surface"
                    data-design-text-token="label-md"
                  >
                    {t.auth.password}
                  </label>
                  <Link
                    to="/reset-password"
                    className="inline-flex min-h-11 items-center px-1 -my-3.5 font-headline text-label-sm text-primary hover:underline"
                    data-design-text-token="label-sm"
                  >
                    {t.auth.forgotLink}
                  </Link>
                </div>
                <div className="relative flex items-center">
                  <input
                    id="auth-password"
                    name="password"
                    type={showPw ? "text" : "password"}
                    autoComplete="current-password"
                    dir="ltr"
                    value={password}
                    onChange={(e) => updatePassword(e.target.value)}
                    onBlur={() =>
                      setFieldErrors((prev) => ({ ...prev, password: validatePassword(password) }))
                    }
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? "auth-password-error" : undefined}
                    className={`w-full rounded-lg border bg-surface-container-low/60 py-3 ps-11 pe-11 text-right font-mono text-mono-md text-on-surface transition-colors focus:bg-surface-container-lowest focus:outline-none focus:ring-2 ${
                      fieldErrors.password
                        ? "border-error focus:border-error focus:ring-error/20"
                        : "border-outline-variant focus:border-primary focus:ring-primary/20"
                    }`}
                  />
                  <span className="pointer-events-none absolute start-3 flex items-center text-on-surface-variant">
                    <span
                      data-auth-input-icon
                      className="material-symbols-outlined text-[20px]"
                      aria-hidden="true"
                    >
                      lock
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? t.auth.hidePassword : t.auth.showPassword}
                    aria-pressed={showPw}
                    className="absolute end-0 flex h-11 w-11 items-center justify-center text-on-surface-variant hover:text-primary"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {showPw ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
                {fieldErrors.password && (
                  <p
                    id="auth-password-error"
                    role="alert"
                    className="flex items-center gap-1 text-label-sm text-error"
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      error
                    </span>
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 self-start -my-2">
                <input
                  data-auth-remember
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  aria-label={t.auth.rememberMe}
                  title={t.auth.rememberMe}
                  className="h-[18px] w-[18px] shrink-0 rounded border-outline-variant accent-primary"
                />
                <span className="font-body text-label-sm text-on-surface-variant">
                  {t.auth.rememberMeShort}
                </span>
              </label>

              {error && (
                <div
                  role="alert"
                  className="rounded-md bg-error-container/40 p-2 text-sm text-error"
                >
                  {error}
                </div>
              )}
              {resendMessage && (
                <div className="rounded-md bg-accent-container/40 p-2 text-sm text-primary">
                  {resendMessage}
                </div>
              )}
              {needsConfirmation && (
                <button
                  type="button"
                  onClick={() => void handleResendConfirmation()}
                  disabled={resendLoading}
                  className="w-full rounded-lg border border-outline-variant px-5 py-3 font-headline text-label-lg text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-70"
                >
                  {resendLoading ? "..." : t.auth.resendConfirmation}
                </button>
              )}

              <button
                type="submit"
                disabled={loading}
                className="cta-emerald-grad mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3.5 font-headline text-label-lg text-on-primary transition-all disabled:cursor-not-allowed disabled:opacity-70"
              >
                <span data-design-text-token="label-lg">
                  {loading ? t.auth.signingIn : t.auth.signInBtn}
                </span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_back
                </span>
              </button>
            </form>

            <div
              data-auth-trust-strip
              aria-label={t.auth.trustStripLabel}
              role="list"
              className="flex flex-wrap items-center justify-center gap-2"
            >
              {[
                { key: "secure", icon: "verified_user", label: t.auth.trustSecure },
                { key: "wilayas", icon: "location_on", label: t.auth.trustWilayas },
                { key: "carriers", icon: "local_shipping", label: t.auth.trustCarriers },
              ].map((item) => (
                <div
                  key={item.key}
                  data-auth-trust-item
                  role="listitem"
                  className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-low/60 px-2.5 py-1.5"
                >
                  <span
                    className="material-symbols-outlined text-[15px] text-primary"
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span className="font-headline text-label-sm text-on-surface-variant">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            <p
              className="text-center font-body text-body-md text-on-surface-variant"
              data-design-text-token="body-md"
            >
              {t.auth.noAccount}{" "}
              <Link
                to="/signup"
                className="inline-block -my-3 py-3 font-headline text-label-md text-primary hover:underline"
                data-design-text-token="label-md"
              >
                {t.auth.createStoreFree}
              </Link>
            </p>
          </main>

          <footer className="flex flex-col items-start gap-2 border-t border-outline-variant pt-4 text-on-surface-variant sm:flex-row sm:items-center sm:justify-between">
            <span className="font-body text-label-sm" data-design-text-token="label-sm">
              {t.auth.secureConnection}
            </span>
            <span className="font-mono text-label-sm tabular-nums" dir="ltr">
              {t.auth.copyright}
            </span>
          </footer>
        </div>

        {/* Left Column (7 cols): 4-Slide 2-Second 3D Hero Showcase */}
        <aside className="order-2 flex min-w-0 items-stretch bg-surface p-3 sm:p-6 lg:order-2 lg:col-span-7">
          <div
            id="hero-carousel"
            className="relative min-h-[430px] w-full overflow-hidden rounded-xl border border-outline-variant shadow-lg sm:min-h-[440px] lg:min-h-0"
          >
            {LOGIN_SLIDE_IMAGES.map((_img, idx) => (
              <img
                key={idx}
                src={_img.src}
                alt={
                  idx === 0
                    ? t.auth.loginHero1Alt
                    : idx === 1
                      ? t.auth.loginHero2Alt
                      : idx === 2
                        ? t.auth.loginHero3Alt
                        : t.auth.loginHero4Alt
                }
                data-slide-img={idx}
                loading="eager"
                decoding="async"
                onError={(e) => {
                  const el = e.currentTarget;
                  if (el.dataset["fallbackApplied"]) return;
                  el.dataset["fallbackApplied"] = "1";
                  el.src = LOGIN_SLIDE_IMAGES[0]?.src ?? _img.src;
                }}
                className={`absolute inset-0 h-full w-full object-cover transition-all duration-700 ease-out ${idx === slide ? "scale-100 opacity-100" : "scale-105 opacity-0"}`}
              />
            ))}

            <div className="photo-overlay-grad pointer-events-none absolute inset-0 z-[1]"></div>

            <svg
              data-login-route-lines
              className="pointer-events-none absolute inset-0 z-[2] h-full w-full"
              viewBox="0 0 600 600"
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M38 365 C 150 320, 160 220, 285 248 S 430 320, 558 210"
                fill="none"
                stroke="rgba(255,255,255,0.5)"
                strokeWidth="2"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className="login-route-flow"
              />
              <path
                d="M60 250 C 175 185, 235 305, 355 265 S 475 170, 566 188"
                fill="none"
                stroke="rgba(16,185,129,0.45)"
                strokeWidth="2"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className="login-route-flow"
                style={{ animationDelay: "-1.2s" }}
              />
              <circle cx="38" cy="365" r="4" fill="#10b981" fillOpacity="0.9" />
              <circle cx="285" cy="248" r="4" fill="#fbbf24" fillOpacity="0.9" />
              <circle cx="558" cy="210" r="4" fill="#ffffff" fillOpacity="0.85" />
            </svg>

            {/* Top Bar: Floating Badge + 4 Slide Indicators */}
            <div className="absolute inset-x-3 top-3 z-[3] flex flex-wrap items-start justify-between gap-3 sm:inset-x-6 sm:top-6 sm:flex-nowrap sm:items-center sm:gap-4">
              <div className="inline-flex max-w-full items-center gap-2 rounded-full bg-surface-container-lowest/95 px-3 py-2 shadow-md sm:px-4">
                <span className="h-2 w-2 shrink-0 rounded-full bg-primary"></span>
                <span
                  id="hero-slide-badge"
                  className="font-headline text-[12px] leading-5 text-on-surface transition-opacity duration-300 sm:text-label-md"
                  data-design-text-token="label-md"
                >
                  {slide === 0
                    ? t.auth.slide1Badge
                    : slide === 1
                      ? t.auth.slide2Badge
                      : slide === 2
                        ? t.auth.slide3Badge
                        : t.auth.slide4Badge}
                </span>
              </div>

              <div
                className="inline-flex shrink-0 items-center gap-1 self-start rounded-full bg-surface-container-lowest/90 px-2 py-1.5 shadow-md sm:gap-1.5 sm:px-3 sm:py-2"
                role="tablist"
                aria-label={t.auth.slidesAriaLabel}
                title={autoplayPaused ? t.auth.autoplayPaused : undefined}
              >
                {LOGIN_SLIDES.map((_, idx) => {
                  const activeDot = idx === slide;
                  return (
                    <button
                      key={idx}
                      type="button"
                      data-slide-dot={idx}
                      aria-pressed={activeDot}
                      aria-label={t.auth.slideDotAriaLabel.replace("{n}", String(idx + 1))}
                      onClick={() => goToSlide(idx)}
                      className={`group relative flex h-9 items-center justify-center rounded-full ${activeDot ? "w-9" : "w-8"}`}
                    >
                      <span
                        className={`relative block h-2 overflow-hidden rounded-full transition-all duration-300 ${
                          activeDot
                            ? `w-7 ${autoplayPaused ? "bg-primary" : "bg-primary/25"}`
                            : "w-2 bg-outline-variant group-hover:bg-primary/50"
                        }`}
                      >
                        {activeDot && !autoplayPaused && (
                          <span
                            key={slide}
                            className="login-slide-progress absolute inset-y-0 start-0 rounded-full bg-primary"
                            style={{ animationDuration: `${CAROUSEL_AUTOPLAY_MS}ms` }}
                          />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Floating logistics status cards */}
            <div
              className="absolute inset-x-3 top-[96px] z-[3] flex items-start justify-between gap-1.5 sm:inset-x-6 sm:gap-3"
              aria-label={t.auth.orderStatusAriaLabel}
            >
              <div
                data-login-status-card
                className="login-float-card flex min-w-0 flex-1 items-center gap-1.5 rounded-xl bg-surface-container-lowest/90 px-2 py-2 shadow-lg backdrop-blur-sm sm:flex-col sm:items-start sm:gap-1 sm:px-3 sm:py-2.5"
                style={{ animationDelay: "-0.4s" }}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 sm:h-7 sm:w-7">
                  <span className="material-symbols-outlined text-[15px] sm:text-[17px]">
                    receipt_long
                  </span>
                </span>
                <span className="truncate font-headline text-[10px] font-medium leading-tight text-on-surface sm:text-label-sm">
                  {t.auth.statusNewOrder}
                </span>
              </div>

              <div
                data-login-status-card
                className="login-float-card flex min-w-0 flex-1 items-center gap-1.5 rounded-xl bg-surface-container-lowest/90 px-2 py-2 shadow-lg backdrop-blur-sm sm:flex-col sm:items-start sm:gap-1 sm:px-3 sm:py-2.5"
                style={{ animationDelay: "-1.7s" }}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 sm:h-7 sm:w-7">
                  <span className="material-symbols-outlined text-[15px] sm:text-[17px]">
                    check_circle
                  </span>
                </span>
                <span className="truncate font-headline text-[10px] font-medium leading-tight text-on-surface sm:text-label-sm">
                  {t.auth.statusConfirmed}
                </span>
              </div>

              <div
                data-login-status-card
                className="login-float-card flex min-w-0 flex-1 items-center gap-1.5 rounded-xl bg-surface-container-lowest/90 px-2 py-2 shadow-lg backdrop-blur-sm sm:flex-col sm:items-start sm:gap-1 sm:px-3 sm:py-2.5"
                style={{ animationDelay: "-3s" }}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700 sm:h-7 sm:w-7">
                  <span className="material-symbols-outlined text-[15px] sm:text-[17px]">
                    local_shipping
                  </span>
                </span>
                <span className="truncate font-headline text-[10px] font-medium leading-tight text-on-surface sm:text-label-sm">
                  {t.auth.statusReadyToShip}
                </span>
              </div>
            </div>

            {/* Bottom Overlay Story Card */}
            <div className="absolute inset-x-3 bottom-3 z-[3] flex flex-col items-stretch gap-3 sm:inset-x-6 sm:bottom-6 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
              <div
                className="flex max-w-lg flex-col gap-1.5 transition-opacity duration-300 sm:gap-2"
                id="hero-slide-copy"
              >
                <h2
                  id="hero-slide-title"
                  className="font-headline text-[28px] leading-[1.2] text-on-primary sm:text-headline-lg"
                  data-design-text-token="headline-lg"
                >
                  {slide === 0
                    ? t.auth.slide1Title
                    : slide === 1
                      ? t.auth.slide2Title
                      : slide === 2
                        ? t.auth.slide3Title
                        : t.auth.slide4Title}
                </h2>
                <p
                  id="hero-slide-desc"
                  className="font-body text-[14px] leading-6 text-primary-container sm:text-body-md"
                  data-design-text-token="body-md"
                >
                  {slide === 0
                    ? t.auth.slide1Desc
                    : slide === 1
                      ? t.auth.slide2Desc
                      : slide === 2
                        ? t.auth.slide3Desc
                        : t.auth.slide4Desc}
                </p>
              </div>

              <div className="flex w-fit shrink-0 items-center gap-3 self-start rounded-xl bg-surface-container-lowest p-3 shadow-xl sm:self-auto sm:p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-container text-on-primary-container">
                  <span className="material-symbols-outlined text-[20px]">verified</span>
                </span>
                <div className="flex flex-col">
                  <span
                    className="font-headline text-title-md tabular-nums text-on-surface"
                    dir="ltr"
                  >
                    +4,200
                  </span>
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {t.auth.statActiveStore}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

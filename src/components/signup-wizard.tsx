import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import {
  BRAND_NAME,
  BRAND_NAME_AR,
  WILAYAS,
  isValidAlgerianPhone,
  normalizeAlgerianPhone,
} from "@/lib/coddz";
import { isValidStoreDomain, sanitizeStoreDomain, slugifyStoreName } from "@/lib/store-domain";
import { clearSignupDraft, saveSignupDraft, type SignupDraft } from "@/lib/signup-draft";
import { SignupAsideBackdrop, SignupIllustration } from "@/components/signup-illustration";

const LOGO_SRC = "/images/stitch/logo.svg";
const DOMAIN_SUFFIX = ".codyou.dz";

const INPUT_CLASS =
  "w-full min-w-0 rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none";
const MONO_INPUT_CLASS =
  "w-full min-w-0 rounded-md border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none";
const PRIMARY_BUTTON_CLASS =
  "inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 font-headline text-label-lg text-on-primary shadow-sm transition-colors duration-state-change hover:bg-success disabled:cursor-not-allowed disabled:opacity-70";
const SECONDARY_BUTTON_CLASS =
  "inline-flex items-center gap-1.5 rounded-md border border-outline-variant px-4 py-2.5 font-headline text-label-md text-on-surface-variant transition-colors duration-state-change hover:text-on-surface";

type CategoryKey = "electronics" | "fashion" | "beauty" | "home";

function MaterialIcon({ name, className = "" }: { name: string; className?: string }) {
  return (
    <span aria-hidden="true" className={`material-symbols-outlined ${className}`}>
      {name}
    </span>
  );
}

export function SignupWizard() {
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const { user, onboardingCompleted, storeLoaded, refreshStore } = useAuth();

  useEffect(() => {
    if (user && storeLoaded) {
      navigate({ to: onboardingCompleted ? "/dashboard" : "/onboarding", replace: true });
    }
  }, [user, storeLoaded, onboardingCompleted, navigate]);

  const [step, setStep] = useState(1);
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [domainTouched, setDomainTouched] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    password: "",
    storeName: "",
    domain: "",
    category: "electronics" as CategoryKey,
    wilaya: "",
    municipality: "",
    pickupAddress: "",
    pickupMode: "warehouse" as "warehouse" | "office",
    carriers: [] as string[],
    logoFile: null as File | null,
    logoName: "",
    logoPreview: "",
  });

  const brand = lang === "ar" ? BRAND_NAME_AR : BRAND_NAME;
  const nextIcon = lang === "ar" ? "arrow_back" : "arrow_forward";
  const backIcon = lang === "ar" ? "arrow_forward" : "arrow_back";
  const currency = lang === "ar" ? "دج" : "DA";

  const steps = [
    { number: 1, label: t.signup.stepAccount },
    { number: 2, label: t.signup.stepStore },
    { number: 3, label: t.signup.stepWilaya },
    { number: 4, label: t.signup.stepCarriers },
    { number: 5, label: t.signup.stepLaunch },
  ];

  const asideCopy = [
    {
      pill: t.signup.aside1Pill,
      title: t.signup.aside1Title,
      desc: t.signup.aside1Desc,
      alt: t.signup.illus1Alt,
    },
    {
      pill: t.signup.aside2Pill,
      title: t.signup.aside2Title,
      desc: t.signup.aside2Desc,
      alt: t.signup.illus2Alt,
    },
    {
      pill: t.signup.aside3Pill,
      title: t.signup.aside3Title,
      desc: t.signup.aside3Desc,
      alt: t.signup.illus3Alt,
    },
    {
      pill: t.signup.aside4Pill,
      title: t.signup.aside4Title,
      desc: t.signup.aside4Desc,
      alt: t.signup.illus4Alt,
    },
    {
      pill: t.signup.aside5Pill,
      title: t.signup.aside5Title,
      desc: t.signup.aside5Desc,
      alt: t.signup.illus5Alt,
    },
  ];
  const activeAside = asideCopy[step - 1] ?? asideCopy[0]!;

  const categories: { key: CategoryKey; label: string; icon: string }[] = [
    { key: "electronics", label: t.signup.categoryElectronics, icon: "devices" },
    { key: "fashion", label: t.signup.categoryFashion, icon: "checkroom" },
    { key: "beauty", label: t.signup.categoryBeauty, icon: "spa" },
    { key: "home", label: t.signup.categoryHome, icon: "chair" },
  ];

  const carrierCards = [
    {
      key: "yalidine",
      name: "Yalidine",
      logo: "/images/stitch/carrier-yalidine.png",
      desc: t.signup.carrierYalidineDesc,
    },
    {
      key: "zrexpress",
      name: "ZR Express",
      logo: "/images/stitch/carrier-zr-express.png",
      desc: t.signup.carrierZrDesc,
    },
    {
      key: "dhd",
      name: "DHD",
      logo: "/images/stitch/carrier-dhd.png",
      desc: t.signup.carrierDhdDesc,
    },
    {
      key: "noest",
      name: "Noest",
      logo: "/images/stitch/carrier-noest.png",
      desc: t.signup.carrierNoestDesc,
    },
    {
      key: "maystro",
      name: "Maystro",
      logo: "/images/stitch/carrier-maystro.png",
      desc: t.signup.carrierMaystroDesc,
    },
    {
      key: "ecotrack",
      name: "Ecotrack",
      logo: "/images/stitch/carrier-ecotrack.png",
      desc: t.signup.carrierEcotrackDesc,
    },
    {
      key: "guepex",
      name: "Guepex",
      logo: "/images/stitch/carrier-guepex.png",
      desc: t.signup.carrierGuepexDesc,
    },
    {
      key: "procolis",
      name: "Procolis",
      logo: "/images/stitch/carrier-procolis.png",
      desc: t.signup.carrierProcolisDesc,
    },
  ];

  const values = [
    {
      icon: "bolt",
      title: t.signup.valueFastTitle,
      description: t.signup.valueFastDesc,
    },
    {
      icon: "local_shipping",
      title: t.signup.valuePickupTitle,
      description: t.signup.valuePickupDesc,
    },
    {
      icon: "verified",
      title: t.signup.valueFreeTitle,
      description: t.signup.valueFreeDesc,
    },
  ];

  const domainBase = slugifyStoreName(form.storeName);
  const domainSuggestions = [
    domainBase,
    `${domainBase}-dz`,
    `${domainBase}-store`,
    `boutique-${domainBase}`,
  ].map(sanitizeStoreDomain);

  const selectedCarriers = carrierCards.filter((c) => form.carriers.includes(c.key));
  const pickupSummary = `${form.wilaya}${form.municipality ? ` (${form.municipality})` : ""}`;

  const validateStep = (target: number) => {
    setError("");
    if (target === 1) {
      if (!form.fullName.trim()) {
        setError(t.signup.nameRequired);
        return false;
      }
      if (!form.email.trim()) {
        setError(t.auth.fillAllFields);
        return false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
        setError(t.auth.invalidEmail);
        return false;
      }
      if (form.password.length < 8) {
        setError(t.auth.passwordMinLength);
        return false;
      }
      if (form.phone && !isValidAlgerianPhone(form.phone)) {
        setError(t.onboarding.invalidPhone);
        return false;
      }
    }
    if (target === 2) {
      if (!form.storeName.trim()) {
        setError(t.onboarding.storeNameRequired);
        return false;
      }
      if (!isValidStoreDomain(form.domain)) {
        setError(t.signup.domainInvalid);
        return false;
      }
    }
    if (target === 3 && !form.wilaya) {
      setError(t.onboarding.selectWilaya);
      return false;
    }
    return true;
  };

  const goToStep = (target: number) => {
    if (target === step) return;
    if (target < step) {
      setError("");
      setStep(target);
      return;
    }
    for (let current = step; current < target; current += 1) {
      if (!validateStep(current)) {
        setStep(current);
        return;
      }
    }
    setStep(target);
  };

  const handleGoogle = async () => {
    setGoogleLoading(true);
    setError("");
    const { error: googleError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (googleError) {
      setError(googleError.message);
      setGoogleLoading(false);
    }
  };

  const toggleCarrier = (key: string) => {
    setForm((current) => ({
      ...current,
      carriers: current.carriers.includes(key)
        ? current.carriers.filter((carrier) => carrier !== key)
        : [...current.carriers, key],
    }));
  };

  const handleStoreNameChange = (value: string) => {
    setForm((current) => ({
      ...current,
      storeName: value,
      domain: domainTouched ? current.domain : slugifyStoreName(value),
    }));
  };

  const handleLogoChange = (file: File | null) => {
    if (!file) return;
    setForm((current) => ({ ...current, logoFile: file, logoName: file.name }));
    const reader = new FileReader();
    reader.onload = () => {
      setForm((current) => ({
        ...current,
        logoPreview: typeof reader.result === "string" ? reader.result : "",
      }));
    };
    reader.readAsDataURL(file);
  };

  const submit = async () => {
    for (const target of [1, 2, 3]) {
      if (!validateStep(target)) {
        setStep(target);
        return;
      }
    }
    setLoading(true);
    setError("");
    try {
      const nameParts = form.fullName.trim().split(/\s+/);
      const firstName = nameParts[0] ?? "";
      const lastName = nameParts.slice(1).join(" ");
      const normalizedPhone = form.phone ? normalizeAlgerianPhone(form.phone) : null;
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: form.email.trim(),
        password: form.password,
        options: {
          data: {
            first_name: firstName,
            last_name: lastName,
            display_name: form.fullName.trim(),
            full_name: form.fullName.trim(),
            phone: normalizedPhone,
            store_name: form.storeName.trim(),
            wilaya: form.wilaya,
            carriers: form.carriers,
            store_slug: form.domain,
            store_category: form.category,
            municipality: form.municipality.trim(),
            pickup_address: form.pickupAddress.trim(),
            pickup_mode: form.pickupMode,
          },
        },
      });
      if (signUpError) throw signUpError;
      const createdUser = data.user;
      if (!createdUser) throw new Error(t.auth.accountCreationFailed);

      const draft: SignupDraft = {
        email: form.email.trim(),
        storeName: form.storeName.trim(),
        domain: form.domain,
        category: form.category,
        wilaya: form.wilaya,
        municipality: form.municipality.trim(),
        pickupAddress: form.pickupAddress.trim(),
        pickupMode: form.pickupMode,
        carriers: [...form.carriers],
        ...(form.logoPreview ? { logoDataUrl: form.logoPreview } : {}),
        ...(form.logoName ? { logoName: form.logoName } : {}),
        savedAt: Date.now(),
      };
      saveSignupDraft(draft);

      if (!data.session) {
        setDone(true);
        return;
      }

      if (form.logoFile) {
        try {
          const extension = form.logoFile.name.split(".").pop() || "png";
          const path = `${createdUser.id}/logo.${extension}`;
          const { error: uploadError } = await supabase.storage
            .from("logos")
            .upload(path, form.logoFile, { upsert: true });
          if (!uploadError) {
            const { data: publicUrl } = supabase.storage.from("logos").getPublicUrl(path);
            await supabase.auth.updateUser({ data: { logo_url: publicUrl.publicUrl } });
          }
        } catch {
          // The logo is optional; account creation must still complete.
        }
      }

      // update store created by trigger
      const { data: store, error: storeError } = await supabase
        .from("stores")
        .select("id")
        .eq("owner_id", createdUser.id)
        .limit(1)
        .maybeSingle();
      if (storeError) throw storeError;
      if (store) {
        const patch: { name: string; wilaya: string; phone?: string } = {
          name: form.storeName.trim(),
          wilaya: form.wilaya,
        };
        if (normalizedPhone) patch.phone = normalizedPhone;
        const { error: updateError } = await supabase
          .from("stores")
          .update(patch)
          .eq("id", store.id);
        if (updateError) throw updateError;
        if (form.carriers.length) {
          const { error: insertError } = await supabase.from("store_delivery_companies").insert(
            form.carriers.map((carrier) => ({
              store_id: store.id,
              company: carrier,
            })),
          );
          if (insertError) throw insertError;
        }
        clearSignupDraft();
      }
      await refreshStore();
      navigate({ to: "/onboarding" });
    } catch (caught: unknown) {
      const message =
        caught instanceof Error ? caught.message : typeof caught === "string" ? caught : "";
      if (message.toLowerCase().includes("already")) setError(t.auth.emailAlreadyUsed);
      else if (message.toLowerCase().includes("network")) setError(t.auth.networkError);
      else setError(message || t.common.genericError);
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface p-4 font-body text-on-surface antialiased">
        <div className="w-full max-w-md rounded-2xl border border-outline-variant bg-surface-container-lowest p-8 text-center shadow-sm">
          <img
            src={LOGO_SRC}
            alt={`${BRAND_NAME} logo`}
            className="mx-auto h-14 w-14 object-contain"
            decoding="async"
            loading="lazy"
          />
          <div className="mx-auto mt-5 flex h-16 w-16 items-center justify-center rounded-full bg-accent-container text-on-accent-container">
            <Check className="h-8 w-8" />
          </div>
          <h1 className="mt-4 font-headline text-headline-md text-on-surface">
            {t.auth.checkEmailTitle}
          </h1>
          <p className="mt-2 font-body text-body-md text-on-surface-variant">
            {t.auth.confirmationEmailSent.replace("{email}", form.email)}
          </p>
          <p className="mt-3 rounded-lg bg-primary-container/25 px-3 py-2 font-body text-label-sm text-on-primary-container">
            {t.signup.savedForLater}
          </p>
          <Link
            to="/auth"
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 font-headline text-label-lg text-on-primary shadow-sm transition-colors duration-state-change hover:bg-success"
          >
            {t.auth.backToSignIn}
            <MaterialIcon name={nextIcon} className="text-[18px]" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-surface font-body text-on-surface antialiased lg:grid-cols-12">
      {/* Form column */}
      <div className="flex min-w-0 flex-col justify-between gap-8 bg-linear-to-b from-primary-container/15 via-surface to-surface px-5 py-6 sm:px-10 lg:col-span-7 lg:px-8 lg:py-7">
        <header className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <img
              src={LOGO_SRC}
              alt={`${BRAND_NAME} logo`}
              className="h-12 w-12 shrink-0 object-contain sm:h-14 sm:w-14"
              decoding="async"
              loading="lazy"
            />
            <div className="flex min-w-0 flex-col">
              <span className="font-headline text-headline-md leading-tight text-on-surface">
                {brand}
              </span>
              <span className="font-body text-label-md leading-tight text-primary">
                {t.auth.brandTagline}
              </span>
            </div>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden font-body text-body-md text-on-surface-variant sm:inline">
              {t.signup.haveAccount}
            </span>
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-2 font-headline text-label-md text-primary transition-colors duration-state-change hover:bg-primary-container/30"
            >
              <span>{t.signup.signIn}</span>
              <MaterialIcon name="login" className="text-[16px]" />
            </Link>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-xl flex-col gap-5 py-5">
          {/* Progress */}
          <nav
            aria-label={t.signup.progressAria}
            className="min-w-0 rounded-xl border border-outline-variant bg-surface-container-lowest p-3 shadow-sm"
          >
            <ol className="grid grid-cols-5 gap-2">
              {steps.map((item) => {
                const isCurrent = item.number === step;
                const isDone = item.number < step;
                const buttonClass = isCurrent
                  ? "bg-primary-container/50 border-primary/30 text-on-primary-container"
                  : isDone
                    ? "bg-success-container/35 border-success/25 text-on-success-container"
                    : "bg-surface-container-low border-transparent text-on-surface-variant hover:border-outline-variant";
                const badgeClass = isCurrent
                  ? "bg-primary text-on-primary"
                  : isDone
                    ? "bg-success text-on-success"
                    : "bg-surface-container text-on-surface-variant";
                return (
                  <li key={item.number} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => goToStep(item.number)}
                      aria-current={isCurrent ? "step" : undefined}
                      className={`flex w-full flex-col items-center gap-1.5 rounded-lg border px-2 py-2 transition-colors duration-state-change ${buttonClass}`}
                    >
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full font-headline text-label-sm tabular-nums ${badgeClass}`}
                      >
                        {isDone ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          item.number
                        )}
                      </span>
                      <span className="text-center font-headline text-label-sm leading-tight">
                        {item.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          {error && (
            <div role="alert" className="rounded-md bg-error-container/40 p-2 text-sm text-error">
              {error}
            </div>
          )}

          {/* STEP 1: Create account */}
          {step === 1 && (
            <section className="flex min-w-0 flex-col gap-5 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm sm:p-6">
              <div className="flex flex-col gap-1.5">
                <span className="font-headline text-label-sm text-primary">
                  {t.signup.step1Eyebrow}
                </span>
                <h1 className="text-balance font-display text-headline-lg-mobile text-on-surface sm:text-headline-lg">
                  {t.signup.step1Title}
                </h1>
                <p className="text-pretty font-body text-body-md text-on-surface-variant">
                  {t.signup.step1Desc}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleGoogle()}
                disabled={googleLoading}
                className="inline-flex w-full items-center justify-center gap-3 rounded-lg border border-outline-variant bg-surface-container-low px-5 py-3 font-headline text-label-lg text-on-surface transition-colors duration-state-change hover:border-primary/40 hover:bg-primary-container/25 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                  />
                </svg>
                <span>{googleLoading ? t.auth.signingIn : t.signup.google}</span>
              </button>

              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-outline-variant" />
                <span className="font-body text-label-sm text-on-surface-variant">
                  {t.signup.orPersonal}
                </span>
                <div className="h-px flex-1 bg-outline-variant" />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label htmlFor="signup-full-name" className="flex min-w-0 flex-col gap-1.5">
                  <span className="font-headline text-label-md text-on-surface">
                    {t.signup.fullName}
                  </span>
                  <input
                    id="signup-full-name"
                    type="text"
                    autoComplete="name"
                    value={form.fullName}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, fullName: event.target.value }))
                    }
                    className={INPUT_CLASS}
                  />
                </label>
                <label htmlFor="signup-phone" className="flex min-w-0 flex-col gap-1.5">
                  <span className="font-headline text-label-md text-on-surface">
                    {t.signup.phone}
                  </span>
                  <input
                    id="signup-phone"
                    type="tel"
                    autoComplete="tel"
                    dir="ltr"
                    placeholder="+213 550 48 92 10"
                    value={form.phone}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, phone: event.target.value }))
                    }
                    className={`${MONO_INPUT_CLASS} text-end tabular-nums`}
                  />
                </label>
                <label htmlFor="signup-email" className="flex min-w-0 flex-col gap-1.5">
                  <span className="font-headline text-label-md text-on-surface">
                    {t.auth.email}
                  </span>
                  <input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    dir="ltr"
                    value={form.email}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, email: event.target.value }))
                    }
                    className={`${MONO_INPUT_CLASS} text-end`}
                  />
                </label>
                <label htmlFor="signup-password" className="flex min-w-0 flex-col gap-1.5">
                  <span className="font-headline text-label-md text-on-surface">
                    {t.auth.password}
                  </span>
                  <div className="relative flex items-center">
                    <input
                      id="signup-password"
                      type={showPw ? "text" : "password"}
                      autoComplete="new-password"
                      dir="ltr"
                      value={form.password}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, password: event.target.value }))
                      }
                      className={`${MONO_INPUT_CLASS} pe-10 text-end`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((value) => !value)}
                      aria-label={showPw ? t.auth.hidePassword : t.auth.showPassword}
                      aria-pressed={showPw}
                      className="absolute end-3 flex items-center text-on-surface-variant hover:text-primary"
                    >
                      <MaterialIcon
                        name={showPw ? "visibility_off" : "visibility"}
                        className="text-[18px]"
                      />
                    </button>
                  </div>
                </label>
              </div>

              <div className="flex items-center justify-end pt-1">
                <button type="button" onClick={() => goToStep(2)} className={PRIMARY_BUTTON_CLASS}>
                  <span>{t.signup.nextStore}</span>
                  <MaterialIcon name={nextIcon} className="text-[18px]" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 2: Store details */}
          {step === 2 && (
            <section className="flex min-w-0 flex-col gap-5 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm sm:p-6">
              <div className="flex flex-col gap-1.5">
                <span className="font-headline text-label-sm text-primary">
                  {t.signup.step2Eyebrow}
                </span>
                <h2 className="text-balance font-display text-headline-lg-mobile text-on-surface sm:text-headline-lg">
                  {t.signup.step2Title}
                </h2>
                <p className="text-pretty font-body text-body-md text-on-surface-variant">
                  {t.signup.step2Desc}
                </p>
              </div>

              <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-outline-variant bg-primary-container/60">
                    {form.logoPreview ? (
                      <img
                        src={form.logoPreview}
                        alt={t.signup.logoPreviewAlt}
                        className="h-full w-full object-contain"
                        decoding="async"
                        loading="lazy"
                      />
                    ) : (
                      <MaterialIcon name="storefront" className="text-[26px] text-primary" />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-headline text-label-md text-on-surface">
                      {t.signup.storeLogo}
                    </span>
                    <span className="truncate font-body text-label-sm text-on-surface-variant">
                      {form.logoName || t.signup.storeLogoHint}
                    </span>
                  </div>
                </div>
                <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 py-2 font-headline text-label-sm text-primary transition-colors duration-state-change hover:bg-primary-container/30">
                  <MaterialIcon name="upload" className="text-[16px]" />
                  <span>{t.signup.uploadLogo}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(event) => handleLogoChange(event.target.files?.[0] ?? null)}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label htmlFor="signup-store-name" className="flex min-w-0 flex-col gap-1.5">
                  <span className="font-headline text-label-md text-on-surface">
                    {t.auth.storeName}
                  </span>
                  <input
                    id="signup-store-name"
                    type="text"
                    value={form.storeName}
                    onChange={(event) => handleStoreNameChange(event.target.value)}
                    className={INPUT_CLASS}
                  />
                </label>
                <label htmlFor="signup-domain" className="flex min-w-0 flex-col gap-1.5">
                  <span className="font-headline text-label-md text-on-surface">
                    {t.signup.storeDomain}
                  </span>
                  <div className="flex items-center overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest focus-within:border-primary focus-within:ring-2 focus-within:ring-accent">
                    <input
                      id="signup-domain"
                      type="text"
                      dir="ltr"
                      value={form.domain}
                      onChange={(event) => {
                        setDomainTouched(true);
                        setForm((current) => ({
                          ...current,
                          domain: sanitizeStoreDomain(event.target.value),
                        }));
                      }}
                      className="w-full min-w-0 border-0 bg-transparent px-3 py-2.5 font-mono text-mono-md text-on-surface focus:ring-0"
                    />
                    <span
                      dir="ltr"
                      className="shrink-0 border-s border-outline-variant bg-surface-container-low px-3 py-2.5 font-mono text-mono-md text-on-surface-variant"
                    >
                      {DOMAIN_SUFFIX}
                    </span>
                  </div>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="font-body text-label-sm text-on-surface-variant">
                  {t.signup.domainSuggestions}
                </span>
                {domainSuggestions.map((suggestion) => {
                  const selected = form.domain === suggestion;
                  return (
                    <button
                      key={suggestion}
                      type="button"
                      dir="ltr"
                      onClick={() => {
                        setDomainTouched(true);
                        setForm((current) => ({ ...current, domain: suggestion }));
                      }}
                      className={`rounded-full border px-3 py-1 font-mono text-label-sm transition-colors duration-state-change ${
                        selected
                          ? "border-primary bg-primary-container/40 text-on-primary-container"
                          : "border-outline-variant bg-surface-container-low text-on-surface-variant hover:border-primary/50"
                      }`}
                    >
                      {suggestion}
                      {DOMAIN_SUFFIX}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2">
                <span className="font-headline text-label-md text-on-surface">
                  {t.signup.productCategory}
                </span>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {categories.map((category) => {
                    const selected = form.category === category.key;
                    return (
                      <button
                        key={category.key}
                        type="button"
                        onClick={() =>
                          setForm((current) => ({ ...current, category: category.key }))
                        }
                        className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 font-headline text-label-md transition-colors duration-state-change ${
                          selected
                            ? "border-primary bg-primary-container/40 text-on-primary-container"
                            : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary/50"
                        }`}
                      >
                        <MaterialIcon name={category.icon} className="text-[18px]" />
                        <span>{category.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className={SECONDARY_BUTTON_CLASS}
                >
                  <MaterialIcon name={backIcon} className="text-[18px]" />
                  <span>{t.signup.previous}</span>
                </button>
                <button type="button" onClick={() => goToStep(3)} className={PRIMARY_BUTTON_CLASS}>
                  <span>{t.signup.nextWilaya}</span>
                  <MaterialIcon name={nextIcon} className="text-[18px]" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 3: Wilaya & pickup */}
          {step === 3 && (
            <section className="flex min-w-0 flex-col gap-5 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm sm:p-6">
              <div className="flex flex-col gap-1.5">
                <span className="font-headline text-label-sm text-primary">
                  {t.signup.step3Eyebrow}
                </span>
                <h2 className="text-balance font-display text-headline-lg-mobile text-on-surface sm:text-headline-lg">
                  {t.signup.step3Title}
                </h2>
                <p className="text-pretty font-body text-body-md text-on-surface-variant">
                  {t.signup.step3Desc}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label htmlFor="signup-wilaya" className="flex min-w-0 flex-col gap-1.5">
                  <span className="font-headline text-label-md text-on-surface">
                    {t.signup.wilaya}
                  </span>
                  <select
                    id="signup-wilaya"
                    value={form.wilaya}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, wilaya: event.target.value }))
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="" disabled>
                      {t.onboarding.selectWilaya}
                    </option>
                    {WILAYAS.map((wilaya) => (
                      <option key={wilaya.code} value={`${wilaya.code} - ${wilaya.latin}`}>
                        {wilaya.code} - {lang === "ar" ? wilaya.ar : wilaya.latin}
                      </option>
                    ))}
                  </select>
                </label>
                <label htmlFor="signup-municipality" className="flex min-w-0 flex-col gap-1.5">
                  <span className="font-headline text-label-md text-on-surface">
                    {t.signup.municipality}
                  </span>
                  <input
                    id="signup-municipality"
                    type="text"
                    value={form.municipality}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, municipality: event.target.value }))
                    }
                    className={INPUT_CLASS}
                  />
                </label>
              </div>

              <label htmlFor="signup-pickup" className="flex min-w-0 flex-col gap-1.5">
                <span className="font-headline text-label-md text-on-surface">
                  {t.signup.pickupAddress}
                </span>
                <input
                  id="signup-pickup"
                  type="text"
                  value={form.pickupAddress}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, pickupAddress: event.target.value }))
                  }
                  className={INPUT_CLASS}
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-center gap-3 rounded-lg border border-primary bg-primary-container/30 p-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-on-primary">
                    <MaterialIcon name="wb_sunny" className="text-[20px]" />
                  </span>
                  <div className="flex flex-col">
                    <span className="font-headline text-label-md text-on-surface">
                      {t.signup.morningWindow}
                    </span>
                    <span
                      dir="ltr"
                      className="font-mono text-label-sm tabular-nums text-on-surface-variant"
                    >
                      09:00 - 12:30
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-surface-container text-on-surface-variant">
                    <MaterialIcon name="schedule" className="text-[20px]" />
                  </span>
                  <div className="flex flex-col">
                    <span className="font-headline text-label-md text-on-surface">
                      {t.signup.eveningWindow}
                    </span>
                    <span
                      dir="ltr"
                      className="font-mono text-label-sm tabular-nums text-on-surface-variant"
                    >
                      14:00 - 17:30
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className={SECONDARY_BUTTON_CLASS}
                >
                  <MaterialIcon name={backIcon} className="text-[18px]" />
                  <span>{t.signup.previous}</span>
                </button>
                <button type="button" onClick={() => goToStep(4)} className={PRIMARY_BUTTON_CLASS}>
                  <span>{t.signup.nextCarriers}</span>
                  <MaterialIcon name={nextIcon} className="text-[18px]" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 4: Carriers */}
          {step === 4 && (
            <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm sm:p-6">
              <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="font-headline text-label-sm text-primary">
                    {t.signup.step4Eyebrow}
                  </span>
                  <h2 className="text-balance font-display text-headline-md text-on-surface">
                    {t.signup.step4Title}
                  </h2>
                </div>
                <div className="inline-flex shrink-0 rounded-lg border border-outline-variant bg-surface-container-low p-1">
                  <button
                    type="button"
                    onClick={() => setForm((current) => ({ ...current, pickupMode: "warehouse" }))}
                    className={`rounded-md px-3 py-1.5 font-headline text-label-sm transition-colors duration-state-change ${
                      form.pickupMode === "warehouse"
                        ? "bg-primary text-on-primary"
                        : "text-on-surface-variant"
                    }`}
                  >
                    {t.signup.pickupWarehouse}
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((current) => ({ ...current, pickupMode: "office" }))}
                    className={`rounded-md px-3 py-1.5 font-headline text-label-sm transition-colors duration-state-change ${
                      form.pickupMode === "office"
                        ? "bg-primary text-on-primary"
                        : "text-on-surface-variant"
                    }`}
                  >
                    {t.signup.pickupOffice}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {carrierCards.map((carrier) => {
                  const selected = form.carriers.includes(carrier.key);
                  return (
                    <label
                      key={carrier.key}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl p-3 transition-colors duration-state-change ${
                        selected
                          ? "border-2 border-primary bg-primary-container/20"
                          : "border border-outline-variant bg-surface-container-lowest hover:border-primary/50"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={carrier.logo}
                          alt={carrier.name}
                          className="h-10 w-10 shrink-0 rounded-lg border border-outline-variant bg-surface-container-lowest object-contain p-0.5"
                          decoding="async"
                          loading="lazy"
                        />
                        <div className="flex min-w-0 flex-col">
                          <span className="font-headline text-title-md text-on-surface">
                            {carrier.name}
                          </span>
                          <span
                            className={`font-body text-label-sm ${
                              selected ? "text-primary" : "text-on-surface-variant"
                            }`}
                          >
                            {carrier.desc}
                          </span>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleCarrier(carrier.key)}
                        className="shrink-0 rounded border-outline-variant text-primary accent-primary focus:ring-accent"
                      />
                    </label>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => goToStep(3)}
                  className={SECONDARY_BUTTON_CLASS}
                >
                  <MaterialIcon name={backIcon} className="text-[18px]" />
                  <span>{t.signup.previous}</span>
                </button>
                <button type="button" onClick={() => goToStep(5)} className={PRIMARY_BUTTON_CLASS}>
                  <span>{t.signup.nextLaunch}</span>
                  <MaterialIcon name={nextIcon} className="text-[18px]" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 5: Launch */}
          {step === 5 && (
            <section className="flex min-w-0 flex-col gap-5 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm sm:p-6">
              <div className="flex flex-col gap-1.5">
                <span className="font-headline text-label-sm text-primary">
                  {t.signup.step5Eyebrow}
                </span>
                <h2 className="text-balance font-display text-headline-lg-mobile text-on-surface sm:text-headline-lg">
                  {t.signup.step5Title}
                </h2>
                <p className="text-pretty font-body text-body-md text-on-surface-variant">
                  {t.signup.step5Desc}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 rounded-xl border border-outline-variant bg-surface-container-low p-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {t.auth.storeName}
                  </span>
                  <span className="font-headline text-title-md text-on-surface">
                    {form.storeName}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {t.signup.summaryPickup}
                  </span>
                  <span className="font-headline text-title-md text-on-surface">
                    {pickupSummary}
                  </span>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {t.signup.summaryCarriers}
                  </span>
                  {selectedCarriers.length ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedCarriers.map((carrier) => (
                        <img
                          key={carrier.key}
                          src={carrier.logo}
                          alt={carrier.name}
                          className="h-7 w-7 rounded-md border border-outline-variant bg-surface-container-lowest object-contain p-0.5"
                          decoding="async"
                          loading="lazy"
                        />
                      ))}
                      <span className="font-headline text-label-md text-primary">
                        {selectedCarriers.map((carrier) => carrier.name).join(" + ")}
                      </span>
                    </div>
                  ) : (
                    <span className="font-headline text-label-md text-on-surface-variant">
                      {t.signup.summaryNoCarriers}
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-on-surface-variant">
                    {t.signup.summaryConfirmation}
                  </span>
                  <span className="inline-flex self-start items-center gap-1 rounded-full bg-success-container px-2.5 py-0.5 font-headline text-label-sm text-on-success-container">
                    {t.signup.confirmationEnabled}
                  </span>
                </div>
              </div>

              <div className="flex flex-col-reverse items-stretch justify-between gap-3 pt-2 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => goToStep(4)}
                  className={SECONDARY_BUTTON_CLASS}
                >
                  <MaterialIcon name={backIcon} className="text-[18px]" />
                  <span>{t.signup.editCarriers}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void submit()}
                  disabled={loading}
                  className={PRIMARY_BUTTON_CLASS}
                >
                  <MaterialIcon name="rocket_launch" className="text-[18px]" />
                  <span>{loading ? t.signup.launching : t.signup.launch}</span>
                </button>
              </div>
            </section>
          )}
        </main>

        <footer className="flex items-center justify-between gap-4 border-t border-outline-variant pt-4">
          <div className="flex items-center gap-2 text-on-surface-variant">
            <MaterialIcon name="verified_user" className="text-[18px] text-primary" />
            <span className="font-body text-label-sm">{t.signup.securityFooter}</span>
          </div>
          <span className="font-body text-label-sm text-on-surface-variant">
            {t.auth.copyright}
          </span>
        </footer>
      </div>

      {/* Illustration column */}
      <aside className="relative flex min-w-0 flex-col justify-between gap-6 overflow-hidden border-outline-variant bg-linear-to-br from-primary-container via-accent-container/45 to-surface-container-low px-5 py-8 sm:px-10 lg:col-span-5 lg:border-s lg:px-8 lg:py-8">
        <SignupAsideBackdrop />

        <div className="relative z-10 flex flex-col gap-2.5">
          <div className="inline-flex items-center gap-2 self-start rounded-full bg-primary px-3.5 py-1.5 text-on-primary shadow-sm">
            <span className="h-2 w-2 rounded-full bg-accent" />
            <span className="font-headline text-label-sm">{activeAside.pill}</span>
          </div>
          <h2 className="text-balance font-headline text-headline-md text-on-surface">
            {activeAside.title}
          </h2>
          <p className="text-pretty font-body text-body-md text-on-surface-variant">
            {activeAside.desc}
          </p>
        </div>

        <div className="relative z-10 flex items-center justify-center py-2">
          <SignupIllustration step={step} ariaLabel={activeAside.alt} currency={currency} />
        </div>

        <div className="relative z-10 grid grid-cols-1 divide-y divide-on-primary/15 rounded-2xl bg-primary p-4 text-on-primary shadow-md sm:grid-cols-3 sm:divide-x sm:divide-x-reverse sm:divide-y-0">
          {values.map((value) => (
            <div key={value.title} className="flex flex-col gap-1 px-0 py-3 sm:px-3 sm:py-0">
              <div className="flex items-center gap-1.5">
                <MaterialIcon name={value.icon} className="text-[18px] text-accent" />
                <span className="font-headline text-label-md">{value.title}</span>
              </div>
              <p className="font-body text-label-sm text-primary-container">{value.description}</p>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}

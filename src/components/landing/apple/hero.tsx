import { useEffect, useState, type KeyboardEvent, type MouseEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/hooks/use-language";
import { ConnectAiPill } from "./connect-ai-trigger";
import { LANDING_COPY } from "./copy";

const SLIDE_COUNT = 4;
const SLIDE_INTERVAL = 3800;

export function LandingHero() {
  const { lang } = useLanguage();
  const {
    t1,
    t2,
    t3,
    t4,
    t5,
    t6,
    t7,
    t8,
    t9,
    t10,
    t11,
    t12,
    t13,
    t14,
    t15,
    t16,
    t17,
    t18,
    t19,
    t20,
    t21,
    t22,
    t23,
    t24,
    t25,
    t26,
    t27,
    t28,
    t29,
    t30,
    t31,
    t32,
    t33,
    t34,
    t35,
    t36,
    t37,
    t38,
    t39,
    t40,
    t41,
    t42,
    t43,
    t44,
    t45,
    t46,
    t47,
    t48,
    t49,
    t50,
    t51,
    t52,
    t53,
    t54,
    t55,
    t56,
    t57,
    t58,
    t59,
    t60,
    t61,
    t62,
    t63,
    t64,
    t65,
    t66,
    t67,
    t68,
    t69,
    t70,
    t71,
    t72,
    t73,
    t74,
    t75,
    t76,
    t77,
    t78,
    t79,
    t80,
    t81,
    t82,
    t83,
    t84,
    t85,
    t86,
    t87,
    t88,
    t89,
    t90,
    t91,
    t92,
    t93,
    t94,
    t95,
    t96,
    pauseSlides,
    playSlides,
  } = LANDING_COPY[lang].hero;
  const tabs = [t8, t9, t10, t11];
  const isRtl = lang === "ar";
  const [active, setActive] = useState(0);
  const [exiting, setExiting] = useState<number | null>(null);
  const [hovered, setHovered] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [cycle, setCycle] = useState(0);
  const paused = hovered || userPaused || reducedMotion;

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => {
      setExiting(active);
      setActive((active + 1) % SLIDE_COUNT);
      setCycle((value) => value + 1);
    }, SLIDE_INTERVAL);
    return () => window.clearTimeout(timer);
  }, [active, cycle, paused]);

  function goToSlide(index: number) {
    if (index !== active) {
      setExiting(active);
      setActive(index);
    }
    setCycle((value) => value + 1);
  }

  function handleShowcaseLeave() {
    setHovered(false);
    if (!userPaused) setCycle((value) => value + 1);
  }

  function toggleAutoplay() {
    if (userPaused) {
      setUserPaused(false);
      setCycle((value) => value + 1);
    } else {
      setUserPaused(true);
    }
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number | null = null;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = SLIDE_COUNT - 1;
    else if (event.key === "ArrowLeft") next = isRtl ? index + 1 : index - 1;
    else if (event.key === "ArrowRight") next = isRtl ? index - 1 : index + 1;
    if (next === null) return;
    event.preventDefault();
    const target = (next + SLIDE_COUNT) % SLIDE_COUNT;
    goToSlide(target);
    document.getElementById(`heroTab${target}`)?.focus();
  }

  function slideClass(index: number) {
    if (index === active) return "is-active";
    if (index === exiting) return "is-exiting";
    return "is-waiting";
  }

  // Magnetic hover effect from the design's .magnetic-btn script.
  function handleMagneticMove(event: MouseEvent<HTMLAnchorElement>) {
    const element = event.currentTarget;
    const rect = element.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const distance = Math.hypot(dx, dy);
    const radius = 120;
    const strength = 0.4;
    if (distance < radius) {
      const force = 1 - distance / radius;
      element.style.transform = `translate(${dx * strength * force}px, ${dy * strength * force}px)`;
    } else {
      element.style.transform = "translate(0, 0)";
    }
  }

  function handleMagneticLeave(event: MouseEvent<HTMLAnchorElement>) {
    event.currentTarget.style.transform = "translate(0, 0)";
  }

  return (
    <section className="bg-surface pt-10 sm:pt-14 pb-12 sm:pb-16 px-4 sm:px-6 text-center relative overflow-hidden">
      <div className="max-w-[980px] mx-auto flex flex-col items-center relative z-10">
        <span className="text-[12px] sm:text-[13px] font-semibold tracking-wide text-primary mb-2">
          {t1}
        </span>
        <h1 className="font-display text-[32px] sm:text-[48px] md:text-[56px] font-bold tracking-tight text-on-surface leading-tight max-w-3xl text-balance">
          {t2}
          <span className="block text-on-surface-variant">{t3}</span>
        </h1>
        <p className="mt-4 text-[16px] sm:text-[19px] text-on-surface-variant max-w-xl leading-relaxed">
          {t4}
        </p>
        <div className="mt-6 sm:mt-7 flex flex-wrap items-center justify-center gap-3 sm:gap-5">
          <Link
            to="/signup"
            className="magnetic-btn"
            onMouseMove={handleMagneticMove}
            onMouseLeave={handleMagneticLeave}
          >
            {t5}
          </Link>
          <ConnectAiPill variant="hero" />
          <a
            href="#workflow"
            className="inline-flex items-center gap-1 text-[15px] font-semibold text-primary hover:underline"
          >
            <span>{t6}</span>
            <span className="material-symbols-outlined text-[18px] dir-flip">chevron_left</span>
          </a>
        </div>
        <div
          id="heroShowcase"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={handleShowcaseLeave}
          className="mt-8 sm:mt-12 w-full rounded-[24px] sm:rounded-[28px] p-2 sm:p-2.5 bg-surface-container-low border border-outline-variant/70 shadow-[0_28px_70px_-22px_rgba(6,78,59,0.20)] text-end"
        >
          <div className="rounded-[18px] sm:rounded-[20px] overflow-hidden bg-linear-to-br from-[#F8FAFC] via-white to-[#ECFDF5] border border-outline-variant/40 lg:h-[480px] flex flex-col">
            <div className="px-3 sm:px-5 py-2.5 sm:py-3 bg-white/95 border-b border-outline-variant/50 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 shrink-0">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <div className="flex items-center gap-1.5" dir="ltr">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E5E7EB]"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E5E7EB]"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E5E7EB]"></span>
                </div>
                <div className="flex items-center gap-2 pr-2 border-r border-outline-variant/50">
                  <img
                    src="/images/landing/logo.svg"
                    alt="COD YOU"
                    width={16}
                    height={16}
                    className="w-4 h-4 object-contain"
                  />
                  <span className="text-[12px] font-bold text-on-surface whitespace-nowrap">
                    COD YOU OS
                  </span>
                </div>
              </div>
              <div
                className="order-last md:order-none w-full md:w-auto max-w-full overflow-x-auto flex items-center justify-start gap-1 bg-[#F5F5F7] p-1 rounded-full border border-outline-variant/40"
                role="tablist"
                aria-label={t7}
              >
                {tabs.map((label, index) => (
                  <button
                    key={label}
                    id={`heroTab${index}`}
                    type="button"
                    role="tab"
                    data-slide-btn={index}
                    onClick={() => goToSlide(index)}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                    aria-selected={index === active}
                    aria-controls={`heroSlide${index}`}
                    tabIndex={index === active ? 0 : -1}
                    className={`hero-tab-btn shrink-0 whitespace-nowrap rounded-full px-2.5 sm:px-3 py-1 text-[10px] sm:text-[11px] font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${index === active ? "bg-[#064E3B] text-white shadow-xs" : "text-on-surface-variant hover:text-on-surface"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <div className="flex items-center gap-2 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 px-2.5 sm:px-3 py-1">
                  <span className="relative flex h-2 w-2">
                    <span className="anim-live-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981]"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#047857]"></span>
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-semibold text-[#064E3B]">
                    {t12}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={toggleAutoplay}
                  aria-label={userPaused ? playSlides : pauseSlides}
                  aria-pressed={userPaused}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#064E3B] hover:bg-[#D1FAE5] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    {userPaused ? "play_arrow" : "pause"}
                  </span>
                </button>
              </div>
            </div>
            <div className="hero-viewport relative flex-1 overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-[3px] bg-[#E8E8ED]/60 z-20 overflow-hidden">
                <div
                  key={cycle}
                  id="heroProgressFill"
                  className={`hero-progress-fill h-full w-full bg-linear-to-l from-[#10B981] to-[#047857] ${paused ? "is-paused" : ""}`}
                ></div>
              </div>
              <div
                id="heroSlide0"
                role="tabpanel"
                aria-labelledby="heroTab0"
                aria-hidden={active !== 0}
                data-hero-slide="0"
                className={`hero-slide ${slideClass(0)} absolute inset-0 p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch`}
              >
                <div className="col-span-1 lg:col-span-7 flex flex-col gap-3 sm:gap-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                    <div className="rounded-2xl bg-white border border-outline-variant/50 p-3 sm:p-3.5 shadow-xs flex flex-col gap-1">
                      <span className="text-[11px] text-on-surface-variant">{t13}</span>
                      <span className="font-display text-[20px] sm:text-[22px] font-bold text-on-surface tabular-nums">
                        {t14}
                      </span>
                      <span className="text-[11px] font-semibold text-[#047857]">{t15}</span>
                    </div>
                    <div className="rounded-2xl bg-white border border-outline-variant/50 p-3 sm:p-3.5 shadow-xs flex flex-col gap-1">
                      <span className="text-[11px] text-on-surface-variant">{t16}</span>
                      <span className="font-display text-[20px] sm:text-[22px] font-bold text-[#047857] tabular-nums">
                        92.4%
                      </span>
                      <span className="text-[11px] text-on-surface-variant">{t17}</span>
                    </div>
                    <div className="rounded-2xl bg-[#064E3B] text-white p-3 sm:p-3.5 shadow-xs flex flex-col gap-1">
                      <span className="text-[11px] text-[#D1FAE5]">{t18}</span>
                      <span className="font-display text-[20px] sm:text-[22px] font-bold text-white tabular-nums">
                        {t19}
                      </span>
                      <span className="text-[11px] text-[#6EE7B7]">{t20}</span>
                    </div>
                  </div>
                  <div className="flex-1 rounded-2xl bg-white border border-outline-variant/50 p-3.5 sm:p-4 shadow-xs flex flex-col justify-between">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-headline text-[13px] sm:text-[14px] font-bold text-on-surface">
                          {t21}
                        </div>
                        <p className="text-[11px] text-on-surface-variant">{t22}</p>
                      </div>
                      <span className="rounded-full bg-[#D1FAE5] text-[#064E3B] px-2.5 py-1 text-[11px] font-semibold">
                        {t23}
                      </span>
                    </div>
                    <div
                      className="h-28 sm:h-36 flex items-end justify-between gap-2 sm:gap-3 pt-3 sm:pt-4 px-1 sm:px-2"
                      dir="ltr"
                    >
                      <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <div className="anim-bar-1 w-full rounded-t-xl bg-[#D1FAE5] h-[48%]"></div>
                        <span className="text-[10px] text-on-surface-variant">{t24}</span>
                      </div>
                      <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <div className="anim-bar-2 w-full rounded-t-xl bg-[#A7F3D0] h-[64%]"></div>
                        <span className="text-[10px] text-on-surface-variant">{t25}</span>
                      </div>
                      <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <div className="anim-bar-3 w-full rounded-t-xl bg-[#6EE7B7] h-[72%]"></div>
                        <span className="text-[10px] text-on-surface-variant">{t26}</span>
                      </div>
                      <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <div className="anim-bar-4 w-full rounded-t-xl bg-[#10B981] h-[84%]"></div>
                        <span className="text-[10px] text-on-surface-variant">{t27}</span>
                      </div>
                      <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <div className="anim-bar-5 w-full rounded-t-xl bg-[#047857] h-[96%]"></div>
                        <span className="text-[10px] font-bold text-[#064E3B]">{t28}</span>
                      </div>
                    </div>
                    <div className="relative h-1.5 rounded-full bg-[#E8E8ED] overflow-hidden mt-2">
                      <div className="anim-sweep absolute inset-y-0 w-1/3 rounded-full bg-linear-to-r from-transparent via-[#10B981] to-transparent"></div>
                    </div>
                  </div>
                </div>
                <div className="hidden sm:flex col-span-1 lg:col-span-5 rounded-2xl bg-white border border-outline-variant/50 p-3.5 sm:p-4 shadow-xs flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-headline text-[14px] font-bold text-on-surface">
                      {t29}
                    </span>
                    <span className="text-[11px] font-mono font-semibold text-[#047857]">
                      {t12}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    <div className="anim-store-float rounded-xl bg-[#ECFDF5] border border-[#10B981]/30 p-3 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <img
                          src="/images/landing/carrier-yalidine.webp"
                          alt="Yalidine"
                          width={32}
                          height={32}
                          loading="lazy"
                          decoding="async"
                          className="w-8 h-8 rounded-lg object-cover"
                        />
                        <div className="flex flex-col">
                          <span className="text-[12px] font-bold text-on-surface">{t30}</span>
                          <span className="text-[11px] text-[#064E3B]">{t31}</span>
                        </div>
                      </div>
                      <span className="font-mono text-[12px] font-bold text-[#047857] tabular-nums">
                        {t32}
                      </span>
                    </div>
                    <div className="anim-store-float-alt rounded-xl bg-[#F5F5F7] border border-outline-variant/40 p-3 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <img
                          src="/images/landing/carrier-zr-express.webp"
                          alt="ZR Express"
                          width={32}
                          height={32}
                          loading="lazy"
                          decoding="async"
                          className="w-8 h-8 rounded-lg object-cover"
                        />
                        <div className="flex flex-col">
                          <span className="text-[12px] font-bold text-on-surface">{t33}</span>
                          <span className="text-[11px] text-on-surface-variant">{t34}</span>
                        </div>
                      </div>
                      <span className="font-mono text-[12px] font-bold text-on-surface tabular-nums">
                        {t35}
                      </span>
                    </div>
                    <div className="anim-store-float rounded-xl bg-[#F5F5F7] border border-outline-variant/40 p-3 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <img
                          src="/images/landing/carrier-maystro.webp"
                          alt="Maystro"
                          width={32}
                          height={32}
                          loading="lazy"
                          decoding="async"
                          className="w-8 h-8 rounded-lg object-cover"
                        />
                        <div className="flex flex-col">
                          <span className="text-[12px] font-bold text-on-surface">{t36}</span>
                          <span className="text-[11px] text-on-surface-variant">{t37}</span>
                        </div>
                      </div>
                      <span className="font-mono text-[12px] font-bold text-[#047857] tabular-nums">
                        {t38}
                      </span>
                    </div>
                  </div>
                  <div className="anim-order-toast rounded-xl bg-[#064E3B] text-white px-3.5 py-2.5 flex items-center justify-between text-[12px]">
                    <span className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px] text-[#6EE7B7]">
                        bolt
                      </span>
                      <span>{t39}</span>
                    </span>
                    <span className="font-mono font-bold text-[#6EE7B7]">0.4s</span>
                  </div>
                </div>
              </div>
              <div
                id="heroSlide1"
                role="tabpanel"
                aria-labelledby="heroTab1"
                aria-hidden={active !== 1}
                data-hero-slide="1"
                className={`hero-slide ${slideClass(1)} absolute inset-0 p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch`}
              >
                <div className="hidden sm:flex col-span-1 lg:col-span-5 rounded-2xl bg-white border border-outline-variant/50 p-3.5 sm:p-4 shadow-xs flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-headline text-[14px] font-bold text-on-surface">
                      {t40}
                    </span>
                    <span className="rounded-full bg-[#D1FAE5] text-[#064E3B] px-2.5 py-0.5 text-[11px] font-semibold">
                      {t41}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    <div className="anim-store-float rounded-xl bg-[#ECFDF5] border-2 border-[#047857] p-3 flex items-center justify-between">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[12px] font-bold text-on-surface">{t42}</span>
                        <span className="text-[11px] text-[#047857] font-semibold">{t43}</span>
                      </div>
                      <span className="relative flex h-3 w-3">
                        <span className="anim-live-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981]"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-[#047857]"></span>
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#F5F5F7] p-3 flex items-center justify-between">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[12px] font-semibold text-on-surface">{t44}</span>
                        <span className="text-[11px] text-on-surface-variant">{t45}</span>
                      </div>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#047857] border border-outline-variant/50">
                        {t46}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#F5F5F7] p-3 flex items-center justify-between">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[12px] font-semibold text-on-surface">{t47}</span>
                        <span className="text-[11px] text-on-surface-variant">{t48}</span>
                      </div>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#047857] border border-outline-variant/50">
                        {t49}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#064E3B] text-white px-3.5 py-2.5 flex items-center justify-between text-[12px]">
                    <span>{t50}</span>
                    <span className="font-mono font-bold text-[#6EE7B7]">{t51}</span>
                  </div>
                </div>
                <div className="col-span-1 lg:col-span-7 rounded-2xl bg-white border border-outline-variant/50 p-4 sm:p-5 shadow-xs flex flex-col justify-between">
                  <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-outline-variant/40 pb-3 sm:pb-3.5">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#D1FAE5] text-[#064E3B] font-bold flex items-center justify-center text-[13px] sm:text-[14px] shrink-0">
                        {t52}
                      </div>
                      <div className="min-w-0">
                        <div className="font-headline text-[14px] sm:text-[16px] font-bold text-on-surface">
                          {t53}
                        </div>
                        <p className="text-[11px] sm:text-[12px] text-on-surface-variant">{t54}</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#064E3B] px-2.5 sm:px-3 py-1 text-[10px] sm:text-[11px] font-bold">
                      {t55}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:gap-3 my-3">
                    <div className="rounded-xl bg-[#F5F5F7] p-2 sm:p-3 flex flex-col gap-1 min-w-0">
                      <span className="text-[10px] sm:text-[11px] text-on-surface-variant">
                        {t56}
                      </span>
                      <span className="text-[11px] sm:text-[13px] font-bold text-on-surface">
                        {t57}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#F5F5F7] p-2 sm:p-3 flex flex-col gap-1 min-w-0">
                      <span className="text-[10px] sm:text-[11px] text-on-surface-variant">
                        {t58}
                      </span>
                      <span className="font-mono text-[11px] sm:text-[14px] font-bold text-[#047857]">
                        {t32}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#F5F5F7] p-2 sm:p-3 flex flex-col gap-1 min-w-0">
                      <span className="text-[10px] sm:text-[11px] text-on-surface-variant">
                        {t59}
                      </span>
                      <span className="text-[11px] sm:text-[13px] font-bold text-on-surface">
                        Yalidine Express
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-1 sm:pt-2">
                    <div className="anim-order-toast flex-1 min-w-[170px] rounded-full bg-[#047857] text-white py-2.5 sm:py-3 px-3 sm:px-4 text-center text-[12px] sm:text-[13px] font-bold flex items-center justify-center gap-2">
                      <span className="material-symbols-outlined text-[18px]">check_circle</span>
                      <span>{t60}</span>
                    </div>
                    <div className="rounded-full bg-[#F5F5F7] text-on-surface px-3 sm:px-4 py-2 sm:py-3 text-[11px] sm:text-[12px] font-semibold shrink-0">
                      {t61}
                    </div>
                    <div className="rounded-full bg-[#F5F5F7] text-on-surface-variant px-3 sm:px-4 py-2 sm:py-3 text-[11px] sm:text-[12px] font-semibold shrink-0">
                      {t62}
                    </div>
                  </div>
                </div>
              </div>
              <div
                id="heroSlide2"
                role="tabpanel"
                aria-labelledby="heroTab2"
                aria-hidden={active !== 2}
                data-hero-slide="2"
                className={`hero-slide ${slideClass(2)} absolute inset-0 p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch`}
              >
                <div className="col-span-1 lg:col-span-7 rounded-2xl bg-white border border-outline-variant/50 p-4 sm:p-5 shadow-xs flex flex-col justify-between">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-headline text-[14px] sm:text-[15px] font-bold text-on-surface">
                        {t63}
                      </div>
                      <p className="text-[12px] text-on-surface-variant">{t64}</p>
                    </div>
                    <span className="rounded-full bg-[#064E3B] text-white px-2.5 sm:px-3 py-1 text-[10px] sm:text-[11px] font-semibold">
                      {t65}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 my-3">
                    <div className="anim-store-float rounded-xl bg-[#ECFDF5] border border-[#10B981]/30 p-3 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <img
                          src="/images/landing/carrier-yalidine.webp"
                          alt="Yalidine"
                          width={36}
                          height={36}
                          loading="lazy"
                          decoding="async"
                          className="w-9 h-9 rounded-lg object-cover"
                        />
                        <div>
                          <div className="text-[13px] font-bold text-on-surface">Yalidine</div>
                          <div className="text-[11px] text-[#047857]">{t66}</div>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-[18px] text-[#047857]">
                        check_circle
                      </span>
                    </div>
                    <div className="anim-store-float-alt rounded-xl bg-[#F5F5F7] border border-outline-variant/40 p-3 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <img
                          src="/images/landing/carrier-zr-express.webp"
                          alt="ZR Express"
                          width={36}
                          height={36}
                          loading="lazy"
                          decoding="async"
                          className="w-9 h-9 rounded-lg object-cover"
                        />
                        <div>
                          <div className="text-[13px] font-bold text-on-surface">ZR Express</div>
                          <div className="text-[11px] text-on-surface-variant">{t67}</div>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-[18px] text-[#047857]">
                        check_circle
                      </span>
                    </div>
                    <div className="anim-store-float-alt rounded-xl bg-[#F5F5F7] border border-outline-variant/40 p-3 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <img
                          src="/images/landing/carrier-maystro.webp"
                          alt="Maystro"
                          width={36}
                          height={36}
                          loading="lazy"
                          decoding="async"
                          className="w-9 h-9 rounded-lg object-cover"
                        />
                        <div>
                          <div className="text-[13px] font-bold text-on-surface">Maystro</div>
                          <div className="text-[11px] text-on-surface-variant">{t68}</div>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-[18px] text-[#047857]">
                        check_circle
                      </span>
                    </div>
                    <div className="anim-store-float rounded-xl bg-[#F5F5F7] border border-outline-variant/40 p-3 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <img
                          src="/images/landing/carrier-noest.webp"
                          alt="Noest"
                          width={36}
                          height={36}
                          loading="lazy"
                          decoding="async"
                          className="w-9 h-9 rounded-lg object-cover"
                        />
                        <div>
                          <div className="text-[13px] font-bold text-on-surface">Noest</div>
                          <div className="text-[11px] text-on-surface-variant">{t69}</div>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-[18px] text-[#047857]">
                        check_circle
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#064E3B]">
                      <span>{t70}</span>
                      <span className="font-mono">48 / 48</span>
                    </div>
                    <div className="relative h-2 rounded-full bg-[#E8E8ED] overflow-hidden">
                      <div className="w-full h-full bg-[#047857] rounded-full"></div>
                      <div className="anim-sweep absolute inset-y-0 w-1/3 rounded-full bg-linear-to-r from-transparent via-[#6EE7B7] to-transparent"></div>
                    </div>
                  </div>
                </div>
                <div className="hidden sm:flex col-span-1 lg:col-span-5 rounded-2xl bg-[#064E3B] text-white p-3.5 sm:p-5 shadow-xs flex-col justify-between">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-headline text-[14px] font-bold">{t71}</span>
                    <span className="font-mono text-[11px] text-[#6EE7B7]">#YAL-99421</span>
                  </div>
                  <div className="flex flex-col gap-2.5 sm:gap-3.5 my-2">
                    <div className="flex items-center gap-2.5 sm:gap-3">
                      <span className="w-3 h-3 rounded-full bg-[#6EE7B7] shrink-0"></span>
                      <div className="flex-1 flex items-center justify-between gap-2 text-[12px]">
                        <span className="font-semibold">{t72}</span>
                        <span className="text-[#D1FAE5] font-mono">14:20</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 sm:gap-3">
                      <span className="w-3 h-3 rounded-full bg-[#34D399] shrink-0"></span>
                      <div className="flex-1 flex items-center justify-between gap-2 text-[12px]">
                        <span>{t73}</span>
                        <span className="text-[#D1FAE5] font-mono">09:15</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 sm:gap-3">
                      <span className="w-3 h-3 rounded-full bg-white/40 shrink-0"></span>
                      <div className="flex-1 flex items-center justify-between gap-2 text-[12px] text-[#D1FAE5]">
                        <span>{t74}</span>
                        <span className="font-mono">06:40</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 sm:gap-3">
                      <span className="w-3 h-3 rounded-full bg-white/40 shrink-0"></span>
                      <div className="flex-1 flex items-center justify-between gap-2 text-[12px] text-[#D1FAE5]">
                        <span>{t75}</span>
                        <span className="font-mono">{t76}</span>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/10 border border-white/15 p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12px]">
                    <span>{t77}</span>
                    <span className="font-bold text-[#6EE7B7]">{t78}</span>
                  </div>
                </div>
              </div>
              <div
                id="heroSlide3"
                role="tabpanel"
                aria-labelledby="heroTab3"
                aria-hidden={active !== 3}
                data-hero-slide="3"
                className={`hero-slide ${slideClass(3)} absolute inset-0 p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch`}
              >
                <div className="col-span-1 lg:col-span-6 rounded-2xl bg-white border border-outline-variant/50 p-4 sm:p-5 shadow-xs flex flex-col justify-between">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-headline text-[14px] sm:text-[15px] font-bold text-on-surface">
                      {t79}
                    </div>
                    <span className="rounded-full bg-[#D1FAE5] text-[#064E3B] px-2.5 py-0.5 text-[11px] font-semibold">
                      {t80}
                    </span>
                  </div>
                  <div className="flex flex-col gap-3.5 my-2">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-bold text-on-surface">{t81}</span>
                        <span className="font-mono font-bold text-[#047857]">{t82}</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[#E8E8ED] overflow-hidden">
                        <div className="h-full w-[84%] rounded-full bg-[#047857]"></div>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-bold text-on-surface">{t83}</span>
                        <span className="font-mono font-bold text-[#047857]">{t84}</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[#E8E8ED] overflow-hidden">
                        <div className="h-full w-[62%] rounded-full bg-[#10B981]"></div>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-bold text-on-surface">{t85}</span>
                        <span className="font-mono font-bold text-[#065F46]">{t86}</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[#E8E8ED] overflow-hidden">
                        <div className="h-full w-[28%] rounded-full bg-[#065F46]"></div>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#ECFDF5] border border-[#10B981]/30 px-3 sm:px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12px] text-[#064E3B]">
                    <span>{t87}</span>
                    <span className="font-bold">{t88}</span>
                  </div>
                </div>
                <div className="hidden sm:flex col-span-1 lg:col-span-6 rounded-2xl bg-[#064E3B] text-white p-3.5 sm:p-5 shadow-xs flex-col justify-between gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] text-[#D1FAE5]">{t89}</span>
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#6EE7B7]">
                      {t90}
                    </span>
                  </div>
                  <div>
                    <div className="font-display text-[28px] sm:text-[36px] font-bold tabular-nums">
                      {t91}
                    </div>
                    <div className="text-[12px] text-[#D1FAE5]">{t92}</div>
                  </div>
                  <div className="flex flex-col gap-2 sm:gap-2.5">
                    <div className="anim-store-float rounded-xl bg-[#043927] border border-white/15 p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <div className="flex items-center gap-2.5">
                        <img
                          src="/images/landing/carrier-yalidine.webp"
                          alt="Yalidine"
                          width={32}
                          height={32}
                          loading="lazy"
                          decoding="async"
                          className="w-8 h-8 rounded-lg object-cover"
                        />
                        <span className="text-[12px] font-semibold">{t93}</span>
                      </div>
                      <span className="font-mono text-[13px] font-bold text-[#6EE7B7]">{t94}</span>
                    </div>
                    <div className="anim-store-float-alt rounded-xl bg-[#043927] border border-white/15 p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <div className="flex items-center gap-2.5">
                        <img
                          src="/images/landing/carrier-zr-express.webp"
                          alt="ZR Express"
                          width={32}
                          height={32}
                          loading="lazy"
                          decoding="async"
                          className="w-8 h-8 rounded-lg object-cover"
                        />
                        <span className="text-[12px] font-semibold">{t95}</span>
                      </div>
                      <span className="font-mono text-[13px] font-bold text-[#6EE7B7]">{t96}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { LANDING_COPY } from "./copy";

function formatCount(value: number, decimals: number) {
  return decimals > 0 ? value.toFixed(decimals) : Math.round(value).toLocaleString("en-US");
}

interface CountUpProps {
  target: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  started: boolean;
}

function CountUp({ target, prefix = "", suffix = "", decimals = 0, started }: CountUpProps) {
  const [display, setDisplay] = useState(`${prefix}${formatCount(target, decimals)}${suffix}`);

  useEffect(() => {
    if (!started) return;
    let frame = 0;
    const duration = 1200;
    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplay(`${prefix}${formatCount(target * eased, decimals)}${suffix}`);
      if (elapsed < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [started, target, prefix, suffix, decimals]);

  return <>{display}</>;
}

export function LandingMetrics() {
  const { lang } = useLanguage();
  const { t1, t2, t3, t4, t5, t6 } = LANDING_COPY[lang].metrics;
  const sectionRef = useRef<HTMLElement>(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  const cards = [
    { target: 1850, prefix: "+", suffix: "", decimals: 0, className: "text-white" },
    { target: 92.4, prefix: "", suffix: "%", decimals: 1, className: "text-[#6EE7B7]" },
    { target: 12, prefix: "", suffix: "", decimals: 0, className: "text-white" },
    { target: 4.2, prefix: "", suffix: "x", decimals: 1, className: "text-[#6EE7B7]" },
  ];
  const labels = [t3, t4, t5, t6];

  return (
    <section
      ref={sectionRef}
      id="keynoteMetrics"
      className="bg-[#064E3B] text-white py-12 sm:py-16 px-4 sm:px-6 relative overflow-hidden"
    >
      <div
        className="anim-glow-drift metrics-glow pointer-events-none absolute top-1/2 left-1/2 w-[720px] h-[320px] rounded-full"
        aria-hidden="true"
      />
      <div className="max-w-[1024px] mx-auto flex flex-col items-center text-center gap-8 sm:gap-10 relative z-10">
        <div className="flex flex-col gap-2 max-w-2xl">
          <h2 className="font-display text-[26px] sm:text-[34px] font-bold tracking-tight">{t1}</h2>
          <p className="text-[15px] sm:text-[16px] text-[#D1FAE5]">{t2}</p>
        </div>
        <div className="w-full grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 pt-6 border-t border-white/20">
          {cards.map((card, index) => (
            <div
              key={card.target}
              className={`${index % 2 === 0 ? "anim-store-float" : "anim-store-float-alt"} rounded-2xl bg-[#043927]/75 border border-white/15 p-4 sm:p-5 flex flex-col items-center gap-2 relative overflow-hidden`}
            >
              <span
                className={`font-display text-[28px] sm:text-[40px] font-bold tracking-tight tabular-nums ${card.className}`}
              >
                <CountUp
                  target={card.target}
                  prefix={card.prefix}
                  suffix={card.suffix}
                  decimals={card.decimals}
                  started={started}
                />
              </span>
              <span className="text-[12px] sm:text-[13px] text-[#D1FAE5]">{labels[index]}</span>
              <div className="relative w-16 h-1 rounded-full bg-white/10 overflow-hidden mt-1">
                <div className="anim-sweep absolute inset-y-0 w-1/2 rounded-full bg-linear-to-r from-transparent via-[#6EE7B7] to-transparent" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

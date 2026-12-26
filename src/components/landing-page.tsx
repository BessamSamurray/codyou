import { useCallback, useEffect, useState, type KeyboardEvent, type MouseEvent } from "react";
import { CarriersModal } from "./landing/apple/carriers-modal";
import { LandingCalculator } from "./landing/apple/calculator";
import { LandingCarriers } from "./landing/apple/carriers";
import { LandingConnectedTools } from "./landing/apple/connected-tools";
import { LandingFeatures } from "./landing/apple/features";
import { LandingFooter } from "./landing/apple/footer";
import { LandingHeader } from "./landing/apple/header";
import { LandingHero } from "./landing/apple/hero";
import { IntegrationsModal } from "./landing/apple/integrations-modal";
import { LandingMetrics } from "./landing/apple/metrics";
import { LandingPricing } from "./landing/apple/pricing";
import { LandingPromos } from "./landing/apple/promos";
import { LandingRibbon } from "./landing/apple/ribbon";
import { LandingWilayaMap } from "./landing/apple/wilaya-map";
import { LandingWorkflow } from "./landing/apple/workflow";

const TRIGGER_SELECTOR = "[data-open-carriers],[data-open-integrations]";

function triggerFrom(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null;
  return target.closest(TRIGGER_SELECTOR);
}

export function LandingPage() {
  const [carriersModal, setCarriersModal] = useState<{ focusCarrier: string } | null>(null);
  const [integrationsOpen, setIntegrationsOpen] = useState(false);
  const anyOpen = carriersModal !== null || integrationsOpen;

  const closeModals = useCallback(() => {
    setCarriersModal(null);
    setIntegrationsOpen(false);
  }, []);

  const openFromTrigger = useCallback((trigger: Element) => {
    if (trigger.hasAttribute("data-open-integrations")) {
      setIntegrationsOpen(true);
      return;
    }
    setCarriersModal({ focusCarrier: trigger.getAttribute("data-carrier-id") ?? "" });
  }, []);

  const handleClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const trigger = triggerFrom(event.target);
      if (trigger) openFromTrigger(trigger);
    },
    [openFromTrigger],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const target = event.target;
      if (!(target instanceof Element) || target.tagName === "BUTTON" || target.tagName === "A") {
        return;
      }
      const trigger = target.closest('[role="button"]');
      if (!trigger || !trigger.matches(TRIGGER_SELECTOR)) return;
      event.preventDefault();
      openFromTrigger(trigger);
    },
    [openFromTrigger],
  );

  useEffect(() => {
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>(".landing-apple main section"),
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          entry.target.classList.toggle("is-motion-visible", entry.isIntersecting);
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.01 },
    );

    for (const section of sections) {
      if (section.getBoundingClientRect().top < window.innerHeight) {
        section.classList.add("is-motion-visible");
      }
      observer.observe(section);
    }

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!anyOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") closeModals();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [anyOpen, closeModals]);

  return (
    <div className="landing-apple" onClick={handleClick} onKeyDown={handleKeyDown}>
      <div className="min-h-[1024px] flex flex-col bg-surface overflow-x-clip">
        <LandingHeader />
        <main id="main-content" className="flex-1">
          <LandingRibbon />
          <LandingHero />
          <LandingMetrics />
          <LandingPromos />
          <LandingFeatures />
          <LandingWorkflow />
          <LandingConnectedTools />
          <LandingCarriers />
          <LandingWilayaMap />
          <LandingCalculator />
          <LandingPricing />
        </main>
        <LandingFooter />
      </div>
      <CarriersModal
        open={carriersModal !== null}
        focusCarrier={carriersModal?.focusCarrier ?? ""}
        onClose={closeModals}
      />
      <IntegrationsModal open={integrationsOpen} onClose={closeModals} />
    </div>
  );
}

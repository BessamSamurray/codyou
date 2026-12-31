import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { CarriersModal } from "./landing/apple/carriers-modal";
import { LandingCalculator } from "./landing/apple/calculator";
import { LandingCarriers } from "./landing/apple/carriers";
import { ConnectAiModal } from "./landing/apple/connect-ai-modal";
import { LandingConnectedTools } from "./landing/apple/connected-tools";
import { LandingFeatures } from "./landing/apple/features";
import { LandingFooter } from "./landing/apple/footer";
import { LandingHeader } from "./landing/apple/header";
import { LandingHero } from "./landing/apple/hero";
import { IntegrationsModal } from "./landing/apple/integrations-modal";
import { LandingMcpOnboarding } from "./landing/apple/mcp-onboarding";
import { LandingMetrics } from "./landing/apple/metrics";
import { LandingMobileApp } from "./landing/apple/mobile-app";
import { LandingPricing } from "./landing/apple/pricing";
import { LandingPromos } from "./landing/apple/promos";
import { LandingRibbon } from "./landing/apple/ribbon";
import { LandingWilayaMap } from "./landing/apple/wilaya-map";
import { LandingWorkflow } from "./landing/apple/workflow";

const TRIGGER_SELECTOR = "[data-open-carriers],[data-open-integrations],[data-open-connect-ai]";
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function triggerFrom(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null;
  return target.closest(TRIGGER_SELECTOR);
}

function focusableIn(container: Element): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => !element.hasAttribute("hidden") && element.getAttribute("aria-hidden") !== "true",
  );
}

export function LandingPage() {
  const [carriersModal, setCarriersModal] = useState<{ focusCarrier: string } | null>(null);
  const [integrationsOpen, setIntegrationsOpen] = useState(false);
  const [connectAiOpen, setConnectAiOpen] = useState(false);
  const anyOpen = carriersModal !== null || integrationsOpen || connectAiOpen;
  const openDialogId =
    carriersModal !== null
      ? "carriersModal"
      : integrationsOpen
        ? "integrationsModal"
        : connectAiOpen
          ? "connectAiModal"
          : null;
  const triggerRef = useRef<Element | null>(null);

  const closeModals = useCallback(() => {
    setCarriersModal(null);
    setIntegrationsOpen(false);
    setConnectAiOpen(false);
  }, []);

  const openFromTrigger = useCallback((trigger: Element) => {
    triggerRef.current = trigger;
    if (trigger.hasAttribute("data-open-integrations")) {
      setIntegrationsOpen(true);
      return;
    }
    if (trigger.hasAttribute("data-open-connect-ai")) {
      setConnectAiOpen(true);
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
    if (typeof IntersectionObserver === "undefined") return;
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
    if (window.location.hash === "#connect-ai") setConnectAiOpen(true);
  }, []);

  useEffect(() => {
    if (!openDialogId) return;
    const modal = document.getElementById(openDialogId);
    if (!modal) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const initialFocusable = focusableIn(modal)[0];
    initialFocusable?.focus({ preventScroll: true });
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeModals();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = focusableIn(modal);
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const current = document.activeElement;
      if (event.shiftKey) {
        if (current === first || !modal.contains(current)) {
          event.preventDefault();
          last.focus();
        }
      } else if (current === last || !modal.contains(current)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      const trigger = triggerRef.current;
      triggerRef.current = null;
      if (trigger instanceof HTMLElement && trigger.isConnected) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [openDialogId, closeModals]);

  return (
    <div className="landing-apple" onClick={handleClick} onKeyDown={handleKeyDown}>
      <div
        className="min-h-[1024px] flex flex-col bg-surface overflow-x-clip"
        inert={anyOpen}
        aria-hidden={anyOpen || undefined}
      >
        <LandingHeader />
        <main id="main-content" className="flex-1">
          <LandingRibbon />
          <LandingHero />
          <LandingMetrics />
          <LandingPromos />
          <LandingFeatures />
          <LandingMcpOnboarding />
          <LandingWorkflow />
          <LandingConnectedTools />
          <LandingCarriers />
          <LandingWilayaMap />
          <LandingMobileApp />
          <LandingCalculator />
          <LandingPricing />
        </main>
        <LandingFooter />
      </div>
      {carriersModal !== null && (
        <CarriersModal focusCarrier={carriersModal.focusCarrier} onClose={closeModals} />
      )}
      {integrationsOpen && <IntegrationsModal onClose={closeModals} />}
      {connectAiOpen && <ConnectAiModal onClose={closeModals} />}
    </div>
  );
}

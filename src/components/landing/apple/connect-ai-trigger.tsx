import { AiAvatarStack } from "./ai-avatars";

interface ConnectAiPillProps {
  /** "mint" = compact header/menu pill, "hero" = large white hero CTA. */
  variant?: "mint" | "hero";
  className?: string;
}

/**
 * The design's Connect AI trigger: a LED-glow shell wrapping a pill button that
 * opens the Connect AI MCP modal (handled by the landing page click delegation).
 */
export function ConnectAiPill({ variant = "mint", className = "" }: ConnectAiPillProps) {
  const isHero = variant === "hero";
  return (
    <span className={`led-btn-glow ${isHero ? "" : "shrink-0"} ${className}`}>
      <span className="led-btn-shell">
        <button
          type="button"
          data-open-connect-ai
          dir="ltr"
          className={
            isHero
              ? "inline-flex items-center gap-2 rounded-full bg-white text-on-surface hover:bg-[#F5F5F7] px-4 py-2.5 text-[15px] font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
              : "inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5] px-2.5 py-1 text-[12px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
          }
        >
          {isHero ? (
            <span className="w-5 h-5 rounded-full bg-[#ECFDF5] text-[#047857] inline-flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[15px] leading-none">add</span>
            </span>
          ) : (
            <span className="material-symbols-outlined text-[15px] leading-none">add</span>
          )}
          <span>Connect AI</span>
          <AiAvatarStack
            className={isHero ? "w-5 h-5" : "w-4 h-4"}
            ringClass={isHero ? "ring-2 ring-white" : "ring-1 ring-white"}
          />
        </button>
      </span>
    </span>
  );
}

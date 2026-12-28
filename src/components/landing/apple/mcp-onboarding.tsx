import { useEffect, useRef, useState } from "react";
import { AiAvatarStack } from "./ai-avatars";
import { MCP_SERVER_URL } from "./connect-ai-data";

type Step = 1 | 2 | 3;

const STEP_LABELS: Record<Step, string> = {
  1: "1. Plugins & +",
  2: "2. Add Server",
  3: "3. Connected",
};

const DESKTOP_PLUGINS = [
  {
    icon: "storefront",
    title: "Storefront Sync",
    desc: "Reads catalog inventory & SKU availability",
    status: "Enabled",
    enabled: true,
  },
  {
    icon: "table_chart",
    title: "Sheet Export",
    desc: "Exports daily order summaries to CSV",
    status: "Enabled",
    enabled: true,
  },
  {
    icon: "webhook",
    title: "Webhook Relay",
    desc: "Receives order status callbacks",
    status: "Idle",
    enabled: false,
  },
];

const MCP_TOOLS = [
  { name: "orders.list", desc: "Filter pending & confirmed COD orders" },
  { name: "orders.confirm", desc: "Mark verified orders ready to ship" },
  { name: "carriers.dispatch", desc: "Send labels to 12 Algerian carriers" },
  { name: "payouts.summary", desc: "Daily net COD profit & return rates" },
];

interface SidebarItem {
  icon: string;
  label: string;
  active?: boolean;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  { icon: "edit_square", label: "New Chat" },
  { icon: "extension", label: "Plugins & MCP", active: true },
  { icon: "history", label: "Recent Prompts" },
  { icon: "tune", label: "Preferences" },
];

const CURSOR_PATH = "M5.5 3.2L18.8 12.1L12.6 13.4L15.4 19.3L13.1 20.4L10.3 14.5L6.1 18.2V3.2Z";

export function LandingMcpOnboarding() {
  const [step, setStepState] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [auth, setAuth] = useState<"oauth" | "apikey">("oauth");
  const timers = useRef<number[]>([]);

  function clearTimers() {
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
  }

  useEffect(() => clearTimers, []);

  function setStep(next: Step, withLoading: boolean) {
    clearTimers();
    setStepState(next);
    if (next === 3 && withLoading) {
      setLoading(true);
      timers.current.push(window.setTimeout(() => setLoading(false), 950));
    } else if (next === 3) {
      setLoading(false);
    }
  }

  function replay() {
    clearTimers();
    setStepState(1);
    setLoading(false);
    timers.current.push(
      window.setTimeout(() => {
        setStepState(2);
        timers.current.push(
          window.setTimeout(() => {
            setStepState(3);
            setLoading(true);
            timers.current.push(window.setTimeout(() => setLoading(false), 950));
          }, 1400),
        );
      }, 1300),
    );
  }

  const go = (target: Step) => () => setStep(target, target === 3);

  return (
    <section
      id="mcp-onboarding"
      dir="ltr"
      className="bg-[#F5F5F7] py-14 sm:py-16 px-4 sm:px-6 border-t border-black/[0.06]"
    >
      <div className="max-w-[1024px] mx-auto flex flex-col gap-8">
        {/* Section Header & Interactive Step Controls */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="flex flex-col gap-2">
            <div className="inline-flex items-center gap-2 self-start rounded-full bg-[#ECFDF5] border border-[#10B981]/30 px-3 py-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
              <span className="text-[11px] font-bold tracking-wide uppercase text-[#047857]">
                MCP Onboarding · Desktop &amp; Mobile
              </span>
            </div>
            <h2 className="font-display text-[26px] sm:text-[32px] md:text-[36px] font-bold tracking-tight text-on-surface leading-tight">
              Connect COD YOU in 3 clicks.
            </h2>
            <p className="text-[15px] text-on-surface-variant max-w-xl">
              Walk through the live setup flow—from opening Plugins and adding the custom MCP server
              to unlocking live order tools.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              className="inline-flex items-center rounded-full bg-white p-1 border border-black/[0.08] shadow-xs"
              role="tablist"
              aria-label="MCP onboarding steps"
            >
              {([1, 2, 3] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={step === value}
                  onClick={() => setStep(value, value === 3)}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-all cursor-pointer ${
                    step === value
                      ? "bg-[#064E3B] text-white shadow-xs"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {STEP_LABELS[value]}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={replay}
              className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-black/[0.03] border border-black/[0.08] px-3.5 py-2 text-[12px] font-semibold text-on-surface transition-colors cursor-pointer shadow-xs"
            >
              <span className="material-symbols-outlined text-[16px]">replay</span>
              <span>Replay</span>
            </button>
          </div>
        </div>

        {/* Cohesive Desktop + Mobile Stage */}
        <div className="grid grid-cols-12 gap-6 items-start">
          {/* Desktop App Window (8 cols) */}
          <div className="col-span-12 lg:col-span-8 rounded-[26px] bg-white border border-black/[0.08] shadow-xl overflow-hidden flex flex-col">
            {/* macOS Window Chrome */}
            <div className="px-4 py-3 bg-[#FBFBFC] border-b border-black/[0.06] flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]"></span>
                <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]"></span>
                <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]"></span>
              </div>
              <div className="rounded-full bg-[#F2F2F5] border border-black/[0.05] px-4 py-1 text-[11px] font-mono text-on-surface-variant truncate">
                ai-workspace.app / settings / plugins
              </div>
              <span className="rounded-full bg-[#ECFDF5] text-[#047857] border border-[#10B981]/25 px-2.5 py-0.5 text-[10px] font-bold shrink-0">
                Step {step} of 3
              </span>
            </div>

            {/* Desktop App Body */}
            <div className="grid grid-cols-12 min-h-[430px] relative">
              {/* Sidebar */}
              <aside className="col-span-4 border-r border-black/[0.06] bg-[#FAFAFB] p-4 flex flex-col justify-between">
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-2.5 px-2">
                    <div className="w-7 h-7 rounded-lg bg-[#064E3B] text-white flex items-center justify-center text-[12px] font-bold">
                      AI
                    </div>
                    <span className="font-headline text-[13px] font-bold text-on-surface">
                      AI Workspace
                    </span>
                  </div>
                  <nav className="flex flex-col gap-1 text-[12px]">
                    {SIDEBAR_ITEMS.map((item) =>
                      item.active ? (
                        <div
                          key={item.label}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-black/[0.06] shadow-2xs text-on-surface font-semibold flex items-center justify-between"
                        >
                          <span className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-[16px] text-[#047857]">
                              {item.icon}
                            </span>
                            <span>{item.label}</span>
                          </span>
                          <span className="text-[10px] font-mono bg-[#ECFDF5] text-[#047857] px-1.5 py-0.2 rounded-full">
                            {step === 3 ? 4 : 3}
                          </span>
                        </div>
                      ) : (
                        <div
                          key={item.label}
                          className="px-2.5 py-1.5 rounded-lg text-on-surface-variant flex items-center gap-2"
                        >
                          <span className="material-symbols-outlined text-[16px]">{item.icon}</span>
                          <span>{item.label}</span>
                        </div>
                      ),
                    )}
                  </nav>
                </div>
                <div className="rounded-xl bg-white border border-black/[0.06] p-3 flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-[#E5E7EB] text-[#374151] flex items-center justify-center text-[11px] font-bold shrink-0">
                    MS
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-on-surface truncate">
                      Merchant Store
                    </div>
                    <div className="text-[10px] text-on-surface-variant truncate">
                      Workspace Admin
                    </div>
                  </div>
                </div>
              </aside>

              {/* Main Desktop Content */}
              <div className="col-span-8 p-5 relative bg-white flex flex-col">
                {/* STEP 1 PANEL */}
                {step === 1 && (
                  <div className="flex flex-col gap-4 h-full">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="font-headline text-[16px] font-bold text-on-surface">
                          Installed Plugins
                        </h3>
                        <p className="text-[12px] text-on-surface-variant">
                          Manage tools and custom MCP servers for your chats.
                        </p>
                      </div>
                      <div className="relative inline-flex items-center shrink-0">
                        <span className="mcp-ripple absolute inset-0 rounded-full bg-[#10B981]/30 pointer-events-none"></span>
                        <button
                          type="button"
                          onClick={go(2)}
                          className="relative inline-flex items-center gap-1.5 rounded-full bg-[#064E3B] hover:bg-[#047857] text-white px-3.5 py-2 text-[12px] font-semibold whitespace-nowrap shadow-sm transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">add</span>
                          <span>Add Server</span>
                        </button>
                        {/* Subtle Animated Cursor */}
                        <svg
                          className="mcp-cursor-plus w-5 h-5 absolute -bottom-3 -right-2 drop-shadow-md pointer-events-none z-20"
                          viewBox="0 0 24 24"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d={CURSOR_PATH}
                            fill="#111827"
                            stroke="#FFFFFF"
                            strokeWidth="1.5"
                            strokeLinejoin="round"
                          ></path>
                        </svg>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2.5 mt-1">
                      {DESKTOP_PLUGINS.map((plugin) => (
                        <div
                          key={plugin.title}
                          className="rounded-2xl border border-black/[0.07] p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-[#F3F4F6] text-[#374151] flex items-center justify-center shrink-0">
                              <span className="material-symbols-outlined text-[18px]">
                                {plugin.icon}
                              </span>
                            </div>
                            <div>
                              <div className="text-[13px] font-semibold text-on-surface">
                                {plugin.title}
                              </div>
                              <div className="text-[11px] text-on-surface-variant">
                                {plugin.desc}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] ${
                              plugin.enabled
                                ? "bg-[#ECFDF5] text-[#047857] font-bold"
                                : "bg-[#F3F4F6] text-on-surface-variant font-semibold"
                            }`}
                          >
                            {plugin.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* STEP 2 PANEL (Add custom MCP server modal) */}
                {step === 2 && (
                  <div className="flex h-full items-center justify-center relative">
                    <div className="w-full max-w-[400px] rounded-2xl bg-white border border-black/[0.1] shadow-2xl p-5 flex flex-col gap-4">
                      <div className="flex items-center justify-between border-b border-black/[0.06] pb-3">
                        <div>
                          <h4 className="font-headline text-[15px] font-bold text-on-surface">
                            Add custom MCP server
                          </h4>
                          <p className="text-[11px] text-on-surface-variant">
                            Connect COD YOU tools via Model Context Protocol
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={go(1)}
                          aria-label="Back to plugins"
                          className="w-7 h-7 rounded-full bg-[#F5F5F7] hover:bg-[#E5E7EB] flex items-center justify-center text-on-surface-variant cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">close</span>
                        </button>
                      </div>

                      <div className="flex flex-col gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-on-surface mb-1">
                            Server Name
                          </label>
                          <div className="rounded-xl bg-[#F9FAFB] border border-black/[0.08] px-3 py-2 text-[12px] font-medium text-on-surface">
                            COD YOU Store
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-on-surface mb-1">
                            MCP Server URL
                          </label>
                          <div className="rounded-xl bg-[#F9FAFB] border border-black/[0.08] px-3 py-2 text-[11px] font-mono text-on-surface break-all leading-snug">
                            {MCP_SERVER_URL}
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-on-surface mb-1.5">
                            Authentication
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setAuth("oauth")}
                              aria-pressed={auth === "oauth"}
                              className={`cursor-pointer transition-all p-2.5 text-left ${
                                auth === "oauth"
                                  ? "rounded-xl border-2 border-[#10B981] bg-[#ECFDF5]/60"
                                  : "rounded-xl border border-black/[0.1] bg-white"
                              }`}
                            >
                              <div
                                className={`text-[11px] font-bold ${
                                  auth === "oauth" ? "text-[#064E3B]" : "text-on-surface"
                                }`}
                              >
                                OAuth 2.0
                              </div>
                              <div
                                className={`text-[10px] ${
                                  auth === "oauth" ? "text-[#047857]" : "text-on-surface-variant"
                                }`}
                              >
                                Recommended
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => setAuth("apikey")}
                              aria-pressed={auth === "apikey"}
                              className={`cursor-pointer transition-all p-2.5 text-left ${
                                auth === "apikey"
                                  ? "rounded-xl border-2 border-[#10B981] bg-[#ECFDF5]/60"
                                  : "rounded-xl border border-black/[0.1] bg-white"
                              }`}
                            >
                              <div
                                className={`text-[11px] font-bold ${
                                  auth === "apikey" ? "text-[#064E3B]" : "text-on-surface"
                                }`}
                              >
                                API Key
                              </div>
                              <div
                                className={`text-[10px] ${
                                  auth === "apikey" ? "text-[#047857]" : "text-on-surface-variant"
                                }`}
                              >
                                Bearer token
                              </div>
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/[0.06]">
                        <button
                          type="button"
                          onClick={go(1)}
                          className="rounded-full px-4 py-1.5 text-[12px] font-semibold text-on-surface-variant hover:bg-black/[0.04] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <div className="relative inline-flex items-center">
                          <span className="mcp-ripple absolute inset-0 rounded-full bg-[#10B981]/30 pointer-events-none"></span>
                          <button
                            type="button"
                            onClick={go(3)}
                            className="relative rounded-full bg-[#064E3B] hover:bg-[#047857] text-white px-5 py-1.5 text-[12px] font-bold shadow-sm cursor-pointer"
                          >
                            Connect
                          </button>
                          <svg
                            className="mcp-cursor-connect w-5 h-5 absolute -bottom-3 -right-2 drop-shadow-md pointer-events-none z-20"
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d={CURSOR_PATH}
                              fill="#111827"
                              stroke="#FFFFFF"
                              strokeWidth="1.5"
                              strokeLinejoin="round"
                            ></path>
                          </svg>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 3 PANEL (Loading -> Connected) */}
                {step === 3 && (
                  <div className="flex flex-col gap-4 h-full justify-between">
                    {/* Loading Sub-state */}
                    {loading && (
                      <div className="flex-1 flex flex-col items-center justify-center gap-3 py-12 text-center">
                        <div className="w-11 h-11 rounded-full border-4 border-[#D1FAE5] border-t-[#047857] animate-spin"></div>
                        <div className="font-headline text-[15px] font-bold text-on-surface">
                          Connecting to COD YOU Store...
                        </div>
                        <p className="text-[12px] text-on-surface-variant">
                          Completing OAuth 2.0 handshake &amp; discovering MCP tools
                        </p>
                      </div>
                    )}

                    {/* Connected Sub-state */}
                    {!loading && (
                      <div className="flex flex-col gap-4 h-full justify-between">
                        <div className="rounded-2xl bg-[#ECFDF5] border border-[#10B981]/35 p-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-[#064E3B] text-white flex items-center justify-center shrink-0">
                              <span className="material-symbols-outlined text-[20px]">
                                check_circle
                              </span>
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-headline text-[14px] font-bold text-[#064E3B]">
                                  COD YOU Store
                                </span>
                                <span className="rounded-full bg-white text-[#047857] border border-[#10B981]/30 px-2 py-0.5 text-[10px] font-bold">
                                  Connected
                                </span>
                              </div>
                              <p className="text-[11px] text-[#047857] mt-0.5">
                                OAuth 2.0 active · 4 MCP tools ready in your chat
                              </p>
                            </div>
                          </div>
                          <span className="text-[11px] font-mono text-[#047857] bg-white/80 px-2.5 py-1 rounded-lg border border-[#10B981]/20">
                            98ms
                          </span>
                        </div>

                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-2">
                            Unlocked COD YOU Tools
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {MCP_TOOLS.map((tool) => (
                              <div
                                key={tool.name}
                                className="rounded-xl border border-black/[0.07] bg-[#FAFAFB] p-2.5"
                              >
                                <div className="font-mono text-[11px] font-bold text-[#064E3B]">
                                  {tool.name}
                                </div>
                                <div className="text-[10px] text-on-surface-variant">
                                  {tool.desc}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-2xl bg-[#F5F5F7] p-3.5 flex items-center justify-between gap-3">
                          <div className="text-[12px] text-on-surface">
                            <span className="font-semibold">Try asking:</span>{" "}
                            <span className="text-on-surface-variant">
                              “Show today’s unconfirmed Algiers orders.”
                            </span>
                          </div>
                          <span className="led-btn-glow shrink-0">
                            <span className="led-btn-shell">
                              <button
                                type="button"
                                data-open-connect-ai
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#064E3B] hover:bg-[#047857] text-white px-3 py-1.5 text-[11px] font-semibold shrink-0 cursor-pointer transition-colors"
                              >
                                <span>+ Connect AI</span>
                                <AiAvatarStack
                                  className="w-4 h-4"
                                  ringClass="ring-1 ring-[#064E3B]"
                                />
                              </button>
                            </span>
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Mobile Phone Frame (4 cols) */}
          <div className="col-span-12 lg:col-span-4 flex justify-center">
            <div className="w-full max-w-[300px] rounded-[34px] bg-[#1D1D1F] p-2.5 shadow-2xl">
              <div className="rounded-[26px] bg-white overflow-hidden min-h-[472px] flex flex-col">
                {/* iOS Status Bar */}
                <div className="px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[11px] font-semibold text-on-surface">
                  <span>9:41</span>
                  <div className="w-16 h-3.5 rounded-full bg-[#1D1D1F]"></div>
                  <div className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[13px]">
                      signal_cellular_alt
                    </span>
                    <span className="material-symbols-outlined text-[13px]">battery_full</span>
                  </div>
                </div>

                {/* Mobile App Header */}
                <div className="px-4 py-2.5 border-b border-black/[0.06] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-md bg-[#064E3B] text-white flex items-center justify-center text-[10px] font-bold">
                      AI
                    </div>
                    <span className="font-headline text-[13px] font-bold text-on-surface">
                      Plugins
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={go(2)}
                    aria-label="Add server on mobile"
                    className="w-7 h-7 rounded-full bg-[#064E3B] text-white flex items-center justify-center cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">add</span>
                  </button>
                </div>

                {/* Mobile Step 1 */}
                {step === 1 && (
                  <div className="p-3.5 flex flex-col gap-2.5 flex-1">
                    <div className="text-[11px] font-semibold text-on-surface-variant">
                      Active Integrations
                    </div>
                    <div className="rounded-xl border border-black/[0.07] p-2.5 flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-on-surface">
                        Storefront Sync
                      </span>
                      <span className="rounded-full bg-[#ECFDF5] text-[#047857] px-2 py-0.5 text-[9px] font-bold">
                        On
                      </span>
                    </div>
                    <div className="rounded-xl border border-black/[0.07] p-2.5 flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-on-surface">
                        Sheet Export
                      </span>
                      <span className="rounded-full bg-[#ECFDF5] text-[#047857] px-2 py-0.5 text-[9px] font-bold">
                        On
                      </span>
                    </div>
                    <div className="rounded-xl border border-black/[0.07] p-2.5 flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-on-surface">
                        Webhook Relay
                      </span>
                      <span className="rounded-full bg-[#F3F4F6] text-on-surface-variant px-2 py-0.5 text-[9px] font-semibold">
                        Idle
                      </span>
                    </div>
                    <div className="mt-auto rounded-2xl bg-[#F5F5F7] p-3 text-center">
                      <p className="text-[11px] text-on-surface-variant mb-2">
                        Tap <strong className="text-on-surface">+</strong> to add COD YOU MCP
                      </p>
                      <button
                        type="button"
                        onClick={go(2)}
                        className="w-full rounded-full bg-[#064E3B] text-white py-2 text-[11px] font-bold cursor-pointer"
                      >
                        + Add Custom MCP
                      </button>
                    </div>
                  </div>
                )}

                {/* Mobile Step 2 */}
                {step === 2 && (
                  <div className="p-3.5 flex flex-col gap-2.5 flex-1 bg-[#F9FAFB]">
                    <div className="rounded-2xl bg-white border border-black/[0.08] shadow-sm p-3.5 flex flex-col gap-2.5 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-headline text-[13px] font-bold text-on-surface">
                          Add custom MCP
                        </span>
                        <button
                          type="button"
                          onClick={go(1)}
                          className="text-[11px] text-on-surface-variant cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold text-on-surface-variant mb-0.5">
                          Name
                        </div>
                        <div className="rounded-lg bg-[#F5F5F7] px-2.5 py-1.5 text-[11px] font-medium text-on-surface">
                          COD YOU Store
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold text-on-surface-variant mb-0.5">
                          Server URL
                        </div>
                        <div className="rounded-lg bg-[#F5F5F7] px-2.5 py-1.5 text-[10px] font-mono text-on-surface break-all leading-snug">
                          {MCP_SERVER_URL}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold text-on-surface-variant mb-1">
                          Auth
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <span
                            className={`rounded-lg py-1.5 text-center text-[10px] ${
                              auth === "oauth"
                                ? "border border-[#10B981] bg-[#ECFDF5] text-[#064E3B] font-bold"
                                : "border border-black/[0.08] text-on-surface-variant font-semibold"
                            }`}
                          >
                            OAuth 2.0
                          </span>
                          <span
                            className={`rounded-lg py-1.5 text-center text-[10px] ${
                              auth === "apikey"
                                ? "border border-[#10B981] bg-[#ECFDF5] text-[#064E3B] font-bold"
                                : "border border-black/[0.08] text-on-surface-variant font-semibold"
                            }`}
                          >
                            API Key
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={go(3)}
                        className="mt-auto w-full rounded-full bg-[#064E3B] text-white py-2 text-[11px] font-bold cursor-pointer"
                      >
                        Connect Server
                      </button>
                    </div>
                  </div>
                )}

                {/* Mobile Step 3 */}
                {step === 3 && (
                  <div className="p-3.5 flex flex-col gap-2.5 flex-1">
                    {loading && (
                      <div className="flex-1 flex flex-col items-center justify-center gap-2 text-center">
                        <div className="w-8 h-8 rounded-full border-[3px] border-[#D1FAE5] border-t-[#047857] animate-spin"></div>
                        <div className="text-[12px] font-bold text-on-surface">Connecting...</div>
                      </div>
                    )}
                    {!loading && (
                      <div className="flex flex-col gap-2.5 flex-1">
                        <div className="rounded-2xl bg-[#ECFDF5] border border-[#10B981]/30 p-3 flex items-center gap-2.5">
                          <span className="material-symbols-outlined text-[20px] text-[#047857]">
                            check_circle
                          </span>
                          <div>
                            <div className="text-[12px] font-bold text-[#064E3B]">
                              COD YOU Store
                            </div>
                            <div className="text-[10px] text-[#047857]">Connected · OAuth 2.0</div>
                          </div>
                        </div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                          Ready Tools
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {MCP_TOOLS.map((tool) => (
                            <span
                              key={tool.name}
                              className="rounded-lg bg-[#F5F5F7] px-2 py-1 text-[10px] font-mono font-semibold text-[#064E3B]"
                            >
                              {tool.name}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          data-open-connect-ai
                          className="mt-auto w-full rounded-full bg-[#064E3B] text-white py-2 text-[11px] font-bold cursor-pointer"
                        >
                          Open Connect AI
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

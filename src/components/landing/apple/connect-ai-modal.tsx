import { useEffect, useMemo, useRef, useState } from "react";
import { CONNECT_AI_APPS, MCP_SERVER_URL } from "./connect-ai-data";

type ModalState = "default" | "loading" | "empty" | "error";

const STATE_BUTTONS: { state: ModalState; label: string }[] = [
  { state: "default", label: "Default" },
  { state: "loading", label: "Loading" },
  { state: "empty", label: "Empty" },
  { state: "error", label: "Error" },
];

export function ConnectAiModal({ onClose }: { onClose: () => void }) {
  const [selectedId, setSelectedId] = useState("chatgpt");
  const [query, setQuery] = useState("");
  const [state, setState] = useState<ModalState>("default");
  const [copied, setCopied] = useState(false);
  const timers = useRef<number[]>([]);

  const selected = CONNECT_AI_APPS.find((app) => app.id === selectedId) ?? CONNECT_AI_APPS[0]!;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CONNECT_AI_APPS.filter(
      (app) => !q || app.name.toLowerCase().includes(q) || app.desc.toLowerCase().includes(q),
    );
  }, [query]);

  function pushTimer(callback: () => void, delay: number) {
    const id = window.setTimeout(callback, delay);
    timers.current.push(id);
  }

  useEffect(
    () => () => {
      for (const id of timers.current) window.clearTimeout(id);
    },
    [],
  );

  function setModalState(next: ModalState) {
    setState(next);
    if (next === "empty") {
      setQuery("UnknownApp");
    } else if (query === "UnknownApp") {
      setQuery("");
    }
  }

  function handleQueryChange(value: string) {
    if (state === "empty" && value !== "UnknownApp") setState("default");
    setQuery(value);
  }

  function handleOpenSetup() {
    setState("loading");
    pushTimer(() => {
      const url = selected.setupUrl || MCP_SERVER_URL;
      if (typeof window !== "undefined") window.open(url, "_blank", "noopener,noreferrer");
      setState("default");
    }, 1200);
  }

  function handleRetry() {
    setState("loading");
    pushTimer(() => setState("default"), 800);
  }

  function handleCopy() {
    try {
      void navigator.clipboard?.writeText(MCP_SERVER_URL);
    } catch {
      /* clipboard unavailable */
    }
    setCopied(true);
    pushTimer(() => setCopied(false), 1800);
  }

  const showEmpty = filtered.length === 0;

  return (
    <div
      id="connectAiModal"
      dir="ltr"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-md p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connectAiTitle"
      aria-describedby="connectAiSubtext"
    >
      <div className="w-full max-w-[940px] max-h-[90vh] rounded-[28px] bg-[#F5F5F7] border border-black/[0.08] shadow-[0_32px_90px_-16px_rgba(0,0,0,0.35)] overflow-hidden flex flex-col text-left font-sans">
        {/* Modal Header */}
        <div className="px-6 sm:px-7 py-5 bg-white/95 border-b border-black/[0.07] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[#047857]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
              <span>MCP Server Integration</span>
            </div>
            <h3
              id="connectAiTitle"
              className="font-display text-[22px] sm:text-[24px] font-bold tracking-tight text-[#1D1D1F]"
            >
              Connect COD YOU to your AI tool
            </h3>
            <p id="connectAiSubtext" className="text-[13px] text-[#6E6E73]">
              Choose the AI app you use. We&apos;ll open its setup page so you can add the COD YOU
              MCP server.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {/* Subtle state switcher for mock inspection */}
            <div
              className="hidden md:inline-flex items-center rounded-full bg-[#F5F5F7] border border-black/[0.06] p-0.5 text-[11px]"
              role="group"
              aria-label="Modal state preview"
            >
              {STATE_BUTTONS.map((button) => (
                <button
                  key={button.state}
                  type="button"
                  onClick={() => setModalState(button.state)}
                  className={`rounded-full px-2.5 py-1 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] ${
                    state === button.state
                      ? "bg-white text-[#1D1D1F] shadow-2xs font-semibold"
                      : "text-[#6E6E73] hover:text-[#1D1D1F] font-medium"
                  }`}
                >
                  {button.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="Close modal"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] flex items-center justify-center transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        </div>

        {/* Modal Split Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Selectable AI App Cards */}
          <div className="lg:col-span-6 p-5 sm:p-6 border-b lg:border-b-0 lg:border-r border-black/[0.07] flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                Select AI App ({CONNECT_AI_APPS.length})
              </span>
              <div className="relative w-44">
                <span className="material-symbols-outlined text-[15px] text-[#6E6E73] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  search
                </span>
                <input
                  type="text"
                  value={query}
                  onChange={(event) => handleQueryChange(event.target.value)}
                  placeholder="Filter apps..."
                  aria-label="Filter AI apps"
                  className="w-full rounded-full bg-white border border-black/[0.08] pl-8 pr-3 py-1.5 text-[12px] text-[#1D1D1F] placeholder:text-[#6E6E73] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
                />
              </div>
            </div>

            {showEmpty ? (
              <div
                id="connectAiEmptyState"
                className="rounded-2xl bg-white border border-black/[0.07] p-6 text-center flex flex-col items-center justify-center gap-2.5 my-2"
              >
                <div className="w-10 h-10 rounded-full bg-[#F5F5F7] text-[#6E6E73] flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">search_off</span>
                </div>
                <div className="text-[14px] font-semibold text-[#1D1D1F]">
                  No matching AI app found
                </div>
                <p className="text-[12px] text-[#6E6E73] max-w-[240px]">
                  Try another name or reset the filter to view all {CONNECT_AI_APPS.length}{" "}
                  supported AI clients.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setState("default");
                  }}
                  className="mt-1 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] px-3.5 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
                >
                  Reset filter
                </button>
              </div>
            ) : (
              <div
                id="connectAiAppList"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                role="listbox"
                aria-label="AI applications"
              >
                {filtered.map((app) => {
                  const isSelected = app.id === selected.id;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => setSelectedId(app.id)}
                      className={`w-full text-left rounded-2xl p-3 border transition-all flex items-start gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] ${
                        isSelected
                          ? "bg-[#ECFDF5]/85 border-[#047857] ring-2 ring-[#047857]/15 shadow-xs"
                          : "bg-white border-black/[0.07] hover:border-black/[0.18] hover:shadow-2xs"
                      }`}
                    >
                      {app.logo ? (
                        <div className="w-9 h-9 rounded-full bg-white border border-black/[0.08] overflow-hidden flex items-center justify-center shrink-0 shadow-2xs">
                          <img
                            src={app.logo}
                            alt={app.name}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div
                          className={`w-9 h-9 rounded-full font-mono text-[11px] font-bold flex items-center justify-center shrink-0 ${
                            isSelected
                              ? "bg-[#047857] text-white"
                              : "bg-[#F5F5F7] text-[#1D1D1F] border border-black/[0.06]"
                          }`}
                        >
                          {app.initials}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[13px] font-semibold text-[#1D1D1F] truncate">
                            {app.name}
                          </span>
                          {isSelected && (
                            <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0"></span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#6E6E73] leading-snug mt-0.5 line-clamp-2">
                          {app.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Dynamic Setup Instructions & MCP URL */}
          <div className="lg:col-span-6 p-5 sm:p-6 bg-white/60 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              {/* Selected App Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {selected.logo ? (
                    <div className="w-11 h-11 rounded-full bg-white border border-black/[0.08] overflow-hidden flex items-center justify-center shrink-0 shadow-2xs">
                      <img
                        src={selected.logo}
                        alt={selected.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] font-mono text-[13px] font-bold flex items-center justify-center shrink-0">
                      {selected.initials}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-[17px] font-bold text-[#1D1D1F]">{selected.name}</h4>
                      <span className="rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#047857] px-2 py-0.5 text-[10px] font-semibold">
                        {selected.auth}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#6E6E73] mt-0.5">{selected.desc}</p>
                  </div>
                </div>
              </div>

              {/* Loading Banner */}
              {state === "loading" && (
                <div
                  id="connectAiLoadingBanner"
                  className="rounded-2xl bg-[#ECFDF5] border border-[#10B981]/30 p-3.5 flex items-center gap-3"
                >
                  <span className="w-4 h-4 rounded-full border-2 border-[#047857] border-t-transparent animate-spin shrink-0"></span>
                  <div className="text-[12px] text-[#064E3B]">
                    <span className="font-semibold">Opening setup for {selected.name}...</span>
                    <span className="block text-[#047857]/90">
                      Preparing your COD YOU MCP connector handshake.
                    </span>
                  </div>
                </div>
              )}

              {/* Error Banner */}
              {state === "error" && (
                <div
                  id="connectAiErrorBanner"
                  className="rounded-2xl bg-[#FEF2F2] border border-[#EF4444]/30 p-3.5 flex items-start justify-between gap-3"
                  role="alert"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="material-symbols-outlined text-[18px] text-[#DC2626] mt-0.5 shrink-0">
                      error
                    </span>
                    <div className="text-[12px] text-[#7F1D1D]">
                      <span className="font-semibold block">
                        Couldn&apos;t reach the setup page
                      </span>
                      <span>
                        Copy the MCP URL below and paste it manually in your app&apos;s settings.
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="rounded-full bg-white border border-[#EF4444]/30 text-[#B91C1C] hover:bg-[#FEE2E2] px-3 py-1 text-[11px] font-semibold shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Dynamic App Note */}
              <div className="rounded-2xl bg-white border border-black/[0.07] p-4 space-y-3 shadow-2xs">
                <div className="text-[12px] font-semibold text-[#1D1D1F]">Setup instructions</div>
                <p className="text-[12px] text-[#6E6E73] leading-relaxed">{selected.instruction}</p>

                {/* Compact 4-Step List */}
                <ol className="space-y-1.5 text-[12px] text-[#1D1D1F]">
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-[#F5F5F7] text-[#047857] text-[10px] font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <span>Open the app&apos;s settings</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-[#F5F5F7] text-[#047857] text-[10px] font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <span>Add a custom MCP server / connector</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-[#F5F5F7] text-[#047857] text-[10px] font-bold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <span>Paste the URL</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-[#F5F5F7] text-[#047857] text-[10px] font-bold flex items-center justify-center shrink-0">
                      4
                    </span>
                    <span>Sign in or approve tools</span>
                  </li>
                </ol>
              </div>

              {/* Read-only MCP URL Code Block */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#6E6E73]">
                  <span>COD YOU MCP Server URL</span>
                  <span
                    className={`text-[#047857] transition-opacity ${copied ? "opacity-100" : "opacity-0"}`}
                  >
                    Copied to clipboard
                  </span>
                </div>
                <div className="rounded-2xl bg-white border border-black/[0.08] p-2.5 pl-3.5 flex items-center justify-between gap-2 shadow-2xs">
                  <code className="font-mono text-[11px] text-[#1D1D1F] select-all break-all leading-snug">
                    {MCP_SERVER_URL}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] px-3 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
                  >
                    <span className="material-symbols-outlined text-[14px]">content_copy</span>
                    <span>Copy URL</span>
                  </button>
                </div>
                <p className="text-[11px] text-[#6E6E73]">
                  ChatGPT and Claude use OAuth; some clients support API keys.
                </p>
              </div>
            </div>

            {/* Modal CTAs */}
            <div className="pt-4 border-t border-black/[0.07] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleCopy}
                className="rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] px-4 py-2.5 text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
              >
                <span className="material-symbols-outlined text-[16px]">content_copy</span>
                <span>Copy URL</span>
              </button>
              <button
                type="button"
                onClick={handleOpenSetup}
                className="rounded-full bg-[#047857] hover:bg-[#065F46] text-white px-5 py-2.5 text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]"
              >
                <span>Open setup</span>
                <span className="material-symbols-outlined text-[16px]">arrow_outward</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

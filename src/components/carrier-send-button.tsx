import type { ButtonHTMLAttributes } from "react";

type CarrierStyle = {
  key: string;
  label: string;
  buttonClass: string;
  subClass: string;
  nameClass: string;
  iconClass: string;
  logo: string;
};

const CARRIER_STYLES: Record<string, CarrierStyle> = {
  yalidine: {
    key: "yalidine",
    label: "Yalidine",
    buttonClass: "bg-[#D72E31] hover:bg-[#BF2629] border-[#B02225] text-white",
    subClass: "text-red-100",
    nameClass: "text-white",
    iconClass: "text-white",
    logo: "/images/carriers/yalidine.png",
  },
  zrexpress: {
    key: "zrexpress",
    label: "ZR Express",
    buttonClass: "bg-[#FFCB05] hover:bg-[#F0BE00] border-[#E0B200] text-[#111827]",
    subClass: "text-[#374151]",
    nameClass: "text-[#111827]",
    iconClass: "text-[#111827]",
    logo: "/images/carriers/zrexpress.png",
  },
  dhd: {
    key: "dhd",
    label: "DHD",
    buttonClass: "bg-[#EC6708] hover:bg-[#D65C06] border-[#C25305] text-white",
    subClass: "text-orange-100",
    nameClass: "text-white",
    iconClass: "text-white",
    logo: "/images/carriers/dhd.png",
  },
  noest: {
    key: "noest",
    label: "Noest",
    buttonClass: "bg-[#003462] hover:bg-[#00284D] border-[#00203E] text-white",
    subClass: "text-blue-100",
    nameClass: "text-white",
    iconClass: "text-white",
    logo: "/images/carriers/noest.png",
  },
  maystro: {
    key: "maystro",
    label: "Maystro",
    buttonClass: "bg-[#0099D5] hover:bg-[#0086BC] border-[#0078A8] text-white",
    subClass: "text-sky-100",
    nameClass: "text-white",
    iconClass: "text-white",
    logo: "/images/carriers/maystro.png",
  },
  ecotrack: {
    key: "ecotrack",
    label: "Ecotrack",
    buttonClass: "bg-[#001A5F] hover:bg-[#00144A] border-[#00103D] text-white",
    subClass: "text-blue-100",
    nameClass: "text-white",
    iconClass: "text-white",
    logo: "/images/carriers/ecotrack.png",
  },
  guepex: {
    key: "guepex",
    label: "Guepex",
    buttonClass: "bg-[#1B365D] hover:bg-[#142947] border-[#E63946]/50 text-white",
    subClass: "text-slate-200",
    nameClass: "text-white",
    iconClass: "text-white",
    logo: "/images/carriers/guepex.png",
  },
  ecomdelivery: {
    key: "ecomdelivery",
    label: "Ecom Delivery",
    buttonClass: "bg-[#251073] hover:bg-[#1B0B56] border-[#160847] text-white",
    subClass: "text-indigo-100",
    nameClass: "text-white",
    iconClass: "text-white",
    logo: "/images/carriers/ecomdelivery.png",
  },
  osenexpress: {
    key: "osenexpress",
    label: "Osen Logistic",
    buttonClass: "bg-[#0A1A8C] hover:bg-[#07136B] border-[#060F59] text-white",
    subClass: "text-indigo-100",
    nameClass: "text-white",
    iconClass: "text-white",
    logo: "/images/carriers/osenexpress.png",
  },
  terminaldelivery: {
    key: "terminaldelivery",
    label: "Terminal One",
    buttonClass: "bg-[#111111] hover:bg-[#222222] border-[#D49B1A]/70 text-white",
    subClass: "text-amber-200",
    nameClass: "text-white",
    iconClass: "text-white",
    logo: "/images/carriers/terminaldelivery.png",
  },
  zimou: {
    key: "zimou",
    label: "Zimou Express",
    buttonClass: "bg-[#C81018] hover:bg-[#A80C13] border-[#940A10] text-white",
    subClass: "text-red-100",
    nameClass: "text-white",
    iconClass: "text-white",
    logo: "/images/carriers/zimou.png",
  },
};

function normalizeCarrierKey(value: string | null | undefined): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function carrierSendButtonStyle(carrierKey: string | null | undefined) {
  const normalized = normalizeCarrierKey(carrierKey);
  return CARRIER_STYLES[normalized] ?? null;
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  carrierKey?: string | null;
  carrierName?: string | null;
  /** Small label shown above carrier name, e.g. "Send to" */
  subtitle?: string;
};

export function CarrierSendButton({
  carrierKey,
  carrierName,
  subtitle = "Send to",
  className = "",
  type = "button",
  ...props
}: Props) {
  const style = carrierSendButtonStyle(carrierKey);
  const isBranded = Boolean(style);
  const name = isBranded ? style!.label || carrierName || "Carrier" : carrierName || "Carrier";

  if (!isBranded) {
    return (
      <button
        type={type}
        className={`inline-flex items-center gap-1 rounded-md bg-accent-container px-2.5 py-1.5 font-headline text-label-sm text-on-accent-container transition-colors hover:bg-primary-container disabled:opacity-60 ${className}`}
        {...props}
      >
        <span className="material-symbols-outlined text-[16px]">local_shipping</span>
        {subtitle} {name}
      </button>
    );
  }

  return (
    <button
      type={type}
      data-carrier={style!.key}
      className={`group inline-flex items-center gap-2 rounded-xl border pl-2 pr-3 py-1.5 text-left shadow-sm whitespace-nowrap transition-all duration-150 active:scale-[0.98] disabled:opacity-60 disabled:pointer-events-none ${style!.buttonClass} ${className}`}
      {...props}
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/10">
        <img
          src={style!.logo}
          alt={name}
          className="h-full w-full object-cover"
          loading="lazy"
          decoding="async"
        />
      </span>
      <span className="flex flex-col leading-tight">
        <span className={`text-[10px] font-medium ${style!.subClass}`}>{subtitle}</span>
        <span className={`text-[12.5px] font-bold ${style!.nameClass}`}>{name}</span>
      </span>
      <span
        className={`material-symbols-outlined ml-0.5 shrink-0 text-[16px] transition-transform group-hover:translate-x-0.5 ${style!.iconClass}`}
      >
        local_shipping
      </span>
    </button>
  );
}

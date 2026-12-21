import { useState, type ReactNode } from "react";
import { Package } from "lucide-react";
import { CARRIER_BRAND, carrierBrand, carrierLogoUrl } from "@/lib/coddz";

interface CarrierLogoProps {
  name: string;
  className?: string;
  alt?: string;
  fallback?: ReactNode;
}

/** Shows the carrier's logo when a matching asset exists. */
export function CarrierLogo({
  name,
  className = "max-h-full max-w-full object-contain",
  alt = `${name} logo`,
  fallback = null,
}: CarrierLogoProps) {
  const src = carrierLogoUrl(name);
  if (!src) return <>{fallback}</>;
  return <img src={src} alt={alt} className={className} loading="lazy" decoding="async" />;
}

export type CarrierSize = "xs" | "sm" | "md" | "lg";

const SIZE_CLASSES: Record<CarrierSize, string> = {
  xs: "h-5 w-5",
  sm: "h-9 w-9",
  md: "h-12 w-12",
  lg: "h-14 w-14",
};

interface CarrierTileProps {
  carrier: string;
  size?: CarrierSize;
  /** Empty when a visible carrier name sits next to the tile. */
  alt?: string;
}

/** A fixed-size, brand-colored square that fills with the carrier's logo. */
export function CarrierTile({ carrier, size = "sm", alt = carrier }: CarrierTileProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = carrierLogoUrl(carrier);
  const brand = carrierBrand(carrier);
  const logo = src && failedSrc !== src ? src : null;

  const className = [
    "inline-flex shrink-0 items-center justify-center overflow-hidden ring-1 ring-black/5 dark:ring-white/10",
    SIZE_CLASSES[size],
    size === "md" || size === "lg" ? "rounded-lg" : "rounded-md",
    brand ? "" : "bg-primary-container text-on-primary-container",
    brand === CARRIER_BRAND["guepex"] ? "border border-outline-variant" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span
      className={className}
      style={brand ? { backgroundColor: brand } : undefined}
      data-carrier={carrier}
    >
      {logo ? (
        <img
          src={logo}
          alt={alt}
          className="block h-full w-full object-cover"
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(logo)}
        />
      ) : (
        <Package size={20} aria-hidden="true" />
      )}
    </span>
  );
}

import type { Lang } from "@/lib/coddz";
import { ar, type LandingCopy } from "./ar";
import { en } from "./en";
import { fr } from "./fr";

export type { LandingCopy };

export const LANDING_COPY: Record<Lang, LandingCopy> = { ar, en, fr };

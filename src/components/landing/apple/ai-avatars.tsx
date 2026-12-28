interface AiAvatarStackProps {
  /** Tailwind classes for each avatar image (size). */
  className?: string;
  /** Tailwind ring classes; the design uses white rings except on the dark MCP card. */
  ringClass?: string;
}

/**
 * The three overlapping AI-app avatars shown inside every Connect AI trigger,
 * matching the design file's stack order (Gemini · Claude · Gemini).
 */
export function AiAvatarStack({
  className = "w-4 h-4",
  ringClass = "ring-1 ring-white",
}: AiAvatarStackProps) {
  return (
    <span className="inline-flex items-center -space-x-1.5 shrink-0" aria-hidden="true">
      <img
        src="/images/landing/ai-avatar-1.png"
        alt=""
        className={`${className} rounded-full object-cover ${ringClass} bg-white`}
      />
      <img
        src="/images/landing/ai-avatar-2.png"
        alt=""
        className={`${className} rounded-full object-cover ${ringClass} bg-white`}
      />
      <img
        src="/images/landing/ai-avatar-3.png"
        alt=""
        className={`${className} rounded-full object-cover ${ringClass} bg-white`}
      />
    </span>
  );
}

import { type ReactNode } from "react";

interface MeshBackgroundProps {
  children?: ReactNode;
}

/* Slow-moving gradient mesh behind the dashboard and landing page. Emerald
   and surface tones shift across the viewport so the app feels alive instead
   of static white/grey. Pure CSS — no JS animation loop. */
export function MeshBackground({ children }: MeshBackgroundProps) {
  return (
    <>
      <div
        className="fixed inset-0 z-[-1] pointer-events-none overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute inset-0 h-full w-full opacity-50 blur-[140px]" />
        <div
          className="absolute inset-0 h-full w-full opacity-30 blur-[140px]"
          style={{
            background:
              "radial-gradient(circle at 20% 30%, oklch(0.69 0.115 156 / 0.25), transparent 45%), radial-gradient(circle at 80% 70%, oklch(0.47 0.095 154 / 0.25), transparent 45%), radial-gradient(circle at 50% 50%, oklch(0.69 0.115 156 / 0.15), transparent 60%)",
          }}
        />
        <div
          className="absolute top-[-12%] left-[-12%] h-[300px] w-[300px] rounded-full bg-accent/25 blur-[120px] animate-mesh-float"
        />
        <div
          className="absolute bottom-[-12%] right-[-12%] h-[360px] w-[360px] rounded-full bg-primary/15 blur-[140px] animate-mesh-float"
          style={{ animationDelay: "6s" }}
        />
        <div
          className="absolute top-[25%] right-[8%] h-[240px] w-[240px] rounded-full bg-primary-container/35 blur-[100px] animate-mesh-float"
          style={{ animationDelay: "11s" }}
        />
        <div
          className="absolute bottom-[30%] left-[15%] h-[200px] w-[200px] rounded-full bg-accent/20 blur-[90px] animate-mesh-float"
          style={{ animationDelay: "17s" }}
        />
      </div>
      {children}
    </>
  );
}

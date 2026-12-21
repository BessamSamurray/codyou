import { Illustration, type IllustrationName } from "@/components/illustration";

export function EmptyState({
  title,
  subtitle,
  illustration = "orders-empty",
}: {
  title: string;
  subtitle?: string;
  illustration?: IllustrationName;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-gutter-md rounded-xl border cod-glass px-6 py-12 text-center">
      <div className="animate-float-soft">
        <Illustration name={illustration} className="h-32 w-44" />
      </div>
      <h3 className="font-headline text-title-lg text-on-surface">{title}</h3>
      {subtitle && (
        <p className="font-body text-body-md text-on-surface-variant max-w-prose">{subtitle}</p>
      )}
    </div>
  );
}

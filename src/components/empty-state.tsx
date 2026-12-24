import { Illustration, type IllustrationName } from "@/components/illustration";
import { Button } from "@/components/ui/button";

export function EmptyState({
  title,
  subtitle,
  illustration = "orders-empty",
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
}: {
  title: string;
  subtitle?: string;
  illustration?: IllustrationName;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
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
      {(actionLabel || secondaryActionLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
          {actionLabel && onAction && (
            <Button onClick={onAction} className="rounded-md">
              {actionLabel}
            </Button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <Button variant="outline" onClick={onSecondaryAction} className="rounded-md">
              {secondaryActionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

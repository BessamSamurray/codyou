import { createFileRoute, Link } from "@tanstack/react-router";
import { getStoredT } from "@/lib/i18n";
import { useLanguage } from "@/hooks/use-language";
import { BrandMark } from "@/components/brand-logo";

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
  head: () => ({ meta: [{ title: `${getStoredT().legal.privacyTitle} — COD YOU` }] }),
});

function PrivacyPage() {
  const { t } = useLanguage();
  return (
    <main className="min-h-screen bg-surface px-6 py-16 font-body text-on-surface">
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <Link to="/" className="flex items-center gap-2 self-start">
          <BrandMark size={32} />
          <span className="font-headline text-title-md">COD YOU</span>
        </Link>
        <h1 className="font-headline text-headline-lg">{t.legal.privacyTitle}</h1>
        <p className="text-body-md text-on-surface-variant">{t.legal.draftNote}</p>
        <section className="flex flex-col gap-3">
          <h2 className="font-headline text-title-lg">{t.legal.clarityTitle}</h2>
          <p className="text-body-md text-on-surface-variant">{t.legal.clarityBody}</p>
        </section>
      </div>
    </main>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useLanguage } from "@/hooks/use-language";
import { RequireAuth } from "@/components/require-auth";
import { CheckoutPage as CheckoutPageComponent } from "@/components/checkout-page";

function CheckoutPage() {
  const { t } = useLanguage();
  return <CheckoutPageComponent />;
}

export const Route = createFileRoute("/checkout")({
  component: () => (
    <RequireAuth>
      <CheckoutPage />
    </RequireAuth>
  ),
  head: () => ({ meta: [{ title: "Checkout — COD YOU" }] }),
});

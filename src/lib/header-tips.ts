import type { Lang } from "./coddz";

/**
 * Rotating merchant-tool tips shown in the dashboard header.
 * Shared browser-safe module so every shell surface promotes the same set.
 */
export const HEADER_TIPS: Record<Lang, readonly string[]> = {
  ar: [
    "راجع صفحة التأكيد يوميًا لتفادي الطلبات المرفوضة",
    "جرّب حاسبة الربح لمعرفة ربح كل منتج قبل البيع",
    "المخزون يُخصم تلقائيًا مع كل طلب — أضف منتجاتك مرة واحدة",
    "تابع التحصيلات من صفحة السحوبات لتسريع استلام أموالك",
    "فعّل الإشعارات لتصلك الطلبات الجديدة فورًا",
    "استخدم خريطة تغطية الولايات لمعرفة ولاياتك المدعومة",
    "اربط شركات التوصيل من صفحة الناقلين لتتبع كل شحنة",
  ],
  en: [
    "Check the Confirmation page daily to avoid refused orders",
    "Try the Profit calculator to know each product's margin",
    "Stock deducts automatically with every order — add products once",
    "Track payouts on the Payouts page to get paid faster",
    "Turn on notifications to catch new orders instantly",
    "Use the Wilaya coverage map to see your supported areas",
    "Connect carriers on the Carriers page to track every shipment",
  ],
  fr: [
    "Vérifiez la page Confirmation chaque jour pour éviter les refus",
    "Utilisez le Calculateur de profit pour connaître la marge de chaque produit",
    "Le stock se déduit automatiquement avec chaque commande",
    "Suivez vos versements depuis la page Versements",
    "Activez les notifications pour recevoir les commandes instantanément",
    "Consultez la carte de couverture des wilayas pour vos zones",
    "Connectez vos transporteurs depuis la page Transporteurs",
  ],
};

export function getHeaderTips(lang: Lang | undefined): readonly string[] {
  return (lang && HEADER_TIPS[lang]) || HEADER_TIPS.ar;
}

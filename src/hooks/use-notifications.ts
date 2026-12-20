import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/hooks/use-language";
import { useAllOrders, useProducts, useShipments } from "@/hooks/use-data";
import {
  buildNotificationAlerts,
  notificationsStorageKey,
  readNotificationIds,
  writeNotificationIds,
  type NotificationAlert,
  type NotificationCopy,
} from "@/lib/notifications";

const COPY: Record<
  "ar" | "fr" | "en",
  NotificationCopy & {
    title: string;
    subtitle: string;
    markAllRead: string;
    markRead: string;
    unread: string;
    allClear: string;
    needsAction: string;
    all: string;
    orders: string;
    shipments: string;
    products: string;
  }
> = {
  ar: {
    title: "مركز الإشعارات",
    subtitle: "تنبيهات حقيقية من طلباتك وشحناتك ومخزونك لتعرف ما يحتاج انتباهك الآن.",
    markAllRead: "تحديد الكل كمقروء",
    markRead: "مقروء",
    unread: "غير مقروء",
    allClear: "لا توجد تنبيهات حالياً. عملك مستقر.",
    needsAction: "يحتاج إجراء",
    all: "الكل",
    open: "فتح",
    pendingConfirm: "طلبات بانتظار التأكيد",
    pendingConfirmDesc: "طلبات جديدة لم يتم تأكيدها بعد.",
    returnedShipments: "شحنات مرتجعة",
    returnedShipmentsDesc: "شحنات أعيدت وتحتاج متابعة أو قرار.",
    unpaidCod: "COD مُسلّم غير محصّل",
    unpaidCodDesc: "شحنات مسلّمة لكن مبلغ الدفع عند الاستلام لم يُحصّل بعد.",
    stuckShipments: "شحنات متأخرة",
    stuckShipmentsDesc: "شحنات مضى عليها أكثر من 3 أيام دون تسليم أو إرجاع.",
    outOfStock: "منتجات نفدت من المخزون",
    outOfStockDesc: "منتجات بكمية 0 وتحتاج إعادة تزويد.",
    lowStock: "مخزون منخفض",
    lowStockDesc: "منتجات وصلت إلى حد المخزون المنخفض.",
    orders: "طلبات",
    shipments: "شحنات",
    products: "منتجات",
    amount: "المبلغ",
  },
  fr: {
    title: "Centre de notifications",
    subtitle: "Alertes réelles basées sur vos commandes, expéditions et stock.",
    markAllRead: "Tout marquer comme lu",
    markRead: "Lu",
    unread: "Non lu",
    allClear: "Aucune alerte pour le moment. Tout est stable.",
    needsAction: "Action requise",
    all: "Tout",
    open: "Ouvrir",
    pendingConfirm: "Commandes à confirmer",
    pendingConfirmDesc: "Nouvelles commandes qui ne sont pas encore confirmées.",
    returnedShipments: "Expéditions retournées",
    returnedShipmentsDesc: "Expéditions retournées qui nécessitent un suivi.",
    unpaidCod: "COD livré non encaissé",
    unpaidCodDesc: "Expéditions livrées dont le COD n'a pas encore été encaissé.",
    stuckShipments: "Expéditions en retard",
    stuckShipmentsDesc: "Expéditions de plus de 3 jours sans livraison ni retour.",
    outOfStock: "Produits en rupture",
    outOfStockDesc: "Produits avec un stock à 0.",
    lowStock: "Stock faible",
    lowStockDesc: "Produits au seuil de stock faible.",
    orders: "commandes",
    shipments: "expéditions",
    products: "produits",
    amount: "Montant",
  },
  en: {
    title: "Notification Center",
    subtitle:
      "Real alerts from your orders, shipments, and inventory so you know what needs attention.",
    markAllRead: "Mark all as read",
    markRead: "Read",
    unread: "Unread",
    allClear: "No alerts right now. Everything looks stable.",
    needsAction: "Needs action",
    all: "All",
    open: "Open",
    pendingConfirm: "Orders waiting for confirmation",
    pendingConfirmDesc: "New orders that have not been confirmed yet.",
    returnedShipments: "Returned shipments",
    returnedShipmentsDesc: "Shipments that were returned and need follow-up.",
    unpaidCod: "Delivered COD not collected",
    unpaidCodDesc: "Delivered shipments whose COD amount has not been collected yet.",
    stuckShipments: "Stuck shipments",
    stuckShipmentsDesc: "Shipments older than 3 days without delivery or return.",
    outOfStock: "Out of stock products",
    outOfStockDesc: "Products with zero stock that need restocking.",
    lowStock: "Low stock products",
    lowStockDesc: "Products at or below their low-stock threshold.",
    orders: "orders",
    shipments: "shipments",
    products: "products",
    amount: "Amount",
  },
};

export function useNotifications() {
  const { lang } = useLanguage();
  const copy = COPY[lang] ?? COPY.ar;
  const { storeId } = useAuth();
  const { data: orders = [], isLoading: ordersLoading } = useAllOrders();
  const { data: shipments = [], isLoading: shipmentsLoading } = useShipments();
  const { data: productsData, isLoading: productsLoading } = useProducts();
  const products = useMemo(() => productsData?.pages.flat() ?? [], [productsData]);

  const storageKey = notificationsStorageKey(storeId);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    setReadIds(readNotificationIds(storageKey));
  }, [storageKey]);

  const alerts = useMemo<NotificationAlert[]>(
    () =>
      buildNotificationAlerts({
        orders: orders as any,
        shipments: shipments as any[],
        products: products as any,
        copy,
        lang,
      }),
    [orders, shipments, products, copy, lang],
  );

  const unreadCount = alerts.filter((a) => !readIds.has(a.id)).length;

  function markRead(id: string) {
    const next = new Set(readIds);
    next.add(id);
    setReadIds(next);
    writeNotificationIds(storageKey, next);
  }

  function markAllRead() {
    const next = new Set(readIds);
    alerts.forEach((a) => next.add(a.id));
    setReadIds(next);
    writeNotificationIds(storageKey, next);
  }

  return {
    alerts,
    unreadCount,
    readIds,
    markRead,
    markAllRead,
    isLoading: ordersLoading || shipmentsLoading || productsLoading,
    copy,
    lang,
  };
}

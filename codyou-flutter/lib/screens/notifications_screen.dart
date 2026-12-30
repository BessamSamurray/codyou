import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';
import 'delivery_screen.dart';
import 'order_details_screen.dart';
import 'stock_screen.dart';

enum _NotifKind { newOrder, stalled, lowStock }

class _Notif {
  final String id;
  final _NotifKind kind;
  final String title;
  final String subtitle;
  final String timeIso;
  final String actionLabel;
  final Order? order;
  final Shipment? shipment;
  final Product? product;

  const _Notif({
    required this.id,
    required this.kind,
    required this.title,
    required this.subtitle,
    required this.timeIso,
    required this.actionLabel,
    this.order,
    this.shipment,
    this.product,
  });

  /// Every derived notification carries an action button in the design.
  bool get needsAction => true;
}

/// "الإشعارات" (RTL-8) — derived live from pending orders, stalled shipments
/// and low-stock products; read state persists in preferences.
class NotificationsScreen extends StatefulWidget {
  final ShellController controller;
  const NotificationsScreen({super.key, required this.controller});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  Future<List<_Notif>>? _future;
  Set<String> _readIds = {};
  String _filter = 'all'; // all | unread

  @override
  void initState() {
    super.initState();
    _loadReadIds();
    _future = _load();
  }

  Future<void> _loadReadIds() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getStringList('notif_read_ids') ?? const [];
      if (mounted) setState(() => _readIds = saved.toSet());
    } catch (_) {}
  }

  Future<void> _saveReadIds() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setStringList('notif_read_ids', _readIds.toList());
    } catch (_) {}
  }

  Future<List<_Notif>> _load() async {
    final store = widget.controller.store;
    if (store == null) return const [];
    final storeId = store.id;
    // Load each source independently: one failing query (e.g. a restricted
    // role) must not blank the whole screen.
    Future<List<T>> safe<T>(Future<List<T>> f) async {
      try {
        return await f;
      } catch (_) {
        return <T>[];
      }
    }

    final results = await Future.wait([
      safe(Api.fetchPendingOrders(storeId, limit: 50)),
      safe(Api.fetchShipments(storeId, limit: 200)),
      safe(Api.fetchProducts(storeId)),
    ]);
    final orders = results[0] as List<Order>;
    final shipments = results[1] as List<Shipment>;
    final products = results[2] as List<Product>;

    final notifs = <_Notif>[];
    for (final o in orders) {
      final source = (o.source ?? '').trim();
      notifs.add(
        _Notif(
          id: 'order-${o.id}',
          kind: _NotifKind.newOrder,
          title:
              'طلب جديد من ${source.isEmpty ? 'المتجر' : source} (${orderNumber(o.number)})',
          subtitle:
              '${o.customerName ?? ''} · ${wilayaLabel(o.wilaya)} · ${formatDA(o.total)}',
          timeIso: o.createdAt,
          actionLabel: 'تأكيد الآن',
          order: o,
        ),
      );
    }
    final now = DateTime.now();
    for (final s in shipments) {
      if (s.status != 'pending' && s.status != 'shipped') continue;
      final created = DateTime.tryParse(s.createdAt)?.toLocal();
      if (created == null) continue;
      final days = now.difference(created).inDays;
      if (days < 3) continue;
      notifs.add(
        _Notif(
          id: 'stalled-${s.id}',
          kind: _NotifKind.stalled,
          title: 'شحنة عالقة منذ $days أيام (${s.trackingNumber ?? ''})',
          subtitle: '${s.carrier} · يرجى المتابعة',
          timeIso: s.createdAt,
          actionLabel: 'تتبع الطرد',
          shipment: s,
        ),
      );
    }
    bool lowStockEnabled = true;
    try {
      final prefs = await SharedPreferences.getInstance();
      lowStockEnabled = prefs.getBool('low_stock_alerts') ?? true;
    } catch (_) {}
    final lowStockProducts = lowStockEnabled ? products : const <Product>[];
    for (final p in lowStockProducts) {
      final threshold = p.lowStockThreshold > 0 ? p.lowStockThreshold : 5;
      if (p.stock > threshold) continue;
      notifs.add(
        _Notif(
          id: 'stock-${p.id}',
          kind: _NotifKind.lowStock,
          title: 'تنبيه مخزون منخفض: ${p.name}',
          subtitle: 'الكمية المتبقية: ${p.stock} قطع فقط',
          timeIso: p.sku ?? '',
          actionLabel: 'تعديل المخزون',
          product: p,
        ),
      );
    }
    notifs.sort((a, b) => b.timeIso.compareTo(a.timeIso));
    return notifs;
  }

  void _reload() => setState(() => _future = _load());

  void _markRead(String id) {
    if (_readIds.contains(id)) return;
    setState(() => _readIds.add(id));
    _saveReadIds();
  }

  void _markAllRead(List<_Notif> notifs) {
    setState(() => _readIds.addAll(notifs.map((n) => n.id)));
    _saveReadIds();
  }

  Future<void> _open(_Notif n) async {
    _markRead(n.id);
    final controller = widget.controller;
    final store = controller.store;
    if (store == null) return;
    switch (n.kind) {
      case _NotifKind.newOrder:
        if (n.order != null) {
          await Navigator.of(context).push(
            MaterialPageRoute(
              builder: (_) =>
                  OrderDetailsScreen(order: n.order!, storeId: store.id),
            ),
          );
        }
      case _NotifKind.stalled:
        await Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => DeliveryScreen(controller: controller),
          ),
        );
      case _NotifKind.lowStock:
        await Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => StockScreen(controller: controller),
          ),
        );
    }
    if (mounted) {
      _reload();
      controller.refreshStats();
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = widget.controller.store;
    if (store == null) {
      // Guard: force-unwrapping a null store here rendered a black screen
      // in release builds. Show the standard error state instead.
      return Scaffold(
        backgroundColor: BrandColors.surface,
        body: SafeArea(
          child: ErrorState(
            error: 'تعذر تحميل بيانات المتجر',
            onRetry: () => Navigator.of(context).pop(),
          ),
        ),
      );
    }
    final storeId = store.id;
    return Scaffold(
      backgroundColor: BrandColors.surface,
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
              child: Row(
                children: [
                  InkWell(
                    onTap: () => Navigator.of(context).pop(),
                    borderRadius: BorderRadius.circular(999),
                    child: Container(
                      width: 40,
                      height: 40,
                      alignment: Alignment.center,
                      decoration: const BoxDecoration(
                        color: BrandColors.surfaceLow,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.chevron_right,
                        size: 22,
                        color: BrandColors.onSurface,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Text(
                    'الإشعارات',
                    style: alex(
                      size: 20,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const Spacer(),
                  FutureBuilder<List<_Notif>>(
                    future: _future,
                    builder: (context, snapshot) {
                      final notifs = snapshot.data ?? const <_Notif>[];
                      final unread = notifs
                          .where((n) => !_readIds.contains(n.id))
                          .length;
                      if (unread == 0) return const SizedBox.shrink();
                      return TextButton(
                        onPressed: () => _markAllRead(notifs),
                        child: Text(
                          'تحديد الكل كمقروء',
                          style: plex(
                            size: 13,
                            weight: FontWeight.w700,
                            color: BrandColors.primary,
                          ),
                        ),
                      );
                    },
                  ),
                ],
              ),
            ),
            Expanded(
              child: FutureBuilder<List<_Notif>>(
                future: _future,
                builder: (context, snapshot) {
                  if (snapshot.connectionState != ConnectionState.done) {
                    return const LoadingBlock();
                  }
                  if (snapshot.hasError) {
                    return ErrorState(
                      error: snapshot.error ?? '',
                      onRetry: _reload,
                    );
                  }
                  final all = snapshot.data ?? const <_Notif>[];
                  final unreadCount = all
                      .where((n) => !_readIds.contains(n.id))
                      .length;
                  final actionCount = all.where((n) => n.needsAction).length;
                  final visible = _filter == 'unread'
                      ? all.where((n) => !_readIds.contains(n.id)).toList()
                      : all;

                  return RefreshIndicator(
                    color: BrandColors.primary,
                    onRefresh: () async => _reload(),
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                      children: [
                        Center(
                          child: Image.asset(
                            'assets/onboarding/illustration_notifications.png',
                            height: 170,
                            fit: BoxFit.contain,
                            errorBuilder: (_, _, _) =>
                                const SizedBox(height: 12),
                          ),
                        ),
                        const SizedBox(height: 16),
                        Row(
                          children: [
                            Expanded(
                              child: _statCard(
                                value: '$actionCount',
                                label: 'تحتاج إجراء',
                                background: BrandColors.warningContainer,
                                foreground: BrandColors.onWarningContainer,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _statCard(
                                value: '$unreadCount',
                                label: 'غير مقروءة',
                                background: BrandColors.primaryContainer,
                                foreground: BrandColors.onPrimaryContainer,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 14),
                        Center(
                          child: Container(
                            padding: const EdgeInsets.all(3),
                            decoration: BoxDecoration(
                              color: BrandColors.surfaceLow,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                _segBtn(
                                  'الكل',
                                  _filter == 'all',
                                  () => setState(() => _filter = 'all'),
                                ),
                                _segBtn(
                                  'غير مقروءة ($unreadCount)',
                                  _filter == 'unread',
                                  () => setState(() => _filter = 'unread'),
                                ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(height: 14),
                        if (visible.isEmpty)
                          const EmptyState(
                            icon: Icons.notifications_none,
                            title: 'لا توجد إشعارات',
                            subtitle:
                                'كل شيء محدّث — ستظهر التنبيهات الجديدة هنا',
                          )
                        else
                          for (final n in visible) ...[
                            _card(n, storeId),
                            const SizedBox(height: 10),
                          ],
                      ],
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _statCard({
    required String value,
    required String label,
    required Color background,
    required Color foreground,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            value,
            style: mono(size: 20, weight: FontWeight.w700, color: foreground),
          ),
          Text(
            label,
            style: plex(size: 13, weight: FontWeight.w600, color: foreground),
          ),
        ],
      ),
    );
  }

  Widget _segBtn(String label, bool selected, VoidCallback onTap) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 7),
        decoration: BoxDecoration(
          color: selected ? BrandColors.surfaceLowest : Colors.transparent,
          borderRadius: BorderRadius.circular(999),
          boxShadow: selected
              ? const [
                  BoxShadow(
                    color: Color(0x1A000000),
                    blurRadius: 4,
                    offset: Offset(0, 1),
                  ),
                ]
              : null,
        ),
        child: Text(
          label,
          style: plex(
            size: 12,
            weight: FontWeight.w700,
            color: selected
                ? BrandColors.onSurface
                : BrandColors.onSurfaceVariant,
          ),
        ),
      ),
    );
  }

  Widget _card(_Notif n, String storeId) {
    final read = _readIds.contains(n.id);
    final (icon, tileBg, tileFg, actionBg, actionFg) = switch (n.kind) {
      _NotifKind.newOrder => (
        Icons.shopping_bag_outlined,
        BrandColors.primary,
        BrandColors.onPrimary,
        BrandColors.primary,
        BrandColors.onPrimary,
      ),
      _NotifKind.stalled => (
        Icons.local_shipping_outlined,
        BrandColors.error,
        BrandColors.onPrimary,
        BrandColors.error,
        BrandColors.onPrimary,
      ),
      _NotifKind.lowStock => (
        Icons.inventory_2_outlined,
        BrandColors.warningContainer,
        BrandColors.onWarningContainer,
        BrandColors.surfaceLow,
        BrandColors.onSurface,
      ),
    };
    final bg = read
        ? BrandColors.surfaceLowest
        : n.kind == _NotifKind.stalled
        ? const Color(0xFFFEF2F2)
        : const Color(0xFFEFF8F1);
    return FadeSlideIn(
      index: 0,
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: n.kind == _NotifKind.stalled && !read
                ? const Color(0xFFF5C6C6)
                : BrandColors.outlineVariant,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (!read)
                  Container(
                    width: 9,
                    height: 9,
                    margin: const EdgeInsets.only(top: 8, left: 8),
                    decoration: BoxDecoration(
                      color: n.kind == _NotifKind.stalled
                          ? BrandColors.error
                          : BrandColors.primary,
                      shape: BoxShape.circle,
                    ),
                  ),
                Container(
                  width: 40,
                  height: 40,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: tileBg,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(icon, size: 20, color: tileFg),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        n.title,
                        style: alex(
                          size: 14,
                          weight: FontWeight.w700,
                          color: BrandColors.onSurface,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        n.subtitle,
                        style: plex(
                          size: 12.5,
                          color: BrandColors.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                FilledButton(
                  onPressed: () => _open(n),
                  style: FilledButton.styleFrom(
                    backgroundColor: actionBg,
                    foregroundColor: actionFg,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 8,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                    textStyle: alex(size: 13, weight: FontWeight.w700),
                  ),
                  child: Text(n.actionLabel),
                ),
                const Spacer(),
                if (n.timeIso.isNotEmpty && n.kind != _NotifKind.lowStock)
                  Text(
                    timeAgoAr(n.timeIso),
                    style: plex(size: 11, color: BrandColors.onSurfaceVariant),
                  ),
                if (!read)
                  TextButton(
                    onPressed: () => _markRead(n.id),
                    child: Text(
                      'تحديد كمقروء',
                      style: plex(
                        size: 12,
                        color: BrandColors.onSurfaceVariant,
                      ),
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';
import 'confirmation_screen.dart';
import 'notifications_screen.dart';
import 'order_details_screen.dart';
import 'send_to_delivery_screen.dart';
import 'global_search_screen.dart';
import 'stock_screen.dart';

class HomeScreen extends StatefulWidget {
  final ShellController controller;
  final VoidCallback? onOpenOrders;
  final VoidCallback? onOpenTracking;
  final VoidCallback? onOpenMore;

  const HomeScreen({
    super.key,
    required this.controller,
    this.onOpenOrders,
    this.onOpenTracking,
    this.onOpenMore,
  });

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeData {
  final DashboardStats stats;
  final DashboardStats prev;
  final double sales;
  final double prevSales;
  final double codTotal;
  final double codCollected;
  final double codUncollected;
  final List<Order> pending;
  final Map<String, double> scores;
  final List<double> dailySales;
  final List<DailyPoint> series;
  final int lowStockCount;
  final int productsCount;
  final bool carrierConnected;
  final bool testOrderDone;
  final List<({String name, int count, double revenue})> topProducts;
  final List<OrderEvent> recentEvents;
  final Map<String, String> orderNumbers;

  const _HomeData({
    required this.stats,
    required this.prev,
    required this.sales,
    required this.prevSales,
    required this.codTotal,
    required this.codCollected,
    required this.codUncollected,
    required this.pending,
    required this.scores,
    required this.dailySales,
    required this.series,
    required this.lowStockCount,
    required this.productsCount,
    required this.carrierConnected,
    required this.testOrderDone,
    required this.topProducts,
    required this.recentEvents,
    required this.orderNumbers,
  });
}

String _fmtDay(DateTime d) =>
    '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

class _HomeScreenState extends State<HomeScreen> {
  String _period = 'today';
  Future<_HomeData>? _future;

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  ({String from, String to, String prevFrom, String prevTo}) _range(
    String period,
  ) {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);

    if (period == 'today') {
      final y = today.subtract(const Duration(days: 1));
      return (
        from: _fmtDay(today),
        to: _fmtDay(today),
        prevFrom: _fmtDay(y),
        prevTo: _fmtDay(y),
      );
    }
    if (period == 'week') {
      final start = today.subtract(const Duration(days: 6));
      final prevEnd = start.subtract(const Duration(days: 1));
      final prevStart = prevEnd.subtract(const Duration(days: 6));
      return (
        from: _fmtDay(start),
        to: _fmtDay(today),
        prevFrom: _fmtDay(prevStart),
        prevTo: _fmtDay(prevEnd),
      );
    }
    final monthStart = DateTime(now.year, now.month, 1);
    final prevEnd = monthStart.subtract(const Duration(days: 1));
    final prevStart = DateTime(prevEnd.year, prevEnd.month, 1);
    return (
      from: _fmtDay(monthStart),
      to: _fmtDay(today),
      prevFrom: _fmtDay(prevStart),
      prevTo: _fmtDay(prevEnd),
    );
  }

  Future<_HomeData> _load() async {
    final storeId = widget.controller.store!.id;
    final r = _range(_period);
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    // Daily series via RPC (single call); fall back to per-day sales queries.
    List<DailyPoint> series = const [];
    try {
      series = await Api.fetchDailySeries(
        storeId,
        from: _fmtDay(today.subtract(const Duration(days: 6))),
        to: _fmtDay(today),
      );
    } catch (_) {}
    final dailyFutures = series.isEmpty
        ? [
            for (var i = 6; i >= 0; i--)
              Api.confirmedSales(
                storeId,
                from: _fmtDay(today.subtract(Duration(days: i))),
                to: _fmtDay(today.subtract(Duration(days: i))),
              ),
          ]
        : const <Future<double>>[];

    final results = await Future.wait([
      Api.stats(storeId, from: r.from, to: r.to),
      Api.stats(storeId, from: r.prevFrom, to: r.prevTo),
      Api.confirmedSales(storeId, from: r.from, to: r.to),
      Api.confirmedSales(storeId, from: r.prevFrom, to: r.prevTo),
      Api.codSummary(storeId),
      Api.fetchPendingOrders(storeId, limit: 12),
      Api.fetchProducts(storeId),
      Api.fetchConnectedCarriers(storeId),
      Api.fetchRecentEvents(storeId, limit: 3),
      Api.fetchOrders(storeId, limit: 200),
      ...dailyFutures,
    ]);

    final stats = results[0] as DashboardStats;
    final prev = results[1] as DashboardStats;
    final pending = results[5] as List<Order>;
    final products = results[6] as List<Product>;
    final carriers = results[7] as List<String>;
    final events = results[8] as List<OrderEvent>;
    final recentOrders = results[9] as List<Order>;
    final cod = results[4] as (double, double, double);
    final byDay = {for (final p in series) p.day: p};
    final alignedSeries = [
      for (var i = 6; i >= 0; i--)
        byDay[_fmtDay(today.subtract(Duration(days: i)))],
    ];
    final dailySales = series.isNotEmpty
        ? [for (final p in alignedSeries) p?.sales ?? 0.0]
        : <double>[for (var i = 0; i < 7; i++) results[10 + i] as double];
    final alignedPoints = alignedSeries.whereType<DailyPoint>().toList();

    final scores = await Api.customerScores(
      storeId,
      pending.map((o) => o.phone ?? '').toList(),
    );

    // Top products from recent order items.
    final agg = <String, ({int count, double revenue})>{};
    final numbers = <String, String>{};
    for (final o in recentOrders) {
      numbers[o.id] = orderNumber(o.number);
      for (final item in o.items) {
        if (item.name.isEmpty) continue;
        final cur = agg[item.name] ?? (count: 0, revenue: 0.0);
        agg[item.name] = (
          count: cur.count + item.quantity,
          revenue: cur.revenue + item.price * item.quantity,
        );
      }
    }
    final top = agg.entries.toList()
      ..sort((a, b) => b.value.count.compareTo(a.value.count));

    bool testOrderDone = false;
    try {
      final prefs = await SharedPreferences.getInstance();
      testOrderDone = prefs.getBool('onboarding_test_order') ?? false;
    } catch (_) {}

    int thresholdOf(Product p) =>
        p.lowStockThreshold > 0 ? p.lowStockThreshold : 5;

    return _HomeData(
      stats: stats,
      prev: prev,
      sales: results[2] as double,
      prevSales: results[3] as double,
      codTotal: cod.$1,
      codCollected: cod.$2,
      codUncollected: cod.$3,
      pending: pending,
      scores: scores,
      dailySales: dailySales,
      series: alignedPoints,
      lowStockCount: products.where((p) => p.stock <= thresholdOf(p)).length,
      productsCount: products.length,
      carrierConnected: carriers.isNotEmpty,
      testOrderDone: testOrderDone,
      topProducts: [
        for (final e in top.take(2))
          (name: e.key, count: e.value.count, revenue: e.value.revenue),
      ],
      recentEvents: events,
      orderNumbers: numbers,
    );
  }

  void _reload() {
    setState(() => _future = _load());
    widget.controller.refreshStats();
  }

  Future<void> _call(String phone) async {
    final digits = phoneDigits(phone);
    if (digits.isEmpty) return;
    await launchUrl(Uri.parse('tel:$digits'));
  }

  Future<void> _whatsapp(Order order) async {
    final digits = phoneDigits(order.phone);
    if (digits.isEmpty) return;
    final text = Uri.encodeComponent(
      'مرحباً ${order.customerName ?? ''}، بخصوص طلبك ${orderNumber(order.number)} بمبلغ ${formatDA(order.total)} — هل تأكده؟',
    );
    await launchUrl(Uri.parse('https://wa.me/2$digits?text=$text'));
  }

  Future<void> _confirm(Order order) async {
    try {
      await Api.confirmOrder(widget.controller.store!.id, order);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('تم تأكيد الطلب ${orderNumber(order.number)}')),
      );
      _reload();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر تأكيد الطلب')));
    }
  }

  Future<void> _openDetails(Order order) async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => OrderDetailsScreen(
          order: order,
          storeId: widget.controller.store!.id,
        ),
      ),
    );
    _reload();
  }

  Future<void> _openSend(Order order) async {
    final sent = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => SendToDeliveryScreen(
          order: order,
          storeId: widget.controller.store!.id,
        ),
      ),
    );
    if (sent == true) _reload();
  }

  Future<void> _pendingMore(Order order) async {
    final action = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: BrandColors.surfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            _sheetItem(
              ctx,
              Icons.receipt_long_outlined,
              'عرض التفاصيل',
              'details',
            ),
            _sheetItem(
              ctx,
              Icons.local_shipping_outlined,
              'إرسال لشركة التوصيل',
              'send',
            ),
            _sheetItem(ctx, Icons.chat, 'مراسلة واتساب', 'whatsapp'),
          ],
        ),
      ),
    );
    if (!mounted || action == null) return;
    switch (action) {
      case 'details':
        await _openDetails(order);
      case 'send':
        await _openSend(order);
      case 'whatsapp':
        await _whatsapp(order);
    }
  }

  Widget _sheetItem(
    BuildContext ctx,
    IconData icon,
    String label,
    String value,
  ) {
    return ListTile(
      leading: Icon(icon, color: BrandColors.primary),
      title: Text(
        label,
        style: plex(
          size: 15,
          weight: FontWeight.w600,
          color: BrandColors.onSurface,
        ),
      ),
      onTap: () => Navigator.of(ctx).pop(value),
    );
  }

  void _showDailySummary(_HomeData data) {
    final stats = data.stats;
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: BrandColors.surfaceLowest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'الملخص اليومي',
          style: alex(size: 18, weight: FontWeight.w700),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            _summaryRow('المبيعات', formatDA(data.sales)),
            _summaryRow('إجمالي الطلبات', '${stats.totalOrders}'),
            _summaryRow('طلبات مؤكدة', '${stats.confirmedCount}'),
            _summaryRow('صافي الربح', formatDA(stats.netProfit)),
            _summaryRow(
              'قيد التحصيل لدى الناقلات',
              formatDA(data.codUncollected),
            ),
          ],
        ),
        actions: [
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('تم'),
          ),
        ],
      ),
    );
  }

  Widget _summaryRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Text(
            label,
            style: plex(size: 14, color: BrandColors.onSurfaceVariant),
          ),
          const Spacer(),
          Text(
            value,
            style: mono(
              size: 14,
              weight: FontWeight.w700,
              color: BrandColors.onSurface,
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final store = widget.controller.store!;
    final stats = widget.controller.stats;

    return SafeArea(
      bottom: false,
      child: RefreshIndicator(
        color: BrandColors.primary,
        onRefresh: () async => _reload(),
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.only(bottom: 24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // ------------------------------------------------ header
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
                child: Row(
                  children: [
                    SizedBox(
                      width: 34,
                      height: 34,
                      child: SvgPicture.asset(
                        'assets/onboarding/logo_shield.svg',
                      ),
                    ),
                    const SizedBox(width: 8),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          store.name,
                          style: alex(
                            size: 15,
                            weight: FontWeight.w700,
                            color: BrandColors.onSurface,
                          ),
                        ),
                        Row(
                          children: [
                            Container(
                              width: 7,
                              height: 7,
                              decoration: const BoxDecoration(
                                color: BrandColors.accent,
                                shape: BoxShape.circle,
                              ),
                            ),
                            const SizedBox(width: 5),
                            Text(
                              '${wilayaLabel(store.wilaya)} · متصل الآن',
                              style: plex(
                                size: 11,
                                color: BrandColors.onSurfaceVariant,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                    const Spacer(),
                    InkWell(
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) =>
                              GlobalSearchScreen(controller: widget.controller),
                        ),
                      ),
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
                          Icons.search,
                          size: 20,
                          color: BrandColors.onSurface,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    InkWell(
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => NotificationsScreen(
                            controller: widget.controller,
                          ),
                        ),
                      ),
                      borderRadius: BorderRadius.circular(999),
                      child: Container(
                        width: 40,
                        height: 40,
                        alignment: Alignment.center,
                        decoration: const BoxDecoration(
                          color: BrandColors.surfaceLow,
                          shape: BoxShape.circle,
                        ),
                        child: Stack(
                          clipBehavior: Clip.none,
                          children: [
                            const Icon(
                              Icons.notifications_none,
                              size: 21,
                              color: BrandColors.onSurface,
                            ),
                            if ((stats?.pendingCount ?? 0) > 0)
                              Positioned(
                                top: -5,
                                left: -7,
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 4,
                                    vertical: 1,
                                  ),
                                  decoration: BoxDecoration(
                                    color: BrandColors.error,
                                    borderRadius: BorderRadius.circular(999),
                                    border: Border.all(
                                      color: BrandColors.surfaceLowest,
                                      width: 1.5,
                                    ),
                                  ),
                                  child: Text(
                                    '${stats!.pendingCount}',
                                    style: plex(
                                      size: 9,
                                      weight: FontWeight.w800,
                                      color: BrandColors.onPrimary,
                                    ),
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),

              // ---------------------------------------- period + daily summary
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 12),
                child: Column(
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(3),
                          decoration: BoxDecoration(
                            color: BrandColors.surfaceLow,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(
                              color: BrandColors.outlineVariant,
                            ),
                          ),
                          child: Row(
                            children: [
                              _PeriodBtn(
                                label: 'اليوم',
                                selected: _period == 'today',
                                onTap: () => _setPeriod('today'),
                              ),
                              _PeriodBtn(
                                label: '7 أيام',
                                selected: _period == 'week',
                                onTap: () => _setPeriod('week'),
                              ),
                              _PeriodBtn(
                                label: '30 يوم',
                                selected: _period == 'month',
                                onTap: () => _setPeriod('month'),
                              ),
                            ],
                          ),
                        ),
                        const Spacer(),
                        FutureBuilder<_HomeData>(
                          future: _future,
                          builder: (context, snapshot) {
                            final data = snapshot.data;
                            return InkWell(
                              onTap: data == null
                                  ? null
                                  : () => _showDailySummary(data),
                              borderRadius: BorderRadius.circular(999),
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 8,
                                ),
                                decoration: BoxDecoration(
                                  color: BrandColors.primaryContainer,
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(
                                      Icons.summarize,
                                      size: 16,
                                      color: BrandColors.onPrimaryContainer,
                                    ),
                                    const SizedBox(width: 6),
                                    Text(
                                      'الملخص اليومي',
                                      style: alex(
                                        size: 12,
                                        weight: FontWeight.w700,
                                        color: BrandColors.onPrimaryContainer,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    FutureBuilder<_HomeData>(
                      future: _future,
                      builder: (context, snapshot) {
                        final data = snapshot.data;
                        if (data == null || data.prevSales <= 0) {
                          return const Align(
                            alignment: AlignmentDirectional.centerStart,
                            child: SizedBox.shrink(),
                          );
                        }
                        final delta =
                            ((data.sales - data.prevSales) / data.prevSales) *
                            100;
                        return Align(
                          alignment: AlignmentDirectional.centerStart,
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: BrandColors.primaryContainer,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(
                                  Icons.trending_up,
                                  size: 14,
                                  color: BrandColors.onPrimaryContainer,
                                ),
                                const SizedBox(width: 5),
                                Text(
                                  '${delta >= 0 ? '+' : ''}${delta.toStringAsFixed(1)}% عن السابق',
                                  style: plex(
                                    size: 11,
                                    weight: FontWeight.w700,
                                    color: BrandColors.onPrimaryContainer,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ],
                ),
              ),

              // ------------------------------------------------- body
              FutureBuilder<_HomeData>(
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
                  final data = snapshot.data;
                  if (data == null) return const SizedBox.shrink();
                  return _buildBody(data);
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _setPeriod(String p) {
    if (_period == p) return;
    setState(() => _period = p);
    _future = _load();
  }

  Widget _buildBody(_HomeData data) {
    final stats = data.stats;
    final total = stats.totalOrders;
    final deliveredRate = total == 0
        ? 0.0
        : (stats.statusCount('delivered') / total) * 100;
    final returnRate = total == 0
        ? 0.0
        : (stats.statusCount('returned') / total) * 100;
    final margin = stats.revenue > 0
        ? (stats.netProfit / stats.revenue) * 100
        : 0.0;
    final ordersDelta = total - data.prev.totalOrders;
    final salesDelta = data.prevSales > 0
        ? ((data.sales - data.prevSales) / data.prevSales) * 100
        : null;

    final tasks =
        <
          ({
            IconData icon,
            Color bg,
            Color fg,
            String label,
            VoidCallback onTap,
          })
        >[];
    if (data.pending.isNotEmpty) {
      tasks.add((
        icon: Icons.call,
        bg: const Color(0xFFFFE8D2),
        fg: BrandColors.warning,
        label: 'تأكيد ${data.pending.length} طلب جديد بالهاتف',
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => ConfirmationScreen(controller: widget.controller),
          ),
        ),
      ));
    }
    if (stats.statusCount('confirmed') > 0) {
      tasks.add((
        icon: Icons.local_shipping_outlined,
        bg: BrandColors.primaryContainer,
        fg: BrandColors.onPrimaryContainer,
        label: 'إرسال ${stats.statusCount('confirmed')} طرود جاهزة إلى ياليدين',
        onTap: () => widget.onOpenOrders?.call(),
      ));
    }
    if (data.lowStockCount > 0) {
      tasks.add((
        icon: Icons.inventory_2_outlined,
        bg: const Color(0xFFFFEEEE),
        fg: BrandColors.error,
        label: 'مراجعة ${data.lowStockCount} منتجات منخفضة المخزون',
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => StockScreen(controller: widget.controller),
          ),
        ),
      ));
    }

    final checklistDone =
        (data.carrierConnected ? 1 : 0) +
        (data.productsCount > 0 ? 1 : 0) +
        (data.testOrderDone ? 1 : 0);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // --------------------------------------------- KPI grid
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.55,
            children: [
              FadeSlideIn(
                index: 0,
                child: _KpiCard(
                  icon: Icons.shopping_bag_outlined,
                  title: 'إجمالي الطلبات',
                  value: '$total',
                  sub: ordersDelta >= 0
                      ? '+$ordersDelta مقارنة بالأمس'
                      : '$ordersDelta مقارنة بالأمس',
                ),
              ),
              FadeSlideIn(
                index: 1,
                child: _KpiCard(
                  icon: Icons.payments_outlined,
                  title: 'المبيعات',
                  value: formatDA(data.sales),
                  spark: [for (final p in data.series) p.sales],
                  sub: salesDelta == null
                      ? 'عن السابق'
                      : '${salesDelta >= 0 ? '+' : ''}${salesDelta.toStringAsFixed(1)}% عن السابق',
                ),
              ),
              FadeSlideIn(
                index: 2,
                child: _KpiCard(
                  icon: Icons.account_balance_wallet_outlined,
                  title: 'صافي الربح',
                  value: formatDA(stats.netProfit),
                  spark: [for (final p in data.series) p.profit],
                  sub: 'هامش ${margin.toStringAsFixed(1)}%',
                  valueColor: BrandColors.primary,
                ),
              ),
              FadeSlideIn(
                index: 3,
                child: _KpiCard(
                  icon: Icons.verified_outlined,
                  title: 'طلبات مؤكدة',
                  value: '${stats.confirmedCount}',
                  sub: '${stats.pendingCount} قيد الانتظار',
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // --------------------------------------------- rates strip
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: CardShell(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: Row(
              children: [
                Expanded(
                  child: _RateCol(
                    label: 'نسبة التأكيد',
                    value: stats.confirmRate,
                    color: BrandColors.primary,
                  ),
                ),
                Container(
                  width: 1,
                  height: 38,
                  color: BrandColors.outlineVariant,
                ),
                Expanded(
                  child: _RateCol(
                    label: 'نسبة التسليم',
                    value: deliveredRate,
                    color: BrandColors.accent,
                  ),
                ),
                Container(
                  width: 1,
                  height: 38,
                  color: BrandColors.outlineVariant,
                ),
                Expanded(
                  child: _RateCol(
                    label: 'نسبة المرتجع',
                    value: returnRate,
                    color: const Color(0xFFB25B09),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),

        // --------------------------------------------- sales chart
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: CardShell(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(
                      'مخطط المبيعات (آخر 7 أيام)',
                      style: alex(
                        size: 15,
                        weight: FontWeight.w700,
                        color: BrandColors.onSurface,
                      ),
                    ),
                    const Spacer(),
                    Text(
                      formatDA(
                        data.dailySales.fold<double>(0, (s, v) => s + v),
                      ),
                      style: mono(
                        size: 13,
                        weight: FontWeight.w700,
                        color: BrandColors.primary,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                _SalesChart(dailySales: data.dailySales),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),

        // --------------------------------------------- status funnel
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: CardShell(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'مسار حالات الطلبات',
                  style: alex(
                    size: 15,
                    weight: FontWeight.w700,
                    color: BrandColors.onSurface,
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: _FunnelChip(
                        value: '${stats.statusCount('new')}',
                        label: 'جديد',
                        background: BrandColors.surfaceLow,
                        foreground: BrandColors.onSurfaceVariant,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: _FunnelChip(
                        value: '${stats.statusCount('confirmed')}',
                        label: 'للتأكيد',
                        background: BrandColors.warningContainer,
                        foreground: BrandColors.onWarningContainer,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: _FunnelChip(
                        value: '${stats.statusCount('shipped')}',
                        label: 'مشحون',
                        background: BrandColors.accentContainer,
                        foreground: BrandColors.onAccentContainer,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: _FunnelChip(
                        value: '${stats.statusCount('delivered')}',
                        label: 'مسلم',
                        background: BrandColors.primaryContainer,
                        foreground: BrandColors.onPrimaryContainer,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),

        // --------------------------------------------- COD strip
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: BrandColors.primary,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              children: [
                Row(
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'تحصيل الدفع عند الاستلام (COD)',
                          style: plex(size: 12, color: const Color(0xE6FFFFFF)),
                        ),
                        Text(
                          formatDA(data.codTotal),
                          style: mono(
                            size: 20,
                            weight: FontWeight.w700,
                            color: BrandColors.onPrimary,
                          ),
                        ),
                      ],
                    ),
                    const Spacer(),
                    GestureDetector(
                      onTap: () => widget.onOpenTracking?.call(),
                      child: Text(
                        'التفاصيل',
                        style: alex(
                          size: 13,
                          weight: FontWeight.w700,
                          decoration: TextDecoration.underline,
                          color: BrandColors.onPrimary,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Divider(height: 1, color: const Color(0x33FFFFFF)),
                const SizedBox(height: 8),
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: Text(
                    'تم تحصيل ${formatDA(data.codCollected)} · قيد التحويل ${formatDA(data.codUncollected)}',
                    style: plex(size: 12, color: const Color(0xE6FFFFFF)),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 18),

        // --------------------------------------------- today's tasks
        if (tasks.isNotEmpty) ...[
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: SectionTitle(
              title: 'مهام اليوم',
              trailing: Text(
                '${tasks.length} مهام',
                style: plex(size: 12, color: BrandColors.onSurfaceVariant),
              ),
            ),
          ),
          const SizedBox(height: 8),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: CardShell(
              padding: EdgeInsets.zero,
              child: Column(
                children: [
                  for (var i = 0; i < tasks.length; i++) ...[
                    if (i > 0) const Divider(height: 1),
                    InkWell(
                      onTap: tasks[i].onTap,
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          children: [
                            Container(
                              width: 38,
                              height: 38,
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                color: tasks[i].bg,
                                borderRadius: BorderRadius.circular(11),
                              ),
                              child: Icon(
                                tasks[i].icon,
                                size: 19,
                                color: tasks[i].fg,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                tasks[i].label,
                                style: plex(
                                  size: 14,
                                  weight: FontWeight.w600,
                                  color: BrandColors.onSurface,
                                ),
                              ),
                            ),
                            const Icon(
                              Icons.chevron_left,
                              size: 20,
                              color: BrandColors.onSurfaceVariant,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
          const SizedBox(height: 18),
        ],

        // --------------------------------------------- pending confirmation
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: SectionTitle(
            title: 'طلبات بانتظار التأكيد',
            trailing: GestureDetector(
              onTap: widget.onOpenOrders,
              child: Text(
                'عرض الكل',
                style: alex(
                  size: 13,
                  weight: FontWeight.w700,
                  color: BrandColors.primary,
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 8),
        if (data.pending.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 16),
            child: CardShell(
              child: EmptyState(
                icon: Icons.check_circle_outline,
                title: 'لا طلبات بانتظار التأكيد',
                subtitle: 'كل الطلبات الجديدة تمت معالجتها',
              ),
            ),
          )
        else
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Column(
              children: [
                for (var i = 0; i < data.pending.length; i++) ...[
                  FadeSlideIn(
                    index: i,
                    child: _PendingTile(
                      order: data.pending[i],
                      score: data.scores[phoneDigits(data.pending[i].phone)],
                      onCall: () => _call(data.pending[i].phone ?? ''),
                      onWhatsApp: () => _whatsapp(data.pending[i]),
                      onConfirm: () => _confirm(data.pending[i]),
                      onMore: () => _pendingMore(data.pending[i]),
                    ),
                  ),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
        const SizedBox(height: 8),

        // --------------------------------------------- top products
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: SectionTitle(title: 'أكثر المنتجات مبيعاً'),
        ),
        const SizedBox(height: 8),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: CardShell(
            padding: const EdgeInsets.all(14),
            child: data.topProducts.isEmpty
                ? Text(
                    'لا مبيعات بعد',
                    style: plex(size: 13, color: BrandColors.onSurfaceVariant),
                  )
                : Column(
                    children: [
                      for (var i = 0; i < data.topProducts.length; i++) ...[
                        if (i > 0) ...[
                          const SizedBox(height: 10),
                          const Divider(height: 1),
                          const SizedBox(height: 10),
                        ],
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                data.topProducts[i].name,
                                style: alex(
                                  size: 14,
                                  weight: FontWeight.w700,
                                  color: BrandColors.onSurface,
                                ),
                              ),
                            ),
                            Text(
                              '${data.topProducts[i].count} طلب · ${formatDA(data.topProducts[i].revenue)}',
                              style: mono(
                                size: 12,
                                color: BrandColors.onSurfaceVariant,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
          ),
        ),
        const SizedBox(height: 16),

        // --------------------------------------------- recent activity
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: SectionTitle(title: 'آخر النشاطات'),
        ),
        const SizedBox(height: 8),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: CardShell(
            padding: const EdgeInsets.all(14),
            child: data.recentEvents.isEmpty
                ? Text(
                    'لا نشاطات حديثة',
                    style: plex(size: 13, color: BrandColors.onSurfaceVariant),
                  )
                : Column(
                    children: [
                      for (var i = 0; i < data.recentEvents.length; i++) ...[
                        if (i > 0) ...[
                          const SizedBox(height: 10),
                          const Divider(height: 1),
                          const SizedBox(height: 10),
                        ],
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                _eventText(
                                  data.recentEvents[i],
                                  data.orderNumbers,
                                ),
                                style: plex(
                                  size: 13,
                                  color: BrandColors.onSurface,
                                ),
                              ),
                            ),
                            Text(
                              timeAgoAr(data.recentEvents[i].createdAt),
                              style: plex(
                                size: 11,
                                color: BrandColors.onSurfaceVariant,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
          ),
        ),
        const SizedBox(height: 16),

        // --------------------------------------------- onboarding checklist
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: const Color(0xFFDEF3E4),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: BrandColors.primary.withValues(alpha: 0.25),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(
                      'قائمة البداية للتاجر الجديد',
                      style: alex(
                        size: 14,
                        weight: FontWeight.w700,
                        color: BrandColors.onPrimaryContainer,
                      ),
                    ),
                    const Spacer(),
                    Text(
                      '$checklistDone / 3',
                      style: mono(
                        size: 13,
                        weight: FontWeight.w700,
                        color: BrandColors.primary,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                _checkRow(
                  done: data.carrierConnected,
                  label: 'ربط شركة التوصيل (Yalidine)',
                ),
                _checkRow(
                  done: data.productsCount > 0,
                  label: 'إضافة أول منتج في المخزون',
                ),
                InkWell(
                  onTap: () async {
                    try {
                      final prefs = await SharedPreferences.getInstance();
                      await prefs.setBool(
                        'onboarding_test_order',
                        !data.testOrderDone,
                      );
                    } catch (_) {}
                    if (mounted) _reload();
                  },
                  borderRadius: BorderRadius.circular(8),
                  child: _checkRow(
                    done: data.testOrderDone,
                    label: 'إنشاء وإرسال أول طلب تجريبي',
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  String _eventText(OrderEvent e, Map<String, String> numbers) {
    final num = numbers[e.orderId] ?? '';
    final note = (e.note ?? '').trim();
    return switch (e.type) {
      'created' => 'تم استيراد الطلب $num',
      'confirmation' =>
        e.note == 'answered' ? 'تأكيد طلب $num' : 'محاولة تأكيد $num',
      'status_change' => switch (e.toStatus) {
        'shipped' => 'تم شحن الطلب $num',
        'delivered' => 'تم تسليم الطلب $num',
        'returned' => 'تم إرجاع الطلب $num',
        'confirmed' => 'تأكيد طلب $num',
        _ => note.isNotEmpty ? note : 'تحديث الطلب $num',
      },
      'return' => note.isNotEmpty ? note : 'تسجيل مرتجع $num',
      _ => note.isNotEmpty ? note : 'نشاط جديد $num',
    };
  }

  Widget _checkRow({required bool done, required String label}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        children: [
          Icon(
            done ? Icons.check_circle : Icons.radio_button_unchecked,
            size: 20,
            color: done ? BrandColors.primary : BrandColors.onSurfaceVariant,
          ),
          const SizedBox(width: 10),
          Text(
            label,
            style: plex(
              size: 13.5,
              weight: done ? FontWeight.w600 : FontWeight.w400,
              color: done
                  ? BrandColors.onPrimaryContainer
                  : BrandColors.onSurface,
            ),
          ),
        ],
      ),
    );
  }
}

class _KpiCard extends StatelessWidget {
  final IconData icon;
  final String title;
  final String value;
  final String sub;
  final Color? valueColor;
  final List<double>? spark;
  const _KpiCard({
    required this.icon,
    required this.title,
    required this.value,
    required this.sub,
    this.valueColor,
    this.spark,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: BrandColors.surfaceLowest,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: BrandColors.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Container(
                width: 32,
                height: 32,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: BrandColors.primaryContainer,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(
                  icon,
                  size: 17,
                  color: BrandColors.onPrimaryContainer,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: plex(size: 12, color: BrandColors.onSurfaceVariant),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: mono(
              size: 21,
              weight: FontWeight.w800,
              color: valueColor ?? BrandColors.onSurface,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            sub,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: plex(size: 11, color: BrandColors.primary),
          ),
          if (spark != null && spark!.isNotEmpty) ...[
            const SizedBox(height: 6),
            _SparkBars(values: spark!),
          ],
        ],
      ),
    );
  }
}

class _SparkBars extends StatelessWidget {
  final List<double> values;
  const _SparkBars({required this.values});

  @override
  Widget build(BuildContext context) {
    final maxV = values.fold<double>(0, (m, v) => v > m ? v : m);
    return SizedBox(
      height: 22,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          for (var i = 0; i < values.length; i++)
            Expanded(
              child: Container(
                height: maxV <= 0 ? 4.0 : 3 + 19 * (values[i] / maxV),
                margin: const EdgeInsets.symmetric(horizontal: 2),
                decoration: BoxDecoration(
                  color: i == values.length - 1
                      ? BrandColors.primary
                      : BrandColors.accent.withValues(alpha: 0.45),
                  borderRadius: BorderRadius.circular(3),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _RateCol extends StatelessWidget {
  final String label;
  final double value;
  final Color color;
  const _RateCol({
    required this.label,
    required this.value,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 8),
      child: Column(
        children: [
          Text(
            label,
            style: plex(size: 11, color: BrandColors.onSurfaceVariant),
          ),
          const SizedBox(height: 4),
          Text(
            '${value.toStringAsFixed(1)}%',
            style: alex(size: 16, weight: FontWeight.w800, color: color),
          ),
          const SizedBox(height: 6),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              value: (value / 100).clamp(0.0, 1.0),
              minHeight: 5,
              backgroundColor: BrandColors.surfaceLow,
              valueColor: AlwaysStoppedAnimation(color),
            ),
          ),
        ],
      ),
    );
  }
}

class _SalesChart extends StatelessWidget {
  final List<double> dailySales;
  const _SalesChart({required this.dailySales});

  static const _weekdays = ['إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت', 'أحد'];

  @override
  Widget build(BuildContext context) {
    final maxV = dailySales.fold<double>(0, (m, v) => v > m ? v : m);
    final today = DateTime.now();
    return SizedBox(
      height: 130,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          for (var i = 0; i < dailySales.length; i++) ...[
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  TweenAnimationBuilder<double>(
                    tween: Tween(begin: 0, end: dailySales[i]),
                    duration: Duration(milliseconds: 500 + i * 70),
                    curve: Curves.easeOutCubic,
                    builder: (context, v, _) {
                      final h = maxV <= 0 ? 6.0 : 6 + 84 * (v / maxV);
                      final isToday = i == dailySales.length - 1;
                      return Container(
                        height: h,
                        margin: const EdgeInsets.symmetric(horizontal: 5),
                        decoration: BoxDecoration(
                          color: isToday
                              ? BrandColors.primary
                              : BrandColors.accent.withValues(alpha: 0.55),
                          borderRadius: BorderRadius.circular(8),
                        ),
                      );
                    },
                  ),
                  const SizedBox(height: 8),
                  Text(
                    i == dailySales.length - 1
                        ? 'اليوم'
                        : _weekdays[today
                                  .subtract(
                                    Duration(days: dailySales.length - 1 - i),
                                  )
                                  .weekday -
                              1],
                    style: plex(
                      size: 11,
                      weight: i == dailySales.length - 1
                          ? FontWeight.w700
                          : FontWeight.w400,
                      color: i == dailySales.length - 1
                          ? BrandColors.primary
                          : BrandColors.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _FunnelChip extends StatelessWidget {
  final String value;
  final String label;
  final Color background;
  final Color foreground;
  const _FunnelChip({
    required this.value,
    required this.label,
    required this.background,
    required this.foreground,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 12),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        children: [
          Text(
            value,
            style: mono(size: 18, weight: FontWeight.w800, color: foreground),
          ),
          const SizedBox(height: 3),
          Text(
            label,
            style: plex(size: 11, weight: FontWeight.w600, color: foreground),
          ),
        ],
      ),
    );
  }
}

class _PeriodBtn extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;
  const _PeriodBtn({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: selected ? BrandColors.surfaceLowest : Colors.transparent,
          borderRadius: BorderRadius.circular(8),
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
          style: alex(
            size: 12,
            weight: FontWeight.w700,
            color: selected
                ? BrandColors.primary
                : BrandColors.onSurfaceVariant,
          ),
        ),
      ),
    );
  }
}

class _PendingTile extends StatelessWidget {
  final Order order;
  final double? score;
  final VoidCallback onCall;
  final VoidCallback onWhatsApp;
  final VoidCallback onConfirm;
  final VoidCallback onMore;

  const _PendingTile({
    required this.order,
    required this.score,
    required this.onCall,
    required this.onWhatsApp,
    required this.onConfirm,
    required this.onMore,
  });

  @override
  Widget build(BuildContext context) {
    final name = (order.customerName ?? '').isEmpty
        ? 'بدون اسم'
        : order.customerName!;
    final product = order.items.isEmpty ? '' : order.items.first.name;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: BrandColors.surfaceLowest,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0x4D2C6E49)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            orderNumber(order.number),
                            overflow: TextOverflow.ellipsis,
                            style: mono(
                              size: 14,
                              weight: FontWeight.w700,
                              color: BrandColors.primary,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Flexible(
                          child: Text(
                            name,
                            overflow: TextOverflow.ellipsis,
                            style: alex(
                              size: 14,
                              weight: FontWeight.w700,
                              color: BrandColors.onSurface,
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        ScoreBadge(percent: score),
                      ],
                    ),
                    const SizedBox(height: 3),
                    Text(
                      [
                        wilayaShort(order.wilaya),
                        if (product.isNotEmpty) product,
                      ].join(' · '),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: plex(
                        size: 12,
                        color: BrandColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Text(
                formatDA(order.total),
                style: mono(
                  size: 15,
                  weight: FontWeight.w700,
                  color: BrandColors.onSurface,
                ),
              ),
              const SizedBox(width: 6),
              InkWell(
                onTap: onMore,
                borderRadius: BorderRadius.circular(999),
                child: const Icon(
                  Icons.more_horiz,
                  size: 20,
                  color: BrandColors.onSurfaceVariant,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: FilledButton.icon(
                  onPressed: onCall,
                  icon: const Icon(Icons.call, size: 16),
                  label: const Text('اتصال'),
                  style: FilledButton.styleFrom(
                    backgroundColor: BrandColors.surfaceLow,
                    foregroundColor: BrandColors.onSurface,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                    textStyle: alex(size: 13, weight: FontWeight.w700),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: FilledButton.icon(
                  onPressed: onWhatsApp,
                  icon: const Icon(Icons.chat, size: 16),
                  label: const Text('واتساب'),
                  style: FilledButton.styleFrom(
                    backgroundColor: BrandColors.primaryContainer,
                    foregroundColor: BrandColors.onPrimaryContainer,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                    textStyle: alex(size: 13, weight: FontWeight.w700),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: FilledButton.icon(
                  onPressed: onConfirm,
                  icon: const Icon(Icons.send, size: 16),
                  label: const Text('تأكيد وإرسال'),
                  style: FilledButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                    textStyle: alex(size: 13, weight: FontWeight.w700),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

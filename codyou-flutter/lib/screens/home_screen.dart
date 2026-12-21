import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';

class HomeScreen extends StatefulWidget {
  final ShellController controller;
  final VoidCallback? onOpenOrders;
  final VoidCallback? onOpenMore;

  const HomeScreen({
    super.key,
    required this.controller,
    this.onOpenOrders,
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
  final double uncollected;
  final int collectionCarriers;
  final List<Order> pending;
  final Map<String, double> scores;
  final Map<String, int> todayShipments;

  const _HomeData({
    required this.stats,
    required this.prev,
    required this.sales,
    required this.prevSales,
    required this.uncollected,
    required this.collectionCarriers,
    required this.pending,
    required this.scores,
    required this.todayShipments,
  });
}

class _HomeScreenState extends State<HomeScreen> {
  String _period = 'today';
  Future<_HomeData>? _future;

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  ({String from, String to, String prevFrom, String prevTo}) _range(String period) {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    String fmt(DateTime d) =>
        '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

    if (period == 'today') {
      final y = today.subtract(const Duration(days: 1));
      return (from: fmt(today), to: fmt(today), prevFrom: fmt(y), prevTo: fmt(y));
    }
    if (period == 'week') {
      final start = today.subtract(const Duration(days: 6));
      final prevEnd = start.subtract(const Duration(days: 1));
      final prevStart = prevEnd.subtract(const Duration(days: 6));
      return (from: fmt(start), to: fmt(today), prevFrom: fmt(prevStart), prevTo: fmt(prevEnd));
    }
    final monthStart = DateTime(now.year, now.month, 1);
    final prevEnd = monthStart.subtract(const Duration(days: 1));
    final prevStart = DateTime(prevEnd.year, prevEnd.month, 1);
    return (from: fmt(monthStart), to: fmt(today), prevFrom: fmt(prevStart), prevTo: fmt(prevEnd));
  }

  Future<_HomeData> _load() async {
    final storeId = widget.controller.store!.id;
    final r = _range(_period);
    final results = await Future.wait([
      Api.stats(storeId, from: r.from, to: r.to),
      Api.stats(storeId, from: r.prevFrom, to: r.prevTo),
      Api.confirmedSales(storeId, from: r.from, to: r.to),
      Api.confirmedSales(storeId, from: r.prevFrom, to: r.prevTo),
      Api.uncollectedCod(storeId),
      Api.fetchPendingOrders(storeId, limit: 12),
      Api.todayShipmentsByCarrier(storeId),
    ]);

    final stats = results[0] as DashboardStats;
    final prev = results[1] as DashboardStats;
    final pending = results[5] as List<Order>;
    final scores = await Api.customerScores(
      storeId,
      pending.map((o) => o.phone ?? '').toList(),
    );
    final collection = results[4] as (double, int);

    return _HomeData(
      stats: stats,
      prev: prev,
      sales: results[2] as double,
      prevSales: results[3] as double,
      uncollected: collection.$1,
      collectionCarriers: collection.$2,
      pending: pending,
      scores: scores,
      todayShipments: results[6] as Map<String, int>,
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
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: BrandColors.surfaceLow,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 22,
                            height: 22,
                            decoration: const BoxDecoration(
                              color: BrandColors.surfaceLowest,
                              shape: BoxShape.circle,
                              border: Border.fromBorderSide(BorderSide(color: BrandColors.outlineVariant)),
                            ),
                            child: Icon(Icons.storefront, size: 13, color: BrandColors.primary),
                          ),
                          const SizedBox(width: 8),
                          Text(store.name,
                              style: alex(size: 13, weight: FontWeight.w700, color: BrandColors.onSurface)),
                          const SizedBox(width: 8),
                          Text('${stats?.totalOrders ?? 0}',
                              style: mono(size: 12, weight: FontWeight.w700, color: BrandColors.primary)),
                          const SizedBox(width: 2),
                          const Icon(Icons.keyboard_arrow_down,
                              size: 16, color: BrandColors.onSurfaceVariant),
                        ],
                      ),
                    ),
                    const Spacer(),
                    _RoundIcon(
                      icon: Icons.search,
                      onTap: widget.onOpenOrders,
                    ),
                    const SizedBox(width: 8),
                    _RoundIcon(
                      icon: Icons.notifications_none,
                      badge: true,
                      onTap: () => ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('لا توجد إشعارات جديدة')),
                      ),
                    ),
                  ],
                ),
              ),

              // ---------------------------------------- title + period
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 12),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('الرئيسية',
                        style: alex(size: 24, weight: FontWeight.w700, color: BrandColors.onSurface)),
                    Container(
                      padding: const EdgeInsets.all(3),
                      decoration: BoxDecoration(
                        color: BrandColors.surfaceLow,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: BrandColors.outlineVariant),
                      ),
                      child: Row(
                        children: [
                          _PeriodBtn(
                            label: 'اليوم',
                            selected: _period == 'today',
                            onTap: () => _setPeriod('today'),
                          ),
                          _PeriodBtn(
                            label: 'الأسبوع',
                            selected: _period == 'week',
                            onTap: () => _setPeriod('week'),
                          ),
                          _PeriodBtn(
                            label: 'الشهر',
                            selected: _period == 'month',
                            onTap: () => _setPeriod('month'),
                          ),
                        ],
                      ),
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
                    return ErrorState(error: snapshot.error ?? '', onRetry: _reload);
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
    final delta = data.prevSales > 0
        ? ((data.sales - data.prevSales) / data.prevSales) * 100
        : null;
    final rateDelta = stats.confirmRate - data.prev.confirmRate;
    final carriers = data.todayShipments.entries.toList()
      ..sort((a, b) => b.value.compareTo(a.value));
    final totalParcels = data.todayShipments.values.fold<int>(0, (s, v) => s + v);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // --------------------------------------------- hero card
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: BrandColors.primary,
              borderRadius: BorderRadius.circular(16),
              boxShadow: const [
                BoxShadow(color: Color(0x33000000), blurRadius: 12, offset: Offset(0, 6)),
              ],
            ),
            child: Column(
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('مبيعات COD المؤكدة',
                        style: plex(size: 13, color: const Color(0xE6FFFFFF))),
                    if (delta != null)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
                        decoration: BoxDecoration(
                          color: BrandColors.accent,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          '${delta >= 0 ? '+' : ''}${delta.toStringAsFixed(0)}%',
                          style: plex(size: 12, weight: FontWeight.w700, color: BrandColors.onAccent),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 8),
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: Text(
                    formatDA(data.sales),
                    style: mono(size: 30, weight: FontWeight.w700, color: BrandColors.onPrimary),
                  ),
                ),
                const SizedBox(height: 12),
                Container(height: 1, color: const Color(0x33FFFFFF)),
                const SizedBox(height: 10),
                Row(
                  children: [
                    _HeroStat(
                      value: '${stats.statusCount('confirmed')}',
                      label: 'مؤكد للشحن',
                    ),
                    _HeroStat(
                      value: '${stats.statusCount('new')}',
                      label: 'قيد التأكيد',
                    ),
                    _HeroStat(
                      value: '${stats.statusCount('shipped') + stats.statusCount('delivered')}',
                      label: 'في التوصيل',
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),

        // ------------------------------------- rate + collection
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(
            children: [
              Expanded(
                child: CardShell(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('نسبة التأكيد',
                              style: plex(size: 12, color: BrandColors.onSurfaceVariant)),
                          const Icon(Icons.verified, size: 18, color: BrandColors.primary),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text('${stats.confirmRate.toStringAsFixed(1)}%',
                          style: alex(size: 26, weight: FontWeight.w800, color: BrandColors.onSurface)),
                      const SizedBox(height: 4),
                      Text(
                        rateDelta >= 0
                            ? 'أعلى من المعتاد بـ ${rateDelta.toStringAsFixed(0)}%'
                            : 'أقل من المعتاد بـ ${rateDelta.abs().toStringAsFixed(0)}%',
                        style: plex(size: 12, color: BrandColors.primary),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: CardShell(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('قيد التحصيل',
                              style: plex(size: 12, color: BrandColors.onSurfaceVariant)),
                          const Icon(Icons.account_balance_wallet_outlined,
                              size: 18, color: BrandColors.primary),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(formatDACompact(data.uncollected),
                          style: alex(size: 20, weight: FontWeight.w800, color: BrandColors.onSurface)),
                      const SizedBox(height: 4),
                      Text('لدى ${data.collectionCarriers} شركات شحن',
                          style: plex(size: 12, color: BrandColors.onSurfaceVariant)),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // -------------------------------------- needs confirmation
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: SectionTitle(
            title: 'تحتاج تأكيدًا فوريًا (${data.pending.length})',
            trailing: GestureDetector(
              onTap: widget.onOpenOrders,
              child: Text('عرض الكل',
                  style: alex(size: 13, weight: FontWeight.w700, color: BrandColors.primary)),
            ),
          ),
        ),
        const SizedBox(height: 8),
        if (data.pending.isEmpty)
          const CardShell(
            child: EmptyState(
              icon: Icons.check_circle_outline,
              title: 'لا طلبات بانتظار التأكيد',
              subtitle: 'كل الطلبات الجديدة تمت معالجتها',
            ),
          )
        else
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Container(
              decoration: BoxDecoration(
                color: BrandColors.surfaceLowest,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: BrandColors.outlineVariant),
              ),
              child: Column(
                children: [
                  for (var i = 0; i < data.pending.length; i++) ...[
                    if (i > 0) const Divider(height: 1),
                    _PendingTile(
                      order: data.pending[i],
                      score: data.scores[phoneDigits(data.pending[i].phone)],
                      onCall: () => _call(data.pending[i].phone ?? ''),
                      onConfirm: () => _confirm(data.pending[i]),
                    ),
                  ],
                ],
              ),
            ),
          ),
        const SizedBox(height: 16),

        // ------------------------------------ shipments by carrier
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: CardShell(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('شحنات اليوم حسب الناقل',
                        style: alex(size: 16, weight: FontWeight.w700, color: BrandColors.onSurface)),
                    Text('$totalParcels طرد',
                        style: mono(size: 12, weight: FontWeight.w700, color: BrandColors.primary)),
                  ],
                ),
                const SizedBox(height: 12),
                if (carriers.isEmpty)
                  Text('لا شحنات اليوم بعد',
                      style: plex(size: 13, color: BrandColors.onSurfaceVariant))
                else
                  Row(
                    children: [
                      for (final c in carriers.take(3)) ...[
                        Expanded(
                          child: Container(
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(
                              color: BrandColors.surface,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: BrandColors.outlineVariant),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(c.key,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: alex(size: 13, weight: FontWeight.w700, color: BrandColors.onSurface)),
                                const SizedBox(height: 4),
                                Text('${c.value}',
                                    style: mono(size: 16, weight: FontWeight.w700, color: BrandColors.primary)),
                              ],
                            ),
                          ),
                        ),
                        if (c != carriers.last) const SizedBox(width: 8),
                      ],
                    ],
                  ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _RoundIcon extends StatelessWidget {
  final IconData icon;
  final bool badge;
  final VoidCallback? onTap;
  const _RoundIcon({required this.icon, this.badge = false, this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        width: 38,
        height: 38,
        alignment: Alignment.center,
        decoration: const BoxDecoration(
          color: BrandColors.surfaceLow,
          shape: BoxShape.circle,
        ),
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            Icon(icon, size: 20, color: BrandColors.onSurface),
            if (badge)
              Positioned(
                top: -3,
                left: -3,
                child: Container(
                  width: 9,
                  height: 9,
                  decoration: const BoxDecoration(
                    color: BrandColors.error,
                    shape: BoxShape.circle,
                    border: Border.fromBorderSide(BorderSide(color: BrandColors.surfaceLow, width: 1.5)),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _PeriodBtn extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;
  const _PeriodBtn({required this.label, required this.selected, required this.onTap});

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
              ? const [BoxShadow(color: Color(0x1A000000), blurRadius: 4, offset: Offset(0, 1))]
              : null,
        ),
        child: Text(
          label,
          style: alex(
            size: 12,
            weight: FontWeight.w700,
            color: selected ? BrandColors.primary : BrandColors.onSurfaceVariant,
          ),
        ),
      ),
    );
  }
}

class _HeroStat extends StatelessWidget {
  final String value;
  final String label;
  const _HeroStat({required this.value, required this.label});

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        children: [
          Text(value,
              style: mono(size: 16, weight: FontWeight.w700, color: BrandColors.onPrimary)),
          const SizedBox(height: 2),
          Text(label,
              style: plex(size: 11, color: const Color(0xD9FFFFFF))),
        ],
      ),
    );
  }
}

class _PendingTile extends StatelessWidget {
  final Order order;
  final double? score;
  final VoidCallback onCall;
  final VoidCallback onConfirm;

  const _PendingTile({
    required this.order,
    required this.score,
    required this.onCall,
    required this.onConfirm,
  });

  @override
  Widget build(BuildContext context) {
    final name = (order.customerName ?? '').isEmpty ? 'بدون اسم' : order.customerName!;
    return Padding(
      padding: const EdgeInsets.all(14),
      child: Column(
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Avatar(letter: name, size: 40),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(name,
                              overflow: TextOverflow.ellipsis,
                              style: alex(size: 14, weight: FontWeight.w700, color: BrandColors.onSurface)),
                        ),
                        const SizedBox(width: 6),
                        ScoreBadge(percent: score),
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(order.subtitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: plex(size: 12, color: BrandColors.onSurfaceVariant)),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(formatDA(order.total),
                      style: mono(size: 14, weight: FontWeight.w700, color: BrandColors.primary)),
                  const SizedBox(height: 2),
                  Text(orderNumber(order.number),
                      style: mono(size: 11, color: BrandColors.onSurfaceVariant)),
                ],
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: onCall,
                  icon: const Icon(Icons.call, size: 16),
                  label: const Text('اتصال سريع'),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    foregroundColor: BrandColors.onSurface,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: FilledButton.icon(
                  onPressed: onConfirm,
                  icon: const Icon(Icons.check_circle, size: 16),
                  label: const Text('تأكيد وإرسال'),
                  style: FilledButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    backgroundColor: BrandColors.primary,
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

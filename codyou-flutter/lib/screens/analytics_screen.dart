import 'package:material_ui/material_ui.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';

/// "التحليلات" (web `/analytics` + wilaya heatmap parity): period KPIs with
/// previous-period comparison, profit breakdown, daily sales chart, top
/// wilayas ranked bars, top products and returns insight.
class AnalyticsScreen extends StatefulWidget {
  final ShellController controller;
  const AnalyticsScreen({super.key, required this.controller});

  @override
  State<AnalyticsScreen> createState() => _AnalyticsScreenState();
}

class _AnalyticsData {
  final DashboardStats stats;
  final DashboardStats prev;
  final List<DailyPoint> series;
  final List<Order> orders;
  const _AnalyticsData({
    required this.stats,
    required this.prev,
    required this.series,
    required this.orders,
  });
}

String _fmtDay(DateTime d) =>
    '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

class _AnalyticsScreenState extends State<AnalyticsScreen> {
  String _period = 'month'; // today | week | month
  Future<_AnalyticsData>? _future;

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  ({String from, String to, String prevFrom, String prevTo}) _range() {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    if (_period == 'today') {
      final y = today.subtract(const Duration(days: 1));
      return (
        from: _fmtDay(today),
        to: _fmtDay(today),
        prevFrom: _fmtDay(y),
        prevTo: _fmtDay(y),
      );
    }
    if (_period == 'week') {
      final start = today.subtract(const Duration(days: 6));
      final prevEnd = start.subtract(const Duration(days: 1));
      return (
        from: _fmtDay(start),
        to: _fmtDay(today),
        prevFrom: _fmtDay(prevEnd.subtract(const Duration(days: 6))),
        prevTo: _fmtDay(prevEnd),
      );
    }
    final monthStart = DateTime(now.year, now.month, 1);
    final prevEnd = monthStart.subtract(const Duration(days: 1));
    return (
      from: _fmtDay(monthStart),
      to: _fmtDay(today),
      prevFrom: _fmtDay(DateTime(prevEnd.year, prevEnd.month, 1)),
      prevTo: _fmtDay(prevEnd),
    );
  }

  Future<_AnalyticsData> _load() async {
    final storeId = widget.controller.store!.id;
    final r = _range();
    final results = await Future.wait([
      Api.stats(storeId, from: r.from, to: r.to),
      Api.stats(storeId, from: r.prevFrom, to: r.prevTo),
      Api.fetchDailySeries(
        storeId,
        from: r.from,
        to: r.to,
      ).catchError((_) => const <DailyPoint>[]),
      Api.fetchOrders(storeId, limit: 500),
    ]);
    final orders = results[3] as List<Order>;
    final from = DateTime.parse(r.from);
    final to = DateTime.parse(r.to).add(const Duration(days: 1));
    final inRange = orders.where((o) {
      final d = DateTime.tryParse(o.createdAt);
      return d != null && !d.isBefore(from) && d.isBefore(to);
    }).toList();
    return _AnalyticsData(
      stats: results[0] as DashboardStats,
      prev: results[1] as DashboardStats,
      series: results[2] as List<DailyPoint>,
      orders: inRange,
    );
  }

  void _reload() => setState(() => _future = _load());

  String _deltaText(double current, double prev) {
    if (prev == 0) return '—';
    final d = (current - prev) / prev * 100;
    return '${d >= 0 ? '+' : ''}${d.toStringAsFixed(1)}%';
  }

  @override
  Widget build(BuildContext context) {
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
                    'التحليلات',
                    style: alex(
                      size: 20,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const Spacer(),
                  Container(
                    padding: const EdgeInsets.all(3),
                    decoration: BoxDecoration(
                      color: BrandColors.surfaceLow,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: BrandColors.outlineVariant),
                    ),
                    child: Row(
                      children: [
                        _periodBtn('اليوم', 'today'),
                        _periodBtn('7 أيام', 'week'),
                        _periodBtn('30 يوم', 'month'),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: FutureBuilder<_AnalyticsData>(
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
                  return RefreshIndicator(
                    color: BrandColors.primary,
                    onRefresh: () async => _reload(),
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
                      children: _sections(data),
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

  Widget _periodBtn(String label, String key) {
    final selected = _period == key;
    return InkWell(
      onTap: () {
        if (_period == key) return;
        setState(() {
          _period = key;
          _future = _load();
        });
      },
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

  List<Widget> _sections(_AnalyticsData data) {
    final s = data.stats;
    final p = data.prev;
    final total = s.totalOrders;
    final deliveredRate = total == 0
        ? 0.0
        : (s.statusCount('delivered') / total) * 100;
    final returnRate = total == 0
        ? 0.0
        : (s.statusCount('returned') / total) * 100;
    final avgOrder = total == 0 ? 0.0 : s.revenue / total;

    // Top wilayas from range orders.
    final wilayaAgg = <String, ({int count, double revenue})>{};
    final productAgg = <String, ({int count, double revenue})>{};
    for (final o in data.orders) {
      final code = RegExp(r'\d+').firstMatch((o.wilaya ?? '').trim())?.group(0);
      final wkey = code?.padLeft(2, '0') ?? (o.wilaya ?? '');
      if (wkey.isNotEmpty) {
        final cur = wilayaAgg[wkey] ?? (count: 0, revenue: 0.0);
        wilayaAgg[wkey] = (
          count: cur.count + 1,
          revenue: cur.revenue + o.total,
        );
      }
      for (final item in o.items) {
        final cur = productAgg[item.name] ?? (count: 0, revenue: 0.0);
        productAgg[item.name] = (
          count: cur.count + item.quantity,
          revenue: cur.revenue + item.price * item.quantity,
        );
      }
    }
    final wilayas = wilayaAgg.entries.toList()
      ..sort((a, b) => b.value.revenue.compareTo(a.value.revenue));
    final maxWilayaRevenue = wilayas.isEmpty
        ? 1.0
        : wilayas.first.value.revenue;
    final products = productAgg.entries.toList()
      ..sort((a, b) => b.value.count.compareTo(a.value.count));

    return [
      GridView.count(
        crossAxisCount: 2,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        mainAxisSpacing: 10,
        crossAxisSpacing: 10,
        childAspectRatio: 1.7,
        children: [
          _kpi(
            'صافي الإيرادات',
            formatDA(s.revenue),
            _deltaText(s.revenue, p.revenue),
          ),
          _kpi(
            'صافي الربح',
            formatDA(s.netProfit),
            _deltaText(s.netProfit, p.netProfit),
          ),
          _kpi(
            'متوسط الطلب',
            formatDA(avgOrder),
            _deltaText(
              avgOrder,
              total == 0
                  ? 0
                  : p.revenue / (p.totalOrders == 0 ? 1 : p.totalOrders),
            ),
          ),
          _kpi(
            'نسبة التسليم',
            '${deliveredRate.toStringAsFixed(1)}%',
            _deltaText(
              deliveredRate,
              p.totalOrders == 0
                  ? 0
                  : (p.statusCount('delivered') / p.totalOrders) * 100,
            ),
          ),
        ],
      ),
      const SizedBox(height: 14),
      CardShell(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'تفاصيل الربح',
              style: alex(
                size: 15,
                weight: FontWeight.w700,
                color: BrandColors.onSurface,
              ),
            ),
            const SizedBox(height: 14),
            _breakRow(
              'الإيرادات',
              s.revenue,
              s.revenue,
              BrandColors.primary,
              bold: true,
            ),
            _breakRow(
              'تكلفة المنتجات',
              -s.productCosts,
              s.revenue,
              BrandColors.error,
            ),
            _breakRow(
              'رسوم التوصيل',
              -s.deliveryCosts,
              s.revenue,
              BrandColors.warning,
            ),
            _breakRow(
              'الإعلانات',
              -s.adSpend,
              s.revenue,
              const Color(0xFF7C4DBE),
            ),
            _breakRow(
              'المصاريف',
              -s.expenses,
              s.revenue,
              const Color(0xFF00838F),
            ),
            const Divider(height: 20),
            _breakRow(
              'صافي الربح',
              s.netProfit,
              s.revenue,
              BrandColors.primary,
              bold: true,
            ),
            const SizedBox(height: 6),
            Text(
              'المرتجعات: ${s.statusCount('returned')} طلب · نسبة المرتجع ${returnRate.toStringAsFixed(1)}%',
              style: plex(size: 12.5, color: BrandColors.onSurfaceVariant),
            ),
          ],
        ),
      ),
      const SizedBox(height: 14),
      if (data.series.isNotEmpty)
        CardShell(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'المبيعات اليومية',
                style: alex(
                  size: 15,
                  weight: FontWeight.w700,
                  color: BrandColors.onSurface,
                ),
              ),
              const SizedBox(height: 14),
              _DailyChart(series: data.series),
            ],
          ),
        ),
      const SizedBox(height: 14),
      CardShell(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Text(
                  'أفضل الولايات',
                  style: alex(
                    size: 15,
                    weight: FontWeight.w700,
                    color: BrandColors.onSurface,
                  ),
                ),
                const Spacer(),
                Text(
                  'حسب المبيعات',
                  style: plex(size: 11, color: BrandColors.onSurfaceVariant),
                ),
              ],
            ),
            const SizedBox(height: 14),
            if (wilayas.isEmpty)
              Text(
                'لا بيانات في هذه الفترة',
                style: plex(size: 13, color: BrandColors.onSurfaceVariant),
              )
            else
              for (final e in wilayas.take(8)) ...[
                Row(
                  children: [
                    SizedBox(
                      width: 110,
                      child: Text(
                        wilayaLabel(e.key),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: plex(
                          size: 13,
                          weight: FontWeight.w600,
                          color: BrandColors.onSurface,
                        ),
                      ),
                    ),
                    Expanded(
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(999),
                        child: TweenAnimationBuilder<double>(
                          tween: Tween(
                            begin: 0,
                            end: e.value.revenue / maxWilayaRevenue,
                          ),
                          duration: const Duration(milliseconds: 600),
                          curve: Curves.easeOutCubic,
                          builder: (context, v, _) => LinearProgressIndicator(
                            value: v.clamp(0.0, 1.0),
                            minHeight: 10,
                            backgroundColor: BrandColors.surfaceLow,
                            valueColor: const AlwaysStoppedAnimation(
                              BrandColors.primary,
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Text(
                      '${e.value.count} طلب',
                      style: plex(
                        size: 12,
                        color: BrandColors.onSurfaceVariant,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      formatDA(e.value.revenue),
                      style: mono(
                        size: 12,
                        weight: FontWeight.w700,
                        color: BrandColors.onSurface,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
              ],
          ],
        ),
      ),
      const SizedBox(height: 14),
      CardShell(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'أفضل المنتجات',
              style: alex(
                size: 15,
                weight: FontWeight.w700,
                color: BrandColors.onSurface,
              ),
            ),
            const SizedBox(height: 12),
            if (products.isEmpty)
              Text(
                'لا مبيعات في هذه الفترة',
                style: plex(size: 13, color: BrandColors.onSurfaceVariant),
              )
            else
              for (var i = 0; i < products.take(5).length; i++) ...[
                if (i > 0) ...[const Divider(height: 18)],
                Row(
                  children: [
                    Text(
                      '${i + 1}',
                      style: mono(
                        size: 14,
                        weight: FontWeight.w800,
                        color: BrandColors.primary,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        products[i].key,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: alex(
                          size: 14,
                          weight: FontWeight.w700,
                          color: BrandColors.onSurface,
                        ),
                      ),
                    ),
                    Text(
                      '${products[i].value.count} · ${formatDA(products[i].value.revenue)}',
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
    ];
  }

  Widget _kpi(String label, String value, String delta) {
    final positive = delta.startsWith('+');
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: BrandColors.surfaceLowest,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: BrandColors.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            label,
            style: plex(size: 12, color: BrandColors.onSurfaceVariant),
          ),
          const SizedBox(height: 5),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: mono(
              size: 19,
              weight: FontWeight.w800,
              color: BrandColors.onSurface,
            ),
          ),
          const SizedBox(height: 3),
          Text(
            '$delta مقارنة بالسابق',
            style: plex(
              size: 11,
              weight: FontWeight.w600,
              color: positive || delta == '—'
                  ? BrandColors.primary
                  : BrandColors.error,
            ),
          ),
        ],
      ),
    );
  }

  Widget _breakRow(
    String label,
    double value,
    double base,
    Color color, {
    bool bold = false,
  }) {
    final ratio = base > 0 ? (value.abs() / base).clamp(0.0, 1.0) : 0.0;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        children: [
          SizedBox(
            width: 110,
            child: Text(
              label,
              style: plex(
                size: 13,
                weight: bold ? FontWeight.w700 : FontWeight.w400,
                color: BrandColors.onSurface,
              ),
            ),
          ),
          Expanded(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(999),
              child: LinearProgressIndicator(
                value: ratio,
                minHeight: 8,
                backgroundColor: BrandColors.surfaceLow,
                valueColor: AlwaysStoppedAnimation(color),
              ),
            ),
          ),
          const SizedBox(width: 10),
          Text(
            value < 0 ? '-${formatDA(-value)}' : formatDA(value),
            style: mono(
              size: 12.5,
              weight: bold ? FontWeight.w800 : FontWeight.w600,
              color: bold ? BrandColors.primary : BrandColors.onSurface,
            ),
          ),
        ],
      ),
    );
  }
}

class _DailyChart extends StatelessWidget {
  final List<DailyPoint> series;
  const _DailyChart({required this.series});

  @override
  Widget build(BuildContext context) {
    final points = series.length > 14
        ? series.sublist(series.length - 14)
        : series;
    final maxV = points.fold<double>(0, (m, p) => p.sales > m ? p.sales : m);
    return SizedBox(
      height: 130,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          for (final p in points)
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  TweenAnimationBuilder<double>(
                    tween: Tween(begin: 0, end: p.sales),
                    duration: const Duration(milliseconds: 550),
                    curve: Curves.easeOutCubic,
                    builder: (context, v, _) {
                      final h = maxV <= 0 ? 6.0 : 6 + 88 * (v / maxV);
                      return Container(
                        height: h,
                        margin: const EdgeInsets.symmetric(horizontal: 2.5),
                        decoration: BoxDecoration(
                          color: BrandColors.accent.withValues(alpha: 0.7),
                          borderRadius: BorderRadius.circular(6),
                        ),
                      );
                    },
                  ),
                  const SizedBox(height: 6),
                  Text(
                    shortDate(p.day),
                    style: plex(size: 9, color: BrandColors.onSurfaceVariant),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

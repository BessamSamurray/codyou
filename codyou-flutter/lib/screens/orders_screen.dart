import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';
import 'order_details_screen.dart';

class OrdersScreen extends StatefulWidget {
  final ShellController controller;
  const OrdersScreen({super.key, required this.controller});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  final _searchController = TextEditingController();
  Timer? _debounce;
  String _filter = 'all';
  String _search = '';
  Future<List<Order>>? _ordersFuture;
  Map<String, double> _scores = const {};

  @override
  void initState() {
    super.initState();
    _reload();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchController.dispose();
    super.dispose();
  }

  String? get _statusQuery {
    switch (_filter) {
      case 'confirmed':
        return 'confirmed';
      case 'new':
        return 'new';
      case 'shipped':
        return 'shipped';
      default:
        return null;
    }
  }

  Future<List<Order>> _fetch() async {
    final storeId = widget.controller.store!.id;
    final orders = await Api.fetchOrders(
      storeId,
      status: _statusQuery,
      search: _search,
      limit: 100,
    );
    final scores = await Api.customerScores(
      storeId,
      orders.map((o) => o.phone ?? '').toList(),
    );
    if (mounted) _scores = scores;
    return orders;
  }

  void _reload() {
    setState(() => _ordersFuture = _fetch());
  }

  void _onSearchChanged(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 350), () {
      _search = value;
      _reload();
    });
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
    widget.controller.refreshStats();
  }

  Future<void> _quickAdd() async {
    final name = TextEditingController();
    final phone = TextEditingController();
    final amount = TextEditingController();
    String wilaya = '16';

    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialog) => AlertDialog(
          backgroundColor: BrandColors.surfaceLowest,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          title: Text('طلب جديد', style: alex(size: 18, weight: FontWeight.w700)),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: name,
                  decoration: const InputDecoration(hintText: 'اسم الزبون'),
                  style: plex(size: 14),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: phone,
                  keyboardType: TextInputType.phone,
                  textDirection: TextDirection.ltr,
                  decoration: const InputDecoration(hintText: 'رقم الهاتف'),
                  style: plex(size: 14),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: wilaya,
                  decoration: const InputDecoration(hintText: 'الولاية'),
                  style: plex(size: 14, color: BrandColors.onSurface),
                  dropdownColor: BrandColors.surfaceLowest,
                  items: kWilayas.entries
                      .map((e) => DropdownMenuItem(value: e.key, child: Text('${e.key} · ${e.value}')))
                      .toList(),
                  onChanged: (v) => setDialog(() => wilaya = v ?? '16'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: amount,
                  keyboardType: TextInputType.number,
                  textDirection: TextDirection.ltr,
                  decoration: const InputDecoration(hintText: 'المبلغ (دج)'),
                  style: plex(size: 14),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: Text('إلغاء', style: plex(size: 14, color: BrandColors.onSurfaceVariant)),
            ),
            FilledButton(
              onPressed: () => Navigator.of(ctx).pop(true),
              child: const Text('حفظ'),
            ),
          ],
        ),
      ),
    );

    if (saved != true) return;
    final storeId = widget.controller.store!.id;
    try {
      await Api.createOrder(
        storeId,
        name: name.text,
        phone: phone.text,
        wilaya: wilaya,
        total: double.tryParse(amount.text.replaceAll(RegExp(r'[^\d.]'), '')) ?? 0,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تمت إضافة الطلب')));
      _reload();
      widget.controller.refreshStats();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر حفظ الطلب')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final stats = widget.controller.stats;
    int countFor(String key) {
      if (stats == null) return 0;
      switch (key) {
        case 'confirmed':
          return stats.statusCount('confirmed');
        case 'new':
          return stats.statusCount('new');
        case 'shipped':
          return stats.statusCount('shipped');
        default:
          return stats.totalOrders;
      }
    }

    return SafeArea(
      bottom: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // ------------------------------------------------ header
          Container(
            color: BrandColors.surfaceLowest,
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('الطلبات',
                        style: alex(size: 24, weight: FontWeight.w700, color: BrandColors.onSurface)),
                    InkWell(
                      onTap: _quickAdd,
                      borderRadius: BorderRadius.circular(999),
                      child: Container(
                        width: 36,
                        height: 36,
                        alignment: Alignment.center,
                        decoration: const BoxDecoration(
                          color: BrandColors.primaryContainer,
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(Icons.add, size: 20, color: BrandColors.onPrimaryContainer),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _searchController,
                  onChanged: _onSearchChanged,
                  style: plex(size: 14),
                  decoration: InputDecoration(
                    hintText: 'بحث بالاسم، الهاتف، الرقم أو الولاية',
                    hintStyle: plex(size: 13, color: BrandColors.onSurfaceVariant),
                    prefixIcon: const Icon(Icons.search, size: 20, color: BrandColors.onSurfaceVariant),
                    isDense: true,
                    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                  ),
                ),
                const SizedBox(height: 10),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      _FilterPill(
                        label: 'الكل (${countFor('all')})',
                        selected: _filter == 'all',
                        onTap: () => _setFilter('all'),
                      ),
                      const SizedBox(width: 8),
                      _FilterPill(
                        label: 'مؤكد (${countFor('confirmed')})',
                        selected: _filter == 'confirmed',
                        onTap: () => _setFilter('confirmed'),
                      ),
                      const SizedBox(width: 8),
                      _FilterPill(
                        label: 'قيد التأكيد (${countFor('new')})',
                        selected: _filter == 'new',
                        onTap: () => _setFilter('new'),
                      ),
                      const SizedBox(width: 8),
                      _FilterPill(
                        label: 'مرسل (${countFor('shipped')})',
                        selected: _filter == 'shipped',
                        onTap: () => _setFilter('shipped'),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),

          // ------------------------------------------------ list
          Expanded(
            child: FutureBuilder<List<Order>>(
              future: _ordersFuture,
              builder: (context, snapshot) {
                if (snapshot.connectionState != ConnectionState.done) {
                  return const LoadingBlock();
                }
                if (snapshot.hasError) {
                  return ErrorState(error: snapshot.error ?? '', onRetry: _reload);
                }
                final orders = snapshot.data ?? const <Order>[];
                if (orders.isEmpty) {
                  return const EmptyState(
                    icon: Icons.receipt_long_outlined,
                    title: 'لا توجد طلبات',
                    subtitle: 'ستظهر الطلبات هنا فور وصولها أو عند إضافة طلب جديد',
                  );
                }
                return RefreshIndicator(
                  color: BrandColors.primary,
                  onRefresh: () async => _reload(),
                  child: ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(16, 14, 16, 24),
                    itemCount: orders.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (context, i) => _OrderCard(
                      order: orders[i],
                      score: _scores[phoneDigits(orders[i].phone)],
                      onTap: () => _openDetails(orders[i]),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  void _setFilter(String f) {
    if (_filter == f) return;
    setState(() => _filter = f);
    _reload();
  }
}

class _FilterPill extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;
  const _FilterPill({required this.label, required this.selected, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
        decoration: BoxDecoration(
          color: selected ? BrandColors.primary : BrandColors.surfaceLow,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(
          label,
          style: plex(
            size: 12,
            weight: FontWeight.w700,
            color: selected ? BrandColors.onPrimary : BrandColors.onSurfaceVariant,
          ),
        ),
      ),
    );
  }
}

class _OrderCard extends StatelessWidget {
  final Order order;
  final double? score;
  final VoidCallback onTap;

  const _OrderCard({required this.order, required this.score, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final name = (order.customerName ?? '').isEmpty ? 'بدون اسم' : order.customerName!;
    final highlighted = order.status == 'new';
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: BrandColors.surfaceLowest,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: highlighted ? const Color(0x4D2C6E49) : BrandColors.outlineVariant,
          ),
        ),
        child: Column(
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
                            child: Text(name,
                                overflow: TextOverflow.ellipsis,
                                style:
                                    alex(size: 14, weight: FontWeight.w700, color: BrandColors.onSurface)),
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
                StatusBadge(status: order.status),
              ],
            ),
            const SizedBox(height: 10),
            Container(height: 1, color: BrandColors.outlineVariant),
            const SizedBox(height: 8),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    Text(orderNumber(order.number),
                        style: mono(size: 13, weight: FontWeight.w700, color: BrandColors.primary)),
                    if ((order.carrier ?? '').isNotEmpty) ...[
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                        decoration: BoxDecoration(
                          color: BrandColors.surfaceLow,
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(order.carrier!,
                            style: alex(size: 11, weight: FontWeight.w700, color: BrandColors.onSurface)),
                      ),
                    ],
                  ],
                ),
                Row(
                  children: [
                    Text(formatDA(order.total),
                        style: mono(size: 14, weight: FontWeight.w700, color: BrandColors.onSurface)),
                    const SizedBox(width: 10),
                    Text(order.status == 'new' ? 'تأكيد' : 'التفاصيل',
                        style: alex(size: 12, weight: FontWeight.w700, color: BrandColors.primary)),
                  ],
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

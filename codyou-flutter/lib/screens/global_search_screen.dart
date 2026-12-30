import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';
import 'customers_screen.dart';
import 'order_details_screen.dart';
import 'stock_screen.dart';

/// Global search (web header search parity): orders, products and customers
/// in one place.
class GlobalSearchScreen extends StatefulWidget {
  final ShellController controller;
  const GlobalSearchScreen({super.key, required this.controller});

  @override
  State<GlobalSearchScreen> createState() => _GlobalSearchScreenState();
}

class _GlobalSearchScreenState extends State<GlobalSearchScreen> {
  final _controller = TextEditingController();
  final _focus = FocusNode();
  Timer? _debounce;
  Future<
    ({List<Order> orders, List<Product> products, List<CustomerAgg> customers})
  >?
  _future;
  String _query = '';

  @override
  void initState() {
    super.initState();
    _focus.requestFocus();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _controller.dispose();
    _focus.dispose();
    super.dispose();
  }

  Future<
    ({List<Order> orders, List<Product> products, List<CustomerAgg> customers})
  >
  _run(String q) async {
    final storeId = widget.controller.store!.id;
    final orders = await Api.fetchOrders(storeId, search: q, limit: 20);
    final lower = q.trim().toLowerCase();
    List<Product> products = const [];
    try {
      final all = await Api.fetchProducts(storeId);
      products = all
          .where(
            (p) =>
                p.name.toLowerCase().contains(lower) ||
                (p.sku ?? '').toLowerCase().contains(lower),
          )
          .take(20)
          .toList();
    } catch (_) {}
    final customers = aggregateCustomers(orders)
        .where(
          (c) =>
              c.name.toLowerCase().contains(lower) ||
              phoneDigits(c.phone).contains(phoneDigits(q)),
        )
        .take(20)
        .toList();
    return (orders: orders, products: products, customers: customers);
  }

  void _onChanged(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 300), () {
      if (!mounted) return;
      setState(() {
        _query = value.trim();
        _future = _query.isEmpty ? null : _run(_query);
      });
    });
  }

  Future<void> _openCustomer(CustomerAgg lite) async {
    final storeId = widget.controller.store!.id;
    CustomerAgg full = lite;
    try {
      final orders = await Api.fetchOrders(
        storeId,
        search: lite.phone,
        limit: 200,
      );
      final aggs = aggregateCustomers(orders);
      final match = aggs.where((c) => c.key == lite.key).firstOrNull;
      if (match != null) full = match;
      final blocked = await Api.fetchBlacklistPhones(storeId);
      if (blocked.contains(phoneDigits(full.phone))) full.blacklisted = true;
    } catch (_) {}
    if (!mounted) return;
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => CustomerDetailScreen(customer: full, storeId: storeId),
      ),
    );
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
                    'بحث شامل',
                    style: alex(
                      size: 20,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
              child: TextField(
                controller: _controller,
                focusNode: _focus,
                onChanged: _onChanged,
                style: plex(size: 15),
                decoration: InputDecoration(
                  hintText: 'ابحث عن طلب، منتج أو عميل...',
                  hintStyle: plex(
                    size: 14,
                    color: BrandColors.onSurfaceVariant,
                  ),
                  prefixIcon: const Icon(Icons.search, size: 20),
                  suffixIcon: _query.isEmpty
                      ? null
                      : IconButton(
                          icon: const Icon(Icons.close, size: 18),
                          onPressed: () {
                            _controller.clear();
                            _onChanged('');
                          },
                        ),
                  isDense: true,
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 14,
                  ),
                ),
              ),
            ),
            Expanded(
              child: _query.isEmpty
                  ? _hint()
                  : FutureBuilder<
                      ({
                        List<Order> orders,
                        List<Product> products,
                        List<CustomerAgg> customers,
                      })
                    >(
                      future: _future,
                      builder: (context, snapshot) {
                        if (snapshot.connectionState != ConnectionState.done) {
                          return const LoadingBlock();
                        }
                        if (snapshot.hasError) {
                          return ErrorState(
                            error: snapshot.error ?? '',
                            onRetry: () =>
                                setState(() => _future = _run(_query)),
                          );
                        }
                        final data = snapshot.data!;
                        final empty =
                            data.orders.isEmpty &&
                            data.products.isEmpty &&
                            data.customers.isEmpty;
                        if (empty) {
                          return const EmptyState(
                            icon: Icons.search_off,
                            title: 'لا نتائج',
                            subtitle:
                                'جرّب رقم الطلب أو اسم العميل أو رقم الهاتف',
                          );
                        }
                        return ListView(
                          padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                          children: [
                            if (data.orders.isNotEmpty) ...[
                              SectionTitle(
                                title: 'الطلبات (${data.orders.length})',
                              ),
                              const SizedBox(height: 8),
                              for (final o in data.orders)
                                _row(
                                  icon: Icons.receipt_long_outlined,
                                  title:
                                      '${orderNumber(o.number)} — ${o.customerName ?? ''}',
                                  subtitle:
                                      '${wilayaLabel(o.wilaya)} · ${formatDA(o.total)}',
                                  trailing: StatusBadge(
                                    status: o.status,
                                    compact: true,
                                  ),
                                  onTap: () => Navigator.of(context).push(
                                    MaterialPageRoute(
                                      builder: (_) => OrderDetailsScreen(
                                        order: o,
                                        storeId: widget.controller.store!.id,
                                      ),
                                    ),
                                  ),
                                ),
                              const SizedBox(height: 16),
                            ],
                            if (data.products.isNotEmpty) ...[
                              SectionTitle(
                                title: 'المنتجات (${data.products.length})',
                              ),
                              const SizedBox(height: 8),
                              for (final p in data.products)
                                _row(
                                  icon: Icons.inventory_2_outlined,
                                  title: p.name,
                                  subtitle:
                                      '${p.sku ?? ''} · ${formatDA(p.price)} · المخزون ${p.stock}',
                                  onTap: () => Navigator.of(context).push(
                                    MaterialPageRoute(
                                      builder: (_) => StockScreen(
                                        controller: widget.controller,
                                      ),
                                    ),
                                  ),
                                ),
                              const SizedBox(height: 16),
                            ],
                            if (data.customers.isNotEmpty) ...[
                              SectionTitle(
                                title: 'العملاء (${data.customers.length})',
                              ),
                              const SizedBox(height: 8),
                              for (final c in data.customers)
                                _row(
                                  icon: Icons.person_outline,
                                  title: c.name.isNotEmpty ? c.name : c.phone,
                                  subtitle:
                                      '${formatPhone(c.phone)} · ${c.orders.length} طلب',
                                  onTap: () => _openCustomer(c),
                                ),
                            ],
                          ],
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _hint() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.manage_search,
              size: 56,
              color: BrandColors.outline,
            ),
            const SizedBox(height: 16),
            Text(
              'ابحث في كل شيء',
              style: alex(
                size: 17,
                weight: FontWeight.w700,
                color: BrandColors.onSurface,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'رقم الطلب، اسم العميل، رقم الهاتف، اسم المنتج أو SKU',
              textAlign: TextAlign.center,
              style: plex(size: 13, color: BrandColors.onSurfaceVariant),
            ),
          ],
        ),
      ),
    );
  }

  Widget _row({
    required IconData icon,
    required String title,
    required String subtitle,
    Widget? trailing,
    required VoidCallback onTap,
  }) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          margin: const EdgeInsets.only(bottom: 8),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
          decoration: BoxDecoration(
            color: BrandColors.surfaceLowest,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: BrandColors.outlineVariant),
          ),
          child: Row(
            children: [
              Icon(icon, size: 20, color: BrandColors.primary),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: alex(
                        size: 14,
                        weight: FontWeight.w700,
                        color: BrandColors.onSurface,
                      ),
                    ),
                    Text(
                      subtitle,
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
              if (trailing != null) ...[trailing, const SizedBox(width: 6)],
              const Icon(
                Icons.chevron_left,
                size: 18,
                color: BrandColors.onSurfaceVariant,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

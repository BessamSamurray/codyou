import 'package:material_ui/material_ui.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';

/// Shipments in transit + payouts (التحصيل) per the delivery design.
class DeliveryScreen extends StatefulWidget {
  final ShellController controller;
  const DeliveryScreen({super.key, required this.controller});

  @override
  State<DeliveryScreen> createState() => _DeliveryScreenState();
}

class _DeliveryScreenState extends State<DeliveryScreen> {
  String _filter = 'active';
  Future<_DeliveryData>? _future;

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  Future<_DeliveryData> _load() async {
    final storeId = widget.controller.store!.id;
    final results = await Future.wait([
      Api.fetchShipments(storeId),
      Api.fetchPayouts(storeId),
      Api.uncollectedCod(storeId),
    ]);
    return _DeliveryData(
      shipments: results[0] as List<Shipment>,
      payouts: results[1] as List<Payout>,
      uncollected: results[2] as (double, int),
    );
  }

  void _reload() {
    setState(() => _future = _load());
    widget.controller.refreshStats();
  }

  Future<void> _markDelivered(Shipment s) async {
    try {
      await Api.updateStatus(widget.controller.store!.id, s.orderId, 'shipped', 'delivered');
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تم تعليم الشحنة كمُسلَّمة')));
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر تحديث الشحنة')));
    }
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      bottom: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            color: BrandColors.surfaceLowest,
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('التوصيل',
                    style: alex(size: 24, weight: FontWeight.w700, color: BrandColors.onSurface)),
                InkWell(
                  onTap: _reload,
                  borderRadius: BorderRadius.circular(999),
                  child: Container(
                    width: 36,
                    height: 36,
                    alignment: Alignment.center,
                    decoration: const BoxDecoration(
                      color: BrandColors.surfaceLow,
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(Icons.refresh, size: 18, color: BrandColors.onSurface),
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: FutureBuilder<_DeliveryData>(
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

                final visible = data.shipments.where((s) {
                  if (_filter == 'active') return s.active;
                  if (_filter == 'delivered') return s.status == 'delivered';
                  if (_filter == 'returned') return s.status == 'returned';
                  return true;
                }).toList();

                return RefreshIndicator(
                  color: BrandColors.primary,
                  onRefresh: () async => _reload(),
                  child: ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(16, 14, 16, 24),
                    children: [
                      // Collection summary
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: BrandColors.primary,
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text('قيد التحصيل',
                                      style: plex(size: 12, color: const Color(0xE6FFFFFF))),
                                  const SizedBox(height: 4),
                                  Text(formatDA(data.uncollected.$1),
                                      style: mono(size: 20, weight: FontWeight.w700,
                                          color: BrandColors.onPrimary)),
                                ],
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                              decoration: BoxDecoration(
                                color: const Color(0x33FFFFFF),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text('${data.uncollected.$2} ناقلات',
                                  style: plex(size: 12, weight: FontWeight.w700,
                                      color: BrandColors.onPrimary)),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),

                      // Filters
                      Row(
                        children: [
                          _Pill(label: 'نشطة (${data.shipments.where((s) => s.active).length})',
                              selected: _filter == 'active',
                              onTap: () => _setFilter('active')),
                          const SizedBox(width: 8),
                          _Pill(label: 'مُسلَّمة (${data.shipments.where((s) => s.status == 'delivered').length})',
                              selected: _filter == 'delivered',
                              onTap: () => _setFilter('delivered')),
                          const SizedBox(width: 8),
                          _Pill(label: 'مرتجعة (${data.shipments.where((s) => s.status == 'returned').length})',
                              selected: _filter == 'returned',
                              onTap: () => _setFilter('returned')),
                        ],
                      ),
                      const SizedBox(height: 12),

                      if (visible.isEmpty)
                        const EmptyState(
                          icon: Icons.local_shipping_outlined,
                          title: 'لا شحنات في هذه الحالة',
                          subtitle: 'ستظهر الشحنات هنا بعد إرسال الطلبات للشحن',
                        )
                      else
                        for (final s in visible) ...[
                          _ShipmentCard(
                            shipment: s,
                            onDelivered: () => _markDelivered(s),
                          ),
                          const SizedBox(height: 10),
                        ],

                      const SizedBox(height: 10),
                      SectionTitle(title: 'التحصيلات الأخيرة (${data.payouts.length})'),
                      const SizedBox(height: 8),
                      if (data.payouts.isEmpty)
                        const CardShell(
                          child: EmptyState(
                            icon: Icons.account_balance_outlined,
                            title: 'لا تحصيلات بعد',
                            subtitle: 'ستظهر دفعات الناقلات هنا بعد تحصيلها',
                          ),
                        )
                      else
                        Container(
                          decoration: BoxDecoration(
                            color: BrandColors.surfaceLowest,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: BrandColors.outlineVariant),
                          ),
                          child: Column(
                            children: [
                              for (var i = 0; i < data.payouts.length; i++) ...[
                                if (i > 0) const Divider(height: 1),
                                _PayoutTile(payout: data.payouts[i]),
                              ],
                            ],
                          ),
                        ),
                    ],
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
  }
}

class _DeliveryData {
  final List<Shipment> shipments;
  final List<Payout> payouts;
  final (double, int) uncollected;
  const _DeliveryData({
    required this.shipments,
    required this.payouts,
    required this.uncollected,
  });
}

class _Pill extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;
  const _Pill({required this.label, required this.selected, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(
          color: selected ? BrandColors.primary : BrandColors.surfaceLow,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(label,
            style: plex(size: 12, weight: FontWeight.w700,
                color: selected ? BrandColors.onPrimary : BrandColors.onSurfaceVariant)),
      ),
    );
  }
}

String _shipmentStatusLabel(String status) {
  switch (status) {
    case 'delivered':
      return 'مُسلَّمة';
    case 'returned':
      return 'مرتجعة';
    case 'shipped':
      return 'في الطريق';
    default:
      return 'جاهزة للشحن';
  }
}

class _ShipmentCard extends StatelessWidget {
  final Shipment shipment;
  final VoidCallback onDelivered;
  const _ShipmentCard({required this.shipment, required this.onDelivered});

  @override
  Widget build(BuildContext context) {
    final s = shipment;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: BrandColors.surfaceLowest,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: BrandColors.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: BrandColors.surfaceLow,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: BrandColors.outlineVariant),
                ),
                child: Text(s.carrier,
                    style: alex(size: 12, weight: FontWeight.w700, color: BrandColors.onSurface)),
              ),
              const SizedBox(width: 8),
              StatusBadge(status: s.status == 'shipped' ? 'shipped' : s.status),
              const Spacer(),
              Text(_shipmentStatusLabel(s.status),
                  style: plex(size: 12, color: BrandColors.onSurfaceVariant)),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('المبلغ COD',
                      style: plex(size: 11, color: BrandColors.onSurfaceVariant)),
                  const SizedBox(height: 2),
                  Text(formatDA(s.codAmount),
                      style: mono(size: 15, weight: FontWeight.w700, color: BrandColors.primary)),
                ],
              ),
              if ((s.trackingNumber ?? '').isNotEmpty)
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text('رقم التتبع',
                        style: plex(size: 11, color: BrandColors.onSurfaceVariant)),
                    const SizedBox(height: 2),
                    Text(s.trackingNumber!,
                        textDirection: TextDirection.ltr,
                        style: mono(size: 13, weight: FontWeight.w700, color: BrandColors.onSurface)),
                  ],
                ),
            ],
          ),
          if (s.status == 'shipped') ...[
            const SizedBox(height: 12),
            FilledButton.icon(
              onPressed: onDelivered,
              icon: const Icon(Icons.home_outlined, size: 16),
              label: const Text('تم التوصيل'),
              style: FilledButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 10),
                backgroundColor: BrandColors.primary,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _PayoutTile extends StatelessWidget {
  final Payout payout;
  const _PayoutTile({required this.payout});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(14),
      child: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            alignment: Alignment.center,
            decoration: const BoxDecoration(
              color: BrandColors.primaryContainer,
              shape: BoxShape.circle,
            ),
            child: const Icon(Icons.payments_outlined, size: 18, color: BrandColors.onPrimaryContainer),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(payout.carrier,
                    style: alex(size: 13, weight: FontWeight.w700, color: BrandColors.onSurface)),
                const SizedBox(height: 2),
                Text(shortDate(payout.paidAt),
                    style: plex(size: 12, color: BrandColors.onSurfaceVariant)),
              ],
            ),
          ),
          Text(formatDA(payout.amount),
              style: mono(size: 14, weight: FontWeight.w700, color: BrandColors.primary)),
        ],
      ),
    );
  }
}

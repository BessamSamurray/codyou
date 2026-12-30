import 'package:flutter/services.dart' show Clipboard, ClipboardData;
import 'package:material_ui/material_ui.dart';

import '../core/carriers.dart';
import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';
import 'order_details_screen.dart';
import 'send_to_delivery_screen.dart';

/// "التتبع والشحنات" (RTL-7) — COD totals, status filter chips, shipment
/// cards with bordereau + status update, stalled highlighting, and the
/// recent payouts list.
class DeliveryScreen extends StatefulWidget {
  final ShellController controller;
  const DeliveryScreen({super.key, required this.controller});

  @override
  State<DeliveryScreen> createState() => _DeliveryScreenState();
}

class _DeliveryData {
  final List<Shipment> shipments;
  final List<Payout> payouts;
  final Map<String, Order> ordersById;
  const _DeliveryData({
    required this.shipments,
    required this.payouts,
    required this.ordersById,
  });
}

class _DeliveryScreenState extends State<DeliveryScreen> {
  String _filter = 'all';
  Future<_DeliveryData>? _future;

  static const _filters = <(String, String)>[
    ('الكل', 'all'),
    ('معلق', 'pending'),
    ('تم الشحن', 'shipped'),
    ('قيد التوصيل', 'transit'),
    ('تم التسليم', 'delivered'),
    ('مرتجع', 'returned'),
    ('ملغى', 'canceled'),
    ('عالق', 'stalled'),
  ];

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
      Api.fetchOrders(storeId, limit: 300),
    ]);
    final orders = results[2] as List<Order>;
    return _DeliveryData(
      shipments: results[0] as List<Shipment>,
      payouts: results[1] as List<Payout>,
      ordersById: {for (final o in orders) o.id: o},
    );
  }

  void _reload() {
    setState(() => _future = _load());
    widget.controller.refreshStats();
  }

  int _stalledDays(Shipment s) {
    if (s.active != true && s.status != 'pending' && s.status != 'shipped') {
      return 0;
    }
    final created = DateTime.tryParse(s.createdAt)?.toLocal();
    if (created == null) return 0;
    final days = DateTime.now().difference(created).inDays;
    return days >= 3 ? days : 0;
  }

  bool _matches(Shipment s) {
    return switch (_filter) {
      'pending' => s.status == 'pending',
      'shipped' => s.status == 'shipped',
      'transit' =>
        s.status == 'in_transit' ||
            s.status == 'out_for_delivery' ||
            s.status == 'transit',
      'delivered' => s.status == 'delivered',
      'returned' => s.status == 'returned',
      'canceled' => s.status == 'canceled',
      'stalled' => _stalledDays(s) > 0,
      _ => true,
    };
  }

  Future<void> _updateStatus(Shipment s) async {
    final storeId = widget.controller.store!.id;
    final picked = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: BrandColors.surfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 18, 20, 4),
              child: Row(
                children: [
                  Text(
                    'تحديث الحالة',
                    style: alex(
                      size: 16,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const Spacer(),
                  Text(
                    s.trackingNumber ?? '',
                    style: mono(
                      size: 12,
                      weight: FontWeight.w700,
                      color: BrandColors.primary,
                    ),
                  ),
                ],
              ),
            ),
            for (final (label, value) in const [
              ('قيد الشحن', 'shipped'),
              ('قيد التوصيل', 'in_transit'),
              ('تم التسليم', 'delivered'),
              ('مرتجع', 'returned'),
              ('ملغى', 'canceled'),
            ])
              ListTile(
                title: Text(
                  label,
                  style: plex(size: 15, weight: FontWeight.w600),
                ),
                trailing: s.status == value
                    ? const Icon(Icons.check_circle, color: BrandColors.primary)
                    : null,
                onTap: () => Navigator.of(ctx).pop(value),
              ),
            const SizedBox(height: 12),
          ],
        ),
      ),
    );
    if (picked == null || !mounted) return;
    try {
      await Api.updateShipmentStatus(storeId, s.id, picked);
      // Keep the linked order in sync for terminal states.
      final orderStatus = switch (picked) {
        'delivered' => 'delivered',
        'returned' => 'returned',
        'canceled' => 'canceled',
        'shipped' || 'in_transit' => 'shipped',
        _ => null,
      };
      if (orderStatus != null) {
        await Api.updateStatus(storeId, s.orderId, 'shipped', orderStatus);
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تم تحديث حالة الشحنة')));
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر تحديث الشحنة')));
    }
  }

  Future<void> _toggleCollected(Shipment s) async {
    try {
      await Api.setShipmentCollected(
        widget.controller.store!.id,
        s.id,
        !s.collected,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            s.collected ? 'تم إلغاء تعليم التحصيل' : 'تم تعليم الشحنة كمُحصّلة',
          ),
        ),
      );
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('تعذر تحديث حالة التحصيل')));
    }
  }

  Future<void> _editShipment(Shipment s) async {
    final tracking = TextEditingController(text: s.trackingNumber ?? '');
    String carrier = carrierByName(s.carrier)?.name ?? s.carrier;
    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialog) => AlertDialog(
          backgroundColor: BrandColors.surfaceLowest,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
          ),
          title: Text(
            'تعديل الشحنة',
            style: alex(size: 17, weight: FontWeight.w700),
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                controller: tracking,
                textDirection: TextDirection.ltr,
                style: plex(size: 14),
                decoration: const InputDecoration(labelText: 'رقم التتبع'),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: carrier,
                style: plex(size: 14, color: BrandColors.onSurface),
                dropdownColor: BrandColors.surfaceLowest,
                decoration: const InputDecoration(labelText: 'شركة الشحن'),
                items: [
                  if (!kCarriers.any((c) => c.name == carrier))
                    DropdownMenuItem(value: carrier, child: Text(carrier)),
                  for (final c in kCarriers)
                    DropdownMenuItem(value: c.name, child: Text(c.name)),
                ],
                onChanged: (v) => setDialog(() => carrier = v ?? carrier),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: Text(
                'إلغاء',
                style: plex(size: 14, color: BrandColors.onSurfaceVariant),
              ),
            ),
            FilledButton(
              onPressed: () => Navigator.of(ctx).pop(true),
              child: const Text('حفظ'),
            ),
          ],
        ),
      ),
    );
    if (saved != true || !mounted) return;
    try {
      await Api.updateShipment(
        widget.controller.store!.id,
        s.id,
        trackingNumber: tracking.text.trim(),
        carrier: carrier,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تم حفظ تعديلات الشحنة')));
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر حفظ التعديلات')));
    }
  }

  Future<void> _deleteShipment(Shipment s) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: BrandColors.surfaceLowest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'حذف الشحنة',
          style: alex(size: 17, weight: FontWeight.w700),
        ),
        content: Text(
          'حذف الشحنة ${s.trackingNumber ?? ''} نهائياً؟',
          style: plex(size: 14),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(
              'إلغاء',
              style: plex(size: 14, color: BrandColors.onSurfaceVariant),
            ),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: FilledButton.styleFrom(backgroundColor: BrandColors.error),
            child: const Text('حذف'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await Api.deleteShipment(widget.controller.store!.id, s.id);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تم حذف الشحنة')));
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر حذف الشحنة')));
    }
  }

  Future<void> _newShipment(_DeliveryData data) async {
    final confirmed = data.ordersById.values
        .where((o) => o.status == 'confirmed')
        .toList();
    if (confirmed.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('لا توجد طلبات مؤكدة جاهزة للشحن')),
      );
      return;
    }
    final picked = await showModalBottomSheet<Order>(
      context: context,
      backgroundColor: BrandColors.surfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 18, 20, 8),
              child: Align(
                alignment: AlignmentDirectional.centerStart,
                child: Text(
                  'اختر طلباً مؤكداً للإرسال',
                  style: alex(
                    size: 16,
                    weight: FontWeight.w700,
                    color: BrandColors.onSurface,
                  ),
                ),
              ),
            ),
            for (final o in confirmed.take(20))
              ListTile(
                leading: const Icon(
                  Icons.receipt_long_outlined,
                  color: BrandColors.primary,
                ),
                title: Text(
                  '${orderNumber(o.number)} · ${o.customerName ?? ''}',
                  style: plex(size: 14, weight: FontWeight.w600),
                ),
                subtitle: Text(
                  formatDA(o.total),
                  style: mono(size: 12, color: BrandColors.onSurfaceVariant),
                ),
                onTap: () => Navigator.of(ctx).pop(o),
              ),
            const SizedBox(height: 12),
          ],
        ),
      ),
    );
    if (picked == null || !mounted) return;
    final sent = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => SendToDeliveryScreen(
          order: picked,
          storeId: widget.controller.store!.id,
        ),
      ),
    );
    if (sent == true) _reload();
  }

  Future<void> _exportCsv(_DeliveryData data) async {
    if (data.shipments.isEmpty) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('لا شحنات للتصدير')));
      return;
    }
    String clean(Object? v) => '${v ?? ''}'.replaceAll(',', ' ');
    final buf = StringBuffer(
      'رقم التتبع,العميل,شركة الشحن,الحالة,المبلغ COD,الطلب\n',
    );
    for (final s in data.shipments) {
      final o = data.ordersById[s.orderId];
      buf.writeln(
        [
          clean(s.trackingNumber),
          clean(o?.customerName),
          clean(s.carrier),
          clean(_shipmentStatusLabel(s)),
          clean(s.codAmount.toStringAsFixed(0)),
          clean(orderNumber(o?.number)),
        ].join(','),
      );
    }
    await Clipboard.setData(ClipboardData(text: buf.toString()));
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('تم نسخ CSV (${data.shipments.length} شحنة) إلى الحافظة'),
      ),
    );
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
              children: [
                Text(
                  'التتبع والشحنات',
                  style: alex(
                    size: 22,
                    weight: FontWeight.w700,
                    color: BrandColors.onSurface,
                  ),
                ),
                const Spacer(),
                FutureBuilder<_DeliveryData>(
                  future: _future,
                  builder: (context, snapshot) {
                    final data = snapshot.data;
                    return Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        FilledButton.icon(
                          onPressed: data == null
                              ? null
                              : () => _newShipment(data),
                          icon: const Icon(Icons.add, size: 17),
                          label: const Text('شحنة جديدة'),
                          style: FilledButton.styleFrom(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 9,
                            ),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(999),
                            ),
                            textStyle: alex(size: 13, weight: FontWeight.w700),
                          ),
                        ),
                        const SizedBox(width: 6),
                        InkWell(
                          onTap: data == null ? null : () => _exportCsv(data),
                          borderRadius: BorderRadius.circular(999),
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 8,
                            ),
                            decoration: BoxDecoration(
                              color: BrandColors.surfaceLow,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.download, size: 16),
                                const SizedBox(width: 4),
                                Text(
                                  'CSV',
                                  style: alex(
                                    size: 12,
                                    weight: FontWeight.w700,
                                    color: BrandColors.onSurface,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    );
                  },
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
                  return ErrorState(
                    error: snapshot.error ?? '',
                    onRetry: _reload,
                  );
                }
                final data = snapshot.data;
                if (data == null) return const SizedBox.shrink();

                final totalCod = data.shipments.fold<double>(
                  0,
                  (s, sh) => s + sh.codAmount,
                );
                final collected = data.shipments
                    .where((s) => s.collected)
                    .fold<double>(0, (s, sh) => s + sh.codAmount);
                final visible = data.shipments.where(_matches).toList();

                return RefreshIndicator(
                  color: BrandColors.primary,
                  onRefresh: () async => _reload(),
                  child: ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(16, 14, 16, 24),
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: _summaryCard(
                              label: 'مبلغ COD الإجمالي',
                              value: formatDA(totalCod),
                              background: BrandColors.surfaceLowest,
                              valueColor: BrandColors.onSurface,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: _summaryCard(
                              label: 'المبلغ المحصل',
                              value: formatDA(collected),
                              background: BrandColors.primaryContainer,
                              valueColor: BrandColors.onPrimaryContainer,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      SizedBox(
                        height: 34,
                        child: ListView(
                          scrollDirection: Axis.horizontal,
                          children: [
                            for (final (label, key) in _filters) ...[
                              _Pill(
                                label: label,
                                selected: _filter == key,
                                onTap: () => setState(() => _filter = key),
                              ),
                              const SizedBox(width: 8),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),
                      if (visible.isEmpty)
                        EmptyState(
                          icon: Icons.local_shipping_outlined,
                          title: 'لا شحنات في هذه الحالة',
                          subtitle: 'ستظهر الشحنات هنا بعد إرسال الطلبات للشحن',
                          actionLabel: 'شحنة جديدة',
                          onAction: () => _newShipment(data),
                        )
                      else
                        for (var i = 0; i < visible.length; i++) ...[
                          FadeSlideIn(
                            index: i,
                            child: _ShipmentCard(
                              shipment: visible[i],
                              order: data.ordersById[visible[i].orderId],
                              stalledDays: _stalledDays(visible[i]),
                              onBordereau: () => _bordereau(visible[i], data),
                              onUpdateStatus: () => _updateStatus(visible[i]),
                              onToggleCollected: () =>
                                  _toggleCollected(visible[i]),
                              onEditShipment: () => _editShipment(visible[i]),
                              onDelete: () => _deleteShipment(visible[i]),
                              onOpenOrder: () => _openOrder(visible[i], data),
                            ),
                          ),
                          const SizedBox(height: 10),
                        ],
                      const SizedBox(height: 10),
                      SectionTitle(
                        title: 'التحصيلات الأخيرة (${data.payouts.length})',
                      ),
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
                            border: Border.all(
                              color: BrandColors.outlineVariant,
                            ),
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

  Future<void> _openOrder(Shipment s, _DeliveryData data) async {
    final order = data.ordersById[s.orderId];
    if (order == null) return;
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

  void _bordereau(Shipment s, _DeliveryData data) {
    final order = data.ordersById[s.orderId];
    showBordereau(
      context,
      carrierName: s.carrier,
      trackingNumber: s.trackingNumber ?? '—',
      customerName: order?.customerName ?? '',
      phone: order?.phone ?? '',
      addressLine: order == null
          ? ''
          : [
              wilayaLabel(order.wilaya),
              order.commune ?? '',
              order.address ?? '',
            ].where((e) => e.trim().isNotEmpty).join(' · '),
      codAmount: s.codAmount,
      orderLabel: orderNumber(order?.number),
    );
  }

  Widget _summaryCard({
    required String label,
    required String value,
    required Color background,
    required Color valueColor,
  }) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: BrandColors.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: plex(size: 12, color: BrandColors.onSurfaceVariant),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: mono(size: 19, weight: FontWeight.w800, color: valueColor),
          ),
        ],
      ),
    );
  }
}

class _Pill extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;
  const _Pill({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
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
            color: selected
                ? BrandColors.onPrimary
                : BrandColors.onSurfaceVariant,
          ),
        ),
      ),
    );
  }
}

(String, Color, Color) _shipmentPill(Shipment s, int stalledDays) {
  if (stalledDays > 0) {
    return (
      'عالق ($stalledDays أيام)',
      BrandColors.errorContainer,
      BrandColors.onErrorContainer,
    );
  }
  return switch (s.status) {
    'delivered' => (
      'تم التسليم',
      BrandColors.primaryContainer,
      BrandColors.onPrimaryContainer,
    ),
    'returned' => (
      'مرتجع',
      BrandColors.errorContainer,
      BrandColors.onErrorContainer,
    ),
    'canceled' => (
      'ملغى',
      BrandColors.surfaceContainer,
      BrandColors.onSurfaceVariant,
    ),
    'shipped' => (
      'قيد الشحن',
      BrandColors.accentContainer,
      BrandColors.onAccentContainer,
    ),
    'in_transit' || 'out_for_delivery' || 'transit' => (
      'قيد التوصيل',
      BrandColors.primaryContainer,
      BrandColors.onPrimaryContainer,
    ),
    _ => ('معلق', BrandColors.warningContainer, BrandColors.onWarningContainer),
  };
}

String _shipmentStatusLabel(Shipment s) => _shipmentPill(s, 0).$1;

class _ShipmentCard extends StatelessWidget {
  final Shipment shipment;
  final Order? order;
  final int stalledDays;
  final VoidCallback onBordereau;
  final VoidCallback onUpdateStatus;
  final VoidCallback onToggleCollected;
  final VoidCallback onEditShipment;
  final VoidCallback onDelete;
  final VoidCallback onOpenOrder;

  const _ShipmentCard({
    required this.shipment,
    required this.order,
    required this.stalledDays,
    required this.onBordereau,
    required this.onUpdateStatus,
    required this.onToggleCollected,
    required this.onEditShipment,
    required this.onDelete,
    required this.onOpenOrder,
  });

  @override
  Widget build(BuildContext context) {
    final s = shipment;
    final stalled = stalledDays > 0;
    final (pillText, pillBg, pillFg) = _shipmentPill(s, stalledDays);
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: BrandColors.surfaceLowest,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: stalled ? const Color(0xFFF5C6C6) : BrandColors.outlineVariant,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              CarrierLogo(carrierName: s.carrier, size: 42),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      s.trackingNumber ?? 'بدون رقم تتبع',
                      textDirection: TextDirection.ltr,
                      textAlign: TextAlign.start,
                      style: mono(
                        size: 15,
                        weight: FontWeight.w800,
                        color: BrandColors.onSurface,
                      ),
                    ),
                    Text(
                      [
                        order?.customerName ?? '',
                        wilayaLabel(order?.wilaya),
                      ].where((e) => e.trim().isNotEmpty).join(' · '),
                      style: plex(
                        size: 12,
                        color: BrandColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 4,
                ),
                decoration: BoxDecoration(
                  color: pillBg,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  pillText,
                  style: plex(size: 11, weight: FontWeight.w700, color: pillFg),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
            decoration: BoxDecoration(
              color: BrandColors.surfaceLow,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Row(
              children: [
                Text(
                  'مبلغ COD: ${formatDA(s.codAmount)}',
                  style: mono(
                    size: 13,
                    weight: FontWeight.w700,
                    color: BrandColors.onSurface,
                  ),
                ),
                const Spacer(),
                Text(
                  'الطلب ${orderNumber(order?.number)}',
                  style: mono(size: 12, color: BrandColors.onSurfaceVariant),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: onBordereau,
                  icon: const Icon(Icons.print_outlined, size: 16),
                  label: const Text('بوليصة الشحن'),
                  style: OutlinedButton.styleFrom(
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
                  onPressed: onUpdateStatus,
                  icon: const Icon(Icons.sync, size: 16),
                  label: const Text('تحديث الحالة'),
                  style: FilledButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                    textStyle: alex(size: 13, weight: FontWeight.w700),
                  ),
                ),
              ),
              IconButton(
                onPressed: onToggleCollected,
                tooltip: s.collected
                    ? 'محصّلة — اضغط للإلغاء'
                    : 'تعليم كمُحصّلة',
                style: IconButton.styleFrom(
                  backgroundColor: s.collected
                      ? BrandColors.primaryContainer
                      : BrandColors.surfaceLow,
                ),
                icon: Icon(
                  Icons.payments_outlined,
                  size: 19,
                  color: s.collected
                      ? BrandColors.primary
                      : BrandColors.onSurfaceVariant,
                ),
              ),
              const SizedBox(width: 4),
              if (stalled)
                IconButton(
                  onPressed: onDelete,
                  icon: const Icon(Icons.delete_outline, size: 20),
                  color: BrandColors.error,
                  tooltip: 'حذف الشحنة',
                )
              else
                PopupMenuButton<String>(
                  icon: const Icon(Icons.more_horiz, size: 20),
                  color: BrandColors.surfaceLowest,
                  onSelected: (v) {
                    if (v == 'order') onOpenOrder();
                    if (v == 'edit') onEditShipment();
                    if (v == 'delete') onDelete();
                  },
                  itemBuilder: (context) => [
                    if (order != null)
                      const PopupMenuItem(
                        value: 'order',
                        child: Text('عرض الطلب'),
                      ),
                    const PopupMenuItem(
                      value: 'edit',
                      child: Text('تعديل الشحنة'),
                    ),
                    const PopupMenuItem(
                      value: 'delete',
                      child: Text(
                        'حذف الشحنة',
                        style: TextStyle(color: BrandColors.error),
                      ),
                    ),
                  ],
                ),
            ],
          ),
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
          CarrierLogo(carrierName: payout.carrier, size: 36),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  payout.carrier,
                  style: alex(
                    size: 13,
                    weight: FontWeight.w700,
                    color: BrandColors.onSurface,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  shortDate(payout.paidAt),
                  style: plex(size: 12, color: BrandColors.onSurfaceVariant),
                ),
              ],
            ),
          ),
          Text(
            formatDA(payout.amount),
            style: mono(
              size: 14,
              weight: FontWeight.w700,
              color: BrandColors.primary,
            ),
          ),
        ],
      ),
    );
  }
}

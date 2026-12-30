import 'package:material_ui/material_ui.dart';

import '../core/carriers.dart';
import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';

/// "إرسال للتوصيل" — pick one of the 12 carriers, home/pickup, wilaya and
/// commune/office, then create the parcel. Success shows the tracking
/// number + bordereau button; failure shows the design's error card with
/// retry (both states are in the RTL-5 design HTML).
class SendToDeliveryScreen extends StatefulWidget {
  final Order order;
  final String storeId;
  const SendToDeliveryScreen({
    super.key,
    required this.order,
    required this.storeId,
  });

  @override
  State<SendToDeliveryScreen> createState() => _SendToDeliveryScreenState();
}

const _algiersCommunes = [
  'باب الزوار',
  'حيدرة',
  'القبة',
  'بئر مراد رايس',
  'الشراقة',
];

class _SendToDeliveryScreenState extends State<SendToDeliveryScreen> {
  late String _carrier;
  late String _wilaya;
  late String _deliveryType;
  late final TextEditingController _commune = TextEditingController(
    text: (widget.order.commune ?? '').isNotEmpty
        ? widget.order.commune!
        : 'باب الزوار',
  );
  String _office = 'باب الزوار';
  bool _creating = false;
  bool _failed = false;
  String? _tracking;
  Set<String>? _connectedNames;

  @override
  void initState() {
    super.initState();
    final existing = carrierByName(widget.order.carrier)?.name;
    _carrier = existing ?? 'Yalidine';
    final raw = (widget.order.wilaya ?? '').trim();
    final digits = RegExp(r'\d+').firstMatch(raw)?.group(0) ?? '16';
    _wilaya = digits.padLeft(2, '0');
    if (!kWilayas.containsKey(_wilaya)) _wilaya = '16';
    _deliveryType = widget.order.deliveryType == 'pickup' ? 'pickup' : 'home';
    _loadConnected();
  }

  Future<void> _loadConnected() async {
    try {
      final names = await Api.fetchConnectedCarriers(widget.storeId);
      if (!mounted) return;
      setState(
        () => _connectedNames = names
            .map((n) => carrierByName(n)?.name ?? n)
            .toSet(),
      );
    } catch (_) {
      // Fall back to showing the full catalog.
    }
  }

  @override
  void dispose() {
    _commune.dispose();
    super.dispose();
  }

  Future<void> _create() async {
    setState(() {
      _creating = true;
      _failed = false;
    });
    try {
      final tracking = await Api.createParcel(
        widget.storeId,
        widget.order,
        _carrier,
      );
      if (!mounted) return;
      setState(() {
        _creating = false;
        _tracking = tracking;
        _failed = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _creating = false;
        _failed = true;
      });
    }
  }

  void _openBordereau() {
    final order = widget.order;
    showBordereau(
      context,
      carrierName: _carrier,
      trackingNumber: _tracking ?? '',
      customerName: order.customerName ?? '',
      phone: order.phone ?? '',
      addressLine: [
        wilayaLabel(_wilaya),
        _deliveryType == 'pickup'
            ? 'مكتب $_carrier — $_office'
            : _commune.text.trim(),
        order.address ?? '',
      ].where((s) => s.trim().isNotEmpty).join(' · '),
      codAmount: order.total,
      orderLabel: orderNumber(order.number),
    );
  }

  @override
  Widget build(BuildContext context) {
    final order = widget.order;
    final connected = _connectedNames;
    final shownCarriers = (connected == null || connected.isEmpty)
        ? kCarriers
        : kCarriers.where((c) => connected.contains(c.name)).toList();
    return Scaffold(
      backgroundColor: BrandColors.surface,
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
              child: Stack(
                alignment: Alignment.center,
                children: [
                  Text(
                    'إرسال للتوصيل · ${orderNumber(order.number)}',
                    style: alex(
                      size: 17,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  Align(
                    alignment: AlignmentDirectional.centerEnd,
                    child: InkWell(
                      onTap: () => Navigator.of(context).pop(_tracking != null),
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
                  ),
                ],
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'اختر شركة التوصيل',
                          style: alex(
                            size: 15,
                            weight: FontWeight.w700,
                            color: BrandColors.onSurface,
                          ),
                        ),
                        Text(
                          '${shownCarriers.length} شركة',
                          style: plex(
                            size: 12,
                            weight: FontWeight.w700,
                            color: BrandColors.primary,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    GridView.builder(
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      gridDelegate:
                          const SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: 3,
                            mainAxisSpacing: 10,
                            crossAxisSpacing: 10,
                            childAspectRatio: 0.92,
                          ),
                      itemCount: shownCarriers.length,
                      itemBuilder: (context, i) {
                        final c = shownCarriers[i];
                        final selected = _carrier == c.name;
                        return Material(
                          color: Colors.transparent,
                          child: InkWell(
                            onTap: () => setState(() => _carrier = c.name),
                            borderRadius: BorderRadius.circular(16),
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 200),
                              decoration: BoxDecoration(
                                color: selected
                                    ? const Color(0xFFDEF3E4)
                                    : BrandColors.surfaceLowest,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(
                                  color: selected
                                      ? BrandColors.primary
                                      : BrandColors.outlineVariant,
                                  width: selected ? 1.5 : 1,
                                ),
                              ),
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  CarrierLogo(carrierName: c.name, size: 44),
                                  const SizedBox(height: 8),
                                  Text(
                                    c.name,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: alex(
                                      size: 12.5,
                                      weight: FontWeight.w700,
                                      color: BrandColors.onSurface,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                    const SizedBox(height: 16),
                    Row(
                      children: [
                        Expanded(
                          child: _typeOption(
                            label: 'توصيل للمنزل',
                            icon: Icons.home_outlined,
                            selected: _deliveryType == 'home',
                            onTap: () => setState(() => _deliveryType = 'home'),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: _typeOption(
                            label: 'للمكتب',
                            icon: Icons.storefront_outlined,
                            selected: _deliveryType == 'pickup',
                            onTap: () =>
                                setState(() => _deliveryType = 'pickup'),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: _field(
                            'المدينة / الولاية',
                            DropdownButtonFormField<String>(
                              initialValue: _wilaya,
                              style: plex(
                                size: 14,
                                color: BrandColors.onSurface,
                              ),
                              dropdownColor: BrandColors.surfaceLowest,
                              icon: const Icon(
                                Icons.keyboard_arrow_down,
                                size: 20,
                              ),
                              items: kWilayas.entries
                                  .map(
                                    (e) => DropdownMenuItem(
                                      value: e.key,
                                      child: Text(wilayaLabel(e.key)),
                                    ),
                                  )
                                  .toList(),
                              onChanged: (v) =>
                                  setState(() => _wilaya = v ?? '16'),
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: _deliveryType == 'pickup'
                              ? _field(
                                  'البلدية / المكتب',
                                  DropdownButtonFormField<String>(
                                    initialValue: _office,
                                    style: plex(
                                      size: 14,
                                      color: BrandColors.onSurface,
                                    ),
                                    dropdownColor: BrandColors.surfaceLowest,
                                    icon: const Icon(
                                      Icons.keyboard_arrow_down,
                                      size: 20,
                                    ),
                                    items: _algiersCommunes
                                        .map(
                                          (o) => DropdownMenuItem(
                                            value: o,
                                            child: Text(o),
                                          ),
                                        )
                                        .toList(),
                                    onChanged: (v) => setState(
                                      () => _office = v ?? 'باب الزوار',
                                    ),
                                  ),
                                )
                              : _field(
                                  'البلدية / المكتب',
                                  _wilaya == '16'
                                      ? DropdownButtonFormField<String>(
                                          initialValue: _commune.text,
                                          style: plex(
                                            size: 14,
                                            color: BrandColors.onSurface,
                                          ),
                                          dropdownColor:
                                              BrandColors.surfaceLowest,
                                          icon: const Icon(
                                            Icons.keyboard_arrow_down,
                                            size: 20,
                                          ),
                                          items: _algiersCommunes
                                              .map(
                                                (o) => DropdownMenuItem(
                                                  value: o,
                                                  child: Text(o),
                                                ),
                                              )
                                              .toList(),
                                          onChanged: (v) {
                                            if (v != null) _commune.text = v;
                                          },
                                        )
                                      : TextField(
                                          controller: _commune,
                                          style: plex(
                                            size: 14,
                                            color: BrandColors.onSurface,
                                          ),
                                          decoration: const InputDecoration(
                                            hintText: 'البلدية',
                                          ),
                                        ),
                                ),
                        ),
                      ],
                    ),
                    if (_tracking != null) ...[
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: const Color(0xFFDEF3E4),
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(
                            color: BrandColors.primary.withValues(alpha: 0.35),
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              children: [
                                const Icon(
                                  Icons.check_circle,
                                  size: 26,
                                  color: BrandColors.primary,
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        'تم إنشاء الطرد بنجاح',
                                        style: alex(
                                          size: 15,
                                          weight: FontWeight.w700,
                                          color: BrandColors.onPrimaryContainer,
                                        ),
                                      ),
                                      Text(
                                        'رقم التتبع: $_tracking',
                                        textDirection: TextDirection.ltr,
                                        textAlign: TextAlign.start,
                                        style: mono(
                                          size: 13,
                                          weight: FontWeight.w700,
                                          color: BrandColors.onSurface,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 12),
                            OutlinedButton.icon(
                              onPressed: _openBordereau,
                              icon: const Icon(Icons.print_outlined, size: 18),
                              label: const Text('فتح بوليصة الشحن (Bordereau)'),
                              style: OutlinedButton.styleFrom(
                                backgroundColor: BrandColors.surfaceLowest,
                                foregroundColor: BrandColors.onSurface,
                                padding: const EdgeInsets.symmetric(
                                  vertical: 12,
                                ),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                textStyle: alex(
                                  size: 14,
                                  weight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                    if (_failed) ...[
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFEF2F2),
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: const Color(0xFFF5C6C6)),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              children: [
                                const Icon(
                                  Icons.error_outline,
                                  size: 24,
                                  color: BrandColors.error,
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    'فشل الاتصال بواجهة شركة التوصيل',
                                    style: alex(
                                      size: 14,
                                      weight: FontWeight.w700,
                                      color: const Color(0xFF7F1D1D),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(
                              'يرجى التحقق من مفتاح API أو المحاولة مجدداً',
                              style: plex(
                                size: 13,
                                color: const Color(0xFF991B1B),
                              ),
                            ),
                            const SizedBox(height: 10),
                            Align(
                              alignment: AlignmentDirectional.centerStart,
                              child: TextButton.icon(
                                onPressed: _creating ? null : _create,
                                icon: const Icon(Icons.refresh, size: 18),
                                label: const Text('إعادة المحاولة'),
                                style: TextButton.styleFrom(
                                  foregroundColor: BrandColors.error,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
              child: SizedBox(
                width: double.infinity,
                height: 54,
                child: FilledButton.icon(
                  onPressed: _creating ? null : _create,
                  icon: _creating
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                            strokeWidth: 2.5,
                            color: BrandColors.onPrimary,
                          ),
                        )
                      : const Icon(Icons.inventory_outlined, size: 20),
                  label: Text(
                    _tracking != null
                        ? 'تم إنشاء الطرد'
                        : 'إنشاء الطرد (${formatDA(order.total)})',
                    style: alex(size: 16, weight: FontWeight.w700),
                  ),
                  style: FilledButton.styleFrom(
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _field(String label, Widget child) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: plex(
            size: 13,
            weight: FontWeight.w600,
            color: BrandColors.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 6),
        child,
      ],
    );
  }

  Widget _typeOption({
    required String label,
    required IconData icon,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          padding: const EdgeInsets.symmetric(vertical: 12),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: selected
                ? const Color(0xFFDEF3E4)
                : BrandColors.surfaceLowest,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: selected
                  ? BrandColors.primary
                  : BrandColors.outlineVariant,
              width: selected ? 1.5 : 1,
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                icon,
                size: 18,
                color: selected
                    ? BrandColors.primary
                    : BrandColors.onSurfaceVariant,
              ),
              const SizedBox(width: 8),
              Text(
                label,
                style: alex(
                  size: 14,
                  weight: FontWeight.w700,
                  color: selected ? BrandColors.primary : BrandColors.onSurface,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

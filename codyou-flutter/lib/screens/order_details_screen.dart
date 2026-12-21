import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';

class OrderDetailsScreen extends StatefulWidget {
  final Order order;
  final String storeId;
  const OrderDetailsScreen({super.key, required this.order, required this.storeId});

  @override
  State<OrderDetailsScreen> createState() => _OrderDetailsScreenState();
}

class _OrderDetailsScreenState extends State<OrderDetailsScreen> {
  late Order _order;
  bool _busy = false;
  double? _score;
  int _attempts = 0;

  @override
  void initState() {
    super.initState();
    _order = widget.order;
    _loadExtra();
  }

  String get _storeId => widget.storeId;

  Future<void> _loadExtra() async {
    try {
      final scores = await Api.customerScores(_storeId, [_order.phone ?? '']);
      final attempts = await Api.confirmationAttempts(_storeId, [_order.id]);
      if (!mounted) return;
      setState(() {
        _score = scores[phoneDigits(_order.phone)];
        _attempts = attempts[_order.id] ?? 0;
      });
    } catch (_) {
      // Extras are best-effort.
    }
  }

  Future<void> _run(Future<void> Function() action, String successMessage) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await action();
      final refreshed = await Api.fetchOrder(_storeId, _order.id);
      if (!mounted) return;
      setState(() {
        if (refreshed != null) _order = refreshed;
      });
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(successMessage)));
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر تنفيذ العملية')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _call() async {
    final digits = phoneDigits(_order.phone);
    if (digits.isEmpty) return;
    await launchUrl(Uri.parse('tel:$digits'));
  }

  Future<void> _whatsapp() async {
    final digits = phoneDigits(_order.phone);
    if (digits.isEmpty) return;
    final text = Uri.encodeComponent(
        'مرحباً ${_order.customerName ?? ''}، بخصوص طلبك ${orderNumber(_order.number)} بمبلغ ${formatDA(_order.total)}');
    await launchUrl(Uri.parse('https://wa.me/2$digits?text=$text'));
  }

  int get _stepIndex {
    switch (_order.status) {
      case 'confirmed':
        return 1;
      case 'shipped':
        return 2;
      case 'delivered':
        return 3;
      case 'returned':
      case 'canceled':
        return 0;
      default:
        return 0;
    }
  }

  @override
  Widget build(BuildContext context) {
    final order = _order;
    final name = (order.customerName ?? '').isEmpty ? 'بدون اسم' : order.customerName!;

    return Scaffold(
      backgroundColor: BrandColors.surface,
      body: SafeArea(
        child: Column(
          children: [
            // ------------------------------------------------ header
            Container(
              color: BrandColors.surfaceLowest,
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
              child: Column(
                children: [
                  Center(
                    child: Container(
                      width: 40,
                      height: 4,
                      decoration: BoxDecoration(
                        color: BrandColors.outlineVariant,
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Text(orderNumber(order.number),
                          style: mono(size: 16, weight: FontWeight.w700, color: BrandColors.primary)),
                      const SizedBox(width: 8),
                      StatusBadge(status: order.status),
                      const Spacer(),
                      InkWell(
                        onTap: () => Navigator.of(context).pop(),
                        borderRadius: BorderRadius.circular(999),
                        child: Container(
                          width: 32,
                          height: 32,
                          alignment: Alignment.center,
                          decoration: const BoxDecoration(
                            color: BrandColors.surfaceLow,
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(Icons.close, size: 18, color: BrandColors.onSurfaceVariant),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  _Stepper(current: _stepIndex),
                ],
              ),
            ),

            // ------------------------------------------------ body
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // customer
                    CardShell(
                      child: Column(
                        children: [
                          Row(
                            children: [
                              Avatar(letter: name, size: 44),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(name,
                                        style: alex(
                                            size: 15, weight: FontWeight.w700, color: BrandColors.onSurface)),
                                    const SizedBox(height: 2),
                                    Text(formatPhone(order.phone),
                                        textDirection: TextDirection.ltr,
                                        style: mono(size: 14, color: BrandColors.primary)),
                                  ],
                                ),
                              ),
                              _CircleAction(
                                icon: Icons.call,
                                background: BrandColors.primary,
                                foreground: BrandColors.onPrimary,
                                onTap: _call,
                              ),
                              const SizedBox(width: 8),
                              _CircleAction(
                                icon: Icons.chat,
                                background: BrandColors.surfaceLow,
                                foreground: BrandColors.onSurface,
                                border: true,
                                onTap: _whatsapp,
                              ),
                            ],
                          ),
                          if (_score != null) ...[
                            const SizedBox(height: 12),
                            Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: const Color(0x66ADF2C3),
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: const Color(0x262C6E49)),
                              ),
                              child: Column(
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text('موثوقية العميل: ${_score!.round()}%',
                                          style: plex(size: 12,
                                              weight: FontWeight.w600,
                                              color: BrandColors.onPrimaryContainer)),
                                      Text('$_attempts محاولة تأكيد',
                                          style: plex(size: 12, color: BrandColors.onPrimaryContainer)),
                                    ],
                                  ),
                                  const SizedBox(height: 8),
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(999),
                                    child: LinearProgressIndicator(
                                      value: (_score! / 100).clamp(0, 1),
                                      minHeight: 6,
                                      backgroundColor: BrandColors.surfaceLowest,
                                      valueColor: const AlwaysStoppedAnimation(BrandColors.primary),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),

                    // delivery
                    CardShell(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text('التوصيل',
                                  style: alex(size: 14, weight: FontWeight.w700, color: BrandColors.onSurface)),
                              Container(
                                padding: const EdgeInsets.all(3),
                                decoration: BoxDecoration(
                                  color: BrandColors.surfaceLow,
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(color: BrandColors.outlineVariant),
                                ),
                                child: Row(
                                  children: [
                                    _ToggleChip(
                                      label: 'للمنزل',
                                      selected: order.deliveryType != 'pickup',
                                    ),
                                    _ToggleChip(
                                      label: 'نقطة استلام',
                                      selected: order.deliveryType == 'pickup',
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          Row(
                            children: [
                              Expanded(
                                child: _InfoBox(
                                  label: 'الولاية',
                                  value: wilayaLabel(order.wilaya).isEmpty
                                      ? '—'
                                      : wilayaLabel(order.wilaya),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: _InfoBox(
                                  label: 'البلدية',
                                  value: (order.commune ?? '').isEmpty ? '—' : order.commune!,
                                ),
                              ),
                            ],
                          ),
                          if ((order.address ?? '').isNotEmpty) ...[
                            const SizedBox(height: 8),
                            _InfoBox(label: 'العنوان', value: order.address!),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),

                    // items + totals
                    CardShell(
                      child: Column(
                        children: [
                          if (order.items.isEmpty)
                            Text('بدون منتجات مسجلة',
                                style: plex(size: 13, color: BrandColors.onSurfaceVariant))
                          else
                            for (final item in order.items) ...[
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(item.name,
                                            style: alex(size: 14, weight: FontWeight.w700,
                                                color: BrandColors.onSurface)),
                                        const SizedBox(height: 2),
                                        Text('الكمية: ${item.quantity} × ${formatDA(item.price)}',
                                            style: plex(size: 12, color: BrandColors.onSurfaceVariant)),
                                      ],
                                    ),
                                  ),
                                  Text(formatDA(item.price * item.quantity),
                                      style: mono(size: 14, weight: FontWeight.w700,
                                          color: BrandColors.onSurface)),
                                ],
                              ),
                              const SizedBox(height: 8),
                            ],
                          if (order.deliveryPrice > 0) ...[
                            const Divider(height: 16),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text('سعر التوصيل',
                                    style: plex(size: 13, color: BrandColors.onSurfaceVariant)),
                                Text(formatDA(order.deliveryPrice),
                                    style: mono(size: 14, color: BrandColors.onSurface)),
                              ],
                            ),
                          ],
                          const SizedBox(height: 10),
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: const Color(0x59ADF2C3),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text('المطلوب عند الاستلام',
                                    style: alex(size: 14, weight: FontWeight.w700,
                                        color: BrandColors.onSurface)),
                                Text(formatDA(order.total),
                                    style: mono(size: 17, weight: FontWeight.w700,
                                        color: BrandColors.primary)),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),

                    if ((order.notes ?? '').isNotEmpty)
                      CardShell(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('ملاحظات',
                                style: alex(size: 13, weight: FontWeight.w700, color: BrandColors.onSurface)),
                            const SizedBox(height: 4),
                            Text(order.notes!, style: plex(size: 13, color: BrandColors.onSurfaceVariant)),
                          ],
                        ),
                      ),
                    const SizedBox(height: 16),

                    // actions
                    ..._actions(order),
                    const SizedBox(height: 8),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  List<Widget> _actions(Order order) {
    final id = order.id;
    final storeId = _storeId;
    final buttons = <Widget>[];

    void add(FilledButton b) => buttons.add(Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: SizedBox(width: double.infinity, child: b),
        ));

    final disabled = _busy;

    if (order.status == 'new') {
      add(FilledButton.icon(
        onPressed: disabled
            ? null
            : () => _run(() => Api.confirmOrder(storeId, order), 'تم تأكيد الطلب وإرساله'),
        icon: const Icon(Icons.check_circle, size: 18),
        label: const Text('تأكيد وإرسال'),
      ));
      buttons.add(Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: disabled
                ? null
                : () => _run(() => Api.refuseOrder(storeId, order), 'تم إلغاء الطلب'),
            icon: const Icon(Icons.cancel_outlined, size: 18),
            label: const Text('إلغاء الطلب'),
            style: OutlinedButton.styleFrom(foregroundColor: BrandColors.error),
          ),
        ),
      ));
    } else if (order.status == 'confirmed') {
      add(FilledButton.icon(
        onPressed: disabled
            ? null
            : () => _run(
                () => Api.updateStatus(storeId, id, order.status, 'shipped'),
                'تم إرسال الطلب للشحن'),
        icon: const Icon(Icons.local_shipping_outlined, size: 18),
        label: const Text('إرسال للشحن'),
      ));
    } else if (order.status == 'shipped') {
      add(FilledButton.icon(
        onPressed: disabled
            ? null
            : () => _run(
                () => Api.updateStatus(storeId, id, order.status, 'delivered'),
                'تم تعليم الطلب كمُسلَّم'),
        icon: const Icon(Icons.home_outlined, size: 18),
        label: const Text('تم التوصيل'),
      ));
      buttons.add(Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: disabled
                ? null
                : () => _run(
                    () => Api.updateStatus(storeId, id, order.status, 'returned'),
                    'تم تعليم الطلب كمرتجع'),
            icon: const Icon(Icons.keyboard_return, size: 18),
            label: const Text('مرتجع'),
          ),
        ),
      ));
    }

    if (buttons.isEmpty) {
      buttons.add(Text(
        'لا توجد إجراءات متاحة لحالة «${statusInfo(order.status).label}»',
        textAlign: TextAlign.center,
        style: plex(size: 13, color: BrandColors.onSurfaceVariant),
      ));
    }
    return buttons;
  }
}

class _CircleAction extends StatelessWidget {
  final IconData icon;
  final Color background;
  final Color foreground;
  final bool border;
  final VoidCallback onTap;

  const _CircleAction({
    required this.icon,
    required this.background,
    required this.foreground,
    this.border = false,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        width: 38,
        height: 38,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: background,
          shape: BoxShape.circle,
          border: border ? Border.all(color: BrandColors.outlineVariant) : null,
        ),
        child: Icon(icon, size: 18, color: foreground),
      ),
    );
  }
}

class _ToggleChip extends StatelessWidget {
  final String label;
  final bool selected;
  const _ToggleChip({required this.label, required this.selected});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: selected ? BrandColors.surfaceLowest : Colors.transparent,
        borderRadius: BorderRadius.circular(6),
        boxShadow: selected
            ? const [BoxShadow(color: Color(0x1A000000), blurRadius: 3, offset: Offset(0, 1))]
            : null,
      ),
      child: Text(
        label,
        style: alex(
          size: 11,
          weight: FontWeight.w700,
          color: selected ? BrandColors.primary : BrandColors.onSurfaceVariant,
        ),
      ),
    );
  }
}

class _InfoBox extends StatelessWidget {
  final String label;
  final String value;
  const _InfoBox({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: BrandColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: BrandColors.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: plex(size: 11, color: BrandColors.onSurfaceVariant)),
          const SizedBox(height: 3),
          Text(value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: alex(size: 13, weight: FontWeight.w700, color: BrandColors.onSurface)),
        ],
      ),
    );
  }
}

class _Stepper extends StatelessWidget {
  final int current;
  const _Stepper({required this.current});

  @override
  Widget build(BuildContext context) {
    const steps = ['جديد', 'مؤكد', 'مرسل', 'مكتمل'];
    return Row(
      children: [
        for (var i = 0; i < steps.length; i++) ...[
          _StepDot(index: i, state: i < current ? 0 : i == current ? 1 : 2),
          if (i < steps.length - 1)
            Expanded(
              child: Container(
                height: 3,
                margin: const EdgeInsets.symmetric(horizontal: 4),
                decoration: BoxDecoration(
                  color: i < current ? BrandColors.primary : BrandColors.outlineVariant,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
        ],
      ],
    );
  }
}

class _StepDot extends StatelessWidget {
  final int index;
  /// 0 = done, 1 = current, 2 = todo
  final int state;
  const _StepDot({required this.index, required this.state});

  @override
  Widget build(BuildContext context) {
    final done = state == 0;
    final current = state == 1;
    return Container(
      width: 24,
      height: 24,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: done
            ? BrandColors.primary
            : current
                ? BrandColors.warningContainer
                : BrandColors.surfaceContainer,
        border: current ? Border.all(color: BrandColors.warning, width: 2) : null,
      ),
      child: done
          ? const Icon(Icons.check, size: 14, color: BrandColors.onPrimary)
          : current
              ? Container(
                  width: 8,
                  height: 8,
                  decoration: const BoxDecoration(
                      color: BrandColors.warning, shape: BoxShape.circle),
                )
              : Text('${index + 1}',
                  style: mono(size: 11, weight: FontWeight.w700, color: BrandColors.onSurfaceVariant)),
    );
  }
}

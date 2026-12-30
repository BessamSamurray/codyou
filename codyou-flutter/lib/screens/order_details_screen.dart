import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/carriers.dart';
import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'order_edit_screen.dart';
import 'send_to_delivery_screen.dart';

/// Order details per the RTL-3 design: status stepper card, returns warning,
/// customer/address card with editable wilaya + carrier, amount summary,
/// return/blacklist actions, primary CTA and the event timeline.
class OrderDetailsScreen extends StatefulWidget {
  final Order order;
  final String storeId;
  const OrderDetailsScreen({
    super.key,
    required this.order,
    required this.storeId,
  });

  @override
  State<OrderDetailsScreen> createState() => _OrderDetailsScreenState();
}

class _OrderDetailsScreenState extends State<OrderDetailsScreen> {
  late Order _order;
  bool _busy = false;
  double? _score;
  int _attempts = 0;
  List<OrderEvent> _events = const [];

  @override
  void initState() {
    super.initState();
    _order = widget.order;
    _loadExtra();
  }

  String get _storeId => widget.storeId;

  String get _sourceLabel {
    final s = (_order.source ?? '').trim();
    if (s.isEmpty || s == 'manual') return 'يدوي';
    if (s.toLowerCase() == 'api') return 'API';
    return s[0].toUpperCase() + s.substring(1);
  }

  Future<void> _loadExtra() async {
    try {
      final results = await Future.wait([
        Api.customerScores(_storeId, [_order.phone ?? '']),
        Api.confirmationAttempts(_storeId, [_order.id]),
        Api.fetchOrderEvents(_storeId, _order.id),
      ]);
      if (!mounted) return;
      setState(() {
        _score = (results[0] as Map<String, double>)[phoneDigits(_order.phone)];
        _attempts = (results[1] as Map<String, int>)[_order.id] ?? 0;
        _events = results[2] as List<OrderEvent>;
      });
    } catch (_) {
      // Extras are best-effort.
    }
  }

  Future<void> _run(
    Future<void> Function() action,
    String successMessage,
  ) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await action();
      final refreshed = await Api.fetchOrder(_storeId, _order.id);
      if (!mounted) return;
      setState(() {
        if (refreshed != null) _order = refreshed;
      });
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(successMessage)));
      _loadExtra();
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
      'مرحباً ${_order.customerName ?? ''}، بخصوص طلبك ${orderNumber(_order.number)} بمبلغ ${formatDA(_order.total)}',
    );
    await launchUrl(Uri.parse('https://wa.me/2$digits?text=$text'));
  }

  /// 1=new(confirm stage), 2=confirmed, 3=shipped, 4=delivered(all done).
  int get _stepIndex {
    return switch (_order.status) {
      'confirmed' => 2,
      'shipped' => 3,
      'delivered' => 4,
      _ => 1,
    };
  }

  (String, Color, Color) get _statusPill {
    return switch (_order.status) {
      'new' => (
        'قيد التأكيد',
        BrandColors.warningContainer,
        BrandColors.onWarningContainer,
      ),
      'confirmed' => (
        'مؤكد',
        BrandColors.primaryContainer,
        BrandColors.onPrimaryContainer,
      ),
      'shipped' => (
        'مشحون',
        BrandColors.accentContainer,
        BrandColors.onAccentContainer,
      ),
      'delivered' => (
        'تم التسليم',
        BrandColors.successContainer,
        BrandColors.onSuccessContainer,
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
      _ => (
        statusInfo(_order.status).label,
        statusInfo(_order.status).background,
        statusInfo(_order.status).foreground,
      ),
    };
  }

  Future<void> _openSend() async {
    final sent = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => SendToDeliveryScreen(order: _order, storeId: _storeId),
      ),
    );
    if (sent == true && mounted) {
      final refreshed = await Api.fetchOrder(_storeId, _order.id);
      if (!mounted) return;
      setState(() {
        if (refreshed != null) _order = refreshed;
      });
      _loadExtra();
    }
  }

  Future<void> _pickWilaya() async {
    const codes = [
      '16',
      '09',
      '35',
      '42',
      '31',
      '25',
      '19',
      '06',
      '15',
      '23',
      '13',
      '05',
    ];
    final picked = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: BrandColors.surfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            for (final code in codes)
              ListTile(
                title: Text(
                  wilayaLabel(code),
                  style: plex(size: 15, color: BrandColors.onSurface),
                ),
                trailing: wilayaLabel(_order.wilaya).startsWith(code)
                    ? const Icon(Icons.check_circle, color: BrandColors.primary)
                    : null,
                onTap: () => Navigator.of(ctx).pop(code),
              ),
            const SizedBox(height: 12),
          ],
        ),
      ),
    );
    if (picked == null || !mounted) return;
    await _run(
      () => Api.updateOrderField(_storeId, _order.id, 'wilaya', picked),
      'تم تحديث الولاية',
    );
  }

  Future<void> _pickCarrier() async {
    final picked = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: BrandColors.surfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            for (final c in kCarriers)
              ListTile(
                leading: CarrierLogo(carrierName: c.name, size: 28),
                title: Text(
                  c.name,
                  style: plex(
                    size: 15,
                    weight: FontWeight.w600,
                    color: BrandColors.onSurface,
                  ),
                ),
                trailing: carrierByName(_order.carrier)?.name == c.name
                    ? const Icon(Icons.check_circle, color: BrandColors.primary)
                    : null,
                onTap: () => Navigator.of(ctx).pop(c.name),
              ),
            const SizedBox(height: 12),
          ],
        ),
      ),
    );
    if (picked == null || !mounted) return;
    await _run(
      () => Api.updateOrderField(_storeId, _order.id, 'carrier', picked),
      'تم تحديث شركة التوصيل',
    );
  }

  Future<void> _openReturnSheet() async {
    const reasons = [
      'العميل لم يرد على الموزع',
      'رفض الاستلام عند الباب',
      'عنوان غير مكتمل',
    ];
    var reason = reasons.first;
    var restock = true;
    final result = await showModalBottomSheet<(String, bool)>(
      context: context,
      isScrollControlled: true,
      backgroundColor: BrandColors.surfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => Padding(
          padding: const EdgeInsets.fromLTRB(20, 20, 20, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Text(
                    'تسجيل مرتجع',
                    style: alex(
                      size: 17,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const Spacer(),
                  InkWell(
                    onTap: () => Navigator.of(ctx).pop(),
                    borderRadius: BorderRadius.circular(999),
                    child: Container(
                      width: 34,
                      height: 34,
                      alignment: Alignment.center,
                      decoration: const BoxDecoration(
                        color: BrandColors.surfaceLow,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.close,
                        size: 18,
                        color: BrandColors.onSurface,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              for (final r in reasons)
                InkWell(
                  onTap: () => setSheet(() => reason = r),
                  borderRadius: BorderRadius.circular(10),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 4,
                      vertical: 10,
                    ),
                    child: Row(
                      children: [
                        Icon(
                          reason == r
                              ? Icons.radio_button_checked
                              : Icons.radio_button_unchecked,
                          size: 22,
                          color: reason == r
                              ? BrandColors.primary
                              : BrandColors.onSurfaceVariant,
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(
                            r,
                            style: plex(size: 15, color: BrandColors.onSurface),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              CheckboxListTile(
                value: restock,
                activeColor: BrandColors.primary,
                contentPadding: EdgeInsets.zero,
                title: Text(
                  'إعادة الكمية تلقائياً إلى المخزون (Restock)',
                  style: plex(size: 14, color: BrandColors.onSurface),
                ),
                onChanged: (v) => setSheet(() => restock = v ?? false),
              ),
              const SizedBox(height: 14),
              SizedBox(
                height: 52,
                child: FilledButton(
                  onPressed: () => Navigator.of(ctx).pop((reason, restock)),
                  child: Text(
                    'تأكيد المرتجع',
                    style: alex(size: 15, weight: FontWeight.w700),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
    if (result == null || !mounted) return;
    await _run(
      () => Api.registerReturn(
        _storeId,
        _order,
        reason: result.$1,
        restock: result.$2,
      ),
      'تم تسجيل المرتجع',
    );
  }

  Future<void> _confirmBlacklist() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: BrandColors.surfaceLowest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'إضافة إلى القائمة السوداء',
          style: alex(size: 17, weight: FontWeight.w700),
        ),
        content: Text(
          'حظر العميل ${_order.customerName ?? ''} (${formatPhone(_order.phone)})؟ لن تتمكن من تأكيد طلباته مستقبلاً.',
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
            child: const Text('حظر العميل'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    await _run(
      () => Api.addToBlacklist(
        _storeId,
        _order.phone ?? '',
        'حظر يدوي من تفاصيل الطلب',
      ),
      'تمت إضافة العميل إلى القائمة السوداء',
    );
  }

  Future<void> _headerMenu() async {
    final score = _score;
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
            ListTile(
              leading: const Icon(Icons.call, color: BrandColors.primary),
              title: Text(
                'اتصال بالعميل',
                style: plex(size: 15, weight: FontWeight.w600),
              ),
              onTap: () => Navigator.of(ctx).pop('call'),
            ),
            ListTile(
              leading: const Icon(Icons.chat, color: BrandColors.primary),
              title: Text(
                'مراسلة واتساب',
                style: plex(size: 15, weight: FontWeight.w600),
              ),
              onTap: () => Navigator.of(ctx).pop('whatsapp'),
            ),
            ListTile(
              leading: const Icon(
                Icons.edit_outlined,
                color: BrandColors.primary,
              ),
              title: Text(
                'تعديل الطلب',
                style: plex(size: 15, weight: FontWeight.w600),
              ),
              onTap: () => Navigator.of(ctx).pop('edit'),
            ),
            if (score != null)
              ListTile(
                leading: const Icon(
                  Icons.verified_outlined,
                  color: BrandColors.primary,
                ),
                title: Text(
                  'موثوقية العميل: ${score.round()}% · $_attempts محاولة تأكيد',
                  style: plex(size: 15, color: BrandColors.onSurface),
                ),
                onTap: () => Navigator.of(ctx).pop(),
              ),
          ],
        ),
      ),
    );
    if (!mounted || action == null) return;
    if (action == 'call') await _call();
    if (action == 'whatsapp') await _whatsapp();
    if (!mounted) return;
    if (action == 'edit') {
      final saved = await Navigator.of(context).push<bool>(
        MaterialPageRoute(
          builder: (_) => OrderEditScreen(order: _order, storeId: _storeId),
        ),
      );
      if (saved == true && mounted) {
        final refreshed = await Api.fetchOrder(_storeId, _order.id);
        if (!mounted) return;
        setState(() {
          if (refreshed != null) _order = refreshed;
        });
        _loadExtra();
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final order = _order;
    final name = (order.customerName ?? '').isEmpty
        ? 'بدون اسم'
        : order.customerName!;
    final (pillText, pillBg, pillFg) = _statusPill;
    final showReturnActions =
        order.status != 'returned' && order.status != 'canceled';

    return Scaffold(
      backgroundColor: BrandColors.surface,
      body: SafeArea(
        child: Column(
          children: [
            // ------------------------------------------------ header
            Container(
              color: BrandColors.surfaceLowest,
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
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
                  Expanded(
                    child: Column(
                      children: [
                        Text(
                          orderNumber(order.number),
                          style: mono(
                            size: 17,
                            weight: FontWeight.w800,
                            color: BrandColors.onSurface,
                          ),
                        ),
                        Text(
                          '${timeAgoAr(order.createdAt)} · $_sourceLabel',
                          style: plex(
                            size: 11,
                            color: BrandColors.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ),
                  InkWell(
                    onTap: _headerMenu,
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
                        Icons.more_horiz,
                        size: 20,
                        color: BrandColors.onSurface,
                      ),
                    ),
                  ),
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
                    // stepper card
                    CardShell(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(
                                'مراحل حالة الطلب',
                                style: alex(
                                  size: 15,
                                  weight: FontWeight.w700,
                                  color: BrandColors.onSurface,
                                ),
                              ),
                              const Spacer(),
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
                                  style: plex(
                                    size: 11,
                                    weight: FontWeight.w700,
                                    color: pillFg,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 16),
                          _Stepper(current: _stepIndex),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),

                    // returns warning
                    if (_score != null && _score! < 50) ...[
                      Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFEF2F2),
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: const Color(0xFFF5C6C6)),
                        ),
                        child: Row(
                          children: [
                            const Icon(
                              Icons.warning_amber_outlined,
                              size: 26,
                              color: BrandColors.error,
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'مرتجعات سابقة لهذا الرقم',
                                    style: alex(
                                      size: 14,
                                      weight: FontWeight.w700,
                                      color: const Color(0xFF7F1D1D),
                                    ),
                                  ),
                                  Text(
                                    'محاولات تأكيد سابقة: $_attempts',
                                    style: plex(
                                      size: 12,
                                      color: const Color(0xFF991B1B),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                    ],

                    // customer + address
                    CardShell(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(
                                'بيانات العميل والعنوان',
                                style: alex(
                                  size: 15,
                                  weight: FontWeight.w700,
                                  color: BrandColors.onSurface,
                                ),
                              ),
                              const Spacer(),
                              InkWell(
                                onTap: _call,
                                borderRadius: BorderRadius.circular(999),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 12,
                                    vertical: 7,
                                  ),
                                  decoration: BoxDecoration(
                                    color: BrandColors.primaryContainer,
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(
                                        Icons.call,
                                        size: 15,
                                        color: BrandColors.primary,
                                      ),
                                      const SizedBox(width: 6),
                                      Text(
                                        formatPhone(order.phone),
                                        style: mono(
                                          size: 13,
                                          weight: FontWeight.w700,
                                          color: BrandColors.onPrimaryContainer,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 14),
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: _labelValue('العميل', name, bold: true),
                              ),
                              Expanded(
                                child: _labelValue(
                                  'البلدية',
                                  (order.commune ?? '').isEmpty
                                      ? '—'
                                      : order.commune!,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: _labelValue(
                                  'الولاية (قابلة للتعديل)',
                                  wilayaLabel(order.wilaya).isEmpty
                                      ? '—'
                                      : wilayaLabel(order.wilaya),
                                  onTap: _busy ? null : _pickWilaya,
                                  trailing: const Icon(
                                    Icons.expand_more,
                                    size: 18,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: _labelValue(
                                  'شركة التوصيل',
                                  (order.carrier ?? '').isEmpty
                                      ? 'غير محددة'
                                      : (carrierByName(order.carrier)?.name ??
                                            order.carrier!),
                                  onTap: _busy ? null : _pickCarrier,
                                  trailing: const Icon(
                                    Icons.expand_more,
                                    size: 18,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          _labelValue(
                            'العنوان',
                            (order.address ?? '').isEmpty
                                ? '—'
                                : order.address!,
                          ),
                          const SizedBox(height: 12),
                          Text(
                            'ملاحظات',
                            style: plex(
                              size: 12,
                              color: BrandColors.onSurfaceVariant,
                            ),
                          ),
                          const SizedBox(height: 6),
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: BrandColors.surfaceLow,
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Text(
                              (order.notes ?? '').isEmpty
                                  ? 'لا ملاحظات'
                                  : order.notes!,
                              style: plex(
                                size: 13,
                                color: BrandColors.onSurface,
                              ),
                            ),
                          ),
                          if (_score != null && _score! >= 50) ...[
                            const SizedBox(height: 12),
                            Row(
                              children: [
                                Text(
                                  'موثوقية العميل: ${_score!.round()}%',
                                  style: plex(
                                    size: 12,
                                    weight: FontWeight.w600,
                                    color: BrandColors.primary,
                                  ),
                                ),
                                const Spacer(),
                                Text(
                                  '$_attempts محاولة تأكيد',
                                  style: plex(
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
                    const SizedBox(height: 12),

                    // amount summary
                    CardShell(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'ملخص المبلغ',
                            style: alex(
                              size: 15,
                              weight: FontWeight.w700,
                              color: BrandColors.onSurface,
                            ),
                          ),
                          const SizedBox(height: 12),
                          if (order.items.isEmpty)
                            Text(
                              'بدون منتجات مسجلة',
                              style: plex(
                                size: 13,
                                color: BrandColors.onSurfaceVariant,
                              ),
                            )
                          else
                            for (final item in order.items) ...[
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(
                                    child: Text(
                                      '${item.name} × ${item.quantity}',
                                      style: alex(
                                        size: 14,
                                        weight: FontWeight.w600,
                                        color: BrandColors.onSurface,
                                      ),
                                    ),
                                  ),
                                  Text(
                                    formatDA(item.price * item.quantity),
                                    style: mono(
                                      size: 14,
                                      color: BrandColors.onSurface,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 8),
                            ],
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                order.deliveryType == 'pickup'
                                    ? 'رسوم التوصيل (مكتب)'
                                    : 'رسوم التوصيل (منزل)',
                                style: plex(
                                  size: 13,
                                  color: BrandColors.onSurfaceVariant,
                                ),
                              ),
                              Text(
                                formatDA(order.deliveryPrice),
                                style: mono(
                                  size: 14,
                                  color: BrandColors.onSurface,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          const Divider(height: 1),
                          const SizedBox(height: 12),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                'الإجمالي المستحق',
                                style: alex(
                                  size: 15,
                                  weight: FontWeight.w800,
                                  color: BrandColors.onSurface,
                                ),
                              ),
                              Text(
                                formatDA(order.total),
                                style: mono(
                                  size: 18,
                                  weight: FontWeight.w800,
                                  color: BrandColors.primary,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),

                    // return / blacklist
                    if (showReturnActions) ...[
                      Row(
                        children: [
                          Expanded(
                            child: FilledButton.icon(
                              onPressed: _busy ? null : _openReturnSheet,
                              icon: const Icon(
                                Icons.assignment_return_outlined,
                                size: 18,
                              ),
                              label: const Text('تسجيل مرتجع'),
                              style: FilledButton.styleFrom(
                                backgroundColor: BrandColors.warningContainer,
                                foregroundColor: BrandColors.onWarningContainer,
                                elevation: 0,
                                padding: const EdgeInsets.symmetric(
                                  vertical: 13,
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
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: FilledButton.icon(
                              onPressed: _busy ? null : _confirmBlacklist,
                              icon: const Icon(Icons.block, size: 18),
                              label: const Text('للقائمة السوداء'),
                              style: FilledButton.styleFrom(
                                backgroundColor: const Color(0xFFFFEEEE),
                                foregroundColor: BrandColors.error,
                                elevation: 0,
                                padding: const EdgeInsets.symmetric(
                                  vertical: 13,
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
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                    ],

                    // primary actions
                    ..._actions(order),
                    const SizedBox(height: 16),

                    // timeline
                    if (_events.isNotEmpty) ...[
                      Text(
                        'السجل الزمني',
                        style: alex(
                          size: 15,
                          weight: FontWeight.w700,
                          color: BrandColors.onSurface,
                        ),
                      ),
                      const SizedBox(height: 8),
                      CardShell(
                        padding: const EdgeInsets.all(6),
                        child: Column(
                          children: [
                            for (var i = 0; i < _events.length; i++) ...[
                              if (i > 0) const Divider(height: 1),
                              Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 9,
                                ),
                                child: Row(
                                  children: [
                                    Container(
                                      width: 8,
                                      height: 8,
                                      decoration: const BoxDecoration(
                                        color: BrandColors.primary,
                                        shape: BoxShape.circle,
                                      ),
                                    ),
                                    const SizedBox(width: 10),
                                    Expanded(
                                      child: Text(
                                        _eventLabel(_events[i]),
                                        style: plex(
                                          size: 13,
                                          color: BrandColors.onSurface,
                                        ),
                                      ),
                                    ),
                                    Text(
                                      clockOf(_events[i].createdAt),
                                      style: mono(
                                        size: 11,
                                        color: BrandColors.onSurfaceVariant,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: 8),
                    ],
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  String _eventLabel(OrderEvent e) {
    final note = (e.note ?? '').trim();
    return switch (e.type) {
      'created' => 'تم استيراد الطلب من $_sourceLabel',
      'confirmation' => switch (e.note) {
        'answered' => 'مكالمة — تم التأكيد',
        'no_answer' => 'مكالمة أولى — لا يرد',
        'refused' => 'مكالمة — رفض العميل',
        'postponed' => 'تأجيل المكالمة',
        _ => note.isNotEmpty ? note : 'مكالمة تأكيد',
      },
      'status_change' => switch (e.toStatus) {
        'confirmed' => 'تأكيد الطلب',
        'shipped' => 'تم إرسال الطلب للشحن',
        'delivered' => 'تم تسليم الطلب',
        'returned' => 'تم إرجاع الطلب',
        'canceled' => 'تم إلغاء الطلب',
        _ => note.isNotEmpty ? note : 'تحديث حالة الطلب',
      },
      'return' => note.isNotEmpty ? note : 'تسجيل مرتجع',
      _ => note.isNotEmpty ? note : e.type,
    };
  }

  Widget _labelValue(
    String label,
    String value, {
    bool bold = false,
    VoidCallback? onTap,
    Widget? trailing,
  }) {
    final content = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: plex(size: 12, color: BrandColors.onSurfaceVariant)),
        const SizedBox(height: 4),
        Row(
          children: [
            Expanded(
              child: Text(
                value,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: bold
                    ? alex(
                        size: 15,
                        weight: FontWeight.w700,
                        color: BrandColors.onSurface,
                      )
                    : plex(
                        size: 14,
                        weight: FontWeight.w600,
                        color: BrandColors.onSurface,
                      ),
              ),
            ),
            ?trailing,
          ],
        ),
      ],
    );
    if (onTap == null) return content;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: content,
    );
  }

  List<Widget> _actions(Order order) {
    final id = order.id;
    final storeId = _storeId;
    final buttons = <Widget>[];

    void add(Widget b) => buttons.add(
      Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: SizedBox(width: double.infinity, child: b),
      ),
    );

    final disabled = _busy;

    if (order.status == 'new') {
      add(
        FilledButton.icon(
          onPressed: disabled
              ? null
              : () => _run(
                  () => Api.confirmOrder(storeId, order),
                  'تم تأكيد الطلب وإرساله',
                ),
          icon: const Icon(Icons.check_circle, size: 18),
          label: Text(
            'تأكيد وإرسال',
            style: alex(size: 15, weight: FontWeight.w700),
          ),
          style: FilledButton.styleFrom(
            padding: const EdgeInsets.symmetric(vertical: 15),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
        ),
      );
      add(
        OutlinedButton.icon(
          onPressed: disabled
              ? null
              : () => _run(
                  () => Api.refuseOrder(storeId, order),
                  'تم إلغاء الطلب',
                ),
          icon: const Icon(Icons.cancel_outlined, size: 18),
          label: const Text('إلغاء الطلب'),
          style: OutlinedButton.styleFrom(
            foregroundColor: BrandColors.error,
            padding: const EdgeInsets.symmetric(vertical: 13),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
        ),
      );
    } else if (order.status == 'confirmed') {
      add(
        FilledButton.icon(
          onPressed: disabled ? null : _openSend,
          icon: const Icon(Icons.local_shipping_outlined, size: 18),
          label: Text(
            'إرسال لشركة التوصيل',
            style: alex(size: 15, weight: FontWeight.w700),
          ),
          style: FilledButton.styleFrom(
            padding: const EdgeInsets.symmetric(vertical: 15),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
        ),
      );
    } else if (order.status == 'shipped') {
      add(
        FilledButton.icon(
          onPressed: disabled
              ? null
              : () => _run(
                  () =>
                      Api.updateStatus(storeId, id, order.status, 'delivered'),
                  'تم تعليم الطلب كمُسلَّم',
                ),
          icon: const Icon(Icons.home_outlined, size: 18),
          label: const Text('تم التوصيل'),
          style: FilledButton.styleFrom(
            padding: const EdgeInsets.symmetric(vertical: 15),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
        ),
      );
    }
    return buttons;
  }
}

class _Stepper extends StatelessWidget {
  final int current;
  const _Stepper({required this.current});

  @override
  Widget build(BuildContext context) {
    const steps = ['جديد', 'تأكيد', 'شحن', 'تسليم'];
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < steps.length; i++) ...[
          Column(
            children: [
              _StepDot(
                index: i,
                state: i < current
                    ? 0
                    : i == current
                    ? 1
                    : 2,
              ),
              const SizedBox(height: 6),
              Text(
                steps[i],
                style: plex(
                  size: 12,
                  weight: i == current ? FontWeight.w700 : FontWeight.w400,
                  color: i == current
                      ? BrandColors.warning
                      : BrandColors.onSurfaceVariant,
                ),
              ),
            ],
          ),
          if (i < steps.length - 1)
            Expanded(
              child: Container(
                height: 3,
                margin: const EdgeInsets.only(top: 12, left: 4, right: 4),
                decoration: BoxDecoration(
                  color: i < current
                      ? BrandColors.primary
                      : BrandColors.outlineVariant,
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
      width: 26,
      height: 26,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: done
            ? BrandColors.primary
            : current
            ? BrandColors.warning
            : BrandColors.surfaceContainer,
      ),
      child: done
          ? const Icon(Icons.check, size: 15, color: BrandColors.onPrimary)
          : Text(
              '${index + 1}',
              style: mono(
                size: 12,
                weight: FontWeight.w700,
                color: current
                    ? BrandColors.onPrimary
                    : BrandColors.onSurfaceVariant,
              ),
            ),
    );
  }
}

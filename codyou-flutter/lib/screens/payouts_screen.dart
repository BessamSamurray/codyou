import 'package:flutter/services.dart' show Clipboard, ClipboardData;
import 'package:material_ui/material_ui.dart';

import '../core/carriers.dart';
import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';

/// "التحصيلات" (web `/payouts` parity): awaiting COD per carrier, record a
/// payout (expected vs actual, fees, difference), history with delete.
class PayoutsScreen extends StatefulWidget {
  final ShellController controller;
  const PayoutsScreen({super.key, required this.controller});

  @override
  State<PayoutsScreen> createState() => _PayoutsScreenState();
}

class _PayoutsData {
  final List<Shipment> shipments;
  final List<Payout> payouts;
  const _PayoutsData({required this.shipments, required this.payouts});
}

class _PayoutsScreenState extends State<PayoutsScreen> {
  Future<_PayoutsData>? _future;
  String? _carrier;
  final _amount = TextEditingController();
  final _fees = TextEditingController(text: '0');
  final _note = TextEditingController();
  DateTime _paidDate = DateTime.now();
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _future = _load();
    _amount.addListener(() => setState(() {}));
    _fees.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _amount.dispose();
    _fees.dispose();
    _note.dispose();
    super.dispose();
  }

  Future<_PayoutsData> _load() async {
    final storeId = widget.controller.store!.id;
    final results = await Future.wait([
      Api.fetchShipments(storeId, limit: 500),
      Api.fetchPayouts(storeId),
    ]);
    return _PayoutsData(
      shipments: results[0] as List<Shipment>,
      payouts: results[1] as List<Payout>,
    );
  }

  void _reload() => setState(() => _future = _load());

  List<Shipment> _awaitingFor(_PayoutsData data, String carrier) => data
      .shipments
      .where(
        (s) =>
            !s.collected &&
            s.status == 'delivered' &&
            (carrierByName(s.carrier)?.name ?? s.carrier) == carrier,
      )
      .toList();

  double get _amountValue =>
      double.tryParse(_amount.text.replaceAll(RegExp(r'[^\d.]'), '')) ?? 0;
  double get _feesValue =>
      double.tryParse(_fees.text.replaceAll(RegExp(r'[^\d.]'), '')) ?? 0;

  Future<void> _record(_PayoutsData data) async {
    final carrier = _carrier;
    if (carrier == null) {
      setState(() => _error = 'اختر شركة الشحن أولاً');
      return;
    }
    if (_amountValue <= 0) {
      setState(() => _error = 'أدخل المبلغ المستلم');
      return;
    }
    final awaiting = _awaitingFor(data, carrier);
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await Api.recordPayout(
        widget.controller.store!.id,
        carrier: carrier,
        amount: _amountValue,
        paidAt: _paidDate.toUtc().toIso8601String(),
        note: _note.text.trim(),
        shipmentIds: awaiting.map((s) => s.id).toList(),
      );
      if (!mounted) return;
      setState(() {
        _saving = false;
        _amount.clear();
        _fees.text = '0';
        _note.clear();
      });
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('تم تسجيل التحصيل بنجاح')));
      _reload();
      widget.controller.refreshStats();
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = 'تعذر تسجيل التحصيل';
      });
    }
  }

  Future<void> _delete(Payout payout) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: BrandColors.surfaceLowest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'حذف التحصيل',
          style: alex(size: 17, weight: FontWeight.w700),
        ),
        content: Text(
          'حذف تحصيل ${payout.carrier} بمبلغ ${formatDA(payout.amount)}؟',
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
      await Api.deletePayout(widget.controller.store!.id, payout.id);
      if (!mounted) return;
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر الحذف')));
    }
  }

  Future<void> _export(List<Payout> payouts) async {
    if (payouts.isEmpty) return;
    final buf = StringBuffer('الشركة,المبلغ,التاريخ,ملاحظة\n');
    for (final p in payouts) {
      buf.writeln(
        '${p.carrier.replaceAll(',', ' ')},${p.amount.toStringAsFixed(0)},${p.paidAt},${(p.note ?? '').replaceAll(',', ' ')}',
      );
    }
    await Clipboard.setData(ClipboardData(text: buf.toString()));
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('تم نسخ CSV (${payouts.length} تحصيل)')),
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
                    'التحصيلات',
                    style: alex(
                      size: 20,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const Spacer(),
                  FutureBuilder<_PayoutsData>(
                    future: _future,
                    builder: (context, snapshot) {
                      final payouts =
                          snapshot.data?.payouts ?? const <Payout>[];
                      return IconButton(
                        onPressed: payouts.isEmpty
                            ? null
                            : () => _export(payouts),
                        icon: const Icon(Icons.download, size: 20),
                        color: BrandColors.onSurface,
                        tooltip: 'تصدير CSV',
                      );
                    },
                  ),
                ],
              ),
            ),
            Expanded(
              child: FutureBuilder<_PayoutsData>(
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

                  final awaitingTotal = data.shipments
                      .where((s) => !s.collected && s.status == 'delivered')
                      .fold<double>(0, (sum, s) => sum + s.codAmount);
                  final awaitingCount = data.shipments
                      .where((s) => !s.collected && s.status == 'delivered')
                      .length;
                  final carrier = _carrier;
                  final awaitingForCarrier = carrier == null
                      ? const <Shipment>[]
                      : _awaitingFor(data, carrier);
                  final expected = awaitingForCarrier.fold<double>(
                    0,
                    (sum, s) => sum + s.codAmount,
                  );
                  final difference = expected - _amountValue - _feesValue;

                  return RefreshIndicator(
                    color: BrandColors.primary,
                    onRefresh: () async => _reload(),
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: _summary(
                                'بانتظار التحصيل',
                                formatDA(awaitingTotal),
                                '$awaitingCount شحنة مُسلّمة',
                                BrandColors.warningContainer,
                                BrandColors.onWarningContainer,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _summary(
                                'إجمالي المحصّل',
                                formatDA(
                                  data.payouts.fold<double>(
                                    0,
                                    (s, p) => s + p.amount,
                                  ),
                                ),
                                '${data.payouts.length} دفعة',
                                BrandColors.primaryContainer,
                                BrandColors.onPrimaryContainer,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 18),
                        SectionTitle(title: 'تسجيل تحصيل جديد'),
                        const SizedBox(height: 10),
                        CardShell(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Text(
                                'شركة الشحن',
                                style: plex(
                                  size: 13,
                                  weight: FontWeight.w600,
                                  color: BrandColors.onSurfaceVariant,
                                ),
                              ),
                              const SizedBox(height: 6),
                              DropdownButtonFormField<String>(
                                initialValue: _carrier,
                                hint: const Text('اختر الشركة'),
                                style: plex(
                                  size: 14,
                                  color: BrandColors.onSurface,
                                ),
                                dropdownColor: BrandColors.surfaceLowest,
                                icon: const Icon(
                                  Icons.keyboard_arrow_down,
                                  size: 20,
                                ),
                                items: kCarriers
                                    .map(
                                      (c) => DropdownMenuItem(
                                        value: c.name,
                                        child: Text(c.name),
                                      ),
                                    )
                                    .toList(),
                                onChanged: (v) {
                                  setState(() {
                                    _carrier = v;
                                    final exp = v == null
                                        ? 0.0
                                        : _awaitingFor(data, v).fold<double>(
                                            0,
                                            (s, sh) => s + sh.codAmount,
                                          );
                                    _amount.text = exp.toStringAsFixed(0);
                                  });
                                },
                              ),
                              const SizedBox(height: 14),
                              Row(
                                children: [
                                  Expanded(
                                    child: _miniField(
                                      'المبلغ المستلم (دج)',
                                      _amount,
                                      hint: '0',
                                    ),
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: _miniField(
                                      'الرسوم (دج)',
                                      _fees,
                                      hint: '0',
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 10),
                              Row(
                                children: [
                                  Text(
                                    'المتوقع من الشحنات:',
                                    style: plex(
                                      size: 13,
                                      color: BrandColors.onSurfaceVariant,
                                    ),
                                  ),
                                  const Spacer(),
                                  Text(
                                    formatDA(expected),
                                    style: mono(
                                      size: 14,
                                      weight: FontWeight.w700,
                                      color: BrandColors.onSurface,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 4),
                              Row(
                                children: [
                                  Text(
                                    'الفرق:',
                                    style: plex(
                                      size: 13,
                                      color: BrandColors.onSurfaceVariant,
                                    ),
                                  ),
                                  const Spacer(),
                                  Text(
                                    expected == 0 && _amountValue == 0
                                        ? '—'
                                        : formatDA(difference),
                                    style: mono(
                                      size: 14,
                                      weight: FontWeight.w700,
                                      color: difference < 0
                                          ? BrandColors.error
                                          : BrandColors.primary,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 14),
                              _miniField(
                                'ملاحظة (اختياري)',
                                _note,
                                hint: 'رقم الإيصال...',
                              ),
                              const SizedBox(height: 12),
                              InkWell(
                                onTap: () async {
                                  final picked = await showDatePicker(
                                    context: context,
                                    initialDate: _paidDate,
                                    firstDate: DateTime(2020),
                                    lastDate: DateTime.now(),
                                  );
                                  if (picked != null) {
                                    setState(() => _paidDate = picked);
                                  }
                                },
                                borderRadius: BorderRadius.circular(12),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 14,
                                    vertical: 13,
                                  ),
                                  decoration: BoxDecoration(
                                    color: BrandColors.surfaceLowest,
                                    borderRadius: BorderRadius.circular(12),
                                    border: Border.all(
                                      color: BrandColors.outlineVariant,
                                    ),
                                  ),
                                  child: Row(
                                    children: [
                                      const Icon(
                                        Icons.calendar_month_outlined,
                                        size: 18,
                                        color: BrandColors.primary,
                                      ),
                                      const SizedBox(width: 10),
                                      Text(
                                        shortDate(_paidDate.toIso8601String()),
                                        style: plex(
                                          size: 14,
                                          weight: FontWeight.w600,
                                          color: BrandColors.onSurface,
                                        ),
                                      ),
                                      const Spacer(),
                                      const Icon(
                                        Icons.keyboard_arrow_down,
                                        size: 18,
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                              if (_error != null) ...[
                                const SizedBox(height: 12),
                                Container(
                                  padding: const EdgeInsets.all(12),
                                  decoration: BoxDecoration(
                                    color: BrandColors.errorContainer,
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Text(
                                    _error!,
                                    style: plex(
                                      size: 13,
                                      color: BrandColors.onErrorContainer,
                                    ),
                                  ),
                                ),
                              ],
                              const SizedBox(height: 16),
                              SizedBox(
                                height: 52,
                                child: FilledButton(
                                  onPressed: _saving
                                      ? null
                                      : () => _record(data),
                                  child: _saving
                                      ? const SizedBox(
                                          width: 18,
                                          height: 18,
                                          child: CircularProgressIndicator(
                                            strokeWidth: 2.5,
                                            color: BrandColors.onPrimary,
                                          ),
                                        )
                                      : Text(
                                          'تسجيل التحصيل',
                                          style: alex(
                                            size: 15,
                                            weight: FontWeight.w700,
                                          ),
                                        ),
                                ),
                              ),
                              if (awaitingForCarrier.isNotEmpty) ...[
                                const SizedBox(height: 10),
                                Text(
                                  'سيتم تعليم ${awaitingForCarrier.length} شحنة كمُحصّلة تلقائياً',
                                  textAlign: TextAlign.center,
                                  style: plex(
                                    size: 12,
                                    color: BrandColors.onSurfaceVariant,
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                        const SizedBox(height: 20),
                        SectionTitle(
                          title: 'سجل التحصيلات (${data.payouts.length})',
                        ),
                        const SizedBox(height: 10),
                        if (data.payouts.isEmpty)
                          const CardShell(
                            child: EmptyState(
                              icon: Icons.payments_outlined,
                              title: 'لا تحصيلات بعد',
                              subtitle: 'سجّل أول تحصيل من شركات الشحن أعلاه',
                            ),
                          )
                        else
                          for (final p in data.payouts) ...[
                            Container(
                              margin: const EdgeInsets.only(bottom: 10),
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: BrandColors.surfaceLowest,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(
                                  color: BrandColors.outlineVariant,
                                ),
                              ),
                              child: Row(
                                children: [
                                  CarrierLogo(carrierName: p.carrier, size: 40),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          p.carrier,
                                          style: alex(
                                            size: 14,
                                            weight: FontWeight.w700,
                                            color: BrandColors.onSurface,
                                          ),
                                        ),
                                        Text(
                                          [
                                            shortDate(p.paidAt),
                                            if ((p.note ?? '').isNotEmpty)
                                              p.note!,
                                          ].join(' · '),
                                          style: plex(
                                            size: 12,
                                            color: BrandColors.onSurfaceVariant,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Text(
                                    formatDA(p.amount),
                                    style: mono(
                                      size: 15,
                                      weight: FontWeight.w800,
                                      color: BrandColors.primary,
                                    ),
                                  ),
                                  IconButton(
                                    onPressed: () => _delete(p),
                                    icon: const Icon(
                                      Icons.delete_outline,
                                      size: 19,
                                    ),
                                    color: BrandColors.error,
                                    tooltip: 'حذف',
                                  ),
                                ],
                              ),
                            ),
                          ],
                      ],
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

  Widget _summary(String label, String value, String sub, Color bg, Color fg) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: plex(size: 12, color: fg)),
          const SizedBox(height: 4),
          Text(
            value,
            style: mono(size: 19, weight: FontWeight.w800, color: fg),
          ),
          Text(sub, style: plex(size: 11, color: fg)),
        ],
      ),
    );
  }

  Widget _miniField(
    String label,
    TextEditingController controller, {
    required String hint,
  }) {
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
        TextField(
          controller: controller,
          keyboardType: TextInputType.number,
          textDirection: TextDirection.ltr,
          textAlign: TextAlign.end,
          style: plex(size: 15),
          decoration: InputDecoration(hintText: hint),
        ),
      ],
    );
  }
}

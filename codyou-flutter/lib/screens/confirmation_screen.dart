import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';

/// "التأكيد الهاتفي" (RTL-6) — phone confirmation queue with illustration
/// header, tinted stat cards, select-all + bulk WhatsApp, and the four
/// outcome actions (confirmed / refused / no-answer / postponed).
class ConfirmationScreen extends StatefulWidget {
  final ShellController controller;
  const ConfirmationScreen({super.key, required this.controller});

  @override
  State<ConfirmationScreen> createState() => _ConfirmationScreenState();
}

class _ConfirmationScreenState extends State<ConfirmationScreen> {
  Future<_Queue>? _future;
  final Set<String> _selected = {};

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  Future<_Queue> _load() async {
    final storeId = widget.controller.store!.id;
    final pending = await Api.fetchPendingOrders(storeId, limit: 60);
    final scores = await Api.customerScores(
      storeId,
      pending.map((o) => o.phone ?? '').toList(),
    );
    final attempts = await Api.confirmationAttempts(
      storeId,
      pending.map((o) => o.id).toList(),
    );
    final confirmedToday = await _confirmedToday(storeId);
    return _Queue(
      pending: pending,
      scores: scores,
      attempts: attempts,
      confirmedToday: confirmedToday,
    );
  }

  Future<int> _confirmedToday(String storeId) async {
    final rows = await Supabase.instance.client
        .from('order_events')
        .select('order_id')
        .eq('store_id', storeId)
        .eq('type', 'confirmation')
        .eq('note', 'answered')
        .gte('created_at', todayIsoStart())
        .limit(500);
    return rows.length;
  }

  void _reload() {
    setState(() {
      _future = _load();
      _selected.clear();
    });
    widget.controller.refreshStats();
  }

  Future<void> _call(Order order) async {
    final digits = phoneDigits(order.phone);
    if (digits.isEmpty) return;
    await launchUrl(Uri.parse('tel:$digits'));
  }

  Future<void> _whatsapp(Order order) async {
    final digits = phoneDigits(order.phone);
    if (digits.isEmpty) return;
    final text = Uri.encodeComponent(
      'مرحباً ${order.customerName ?? ''}، بخصوص طلبك ${orderNumber(order.number)} بمبلغ ${formatDA(order.total)} — هل تأكده؟',
    );
    await launchUrl(Uri.parse('https://wa.me/2$digits?text=$text'));
  }

  void _bulkWhatsapp(List<Order> pending) {
    final selected = pending.where((o) => _selected.contains(o.id)).toList();
    if (selected.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('حدد طلبات أولاً لإرسال واتساب جماعي')),
      );
      return;
    }
    _whatsapp(selected.first);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          'تم فتح واتساب لأول طلب — أكمل الإرسال لبقية المحددين (${selected.length}) يدوياً',
        ),
      ),
    );
  }

  Future<void> _run(String orderId, Future<void> Function() action) async {
    try {
      await action();
      if (!mounted) return;
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر تنفيذ العملية')));
    }
  }

  void _toggleSelect(Order order, List<Order> all) {
    setState(() {
      if (_selected.contains(order.id)) {
        _selected.remove(order.id);
      } else {
        _selected.add(order.id);
      }
    });
  }

  void _toggleSelectAll(List<Order> pending) {
    setState(() {
      if (_selected.length == pending.length) {
        _selected.clear();
      } else {
        _selected
          ..clear()
          ..addAll(pending.map((o) => o.id));
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final storeId = widget.controller.store!.id;
    return Scaffold(
      backgroundColor: BrandColors.surface,
      body: SafeArea(
        child: Column(
          children: [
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
                  const SizedBox(width: 10),
                  Text(
                    'التأكيد الهاتفي',
                    style: alex(
                      size: 20,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const Spacer(),
                  FutureBuilder<_Queue>(
                    future: _future,
                    builder: (context, snapshot) {
                      final pending = snapshot.data?.pending ?? const <Order>[];
                      return InkWell(
                        onTap: () => _bulkWhatsapp(pending),
                        borderRadius: BorderRadius.circular(999),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color: BrandColors.primaryContainer,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(
                                Icons.chat,
                                size: 16,
                                color: BrandColors.onPrimaryContainer,
                              ),
                              const SizedBox(width: 6),
                              Text(
                                'واتساب جماعي',
                                style: alex(
                                  size: 12,
                                  weight: FontWeight.w700,
                                  color: BrandColors.onPrimaryContainer,
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ],
              ),
            ),
            Expanded(
              child: FutureBuilder<_Queue>(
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
                  final q = snapshot.data;
                  if (q == null) return const SizedBox.shrink();

                  final rate = q.pending.length + q.confirmedToday > 0
                      ? (q.confirmedToday /
                                (q.pending.length + q.confirmedToday)) *
                            100
                      : 0.0;

                  return RefreshIndicator(
                    color: BrandColors.primary,
                    onRefresh: () async => _reload(),
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                      children: [
                        Center(
                          child: Image.asset(
                            'assets/onboarding/illustration_confirmation.png',
                            height: 170,
                            fit: BoxFit.contain,
                            errorBuilder: (_, _, _) =>
                                const SizedBox(height: 8),
                          ),
                        ),
                        const SizedBox(height: 14),
                        Row(
                          children: [
                            Expanded(
                              child: _statCard(
                                value: '${q.pending.length}',
                                label: 'مكالمات معلقة',
                                background: BrandColors.warningContainer,
                                foreground: BrandColors.onWarningContainer,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _statCard(
                                value: '${q.confirmedToday}',
                                label: 'مؤكد اليوم',
                                background: BrandColors.primaryContainer,
                                foreground: BrandColors.onPrimaryContainer,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _statCard(
                                value: '${rate.toStringAsFixed(0)}%',
                                label: 'نسبة التأكيد',
                                background: BrandColors.primaryContainer,
                                foreground: BrandColors.onPrimaryContainer,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 14),
                        if (q.pending.isEmpty)
                          const EmptyState(
                            icon: Icons.support_agent_outlined,
                            title: 'لا طلبات بانتظار التأكيد',
                            subtitle: 'أحسنت! كل الطلبات تمت معالجتها',
                          )
                        else ...[
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 8,
                            ),
                            decoration: BoxDecoration(
                              color: BrandColors.surfaceLow,
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(
                                color: BrandColors.outlineVariant,
                              ),
                            ),
                            child: Row(
                              children: [
                                InkWell(
                                  onTap: () => _toggleSelectAll(q.pending),
                                  borderRadius: BorderRadius.circular(7),
                                  child: Container(
                                    width: 24,
                                    height: 24,
                                    alignment: Alignment.center,
                                    decoration: BoxDecoration(
                                      color:
                                          _selected.length == q.pending.length
                                          ? BrandColors.primary
                                          : Colors.transparent,
                                      borderRadius: BorderRadius.circular(7),
                                      border: Border.all(
                                        color:
                                            _selected.length == q.pending.length
                                            ? BrandColors.primary
                                            : BrandColors.outline,
                                        width: 1.5,
                                      ),
                                    ),
                                    child: _selected.length == q.pending.length
                                        ? const Icon(
                                            Icons.check,
                                            size: 15,
                                            color: BrandColors.onPrimary,
                                          )
                                        : null,
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Text(
                                  _selected.isEmpty
                                      ? 'تحديد الكل'
                                      : 'تحديد الكل (${_selected.length} محدد)',
                                  style: plex(
                                    size: 13,
                                    weight: FontWeight.w700,
                                    color: BrandColors.onSurface,
                                  ),
                                ),
                                const Spacer(),
                                FilledButton.icon(
                                  onPressed: () => _bulkWhatsapp(q.pending),
                                  icon: const Icon(Icons.chat, size: 16),
                                  label: const Text('إرسال واتساب للمحدد'),
                                  style: FilledButton.styleFrom(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 14,
                                      vertical: 9,
                                    ),
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    textStyle: alex(
                                      size: 13,
                                      weight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 12),
                          for (final order in q.pending) ...[
                            _QueueCard(
                              order: order,
                              score: q.scores[phoneDigits(order.phone)],
                              attempts: q.attempts[order.id] ?? 0,
                              selected: _selected.contains(order.id),
                              onToggleSelect: () =>
                                  _toggleSelect(order, q.pending),
                              onCall: () => _call(order),
                              onConfirm: () => _run(
                                order.id,
                                () => Api.confirmOrder(storeId, order),
                              ),
                              onNoAnswer: () => _run(
                                order.id,
                                () => Api.setConfirmationResult(
                                  storeId,
                                  order.id,
                                  'no_answer',
                                ),
                              ),
                              onPostpone: () => _run(
                                order.id,
                                () => Api.setConfirmationResult(
                                  storeId,
                                  order.id,
                                  'postponed',
                                ),
                              ),
                              onRefuse: () => _run(
                                order.id,
                                () => Api.refuseOrder(storeId, order),
                              ),
                            ),
                            const SizedBox(height: 10),
                          ],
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

  Widget _statCard({
    required String value,
    required String label,
    required Color background,
    required Color foreground,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 8),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        children: [
          Text(
            value,
            style: mono(size: 22, weight: FontWeight.w800, color: foreground),
          ),
          const SizedBox(height: 3),
          Text(
            label,
            style: plex(size: 11, weight: FontWeight.w600, color: foreground),
          ),
        ],
      ),
    );
  }
}

class _Queue {
  final List<Order> pending;
  final Map<String, double> scores;
  final Map<String, int> attempts;
  final int confirmedToday;
  const _Queue({
    required this.pending,
    required this.scores,
    required this.attempts,
    required this.confirmedToday,
  });
}

class _QueueCard extends StatelessWidget {
  final Order order;
  final double? score;
  final int attempts;
  final bool selected;
  final VoidCallback onToggleSelect;
  final VoidCallback onCall;
  final VoidCallback onConfirm;
  final VoidCallback onNoAnswer;
  final VoidCallback onPostpone;
  final VoidCallback onRefuse;

  const _QueueCard({
    required this.order,
    required this.score,
    required this.attempts,
    required this.selected,
    required this.onToggleSelect,
    required this.onCall,
    required this.onConfirm,
    required this.onNoAnswer,
    required this.onPostpone,
    required this.onRefuse,
  });

  @override
  Widget build(BuildContext context) {
    final name = (order.customerName ?? '').isEmpty
        ? 'بدون اسم'
        : order.customerName!;
    final productLine = order.items.isEmpty
        ? order.productLine
        : order.items.map((e) => '${e.name} × ${e.quantity}').join('، ');
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: BrandColors.surfaceLowest,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0x4D2C6E49)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              InkWell(
                onTap: onToggleSelect,
                borderRadius: BorderRadius.circular(999),
                child: Container(
                  width: 24,
                  height: 24,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: selected ? BrandColors.primary : Colors.transparent,
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: selected
                          ? BrandColors.primary
                          : BrandColors.outlineVariant,
                      width: 1.5,
                    ),
                  ),
                  child: selected
                      ? const Icon(
                          Icons.check,
                          size: 14,
                          color: BrandColors.onPrimary,
                        )
                      : null,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            orderNumber(order.number),
                            overflow: TextOverflow.ellipsis,
                            style: mono(
                              size: 13,
                              weight: FontWeight.w700,
                              color: BrandColors.primary,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Flexible(
                          child: Text(
                            name,
                            overflow: TextOverflow.ellipsis,
                            style: alex(
                              size: 14,
                              weight: FontWeight.w700,
                              color: BrandColors.onSurface,
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        ScoreBadge(percent: score),
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${formatPhone(order.phone)} · ${wilayaShort(order.wilaya)}',
                      style: mono(
                        size: 11.5,
                        color: BrandColors.onSurfaceVariant,
                      ),
                    ),
                    if (productLine.isNotEmpty)
                      Text(
                        productLine,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: plex(size: 12.5, color: BrandColors.onSurface),
                      ),
                    if (attempts > 0)
                      Text(
                        '$attempts محاولة تأكيد',
                        style: plex(size: 11, color: BrandColors.warning),
                      ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    formatDA(order.total),
                    style: mono(
                      size: 14,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const SizedBox(height: 6),
                  InkWell(
                    onTap: onCall,
                    borderRadius: BorderRadius.circular(999),
                    child: Container(
                      width: 40,
                      height: 40,
                      alignment: Alignment.center,
                      decoration: const BoxDecoration(
                        color: BrandColors.primary,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.call,
                        size: 18,
                        color: BrandColors.onPrimary,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: _outcomeBtn(
                  label: 'تم التأكيد',
                  icon: Icons.check_circle,
                  background: BrandColors.primary,
                  foreground: BrandColors.onPrimary,
                  onTap: onConfirm,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _outcomeBtn(
                  label: 'مرفوض',
                  icon: Icons.cancel_outlined,
                  background: BrandColors.errorContainer,
                  foreground: BrandColors.onErrorContainer,
                  onTap: onRefuse,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _outcomeBtn(
                  label: 'لا يرد',
                  icon: Icons.phone_missed_outlined,
                  background: BrandColors.warningContainer,
                  foreground: BrandColors.onWarningContainer,
                  onTap: onNoAnswer,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _outcomeBtn(
                  label: 'تأجيل',
                  icon: Icons.schedule,
                  background: BrandColors.surfaceLow,
                  foreground: BrandColors.onSurfaceVariant,
                  onTap: onPostpone,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _outcomeBtn({
    required String label,
    required IconData icon,
    required Color background,
    required Color foreground,
    required VoidCallback onTap,
  }) {
    return FilledButton.icon(
      onPressed: onTap,
      icon: Icon(icon, size: 15),
      label: Text(label),
      style: FilledButton.styleFrom(
        backgroundColor: background,
        foregroundColor: foreground,
        elevation: 0,
        padding: const EdgeInsets.symmetric(vertical: 10),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        textStyle: alex(size: 12.5, weight: FontWeight.w700),
      ),
    );
  }
}

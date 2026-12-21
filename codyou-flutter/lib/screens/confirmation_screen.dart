import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';

/// "تحتاج تأكيدًا فوريًا" — call queue with quick actions.
class ConfirmationScreen extends StatefulWidget {
  final ShellController controller;
  const ConfirmationScreen({super.key, required this.controller});

  @override
  State<ConfirmationScreen> createState() => _ConfirmationScreenState();
}

class _ConfirmationScreenState extends State<ConfirmationScreen> {
  Future<_Queue>? _future;

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  Future<_Queue> _load() async {
    final storeId = widget.controller.store!.id;
    final pending = await Api.fetchPendingOrders(storeId, limit: 60);
    final scores =
        await Api.customerScores(storeId, pending.map((o) => o.phone ?? '').toList());
    final attempts = await Api.confirmationAttempts(
        storeId, pending.map((o) => o.id).toList());
    // Confirmed today (answered confirmation events since midnight).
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
    setState(() => _future = _load());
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
        'مرحباً ${order.customerName ?? ''}، بخصوص طلبك ${orderNumber(order.number)} بمبلغ ${formatDA(order.total)} — هل تأكده؟');
    await launchUrl(Uri.parse('https://wa.me/2$digits?text=$text'));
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
                Text('التأكيد',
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
            child: FutureBuilder<_Queue>(
              future: _future,
              builder: (context, snapshot) {
                if (snapshot.connectionState != ConnectionState.done) {
                  return const LoadingBlock();
                }
                if (snapshot.hasError) {
                  return ErrorState(error: snapshot.error ?? '', onRetry: _reload);
                }
                final q = snapshot.data;
                if (q == null) return const SizedBox.shrink();

                final rate = q.pending.length + q.confirmedToday > 0
                    ? (q.confirmedToday / (q.pending.length + q.confirmedToday)) * 100
                    : 0.0;

                if (q.pending.isEmpty) {
                  return RefreshIndicator(
                    color: BrandColors.primary,
                    onRefresh: () async => _reload(),
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      children: const [
                        EmptyState(
                          icon: Icons.support_agent_outlined,
                          title: 'لا طلبات بانتظار التأكيد',
                          subtitle: 'أحسنت! كل الطلبات تمت معالجتها',
                        ),
                      ],
                    ),
                  );
                }

                return RefreshIndicator(
                  color: BrandColors.primary,
                  onRefresh: () async => _reload(),
                  child: ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(16, 14, 16, 24),
                    children: [
                      // Summary card
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: BrandColors.surfaceLowest,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: BrandColors.outlineVariant),
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: _SummaryCell(
                                value: '${q.pending.length}',
                                label: 'في الانتظار',
                                color: BrandColors.warning,
                              ),
                            ),
                            Container(width: 1, height: 36, color: BrandColors.outlineVariant),
                            Expanded(
                              child: _SummaryCell(
                                value: '${q.confirmedToday}',
                                label: 'تم تأكيدها اليوم',
                                color: BrandColors.primary,
                              ),
                            ),
                            Container(width: 1, height: 36, color: BrandColors.outlineVariant),
                            Expanded(
                              child: _SummaryCell(
                                value: '${rate.toStringAsFixed(0)}%',
                                label: 'نسبة التأكيد',
                                color: BrandColors.success,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),
                      SectionTitle(title: 'قائمة الاتصال (${q.pending.length})'),
                      const SizedBox(height: 8),
                      for (final order in q.pending) ...[
                        _QueueCard(
                          order: order,
                          score: q.scores[phoneDigits(order.phone)],
                          attempts: q.attempts[order.id] ?? 0,
                          onCall: () => _call(order),
                          onWhatsApp: () => _whatsapp(order),
                          onConfirm: () => _run(
                            order.id,
                            () => Api.confirmOrder(widget.controller.store!.id, order),
                          ),
                          onNoAnswer: () => _run(
                            order.id,
                            () => Api.setConfirmationResult(
                                widget.controller.store!.id, order.id, 'no_answer'),
                          ),
                          onPostpone: () => _run(
                            order.id,
                            () => Api.setConfirmationResult(
                                widget.controller.store!.id, order.id, 'postponed'),
                          ),
                          onRefuse: () => _run(
                            order.id,
                            () => Api.refuseOrder(widget.controller.store!.id, order),
                          ),
                        ),
                        const SizedBox(height: 10),
                      ],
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

class _SummaryCell extends StatelessWidget {
  final String value;
  final String label;
  final Color color;
  const _SummaryCell({required this.value, required this.label, required this.color});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(value, style: alex(size: 22, weight: FontWeight.w800, color: color)),
        const SizedBox(height: 2),
        Text(label, style: plex(size: 11, color: BrandColors.onSurfaceVariant)),
      ],
    );
  }
}

class _QueueCard extends StatelessWidget {
  final Order order;
  final double? score;
  final int attempts;
  final VoidCallback onCall;
  final VoidCallback onWhatsApp;
  final VoidCallback onConfirm;
  final VoidCallback onNoAnswer;
  final VoidCallback onPostpone;
  final VoidCallback onRefuse;

  const _QueueCard({
    required this.order,
    required this.score,
    required this.attempts,
    required this.onCall,
    required this.onWhatsApp,
    required this.onConfirm,
    required this.onNoAnswer,
    required this.onPostpone,
    required this.onRefuse,
  });

  @override
  Widget build(BuildContext context) {
    final name = (order.customerName ?? '').isEmpty ? 'بدون اسم' : order.customerName!;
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
              Avatar(letter: name, size: 40),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(name,
                              overflow: TextOverflow.ellipsis,
                              style: alex(size: 14, weight: FontWeight.w700,
                                  color: BrandColors.onSurface)),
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
                    if (attempts > 0) ...[
                      const SizedBox(height: 2),
                      Text('$attempts محاولة تأكيد',
                          style: plex(size: 11, color: BrandColors.warning)),
                    ],
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(formatDA(order.total),
                      style: mono(size: 14, weight: FontWeight.w700, color: BrandColors.primary)),
                  const SizedBox(height: 2),
                  Text(orderNumber(order.number),
                      style: mono(size: 11, color: BrandColors.onSurfaceVariant)),
                ],
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: onCall,
                  icon: const Icon(Icons.call, size: 16),
                  label: const Text('اتصال'),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    foregroundColor: BrandColors.onSurface,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: onWhatsApp,
                  icon: const Icon(Icons.chat, size: 16),
                  label: const Text('واتساب'),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    foregroundColor: BrandColors.onSurface,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: FilledButton.icon(
                  onPressed: onConfirm,
                  icon: const Icon(Icons.check_circle, size: 16),
                  label: const Text('مؤكد'),
                  style: FilledButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    backgroundColor: BrandColors.primary,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _TextAction(label: 'لم يرد', onTap: onNoAnswer),
              _TextAction(label: 'مؤجل', onTap: onPostpone),
              _TextAction(label: 'مرفوض', onTap: onRefuse, color: BrandColors.error),
            ],
          ),
        ],
      ),
    );
  }
}

class _TextAction extends StatelessWidget {
  final String label;
  final VoidCallback onTap;
  final Color color;
  const _TextAction({required this.label, required this.onTap, this.color = BrandColors.onSurfaceVariant});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        child: Text(label,
            style: plex(size: 12, weight: FontWeight.w600, color: color)),
      ),
    );
  }
}

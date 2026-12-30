import 'package:material_ui/material_ui.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';

/// "سجل الرسائل SMS" (web orders SMS log parity): sent SMS per order with
/// status, provider, errors and manual resend via the send-sms function.
class SmsLogScreen extends StatefulWidget {
  final ShellController controller;
  const SmsLogScreen({super.key, required this.controller});

  @override
  State<SmsLogScreen> createState() => _SmsLogScreenState();
}

class _SmsLogScreenState extends State<SmsLogScreen> {
  Future<List<SmsNotification>>? _future;
  final Set<String> _resending = {};

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  Future<List<SmsNotification>> _load() =>
      Api.fetchSmsNotifications(widget.controller.store!.id);

  void _reload() => setState(() => _future = _load());

  (String, Color, Color) _statusPill(String status) {
    return switch (status) {
      'delivered' => (
        'تم التسليم',
        BrandColors.successContainer,
        BrandColors.onSuccessContainer,
      ),
      'sent' => (
        'أُرسلت',
        BrandColors.primaryContainer,
        BrandColors.onPrimaryContainer,
      ),
      'failed' => (
        'فشل',
        BrandColors.errorContainer,
        BrandColors.onErrorContainer,
      ),
      'queued' || 'retrying' => (
        'في الانتظار',
        BrandColors.warningContainer,
        BrandColors.onWarningContainer,
      ),
      _ => (status, BrandColors.surfaceLow, BrandColors.onSurfaceVariant),
    };
  }

  Future<void> _resend(SmsNotification n) async {
    setState(() => _resending.add(n.id));
    try {
      await Api.resendSms(n);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تمت إعادة الإرسال')));
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر إعادة الإرسال')));
    } finally {
      if (mounted) setState(() => _resending.remove(n.id));
    }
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
                    'سجل الرسائل SMS',
                    style: alex(
                      size: 20,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: FutureBuilder<List<SmsNotification>>(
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
                  final rows = snapshot.data ?? const <SmsNotification>[];
                  return RefreshIndicator(
                    color: BrandColors.primary,
                    onRefresh: () async => _reload(),
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
                      children: [
                        if (rows.isEmpty)
                          const CardShell(
                            child: EmptyState(
                              icon: Icons.sms_outlined,
                              title: 'لا رسائل بعد',
                              subtitle: 'ستظهر رسائل SMS المرسلة للعملاء هنا',
                            ),
                          )
                        else
                          for (final r in rows) _rowCard(r),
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

  Widget _rowCard(SmsNotification r) {
    final (label, bg, fg) = _statusPill(r.status);
    final resending = _resending.contains(r.id);
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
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
              Text(
                formatPhone(r.phone),
                style: mono(
                  size: 13.5,
                  weight: FontWeight.w700,
                  color: BrandColors.onSurface,
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                decoration: BoxDecoration(
                  color: bg,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  label,
                  style: plex(size: 11, weight: FontWeight.w700, color: fg),
                ),
              ),
              const Spacer(),
              Text(
                timeAgoAr(r.createdAt),
                style: plex(size: 11, color: BrandColors.onSurfaceVariant),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            r.message,
            style: plex(
              size: 13.5,
              height: 20 / 13.5,
              color: BrandColors.onSurface,
            ),
          ),
          if ((r.error ?? '').isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(r.error!, style: plex(size: 12, color: BrandColors.error)),
          ],
          const SizedBox(height: 10),
          Row(
            children: [
              Text(
                r.provider.isEmpty ? '—' : r.provider,
                style: plex(size: 11.5, color: BrandColors.onSurfaceVariant),
              ),
              const Spacer(),
              TextButton.icon(
                onPressed: resending ? null : () => _resend(r),
                icon: resending
                    ? const SizedBox(
                        width: 14,
                        height: 14,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.refresh, size: 16),
                label: const Text('إعادة إرسال'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

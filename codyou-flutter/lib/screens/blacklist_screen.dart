import 'package:material_ui/material_ui.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';

/// "القائمة السوداء" — blocked customers management (list, add, unblock).
class BlacklistScreen extends StatefulWidget {
  final ShellController controller;
  const BlacklistScreen({super.key, required this.controller});

  @override
  State<BlacklistScreen> createState() => _BlacklistScreenState();
}

class _BlacklistScreenState extends State<BlacklistScreen> {
  final _searchController = TextEditingController();
  String _search = '';
  Future<List<BlacklistEntry>>? _future;

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<List<BlacklistEntry>> _load() =>
      Api.fetchBlacklist(widget.controller.store!.id);

  void _reload() => setState(() => _future = _load());

  Future<void> _add() async {
    final phone = TextEditingController();
    final reason = TextEditingController();
    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: BrandColors.surfaceLowest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'إضافة إلى القائمة السوداء',
          style: alex(size: 17, weight: FontWeight.w700),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: phone,
              keyboardType: TextInputType.phone,
              textDirection: TextDirection.ltr,
              style: plex(size: 14),
              decoration: const InputDecoration(labelText: 'رقم الهاتف'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: reason,
              style: plex(size: 14),
              decoration: const InputDecoration(labelText: 'السبب (اختياري)'),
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
            style: FilledButton.styleFrom(backgroundColor: BrandColors.error),
            child: const Text('حظر'),
          ),
        ],
      ),
    );
    if (saved != true || !mounted) return;
    if (phoneDigits(phone.text).isEmpty) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('أدخل رقم هاتف صحيحاً')));
      return;
    }
    try {
      await Api.addToBlacklist(
        widget.controller.store!.id,
        phone.text.trim(),
        reason.text.trim(),
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تمت الإضافة إلى القائمة السوداء')),
      );
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر الحظر')));
    }
  }

  Future<void> _remove(BlacklistEntry entry) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: BrandColors.surfaceLowest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'إزالة من القائمة السوداء',
          style: alex(size: 17, weight: FontWeight.w700),
        ),
        content: Text(
          'إزالة ${formatPhone(entry.phone)} من الحظر؟',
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
            child: const Text('إزالة الحظر'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await Api.removeFromBlacklist(widget.controller.store!.id, entry.id);
      if (!mounted) return;
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر الإزالة')));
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
                    'القائمة السوداء',
                    style: alex(
                      size: 20,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const Spacer(),
                  FilledButton.icon(
                    onPressed: _add,
                    icon: const Icon(Icons.block, size: 16),
                    label: const Text('حظر رقم'),
                    style: FilledButton.styleFrom(
                      backgroundColor: BrandColors.error,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 9,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(999),
                      ),
                      textStyle: alex(size: 13, weight: FontWeight.w700),
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
              child: TextField(
                controller: _searchController,
                onChanged: (v) => setState(() => _search = v.trim()),
                style: plex(size: 14),
                decoration: InputDecoration(
                  hintText: 'ابحث برقم الهاتف أو السبب...',
                  hintStyle: plex(
                    size: 13,
                    color: BrandColors.onSurfaceVariant,
                  ),
                  prefixIcon: const Icon(Icons.search, size: 20),
                  isDense: true,
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 12,
                  ),
                ),
              ),
            ),
            Expanded(
              child: FutureBuilder<List<BlacklistEntry>>(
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
                  final all = snapshot.data ?? const <BlacklistEntry>[];
                  final visible = all.where((e) {
                    if (_search.isEmpty) return true;
                    return phoneDigits(e.phone)
                            .contains(phoneDigits(_search)) ||
                        (e.reason ?? '').contains(_search);
                  }).toList();

                  return RefreshIndicator(
                    color: BrandColors.primary,
                    onRefresh: () async => _reload(),
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                      children: [
                        if (all.isEmpty)
                          const CardShell(
                            child: EmptyState(
                              icon: Icons.block,
                              title: 'القائمة فارغة',
                              subtitle:
                                  'الأرقام المحظورة ستظهر هنا لحماية متجرك',
                            ),
                          )
                        else if (visible.isEmpty)
                          const EmptyState(
                            icon: Icons.search_off,
                            title: 'لا نتائج مطابقة',
                            subtitle: 'جرّب بحثاً آخر',
                          )
                        else
                          for (final e in visible)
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
                                  Container(
                                    width: 42,
                                    height: 42,
                                    alignment: Alignment.center,
                                    decoration: BoxDecoration(
                                      color: BrandColors.errorContainer,
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                    child: const Icon(
                                      Icons.block,
                                      size: 20,
                                      color: BrandColors.error,
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          formatPhone(e.phone),
                                          style: mono(
                                            size: 15,
                                            weight: FontWeight.w700,
                                            color: BrandColors.onSurface,
                                          ),
                                        ),
                                        Text(
                                          [
                                            if ((e.reason ?? '').isNotEmpty)
                                              e.reason!,
                                            'منذ ${shortDate(e.createdAt)}',
                                          ].join(' · '),
                                          style: plex(
                                            size: 12,
                                            color: BrandColors.onSurfaceVariant,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  TextButton(
                                    onPressed: () => _remove(e),
                                    child: const Text('إزالة الحظر'),
                                  ),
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
      ),
    );
  }
}

import 'package:flutter/services.dart' show Clipboard, ClipboardData;
import 'package:material_ui/material_ui.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';

/// "مفاتيح API" (web integrations API tab parity): create (show once),
/// list with prefix/last-used, revoke.
class ApiKeysScreen extends StatefulWidget {
  final ShellController controller;
  const ApiKeysScreen({super.key, required this.controller});

  @override
  State<ApiKeysScreen> createState() => _ApiKeysScreenState();
}

class _ApiKeysScreenState extends State<ApiKeysScreen> {
  Future<List<ApiKeyEntry>>? _future;

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  Future<List<ApiKeyEntry>> _load() =>
      Api.fetchApiKeys(widget.controller.store!.id);

  void _reload() => setState(() => _future = _load());

  Future<void> _showCreatedKey(String secret) async {
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        backgroundColor: BrandColors.surfaceLowest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'تم إنشاء المفتاح',
          style: alex(size: 17, weight: FontWeight.w700),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: BrandColors.warningContainer,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                'انسخ هذا المفتاح الآن واحفظه في مكان آمن — لن تتمكن من رؤيته مرة أخرى.',
                style: plex(size: 13, color: BrandColors.onWarningContainer),
              ),
            ),
            const SizedBox(height: 12),
            SelectableText(
              secret,
              textDirection: TextDirection.ltr,
              style: mono(
                size: 13,
                weight: FontWeight.w700,
                color: BrandColors.onSurface,
              ),
            ),
            const SizedBox(height: 12),
            FilledButton.icon(
              onPressed: () async {
                await Clipboard.setData(ClipboardData(text: secret));
                if (ctx.mounted) {
                  ScaffoldMessenger.of(ctx).showSnackBar(
                    const SnackBar(content: Text('تم نسخ المفتاح')),
                  );
                }
              },
              icon: const Icon(Icons.copy, size: 17),
              label: const Text('نسخ المفتاح'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('تم، فهمت'),
          ),
        ],
      ),
    );
  }

  Future<void> _create() async {
    final nameController = TextEditingController();
    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: BrandColors.surfaceLowest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'إنشاء مفتاح API',
          style: alex(size: 17, weight: FontWeight.w700),
        ),
        content: TextField(
          controller: nameController,
          style: plex(size: 14),
          decoration: const InputDecoration(
            labelText: 'اسم المفتاح',
            hintText: 'مثال: تكامل المتجر',
          ),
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
            child: const Text('إنشاء'),
          ),
        ],
      ),
    );
    if (saved != true || !mounted) return;
    final name = nameController.text.trim();
    if (name.isEmpty) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('أدخل اسم المفتاح')));
      return;
    }
    try {
      final secret = await Api.createApiKey(widget.controller.store!.id, name);
      if (!mounted) return;
      _reload();
      await _showCreatedKey(secret);
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر إنشاء المفتاح')));
    }
  }

  Future<void> _revoke(ApiKeyEntry key) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: BrandColors.surfaceLowest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'إلغاء المفتاح',
          style: alex(size: 17, weight: FontWeight.w700),
        ),
        content: Text(
          'إلغاء مفتاح «${key.name}»؟ ستتوقف التكاملات التي تستخدمه فوراً.',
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
            child: const Text('إلغاء المفتاح'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await Api.revokeApiKey(widget.controller.store!.id, key.id);
      if (!mounted) return;
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر الإلغاء')));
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
                    'مفاتيح API',
                    style: alex(
                      size: 20,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const Spacer(),
                  FilledButton.icon(
                    onPressed: _create,
                    icon: const Icon(Icons.add, size: 17),
                    label: const Text('مفتاح جديد'),
                    style: FilledButton.styleFrom(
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
            Expanded(
              child: FutureBuilder<List<ApiKeyEntry>>(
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
                  final keys = snapshot.data ?? const <ApiKeyEntry>[];
                  return RefreshIndicator(
                    color: BrandColors.primary,
                    onRefresh: () async => _reload(),
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
                      children: [
                        Text(
                          'استخدم مفاتيح API لربط متجرك بأنظمة خارجية (ERP، جداول البيانات، تطبيقاتك الخاصة).',
                          style: plex(
                            size: 13,
                            color: BrandColors.onSurfaceVariant,
                          ),
                        ),
                        const SizedBox(height: 16),
                        if (keys.isEmpty)
                          const CardShell(
                            child: EmptyState(
                              icon: Icons.vpn_key_outlined,
                              title: 'لا مفاتيح بعد',
                              subtitle: 'أنشئ أول مفتاح API لبدء التكامل',
                            ),
                          )
                        else
                          for (final k in keys)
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
                                    width: 40,
                                    height: 40,
                                    alignment: Alignment.center,
                                    decoration: BoxDecoration(
                                      color: BrandColors.surfaceLow,
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                    child: const Icon(
                                      Icons.vpn_key_outlined,
                                      size: 20,
                                      color: BrandColors.primary,
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          k.name,
                                          style: alex(
                                            size: 15,
                                            weight: FontWeight.w700,
                                            color: BrandColors.onSurface,
                                          ),
                                        ),
                                        Text(
                                          '${k.keyPrefix}•••• · أُنشئ ${shortDate(k.createdAt)}'
                                          '${k.lastUsedAt != null ? ' · آخر استخدام ${shortDate(k.lastUsedAt!)}' : ''}',
                                          style: mono(
                                            size: 11.5,
                                            color: BrandColors.onSurfaceVariant,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 9,
                                      vertical: 3,
                                    ),
                                    decoration: BoxDecoration(
                                      color: k.revoked
                                          ? BrandColors.errorContainer
                                          : BrandColors.primaryContainer,
                                      borderRadius: BorderRadius.circular(999),
                                    ),
                                    child: Text(
                                      k.revoked ? 'ملغي' : 'مفعّل',
                                      style: plex(
                                        size: 11,
                                        weight: FontWeight.w700,
                                        color: k.revoked
                                            ? BrandColors.onErrorContainer
                                            : BrandColors.onPrimaryContainer,
                                      ),
                                    ),
                                  ),
                                  if (!k.revoked)
                                    IconButton(
                                      onPressed: () => _revoke(k),
                                      icon: const Icon(Icons.block, size: 19),
                                      color: BrandColors.error,
                                      tooltip: 'إلغاء المفتاح',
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

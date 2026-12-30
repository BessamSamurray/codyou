import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import 'app_shell.dart';

/// WhatsApp message templates per store (mirrors the web
/// `whatsapp_templates_<storeId>` local-storage scheme; defaults match the
/// messages used across the app).
const kTemplateKinds = ['confirmation', 'shipped', 'delivered'];

const kTemplateKindLabels = <String, String>{
  'confirmation': 'تأكيد الطلب',
  'shipped': 'تم الشحن',
  'delivered': 'تم التسليم',
};

const kTemplateDefaults = <String, String>{
  'confirmation':
      'مرحباً {name}، بخصوص طلبك {number} بمبلغ {amount} — هل تأكده؟',
  'shipped': 'مرحباً {name}، تم شحن طلبك {number} وسيصلك قريباً. المبلغ عند الاستلام: {amount}',
  'delivered':
      'مرحباً {name}، تم تسليم طلبك {number}. شكراً لثقتك بمتجر {store}!',
};

const kTemplatePlaceholders = [
  '{name}',
  '{number}',
  '{product}',
  '{amount}',
  '{wilaya}',
  '{store}',
];

String renderTemplate(String template, Map<String, String> values) {
  var out = template;
  values.forEach((k, v) {
    out = out.replaceAll('{$k}', v);
  });
  return out;
}

Future<Map<String, String>> loadWhatsAppTemplates(String storeId) async {
  try {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString('whatsapp_templates_$storeId');
    if (raw == null || raw.isEmpty) return {};
    final decoded = jsonDecode(raw) as Map<String, dynamic>;
    return {
      for (final kind in kTemplateKinds)
        if (decoded[kind] is String &&
            (decoded[kind] as String).trim().isNotEmpty)
          kind: decoded[kind] as String,
    };
  } catch (_) {
    return {};
  }
}

/// "قوالب واتساب" — edit confirmation/shipped/delivered templates per store.
class TemplatesScreen extends StatefulWidget {
  final ShellController controller;
  const TemplatesScreen({super.key, required this.controller});

  @override
  State<TemplatesScreen> createState() => _TemplatesScreenState();
}

class _TemplatesScreenState extends State<TemplatesScreen> {
  String _kind = 'confirmation';
  final Map<String, TextEditingController> _controllers = {
    for (final k in kTemplateKinds) k: TextEditingController(),
  };
  bool _saving = false;

  String get _storeId => widget.controller.store!.id;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    for (final c in _controllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    final templates = await loadWhatsAppTemplates(_storeId);
    if (!mounted) return;
    setState(() {
      for (final kind in kTemplateKinds) {
        _controllers[kind]!.text = templates[kind] ?? kTemplateDefaults[kind]!;
      }
    });
  }

  Future<void> _persist() async {
    final map = <String, String>{};
    for (final kind in kTemplateKinds) {
      final value = _controllers[kind]!.text.trim();
      final fallback = kTemplateDefaults[kind]!;
      if (value.isNotEmpty && value != fallback) map[kind] = value;
    }
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('whatsapp_templates_$_storeId', jsonEncode(map));
    } catch (_) {}
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    await _persist();
    if (!mounted) return;
    setState(() => _saving = false);
    ScaffoldMessenger.of(context)
        .showSnackBar(const SnackBar(content: Text('تم حفظ القوالب')));
  }

  Future<void> _resetKind() async {
    setState(() => _controllers[_kind]!.text = kTemplateDefaults[_kind]!);
    await _persist();
    if (!mounted) return;
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(const SnackBar(content: Text('تمت إعادة القالب الافتراضي')));
  }

  String get _preview {
    final template = _controllers[_kind]!.text.trim().isEmpty
        ? kTemplateDefaults[_kind]!
        : _controllers[_kind]!.text;
    return renderTemplate(template, {
      'name': 'أمين',
      'number': '1042',
      'product': 'ساعة ذكية Pulse Pro',
      'amount': formatDA(4500),
      'wilaya': 'الجزائر',
      'store': widget.controller.store?.name ?? 'متجرك',
    });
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
                    'قوالب واتساب',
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
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
                children: [
                  Container(
                    padding: const EdgeInsets.all(3),
                    decoration: BoxDecoration(
                      color: BrandColors.surfaceLow,
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: BrandColors.outlineVariant),
                    ),
                    child: Row(
                      children: [
                        for (final kind in kTemplateKinds)
                          Expanded(
                            child: InkWell(
                              onTap: () => setState(() => _kind = kind),
                              borderRadius: BorderRadius.circular(999),
                              child: AnimatedContainer(
                                duration: const Duration(milliseconds: 200),
                                padding: const EdgeInsets.symmetric(
                                  vertical: 9,
                                ),
                                alignment: Alignment.center,
                                decoration: BoxDecoration(
                                  color: _kind == kind
                                      ? BrandColors.surfaceLowest
                                      : Colors.transparent,
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Text(
                                  kTemplateKindLabels[kind]!,
                                  style: plex(
                                    size: 12,
                                    weight: FontWeight.w700,
                                    color: _kind == kind
                                        ? BrandColors.primary
                                        : BrandColors.onSurfaceVariant,
                                  ),
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'نص القالب',
                    style: plex(
                      size: 13,
                      weight: FontWeight.w600,
                      color: BrandColors.onSurfaceVariant,
                    ),
                  ),
                  const SizedBox(height: 6),
                  TextField(
                    controller: _controllers[_kind],
                    maxLines: 4,
                    style: plex(size: 15),
                    decoration: const InputDecoration(
                      hintText: 'اكتب نص الرسالة...',
                    ),
                    onChanged: (_) => setState(() {}),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'اضغط لإدراج متغير:',
                    style: plex(size: 12, color: BrandColors.onSurfaceVariant),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (final p in kTemplatePlaceholders)
                        InkWell(
                          onTap: () {
                            final c = _controllers[_kind]!;
                            c.text = '${c.text}$p ';
                            setState(() {});
                          },
                          borderRadius: BorderRadius.circular(999),
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 5,
                            ),
                            decoration: BoxDecoration(
                              color: BrandColors.primaryContainer,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              p,
                              textDirection: TextDirection.ltr,
                              style: mono(
                                size: 12,
                                weight: FontWeight.w700,
                                color: BrandColors.onPrimaryContainer,
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  SectionTitle(title: 'معاينة'),
                  const SizedBox(height: 10),
                  Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: Container(
                      constraints: const BoxConstraints(maxWidth: 300),
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: const Color(0xFFDCF8C6),
                        borderRadius: const BorderRadius.only(
                          topLeft: Radius.circular(16),
                          topRight: Radius.circular(16),
                          bottomLeft: Radius.circular(2),
                          bottomRight: Radius.circular(16),
                        ),
                      ),
                      child: AnimatedBuilder(
                        animation: _controllers[_kind]!,
                        builder: (context, _) => Text(
                          _preview,
                          style: plex(
                            size: 14,
                            height: 21 / 14,
                            color: BrandColors.onSurface,
                          ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),
                  Row(
                    children: [
                      Expanded(
                        child: FilledButton(
                          onPressed: _saving ? null : _save,
                          style: FilledButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 14),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                            textStyle: alex(size: 15, weight: FontWeight.w700),
                          ),
                          child: _saving
                              ? const SizedBox(
                                  width: 18,
                                  height: 18,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2.5,
                                    color: BrandColors.onPrimary,
                                  ),
                                )
                              : const Text('حفظ القوالب'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      OutlinedButton(
                        onPressed: _resetKind,
                        style: OutlinedButton.styleFrom(
                          padding: const EdgeInsets.symmetric(
                            vertical: 14,
                            horizontal: 16,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          textStyle: alex(size: 14, weight: FontWeight.w700),
                        ),
                        child: const Text('إعادة الافتراضي'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

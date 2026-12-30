import 'package:material_ui/material_ui.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';
import 'auth_flow_screens.dart';

Widget _settingsHeader(BuildContext context, String title) {
  return Padding(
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
          title,
          style: alex(
            size: 20,
            weight: FontWeight.w700,
            color: BrandColors.onSurface,
          ),
        ),
      ],
    ),
  );
}

Widget _fieldLabel(String label) {
  return Padding(
    padding: const EdgeInsets.only(bottom: 6),
    child: Text(
      label,
      style: plex(
        size: 13,
        weight: FontWeight.w600,
        color: BrandColors.onSurfaceVariant,
      ),
    ),
  );
}

/// "بيانات المتجر" — store profile settings (web `/settings` basic data).
class StoreSettingsScreen extends StatefulWidget {
  final ShellController controller;
  const StoreSettingsScreen({super.key, required this.controller});

  @override
  State<StoreSettingsScreen> createState() => _StoreSettingsScreenState();
}

class _StoreSettingsScreenState extends State<StoreSettingsScreen> {
  final _name = TextEditingController();
  final _phone = TextEditingController();
  String _wilaya = '16';
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final store = widget.controller.store!;
    _name.text = store.name;
    _phone.text = store.phone ?? '';
    final digits = RegExp(r'\d+')
        .firstMatch((store.wilaya ?? '').trim())
        ?.group(0);
    if (digits != null && kWilayas.containsKey(digits.padLeft(2, '0'))) {
      _wilaya = digits.padLeft(2, '0');
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_name.text.trim().isEmpty) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('أدخل اسم المتجر')));
      return;
    }
    setState(() => _saving = true);
    try {
      await Api.updateStore(
        widget.controller.store!.id,
        name: _name.text.trim(),
        phone: _phone.text.trim(),
        wilaya: _wilaya,
      );
      await widget.controller.load();
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تم حفظ بيانات المتجر')));
      Navigator.of(context).pop();
    } catch (_) {
      if (!mounted) return;
      setState(() => _saving = false);
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر الحفظ')));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: BrandColors.surface,
      body: SafeArea(
        child: Column(
          children: [
            _settingsHeader(context, 'بيانات المتجر'),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    InkWell(
                      onTap: () => ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text(
                            'رفع شعار المتجر متاح من لوحة الويب — أضف الشعار من هناك',
                          ),
                        ),
                      ),
                      borderRadius: BorderRadius.circular(16),
                      child: Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: BrandColors.surfaceLowest,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: BrandColors.outlineVariant),
                        ),
                        child: Row(
                          children: [
                            Avatar(
                              letter: _name.text.isEmpty
                                  ? 'COD YOU'
                                  : _name.text,
                              size: 56,
                            ),
                            const SizedBox(width: 14),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'شعار المتجر',
                                    style: alex(
                                      size: 15,
                                      weight: FontWeight.w700,
                                      color: BrandColors.onSurface,
                                    ),
                                  ),
                                  Text(
                                    'يظهر على بوليصات الشحن من الويب',
                                    style: plex(
                                      size: 12,
                                      color: BrandColors.onSurfaceVariant,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const Icon(
                              Icons.chevron_left,
                              size: 20,
                              color: BrandColors.onSurfaceVariant,
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 18),
                    _fieldLabel('اسم المتجر'),
                    TextField(
                      controller: _name,
                      style: plex(size: 15),
                      decoration: const InputDecoration(hintText: 'اسم المتجر'),
                    ),
                    const SizedBox(height: 16),
                    _fieldLabel('رقم الهاتف'),
                    TextField(
                      controller: _phone,
                      keyboardType: TextInputType.phone,
                      textDirection: TextDirection.ltr,
                      textAlign: TextAlign.end,
                      style: plex(size: 15),
                      decoration: const InputDecoration(hintText: '05xxxxxxxx'),
                    ),
                    const SizedBox(height: 16),
                    _fieldLabel('الولاية الافتراضية'),
                    DropdownButtonFormField<String>(
                      initialValue: _wilaya,
                      style: plex(size: 14, color: BrandColors.onSurface),
                      dropdownColor: BrandColors.surfaceLowest,
                      icon: const Icon(Icons.keyboard_arrow_down, size: 20),
                      items: kWilayas.entries
                          .map(
                            (e) => DropdownMenuItem(
                              value: e.key,
                              child: Text(wilayaLabel(e.key)),
                            ),
                          )
                          .toList(),
                      onChanged: (v) => setState(() => _wilaya = v ?? '16'),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'تُستخدم كقيمة افتراضية عند إنشاء طلبات جديدة.',
                      style: plex(
                        size: 12,
                        color: BrandColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
              child: SizedBox(
                width: double.infinity,
                height: 54,
                child: FilledButton(
                  onPressed: _saving ? null : _save,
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
                          'حفظ البيانات',
                          style: alex(size: 16, weight: FontWeight.w700),
                        ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// "الحساب" — profile name edit + password change entry (web account mgmt).
class AccountSettingsScreen extends StatefulWidget {
  final ShellController controller;
  const AccountSettingsScreen({super.key, required this.controller});

  @override
  State<AccountSettingsScreen> createState() => _AccountSettingsScreenState();
}

class _AccountSettingsScreenState extends State<AccountSettingsScreen> {
  final _name = TextEditingController();
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _loadName();
  }

  Future<void> _loadName() async {
    final name = await Api.fetchDisplayName();
    if (mounted && name != null) _name.text = name;
  }

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_name.text.trim().isEmpty) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('أدخل الاسم الكامل')));
      return;
    }
    setState(() => _saving = true);
    try {
      await Api.updateDisplayName(_name.text.trim());
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تم حفظ الاسم')));
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر الحفظ')));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final email = Api.user?.email ?? '—';
    return Scaffold(
      backgroundColor: BrandColors.surface,
      body: SafeArea(
        child: Column(
          children: [
            _settingsHeader(context, 'الحساب'),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _fieldLabel('الاسم الكامل'),
                    TextField(
                      controller: _name,
                      style: plex(size: 15),
                      decoration: const InputDecoration(
                        hintText: 'اسمك الكامل',
                      ),
                    ),
                    const SizedBox(height: 16),
                    _fieldLabel('البريد الإلكتروني'),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 14,
                      ),
                      decoration: BoxDecoration(
                        color: BrandColors.surfaceLow,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: BrandColors.outlineVariant),
                      ),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.mail_outline,
                            size: 18,
                            color: BrandColors.onSurfaceVariant,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              email,
                              textDirection: TextDirection.ltr,
                              textAlign: TextAlign.end,
                              style: plex(
                                size: 14,
                                color: BrandColors.onSurfaceVariant,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'البريد لا يمكن تغييره من التطبيق.',
                      style: plex(
                        size: 12,
                        color: BrandColors.onSurfaceVariant,
                      ),
                    ),
                    const SizedBox(height: 24),
                    SectionTitle(title: 'الأمان'),
                    const SizedBox(height: 10),
                    Material(
                      color: Colors.transparent,
                      child: InkWell(
                        borderRadius: BorderRadius.circular(16),
                        onTap: () => Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => const ResetPasswordScreen(),
                          ),
                        ),
                        child: Container(
                          padding: const EdgeInsets.all(16),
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
                                  color: BrandColors.primaryContainer,
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: const Icon(
                                  Icons.lock_outline,
                                  size: 20,
                                  color: BrandColors.onPrimaryContainer,
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'تغيير كلمة المرور',
                                      style: alex(
                                        size: 15,
                                        weight: FontWeight.w700,
                                        color: BrandColors.onSurface,
                                      ),
                                    ),
                                    Text(
                                      'كلمة مرور قوية من 8 أحرف على الأقل',
                                      style: plex(
                                        size: 12,
                                        color: BrandColors.onSurfaceVariant,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const Icon(
                                Icons.chevron_left,
                                size: 20,
                                color: BrandColors.onSurfaceVariant,
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
              child: SizedBox(
                width: double.infinity,
                height: 54,
                child: FilledButton(
                  onPressed: _saving ? null : _save,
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
                          'حفظ الاسم',
                          style: alex(size: 16, weight: FontWeight.w700),
                        ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

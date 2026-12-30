import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/theme.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';
import 'settings_screens.dart';
import 'templates_screen.dart';

/// "الإعدادات" (web `/settings` parity): store + account entry points,
/// language, daily auto-confirm summary (daily-summary edge function),
/// low-stock alerts preference, message templates and pause-store placeholder.
class AppSettingsScreen extends StatefulWidget {
  final ShellController controller;
  const AppSettingsScreen({super.key, required this.controller});

  @override
  State<AppSettingsScreen> createState() => _AppSettingsScreenState();
}

class _AppSettingsScreenState extends State<AppSettingsScreen> {
  String _lang = 'ar';
  bool _lowStockAlerts = true;

  bool _dailyEnabled = false;
  String _dailyTime = '09:00';
  final _dailyPhone = TextEditingController();
  String? _dailyLastResult;
  bool _dailyLoading = true;
  bool _dailySaving = false;

  @override
  void initState() {
    super.initState();
    _loadPrefs();
    _loadDaily();
  }

  @override
  void dispose() {
    _dailyPhone.dispose();
    super.dispose();
  }

  Future<void> _loadPrefs() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      if (!mounted) return;
      setState(() {
        _lang = prefs.getString('coddz_lang') ?? 'ar';
        _lowStockAlerts = prefs.getBool('low_stock_alerts') ?? true;
      });
    } catch (_) {}
  }

  Future<void> _loadDaily() async {
    try {
      final data = await Api.dailySummaryStatus(widget.controller.store!.id);
      if (!mounted) return;
      final settings =
          (data['settings'] as Map?)?.cast<String, dynamic>() ?? {};
      final last = (data['lastResult'] as Map?)?.cast<String, dynamic>();
      setState(() {
        _dailyEnabled = data['enabled'] == true || data['status'] == 'active';
        final time = settings['time'];
        if (time is String && time.isNotEmpty) _dailyTime = time;
        final phone = settings['phone'];
        if (phone is String && phone.isNotEmpty) _dailyPhone.text = phone;
        if (last != null) {
          final ok = last['ok'] == true;
          final at = last['at'] as String? ?? '';
          _dailyLastResult =
              '${ok ? 'نجح' : 'فشل'} آخر إرسال${at.isEmpty ? '' : ' · $at'}'
              '${last['message'] is String ? ' — ${last['message']}' : ''}';
        }
        _dailyLoading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _dailyLoading = false);
    }
  }

  Future<void> _setLanguage(String lang) async {
    setState(() => _lang = lang);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('coddz_lang', lang);
    } catch (_) {}
    try {
      await Api.updateLanguage(lang);
    } catch (_) {}
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(const SnackBar(content: Text('تم حفظ اللغة في حسابك')));
  }

  Future<void> _setLowStockAlerts(bool value) async {
    setState(() => _lowStockAlerts = value);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool('low_stock_alerts', value);
    } catch (_) {}
  }

  Future<void> _pickDailyTime() async {
    final parts = _dailyTime.split(':');
    final initial = TimeOfDay(
      hour: int.tryParse(parts.first) ?? 9,
      minute: parts.length > 1 ? (int.tryParse(parts[1]) ?? 0) : 0,
    );
    final picked = await showTimePicker(context: context, initialTime: initial);
    if (picked != null && mounted) {
      setState(
        () => _dailyTime =
            '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}',
      );
    }
  }

  Future<void> _saveDaily() async {
    setState(() => _dailySaving = true);
    try {
      await Api.saveDailySummary(
        widget.controller.store!.id,
        enabled: _dailyEnabled,
        time: _dailyTime,
        phone: _dailyPhone.text.trim(),
        lang: _lang,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تم حفظ إعدادات الملخص اليومي')),
      );
      _loadDaily();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر الحفظ')));
    } finally {
      if (mounted) setState(() => _dailySaving = false);
    }
  }

  Future<void> _testDaily() async {
    setState(() => _dailySaving = true);
    try {
      await Api.sendDailyTest(
        widget.controller.store!.id,
        phone: _dailyPhone.text.trim(),
        lang: _lang,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('تم إرسال الملخص التجريبي')));
      _loadDaily();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذر إرسال الملخص التجريبي')),
      );
    } finally {
      if (mounted) setState(() => _dailySaving = false);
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
                    'الإعدادات',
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
                  SectionTitle(title: 'المتجر والحساب'),
                  const SizedBox(height: 10),
                  _menuCard([
                    _tile(
                      icon: Icons.storefront_outlined,
                      title: 'بيانات المتجر',
                      subtitle: 'الاسم، الهاتف، الولاية الافتراضية',
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => StoreSettingsScreen(
                            controller: widget.controller,
                          ),
                        ),
                      ),
                    ),
                    const Divider(height: 1),
                    _tile(
                      icon: Icons.person_outline,
                      title: 'الحساب والأمان',
                      subtitle: 'الاسم الكامل، تغيير كلمة المرور',
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => AccountSettingsScreen(
                            controller: widget.controller,
                          ),
                        ),
                      ),
                    ),
                  ]),
                  const SizedBox(height: 20),
                  SectionTitle(title: 'اللغة'),
                  const SizedBox(height: 10),
                  _menuCard([
                    for (final (code, label) in [
                      ('ar', 'العربية'),
                      ('fr', 'Français'),
                      ('en', 'English'),
                    ]) ...[
                      if (code != 'ar') const Divider(height: 1),
                      InkWell(
                        onTap: () => _setLanguage(code),
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Row(
                            children: [
                              Expanded(
                                child: Text(
                                  label,
                                  style: plex(
                                    size: 15,
                                    weight: FontWeight.w600,
                                    color: BrandColors.onSurface,
                                  ),
                                ),
                              ),
                              if (_lang == code)
                                const Icon(
                                  Icons.check_circle,
                                  size: 20,
                                  color: BrandColors.primary,
                                ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ]),
                  const SizedBox(height: 6),
                  Text(
                    'تُحفظ اللغة في حسابك وتُستخدم في الملخص اليومي التلقائي.',
                    style: plex(size: 12, color: BrandColors.onSurfaceVariant),
                  ),
                  const SizedBox(height: 20),
                  SectionTitle(title: 'الملخص اليومي التلقائي'),
                  const SizedBox(height: 10),
                  CardShell(
                    padding: const EdgeInsets.all(16),
                    child: _dailyLoading
                        ? const Padding(
                            padding: EdgeInsets.symmetric(vertical: 12),
                            child: Center(
                              child: CircularProgressIndicator(
                                color: BrandColors.primary,
                                strokeWidth: 2.5,
                              ),
                            ),
                          )
                        : Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          'إرسال الملخص اليومي',
                                          style: alex(
                                            size: 15,
                                            weight: FontWeight.w700,
                                            color: BrandColors.onSurface,
                                          ),
                                        ),
                                        Text(
                                          'واتساب يومي بملخص المبيعات والطلبات المعلّقة',
                                          style: plex(
                                            size: 12,
                                            color: BrandColors.onSurfaceVariant,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Switch(
                                    value: _dailyEnabled,
                                    activeThumbColor: BrandColors.primary,
                                    onChanged: (v) =>
                                        setState(() => _dailyEnabled = v),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 14),
                              Text(
                                'وقت الإرسال اليومي',
                                style: plex(
                                  size: 13,
                                  weight: FontWeight.w600,
                                  color: BrandColors.onSurfaceVariant,
                                ),
                              ),
                              const SizedBox(height: 6),
                              InkWell(
                                onTap: _pickDailyTime,
                                borderRadius: BorderRadius.circular(12),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 14,
                                    vertical: 13,
                                  ),
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(12),
                                    border: Border.all(
                                      color: BrandColors.outlineVariant,
                                    ),
                                  ),
                                  child: Row(
                                    children: [
                                      const Icon(Icons.schedule, size: 18),
                                      const SizedBox(width: 10),
                                      Text(
                                        _dailyTime,
                                        style: mono(
                                          size: 15,
                                          weight: FontWeight.w700,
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
                              const SizedBox(height: 14),
                              Text(
                                'رقم واتساب استلام الملخص',
                                style: plex(
                                  size: 13,
                                  weight: FontWeight.w600,
                                  color: BrandColors.onSurfaceVariant,
                                ),
                              ),
                              const SizedBox(height: 6),
                              TextField(
                                controller: _dailyPhone,
                                keyboardType: TextInputType.phone,
                                textDirection: TextDirection.ltr,
                                textAlign: TextAlign.end,
                                style: plex(size: 15),
                                decoration: const InputDecoration(
                                  hintText: '05xxxxxxxx',
                                ),
                              ),
                              if (_dailyLastResult != null) ...[
                                const SizedBox(height: 10),
                                Text(
                                  'آخر نتيجة: $_dailyLastResult',
                                  style: plex(
                                    size: 12,
                                    color: BrandColors.onSurfaceVariant,
                                  ),
                                ),
                              ],
                              const SizedBox(height: 16),
                              Row(
                                children: [
                                  Expanded(
                                    child: FilledButton(
                                      onPressed: _dailySaving
                                          ? null
                                          : _saveDaily,
                                      child: const Text('حفظ'),
                                    ),
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: OutlinedButton(
                                      onPressed: _dailySaving
                                          ? null
                                          : _testDaily,
                                      child: const Text('إرسال تجريبي'),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                  ),
                  const SizedBox(height: 20),
                  SectionTitle(title: 'الرسائل والتنبيهات'),
                  const SizedBox(height: 10),
                  _menuCard([
                    _tile(
                      icon: Icons.chat_outlined,
                      title: 'قوالب واتساب',
                      subtitle: 'تأكيد الطلب، الشحن، التسليم',
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) =>
                              TemplatesScreen(controller: widget.controller),
                        ),
                      ),
                    ),
                    const Divider(height: 1),
                    Padding(
                      padding: const EdgeInsets.all(14),
                      child: Row(
                        children: [
                          Container(
                            width: 38,
                            height: 38,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: BrandColors.surfaceLow,
                              borderRadius: BorderRadius.circular(11),
                            ),
                            child: const Icon(
                              Icons.inventory_2_outlined,
                              size: 19,
                              color: BrandColors.primary,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'تنبيهات المخزون المنخفض',
                                  style: plex(
                                    size: 14,
                                    weight: FontWeight.w600,
                                    color: BrandColors.onSurface,
                                  ),
                                ),
                                Text(
                                  'إشعارات عند نفاد أو انخفاض الكمية',
                                  style: plex(
                                    size: 12,
                                    color: BrandColors.onSurfaceVariant,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Switch(
                            value: _lowStockAlerts,
                            activeThumbColor: BrandColors.primary,
                            onChanged: _setLowStockAlerts,
                          ),
                        ],
                      ),
                    ),
                  ]),
                  const SizedBox(height: 20),
                  SectionTitle(title: 'المتجر'),
                  const SizedBox(height: 10),
                  _menuCard([
                    _tile(
                      icon: Icons.pause_circle_outline,
                      title: 'إيقاف المتجر مؤقتاً',
                      subtitle: 'إيقاف استقبال الطلبات',
                      danger: true,
                      onTap: () => ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text(
                            'إيقاف المتجر غير متاح حالياً من التطبيق — استخدم لوحة الويب',
                          ),
                        ),
                      ),
                    ),
                  ]),
                  const SizedBox(height: 18),
                  Center(
                    child: Text(
                      'COD YOU · الإصدار 1.0.0',
                      style: plex(
                        size: 12,
                        color: BrandColors.onSurfaceVariant,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _menuCard(List<Widget> children) {
    return Container(
      decoration: BoxDecoration(
        color: BrandColors.surfaceLowest,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: BrandColors.outlineVariant),
      ),
      child: Column(children: children),
    );
  }

  Widget _tile({
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
    bool danger = false,
  }) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            Container(
              width: 38,
              height: 38,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: danger
                    ? BrandColors.errorContainer
                    : BrandColors.surfaceLow,
                borderRadius: BorderRadius.circular(11),
              ),
              child: Icon(
                icon,
                size: 19,
                color: danger ? BrandColors.error : BrandColors.primary,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: plex(
                      size: 14,
                      weight: FontWeight.w600,
                      color: danger ? BrandColors.error : BrandColors.onSurface,
                    ),
                  ),
                  Text(
                    subtitle,
                    style: plex(size: 12, color: BrandColors.onSurfaceVariant),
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
    );
  }
}

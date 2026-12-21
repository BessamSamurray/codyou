import 'package:material_ui/material_ui.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../services/api.dart';

class SignupScreen extends StatefulWidget {
  const SignupScreen({super.key});

  @override
  State<SignupScreen> createState() => _SignupScreenState();
}

class _SignupScreenState extends State<SignupScreen> {
  final _name = TextEditingController();
  final _storeName = TextEditingController();
  final _phone = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  String _wilaya = '16';
  bool _loading = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    _storeName.dispose();
    _phone.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final name = _name.text.trim();
    final storeName = _storeName.text.trim();
    final email = _email.text.trim();
    final password = _password.text;
    if (name.isEmpty || storeName.isEmpty || email.isEmpty || password.isEmpty) {
      setState(() => _error = 'املأ جميع الحقول المطلوبة');
      return;
    }
    if (password.length < 6) {
      setState(() => _error = 'كلمة المرور 6 أحرف على الأقل');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final result = await Api.signUp(
        name: name,
        storeName: storeName,
        wilaya: _wilaya,
        phone: _phone.text.trim(),
        email: email,
        password: password,
      );
      if (!mounted) return;
      if (result == 'confirm') {
        setState(() => _error = 'تم إنشاء الحساب — يرجى تفعيل الرابط المرسل إلى بريدك ثم تسجيل الدخول');
        return;
      }
      // Session created: AuthGate switches to the shell.
      Navigator.of(context).popUntil((route) => route.isFirst);
    } catch (e) {
      final msg = '$e'.toLowerCase();
      if (!mounted) return;
      setState(() {
        _error = msg.contains('already')
            ? 'هذا البريد مستخدم بالفعل'
            : msg.contains('network')
                ? 'خطأ في الاتصال بالإنترنت'
                : 'تعذر إنشاء الحساب، حاول مجدداً';
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: BrandColors.surface,
      appBar: AppBar(title: Text('إنشاء حساب', style: alex(size: 20, weight: FontWeight.w700))),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('ابدأ بمتجرك في دقيقة',
                  style: alex(size: 22, weight: FontWeight.w800, color: BrandColors.onSurface)),
              const SizedBox(height: 4),
              Text('أدخل بياناتك لإنشاء حساب تاجر COD YOU',
                  style: plex(size: 13, color: BrandColors.onSurfaceVariant)),
              const SizedBox(height: 20),
              TextField(
                controller: _name,
                decoration: const InputDecoration(hintText: 'الاسم الكامل'),
                style: plex(size: 15),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _storeName,
                decoration: const InputDecoration(hintText: 'اسم المتجر'),
                style: plex(size: 15),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: _wilaya,
                decoration: const InputDecoration(hintText: 'الولاية'),
                style: plex(size: 15, color: BrandColors.onSurface),
                dropdownColor: BrandColors.surfaceLowest,
                items: kWilayas.entries
                    .map((e) => DropdownMenuItem(
                          value: e.key,
                          child: Text('${e.key} · ${e.value}'),
                        ))
                    .toList(),
                onChanged: (v) => setState(() => _wilaya = v ?? '16'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _phone,
                keyboardType: TextInputType.phone,
                textDirection: TextDirection.ltr,
                decoration: const InputDecoration(hintText: 'رقم الهاتف (اختياري)'),
                style: plex(size: 15),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                textDirection: TextDirection.ltr,
                decoration: const InputDecoration(hintText: 'البريد الإلكتروني'),
                style: plex(size: 15),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _password,
                obscureText: true,
                onSubmitted: (_) => _submit(),
                decoration: const InputDecoration(hintText: 'كلمة المرور'),
                style: plex(size: 15),
              ),
              if (_error != null) ...[
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: _error!.contains('تم إنشاء الحساب')
                        ? BrandColors.successContainer
                        : BrandColors.errorContainer,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    _error!,
                    textAlign: TextAlign.center,
                    style: plex(
                      size: 13,
                      color: _error!.contains('تم إنشاء الحساب')
                          ? BrandColors.onSuccessContainer
                          : BrandColors.onErrorContainer,
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 20),
              FilledButton(
                onPressed: _loading ? null : _submit,
                style: FilledButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 16)),
                child: _loading
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                            strokeWidth: 2.5, color: BrandColors.onPrimary),
                      )
                    : Text('إنشاء الحساب', style: alex(size: 15, weight: FontWeight.w700)),
              ),
              const SizedBox(height: 12),
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: Text('لديك حساب بالفعل؟ تسجيل الدخول',
                    style: plex(size: 13, color: BrandColors.primary)),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

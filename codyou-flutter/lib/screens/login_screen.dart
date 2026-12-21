import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';
import '../services/api.dart';
import 'signup_screen.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _loading = false;
  bool _obscure = true;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final email = _email.text.trim();
    final password = _password.text;
    if (email.isEmpty || password.isEmpty) {
      setState(() => _error = 'أدخل البريد الإلكتروني وكلمة المرور');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await Api.signIn(email, password);
      // AuthGate reacts to the session and swaps to the app shell.
    } catch (e) {
      final msg = '$e'.toLowerCase();
      setState(() {
        _error = msg.contains('invalid')
            ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة'
            : msg.contains('email not confirmed')
                ? 'يرجى تأكيد بريدك الإلكتروني أولاً'
                : msg.contains('too many')
                    ? 'محاولات كثيرة، حاول لاحقاً'
                    : 'تعذر تسجيل الدخول، تحقق من الاتصال';
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: BrandColors.surface,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Brand mark
                Container(
                  width: 72,
                  height: 72,
                  alignment: Alignment.center,
                  decoration: const BoxDecoration(
                    color: BrandColors.primary,
                    shape: BoxShape.circle,
                  ),
                  child: Text('C',
                      style: alex(size: 36, weight: FontWeight.w800, color: BrandColors.onPrimary)),
                ),
                const SizedBox(height: 20),
                Text(
                  'COD YOU',
                  textAlign: TextAlign.center,
                  style: alex(size: 34, weight: FontWeight.w800, color: BrandColors.onSurface),
                ),
                const SizedBox(height: 6),
                Text(
                  'منصة تأكيد طلبات التوصيل بالدفع عند الاستلام',
                  textAlign: TextAlign.center,
                  style: plex(size: 14, color: BrandColors.onSurfaceVariant),
                ),
                const SizedBox(height: 28),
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
                  obscureText: _obscure,
                  onSubmitted: (_) => _submit(),
                  decoration: InputDecoration(
                    hintText: 'كلمة المرور',
                    suffixIcon: IconButton(
                      icon: Icon(
                        _obscure ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                        color: BrandColors.onSurfaceVariant,
                        size: 20,
                      ),
                      onPressed: () => setState(() => _obscure = !_obscure),
                    ),
                  ),
                  style: plex(size: 15),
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
                      textAlign: TextAlign.center,
                      style: plex(size: 13, color: BrandColors.onErrorContainer),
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
                      : Text('تسجيل الدخول', style: alex(size: 15, weight: FontWeight.w700)),
                ),
                const SizedBox(height: 16),
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text('ليس لديك حساب؟', style: plex(size: 13, color: BrandColors.onSurfaceVariant)),
                    TextButton(
                      onPressed: () => Navigator.of(context).push(
                        MaterialPageRoute(builder: (_) => const SignupScreen()),
                      ),
                      child: Text('إنشاء حساب',
                          style: alex(size: 13, weight: FontWeight.w700, color: BrandColors.primary)),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

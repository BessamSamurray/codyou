import 'package:flutter_svg/flutter_svg.dart';
import 'package:local_auth/local_auth.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/theme.dart';
import '../services/api.dart';
import 'auth_flow_screens.dart';
import 'signup_screen.dart';

/// Sign-in screen from the Stitch "Sign In & Face ID" design (English LTR):
/// Google / Apple buttons, email + password card, Face ID quick unlock.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _passwordFocus = FocusNode();
  bool _loading = false;
  bool _obscure = true;
  String? _error;
  String? _storedEmail;
  bool _showResend = false;

  @override
  void initState() {
    super.initState();
    _loadStoredEmail();
  }

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    _passwordFocus.dispose();
    super.dispose();
  }

  Future<void> _loadStoredEmail() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final email = prefs.getString('last_login_email');
      if (mounted && email != null && email.isNotEmpty) {
        setState(() {
          _storedEmail = email;
          if (_email.text.isEmpty) _email.text = email;
        });
      }
    } catch (_) {
      // Preferences unavailable (e.g. in tests) — Face ID card keeps its
      // generic subtitle.
    }
  }

  Future<void> _submit() async {
    final email = _email.text.trim();
    final password = _password.text;
    if (email.isEmpty || password.isEmpty) {
      setState(() => _error = 'Enter your email and password');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
      _showResend = false;
    });
    try {
      await Api.signIn(email, password);
      // AuthGate reacts to the session and swaps to the app shell.
      try {
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('last_login_email', email);
      } catch (_) {}
    } catch (e) {
      final msg = '$e'.toLowerCase();
      setState(() {
        _showResend = msg.contains('email not confirmed');
        _error = msg.contains('invalid')
            ? 'Incorrect email or password'
            : msg.contains('email not confirmed')
            ? 'Please confirm your email first'
            : msg.contains('too many')
            ? 'Too many attempts, please try later'
            : 'Could not sign in, check your connection';
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _socialUnavailable(String provider) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          '$provider sign-in is not enabled yet — use your email below',
        ),
      ),
    );
  }

  Future<void> _forgotPassword() async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => ForgotPasswordScreen(initialEmail: _email.text.trim()),
      ),
    );
  }

  Future<void> _resendConfirmation() async {
    try {
      await Api.resendConfirmation(_email.text.trim());
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Confirmation email resent')),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Could not resend the email, try again shortly'),
        ),
      );
    }
  }

  Future<void> _quickUnlock() async {
    try {
      final auth = LocalAuthentication();
      final canCheck = await auth.canCheckBiometrics;
      final available = await auth.getAvailableBiometrics();
      final hasFace = available.contains(BiometricType.face);
      if (!mounted) return;
      if (!canCheck || !hasFace) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Face ID is not available on this device'),
          ),
        );
        return;
      }
      final verified = await auth.authenticate(
        localizedReason: 'Use Face ID to sign in to COD YOU',
        biometricOnly: true,
      );
      if (!mounted) return;
      if (verified) {
        if (_email.text.trim().isEmpty && _storedEmail != null) {
          _email.text = _storedEmail!;
        }
        _passwordFocus.requestFocus();
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Face ID verified — enter your password to continue'),
          ),
        );
      }
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Face ID could not be verified')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Scaffold(
        backgroundColor: BrandColors.surfaceLowest,
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    TextButton.icon(
                      onPressed: () {
                        if (Navigator.of(context).canPop()) {
                          Navigator.of(context).pop();
                        }
                      },
                      icon: const Icon(Icons.chevron_left, size: 20),
                      label: Text(
                        'Back',
                        style: enHead(
                          size: 14,
                          weight: FontWeight.w600,
                          color: BrandColors.primary,
                        ),
                      ),
                      style: TextButton.styleFrom(
                        foregroundColor: BrandColors.primary,
                        padding: EdgeInsets.zero,
                      ),
                    ),
                    const Spacer(),
                    SizedBox(
                      width: 24,
                      height: 24,
                      child: SvgPicture.asset(
                        'assets/onboarding/logo_shield.svg',
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      'COD YOU',
                      style: enHead(
                        size: 15,
                        weight: FontWeight.w700,
                        color: BrandColors.onSurface,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 28),
                Center(
                  child: SizedBox(
                    width: 64,
                    height: 64,
                    child: SvgPicture.asset(
                      'assets/onboarding/logo_shield.svg',
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Text(
                  'Sign In',
                  textAlign: TextAlign.center,
                  style: enHead(
                    size: 27,
                    weight: FontWeight.w700,
                    height: 34 / 27,
                    spacing: -0.3,
                    color: BrandColors.onSurface,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  'Manage orders, carriers, and payouts',
                  textAlign: TextAlign.center,
                  style: enBody(size: 14, color: BrandColors.onSurfaceVariant),
                ),
                const SizedBox(height: 24),
                _socialButton(
                  background: BrandColors.surfaceLowest,
                  foreground: BrandColors.onSurface,
                  border: BrandColors.outlineVariant,
                  label: 'Continue with Google',
                  asset: 'assets/onboarding/google.svg',
                  onTap: () => _socialUnavailable('Google'),
                ),
                const SizedBox(height: 12),
                _socialButton(
                  background: const Color(0xFF111111),
                  foreground: Colors.white,
                  label: 'Continue with Apple',
                  asset: 'assets/onboarding/apple.svg',
                  tint: true,
                  onTap: () => _socialUnavailable('Apple'),
                ),
                const SizedBox(height: 18),
                Row(
                  children: [
                    const Expanded(child: Divider(height: 1)),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      child: Text(
                        'or sign in with email',
                        style: enBody(
                          size: 12,
                          color: BrandColors.onSurfaceVariant,
                        ),
                      ),
                    ),
                    const Expanded(child: Divider(height: 1)),
                  ],
                ),
                const SizedBox(height: 16),
                Container(
                  decoration: BoxDecoration(
                    color: BrandColors.surfaceLow,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: BrandColors.outlineVariant),
                  ),
                  child: Column(
                    children: [
                      _credentialRow(
                        label: 'Email',
                        field: TextField(
                          controller: _email,
                          keyboardType: TextInputType.emailAddress,
                          textAlign: TextAlign.end,
                          style: enBody(size: 15, color: BrandColors.onSurface),
                          decoration: const InputDecoration(
                            border: InputBorder.none,
                            enabledBorder: InputBorder.none,
                            focusedBorder: InputBorder.none,
                            filled: false,
                            contentPadding: EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 14,
                            ),
                          ),
                        ),
                      ),
                      const Divider(height: 1),
                      _credentialRow(
                        label: 'Password',
                        field: TextField(
                          controller: _password,
                          focusNode: _passwordFocus,
                          obscureText: _obscure,
                          textAlign: TextAlign.end,
                          onSubmitted: (_) => _submit(),
                          style: enBody(size: 15, color: BrandColors.onSurface),
                          decoration: InputDecoration(
                            border: InputBorder.none,
                            enabledBorder: InputBorder.none,
                            focusedBorder: InputBorder.none,
                            filled: false,
                            contentPadding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 14,
                            ),
                            suffixIcon: IconButton(
                              icon: Icon(
                                _obscure
                                    ? Icons.visibility_off_outlined
                                    : Icons.visibility_outlined,
                                size: 20,
                                color: BrandColors.onSurfaceVariant,
                              ),
                              onPressed: () =>
                                  setState(() => _obscure = !_obscure),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 10),
                Align(
                  alignment: Alignment.centerRight,
                  child: TextButton(
                    onPressed: _forgotPassword,
                    style: TextButton.styleFrom(
                      foregroundColor: BrandColors.primary,
                      padding: EdgeInsets.zero,
                    ),
                    child: Text(
                      'Forgot Password?',
                      style: enHead(
                        size: 13,
                        weight: FontWeight.w600,
                        color: BrandColors.primary,
                      ),
                    ),
                  ),
                ),
                if (_error != null) ...[
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: BrandColors.errorContainer,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      _error!,
                      style: enBody(
                        size: 13,
                        color: BrandColors.onErrorContainer,
                      ),
                    ),
                  ),
                  if (_showResend) ...[
                    const SizedBox(height: 8),
                    Align(
                      alignment: Alignment.centerRight,
                      child: TextButton(
                        onPressed: _resendConfirmation,
                        style: TextButton.styleFrom(
                          foregroundColor: BrandColors.primary,
                          padding: EdgeInsets.zero,
                        ),
                        child: Text(
                          'Resend confirmation email',
                          style: enHead(
                            size: 13,
                            weight: FontWeight.w600,
                            color: BrandColors.primary,
                          ),
                        ),
                      ),
                    ),
                  ],
                ],
                const SizedBox(height: 14),
                SizedBox(
                  height: 54,
                  child: FilledButton(
                    onPressed: _loading ? null : _submit,
                    style: FilledButton.styleFrom(
                      backgroundColor: BrandColors.primary,
                      foregroundColor: BrandColors.onPrimary,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                      textStyle: enHead(
                        size: 17,
                        weight: FontWeight.w600,
                        height: 22 / 17,
                      ),
                    ),
                    child: _loading
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(
                              strokeWidth: 2.5,
                              color: BrandColors.onPrimary,
                            ),
                          )
                        : const Text('Continue'),
                  ),
                ),
                const SizedBox(height: 14),
                Material(
                  color: Colors.transparent,
                  child: InkWell(
                    onTap: _quickUnlock,
                    borderRadius: BorderRadius.circular(16),
                    child: Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: BrandColors.surfaceLowest,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: BrandColors.outlineVariant),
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
                              Icons.face_outlined,
                              size: 22,
                              color: BrandColors.primary,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Quick Unlock with Face ID',
                                  style: enHead(
                                    size: 14.5,
                                    weight: FontWeight.w700,
                                    color: BrandColors.onSurface,
                                  ),
                                ),
                                Text(
                                  _storedEmail ?? 'Use Face ID to unlock your COD YOU account',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: enBody(
                                    size: 12,
                                    color: BrandColors.onSurfaceVariant,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const Icon(
                            Icons.chevron_right,
                            size: 20,
                            color: BrandColors.onSurfaceVariant,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  height: 52,
                  child: FilledButton(
                    onPressed: () => Navigator.of(context).push(
                      MaterialPageRoute(builder: (_) => const SignupScreen()),
                    ),
                    style: FilledButton.styleFrom(
                      backgroundColor: const Color(0xFFD3F2DF),
                      foregroundColor: BrandColors.primary,
                      elevation: 0,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                      textStyle: enHead(
                        size: 15,
                        weight: FontWeight.w700,
                        height: 20 / 15,
                      ),
                    ),
                    child: const Text('Create Account'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _credentialRow({required String label, required Widget field}) {
    return Row(
      children: [
        SizedBox(
          width: 84,
          child: Padding(
            padding: const EdgeInsets.only(left: 14),
            child: Text(
              label,
              style: enHead(
                size: 13,
                weight: FontWeight.w600,
                color: BrandColors.onSurface,
              ),
            ),
          ),
        ),
        Expanded(child: field),
      ],
    );
  }

  Widget _socialButton({
    required Color background,
    required Color foreground,
    required String label,
    required String asset,
    required VoidCallback onTap,
    Color? border,
    bool tint = false,
  }) {
    return Material(
      color: background,
      borderRadius: BorderRadius.circular(12),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          height: 52,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(12),
            border: border == null ? null : Border.all(color: border),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            mainAxisSize: MainAxisSize.min,
            children: [
              SvgPicture.asset(
                asset,
                width: 20,
                height: 20,
                colorFilter: tint
                    ? ColorFilter.mode(foreground, BlendMode.srcIn)
                    : null,
              ),
              const SizedBox(width: 10),
              Text(
                label,
                style: enHead(
                  size: 15,
                  weight: FontWeight.w600,
                  color: foreground,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

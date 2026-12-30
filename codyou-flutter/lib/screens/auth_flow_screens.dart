import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';
import '../services/api.dart';

InputDecoration _enFieldDecoration({Widget? suffix}) {
  return InputDecoration(
    filled: true,
    fillColor: BrandColors.surfaceLow,
    suffixIcon: suffix,
    border: OutlineInputBorder(
      borderRadius: BorderRadius.circular(12),
      borderSide: const BorderSide(color: BrandColors.outlineVariant),
    ),
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(12),
      borderSide: const BorderSide(color: BrandColors.outlineVariant),
    ),
    focusedBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(12),
      borderSide: const BorderSide(color: BrandColors.primary, width: 1.5),
    ),
    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
  );
}

Widget _enLabel(String label) {
  return Padding(
    padding: const EdgeInsets.only(bottom: 8),
    child: Text(
      label,
      style: enHead(
        size: 14,
        weight: FontWeight.w600,
        color: BrandColors.onSurface,
      ),
    ),
  );
}

Widget _enBigButton({
  required String label,
  required VoidCallback? onPressed,
  bool loading = false,
}) {
  return SizedBox(
    width: double.infinity,
    height: 54,
    child: FilledButton(
      onPressed: onPressed,
      style: FilledButton.styleFrom(
        backgroundColor: BrandColors.primary,
        foregroundColor: BrandColors.onPrimary,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        textStyle: enHead(size: 17, weight: FontWeight.w600, height: 22 / 17),
      ),
      child: loading
          ? const SizedBox(
              width: 20,
              height: 20,
              child: CircularProgressIndicator(
                strokeWidth: 2.5,
                color: BrandColors.onPrimary,
              ),
            )
          : Text(label),
    ),
  );
}

Widget _enHeader(BuildContext context, {VoidCallback? onBack}) {
  return Row(
    children: [
      IconButton(
        onPressed: onBack ?? () => Navigator.of(context).pop(),
        icon: const Icon(Icons.chevron_left, size: 26),
        color: BrandColors.onSurface,
      ),
      const Spacer(),
    ],
  );
}

Widget _successBadge(IconData icon) {
  return TweenAnimationBuilder<double>(
    tween: Tween(begin: 0, end: 1),
    duration: const Duration(milliseconds: 550),
    curve: Curves.easeOutBack,
    builder: (context, value, child) =>
        Transform.scale(scale: value.clamp(0.0, 1.15), child: child),
    child: Container(
      width: 76,
      height: 76,
      alignment: Alignment.center,
      decoration: const BoxDecoration(
        color: BrandColors.primaryContainer,
        shape: BoxShape.circle,
      ),
      child: Icon(icon, size: 38, color: BrandColors.primary),
    ),
  );
}

/// Forgot password: email → Supabase reset link → sent confirmation state.
class ForgotPasswordScreen extends StatefulWidget {
  final String? initialEmail;
  const ForgotPasswordScreen({super.key, this.initialEmail});

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final _email = TextEditingController();
  bool _loading = false;
  bool _sent = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    if (widget.initialEmail != null) _email.text = widget.initialEmail!;
  }

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final email = _email.text.trim();
    if (!email.contains('@')) {
      setState(() => _error = 'Please enter a valid email address');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await Api.resetPassword(email);
      if (!mounted) return;
      setState(() {
        _loading = false;
        _sent = true;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not send the reset email, please try again';
      });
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
                _enHeader(context),
                if (_sent) ...[
                  const SizedBox(height: 48),
                  Center(child: _successBadge(Icons.mark_email_read_outlined)),
                  const SizedBox(height: 24),
                  Text(
                    'Check your inbox',
                    textAlign: TextAlign.center,
                    style: enHead(
                      size: 26,
                      weight: FontWeight.w700,
                      height: 33 / 26,
                      spacing: -0.3,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    'We sent a password reset link to ${_email.text.trim()}. Click it to choose a new password.',
                    textAlign: TextAlign.center,
                    style: enBody(
                      size: 15,
                      height: 21 / 15,
                      color: BrandColors.onSurfaceVariant,
                    ),
                  ),
                  const SizedBox(height: 28),
                  _enBigButton(
                    label: 'Back to Sign In',
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ] else ...[
                  const SizedBox(height: 24),
                  Text(
                    'Forgot password?',
                    style: enHead(
                      size: 28,
                      weight: FontWeight.w700,
                      height: 34 / 28,
                      spacing: -0.3,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Enter your email and we will send you a link to reset your password.',
                    style: enBody(
                      size: 15,
                      height: 21 / 15,
                      color: BrandColors.onSurfaceVariant,
                    ),
                  ),
                  const SizedBox(height: 24),
                  _enLabel('Email'),
                  TextField(
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    style: enBody(size: 15, color: BrandColors.onSurface),
                    decoration: _enFieldDecoration(),
                  ),
                  if (_error != null) ...[
                    const SizedBox(height: 14),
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
                  ],
                  const SizedBox(height: 24),
                  _enBigButton(
                    label: 'Send reset link',
                    loading: _loading,
                    onPressed: _loading ? null : _send,
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Reset / change password: new password + confirm with live requirements.
class ResetPasswordScreen extends StatefulWidget {
  final VoidCallback? onDone;
  const ResetPasswordScreen({super.key, this.onDone});

  @override
  State<ResetPasswordScreen> createState() => _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends State<ResetPasswordScreen> {
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  bool _obscure1 = true;
  bool _obscure2 = true;
  bool _loading = false;
  bool _done = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _password.addListener(() => setState(() {}));
    _confirm.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  bool get _longEnough => _password.text.length >= 8;
  bool get _matches =>
      _password.text.isNotEmpty && _password.text == _confirm.text;

  Future<void> _submit() async {
    if (!_longEnough) {
      setState(() => _error = 'Password must be at least 8 characters');
      return;
    }
    if (!_matches) {
      setState(() => _error = 'Passwords do not match');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await Api.updatePassword(_password.text);
      if (!mounted) return;
      setState(() {
        _loading = false;
        _done = true;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not update your password, please try again';
      });
    }
  }

  Widget _requirement(String label, bool ok) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        children: [
          Icon(
            ok ? Icons.check_circle : Icons.radio_button_unchecked,
            size: 18,
            color: ok ? BrandColors.primary : BrandColors.outline,
          ),
          const SizedBox(width: 8),
          Text(
            label,
            style: enBody(
              size: 13.5,
              color: ok ? BrandColors.primary : BrandColors.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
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
                _enHeader(context),
                if (_done) ...[
                  const SizedBox(height: 48),
                  Center(child: _successBadge(Icons.verified_user_outlined)),
                  const SizedBox(height: 24),
                  Text(
                    'Password updated',
                    textAlign: TextAlign.center,
                    style: enHead(
                      size: 26,
                      weight: FontWeight.w700,
                      height: 33 / 26,
                      spacing: -0.3,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    'Your password has been changed successfully. Use it next time you sign in.',
                    textAlign: TextAlign.center,
                    style: enBody(
                      size: 15,
                      height: 21 / 15,
                      color: BrandColors.onSurfaceVariant,
                    ),
                  ),
                  const SizedBox(height: 28),
                  _enBigButton(
                    label: 'Continue',
                    onPressed: () {
                      if (widget.onDone != null) {
                        widget.onDone!.call();
                      } else {
                        Navigator.of(context).pop();
                      }
                    },
                  ),
                ] else ...[
                  const SizedBox(height: 24),
                  Text(
                    'Set a new password',
                    style: enHead(
                      size: 28,
                      weight: FontWeight.w700,
                      height: 34 / 28,
                      spacing: -0.3,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Choose a strong password with at least 8 characters.',
                    style: enBody(
                      size: 15,
                      height: 21 / 15,
                      color: BrandColors.onSurfaceVariant,
                    ),
                  ),
                  const SizedBox(height: 24),
                  _enLabel('New password'),
                  TextField(
                    controller: _password,
                    obscureText: _obscure1,
                    style: enBody(size: 15, color: BrandColors.onSurface),
                    decoration: _enFieldDecoration(
                      suffix: IconButton(
                        icon: Icon(
                          _obscure1
                              ? Icons.visibility_off_outlined
                              : Icons.visibility_outlined,
                          size: 20,
                          color: BrandColors.onSurfaceVariant,
                        ),
                        onPressed: () => setState(() => _obscure1 = !_obscure1),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  _enLabel('Confirm new password'),
                  TextField(
                    controller: _confirm,
                    obscureText: _obscure2,
                    style: enBody(size: 15, color: BrandColors.onSurface),
                    decoration: _enFieldDecoration(
                      suffix: IconButton(
                        icon: Icon(
                          _obscure2
                              ? Icons.visibility_off_outlined
                              : Icons.visibility_outlined,
                          size: 20,
                          color: BrandColors.onSurfaceVariant,
                        ),
                        onPressed: () => setState(() => _obscure2 = !_obscure2),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  _requirement('At least 8 characters', _longEnough),
                  _requirement('Passwords match', _matches),
                  if (_error != null) ...[
                    const SizedBox(height: 14),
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
                  ],
                  const SizedBox(height: 24),
                  _enBigButton(
                    label: 'Update password',
                    loading: _loading,
                    onPressed: _loading ? null : _submit,
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Shown after sign-up when Supabase requires email confirmation first.
class EmailConfirmationScreen extends StatefulWidget {
  final String email;
  const EmailConfirmationScreen({super.key, required this.email});

  @override
  State<EmailConfirmationScreen> createState() =>
      _EmailConfirmationScreenState();
}

class _EmailConfirmationScreenState extends State<EmailConfirmationScreen> {
  bool _resending = false;

  Future<void> _resend() async {
    setState(() => _resending = true);
    try {
      await Api.resendConfirmation(widget.email);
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
    } finally {
      if (mounted) setState(() => _resending = false);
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
                _enHeader(context),
                const SizedBox(height: 48),
                Center(child: _successBadge(Icons.mark_email_unread_outlined)),
                const SizedBox(height: 24),
                Text(
                  'Check your inbox',
                  textAlign: TextAlign.center,
                  style: enHead(
                    size: 26,
                    weight: FontWeight.w700,
                    height: 33 / 26,
                    spacing: -0.3,
                    color: BrandColors.onSurface,
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  'We sent a confirmation link to ${widget.email}. Click it to activate your COD YOU account, then sign in.',
                  textAlign: TextAlign.center,
                  style: enBody(
                    size: 15,
                    height: 21 / 15,
                    color: BrandColors.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 28),
                _enBigButton(
                  label: 'Back to Sign In',
                  onPressed: () =>
                      Navigator.of(context).popUntil((r) => r.isFirst),
                ),
                const SizedBox(height: 12),
                TextButton(
                  onPressed: _resending ? null : _resend,
                  child: _resending
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2.5),
                        )
                      : Text(
                          'Resend confirmation email',
                          style: enHead(
                            size: 14,
                            weight: FontWeight.w600,
                            color: BrandColors.primary,
                          ),
                        ),
                ),
                TextButton(
                  onPressed: () => Navigator.of(context).pop(),
                  child: Text(
                    'Change email',
                    style: enBody(
                      size: 14,
                      color: BrandColors.onSurfaceVariant,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

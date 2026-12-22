import 'package:material_ui/material_ui.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../../core/theme.dart';

/// First screen of the sign-in flow: brand mark, tagline and the three
/// continue buttons from the Stitch "get started" design.
///
/// This route is pushed on top of the login screen, so the email actions simply
/// pop back to it.
class GetStartedScreen extends StatelessWidget {
  const GetStartedScreen({super.key});

  void _unavailable(BuildContext context, String provider) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('الدخول عبر $provider غير مفعّل حاليًا — استخدم البريد الإلكتروني'),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: BrandColors.surfaceLowest,
      body: SafeArea(
        child: Column(
          children: [
            // -------------------------------------------------- header
            Expanded(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(24, 40, 24, 24),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    SizedBox(
                      width: 96,
                      height: 96,
                      child: SvgPicture.asset('assets/onboarding/logo_shield.svg'),
                    ),
                    const SizedBox(height: 20),
                    Text(
                      'ابدأ مع COD YOU',
                      textAlign: TextAlign.center,
                      style: alex(
                        size: 30,
                        weight: FontWeight.w700,
                        height: 38 / 30,
                        color: BrandColors.onSurface,
                      ),
                    ),
                    const SizedBox(height: 10),
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 290),
                      child: Text(
                        'سجّل الدخول أو أنشئ متجرك في دقائق',
                        textAlign: TextAlign.center,
                        style: plex(size: 16, height: 24 / 16, color: BrandColors.onSurfaceVariant),
                      ),
                    ),
                  ],
                ),
              ),
            ),

            // --------------------------------------------------- buttons
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 8, 24, 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // The design keeps this stack LTR (icon before label).
                  Directionality(
                    textDirection: TextDirection.ltr,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        _AuthButton(
                          background: const Color(0xFF000000),
                          foreground: Colors.white,
                          label: 'Continue with Apple',
                          asset: 'assets/onboarding/apple.svg',
                          tint: true,
                          onPressed: () => _unavailable(context, 'Apple'),
                        ),
                        const SizedBox(height: 12),
                        _AuthButton(
                          background: BrandColors.surfaceLowest,
                          foreground: BrandColors.onSurface,
                          border: BrandColors.outlineVariant,
                          label: 'Continue with Google',
                          asset: 'assets/onboarding/google.svg',
                          onPressed: () => _unavailable(context, 'Google'),
                        ),
                        const SizedBox(height: 12),
                        _AuthButton(
                          background: BrandColors.primary,
                          foreground: BrandColors.onPrimary,
                          bold: true,
                          label: 'Continue with Email',
                          icon: Icons.mail_outlined,
                          shadow: true,
                          onPressed: () => Navigator.of(context).pop(),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  // Existing account
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text('لديك حساب؟',
                          style: plex(size: 14, color: BrandColors.onSurfaceVariant)),
                      TextButton(
                        onPressed: () => Navigator.of(context).pop(),
                        child: Text(
                          'سجّل الدخول',
                          style: alex(size: 14, weight: FontWeight.w700, color: BrandColors.primary),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text.rich(
                    TextSpan(
                      text: 'بالمتابعة فإنك توافق على ',
                      style: plex(size: 11, height: 16 / 11, color: BrandColors.outline),
                      children: [
                        TextSpan(
                          text: 'الشروط',
                          style: plex(
                            size: 11,
                            color: BrandColors.onSurfaceVariant,
                            decoration: TextDecoration.underline,
                          ),
                        ),
                        const TextSpan(text: ' و'),
                        TextSpan(
                          text: 'سياسة الخصوصية',
                          style: plex(
                            size: 11,
                            color: BrandColors.onSurfaceVariant,
                            decoration: TextDecoration.underline,
                          ),
                        ),
                      ],
                    ),
                    textAlign: TextAlign.center,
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

class _AuthButton extends StatelessWidget {
  final Color background;
  final Color foreground;
  final Color? border;
  final String label;
  final String? asset;
  final IconData? icon;
  final bool bold;
  final bool shadow;
  final bool tint;
  final VoidCallback onPressed;

  const _AuthButton({
    required this.background,
    required this.foreground,
    required this.label,
    required this.onPressed,
    this.border,
    this.asset,
    this.icon,
    this.bold = false,
    this.shadow = false,
    this.tint = false,
  });

  @override
  Widget build(BuildContext context) {
    final leading = asset != null
        ? SvgPicture.asset(
            asset!,
            width: 20,
            height: 20,
            colorFilter:
                tint ? ColorFilter.mode(foreground, BlendMode.srcIn) : null,
          )
        : Icon(icon, size: 20, color: foreground);

    return Material(
      color: background,
      borderRadius: BorderRadius.circular(14),
      elevation: shadow ? 1.5 : 0,
      child: InkWell(
        onTap: onPressed,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 20),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: border == null ? null : Border.all(color: border!),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            mainAxisSize: MainAxisSize.min,
            children: [
              leading,
              const SizedBox(width: 10),
              Text(
                label,
                style: alex(
                  size: 16,
                  height: 22 / 16,
                  weight: bold ? FontWeight.w700 : FontWeight.w600,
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

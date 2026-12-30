import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/theme.dart';

/// Guided product tour (web `product-tour` parity): three short steps
/// shown from More → "جولة تعريفية", marked seen in preferences.
Future<void> showProductTour(BuildContext context) async {
  final steps = <(IconData, String, String)>[
    (
      Icons.rocket_launch_outlined,
      'مرحباً بك في COD YOU',
      'تابع طلباتك ومبيعاتك وأرباحك من مكان واحد. هذه الجولة السريعة ستعرّفك على أهم الأقسام.',
    ),
    (
      Icons.navigation_outlined,
      'التنقل الرئيسي',
      'الرئيسية للملخص اليومي، الطلبات لإدارة كل الطلبات، وزر + في الأسفل لإنشاء طلب جديد بسرعة.',
    ),
    (
      Icons.notifications_none,
      'الإشعارات والمهام',
      'جرس الإشعارات ينبهك بالطلبات الجديدة والشحنات العالقة والمخزون المنخفض، ومهام اليوم تجمع لك ما يحتاج انتباهك.',
    ),
  ];

  var index = 0;
  await showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setDialog) {
        final (icon, title, body) = steps[index];
        final isLast = index == steps.length - 1;
        return AlertDialog(
          backgroundColor: BrandColors.surfaceLowest,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(24),
          ),
          contentPadding: const EdgeInsets.fromLTRB(24, 28, 24, 12),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 72,
                height: 72,
                alignment: Alignment.center,
                decoration: const BoxDecoration(
                  color: BrandColors.primaryContainer,
                  shape: BoxShape.circle,
                ),
                child: Icon(icon, size: 34, color: BrandColors.primary),
              ),
              const SizedBox(height: 18),
              Text(
                title,
                textAlign: TextAlign.center,
                style: alex(
                  size: 19,
                  weight: FontWeight.w700,
                  color: BrandColors.onSurface,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                body,
                textAlign: TextAlign.center,
                style: plex(
                  size: 14,
                  height: 21 / 14,
                  color: BrandColors.onSurfaceVariant,
                ),
              ),
              const SizedBox(height: 18),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  for (var i = 0; i < steps.length; i++)
                    AnimatedContainer(
                      duration: const Duration(milliseconds: 220),
                      margin: const EdgeInsets.symmetric(horizontal: 4),
                      width: i == index ? 20 : 8,
                      height: 8,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(999),
                        color: i == index
                            ? BrandColors.primary
                            : BrandColors.surfaceContainer,
                      ),
                    ),
                ],
              ),
            ],
          ),
          actionsPadding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: Text(
                'تخطي',
                style: plex(size: 14, color: BrandColors.onSurfaceVariant),
              ),
            ),
            FilledButton(
              onPressed: () {
                if (isLast) {
                  Navigator.of(ctx).pop();
                } else {
                  setDialog(() => index++);
                }
              },
              child: Text(isLast ? 'ابدأ' : 'التالي'),
            ),
          ],
        );
      },
    ),
  );

  try {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('product_tour_seen', true);
  } catch (_) {}
}

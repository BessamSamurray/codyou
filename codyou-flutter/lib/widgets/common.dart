import 'package:flutter/services.dart' show Clipboard, ClipboardData;
import 'package:material_ui/material_ui.dart';

import '../core/carriers.dart';
import '../core/formatters.dart';
import '../core/theme.dart';

class StatusInfo {
  final String label;
  final Color background;
  final Color foreground;
  const StatusInfo(this.label, this.background, this.foreground);
}

const kStatusAr = <String, String>{
  'new': 'قيد التأكيد',
  'confirmed': 'مؤكد',
  'shipped': 'مرسل للشحن',
  'delivered': 'تم التوصيل',
  'returned': 'مرتجع',
  'canceled': 'ملغى',
};

const kConfirmationAr = <String, String>{
  'pending': 'في الانتظار',
  'answered': 'تم التأكيد',
  'no_answer': 'لم يرد',
  'postponed': 'مؤجل',
  'refused': 'مرفوض',
};

StatusInfo statusInfo(String status) {
  switch (status) {
    case 'confirmed':
      return StatusInfo(
        'مؤكد',
        BrandColors.primaryContainer,
        BrandColors.onPrimaryContainer,
      );
    case 'shipped':
      return StatusInfo(
        'مرسل للشحن',
        BrandColors.accentContainer,
        BrandColors.onAccentContainer,
      );
    case 'delivered':
      return StatusInfo(
        'تم التوصيل',
        BrandColors.successContainer,
        BrandColors.onSuccessContainer,
      );
    case 'returned':
      return StatusInfo(
        'مرتجع',
        BrandColors.errorContainer,
        BrandColors.onErrorContainer,
      );
    case 'canceled':
      return StatusInfo(
        'ملغى',
        BrandColors.surfaceContainer,
        BrandColors.onSurfaceVariant,
      );
    default:
      return StatusInfo(
        'قيد التأكيد',
        BrandColors.warningContainer,
        BrandColors.onWarningContainer,
      );
  }
}

/// Rounded status pill used across cards.
class StatusBadge extends StatelessWidget {
  final String status;
  final bool compact;
  const StatusBadge({super.key, required this.status, this.compact = false});

  @override
  Widget build(BuildContext context) {
    final info = statusInfo(status);
    return Container(
      padding: EdgeInsets.symmetric(horizontal: compact ? 8 : 10, vertical: 3),
      decoration: BoxDecoration(
        color: info.background,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        info.label,
        style: alex(size: 11, weight: FontWeight.w700, color: info.foreground),
      ),
    );
  }
}

/// Customer reliability badge: 94%
class ScoreBadge extends StatelessWidget {
  final double? percent;
  const ScoreBadge({super.key, required this.percent});

  @override
  Widget build(BuildContext context) {
    final p = percent;
    if (p == null) return const SizedBox.shrink();
    final good = p >= 85;
    final bg = good
        ? BrandColors.primaryContainer
        : BrandColors.warningContainer;
    final fg = good
        ? BrandColors.onPrimaryContainer
        : BrandColors.onWarningContainer;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(
        '${p.round()}%',
        style: plex(size: 11, weight: FontWeight.w600, color: fg),
      ),
    );
  }
}

class Avatar extends StatelessWidget {
  final String letter;
  final double size;
  final Color background;
  final Color foreground;
  const Avatar({
    super.key,
    required this.letter,
    this.size = 40,
    this.background = BrandColors.primary,
    this.foreground = BrandColors.onPrimary,
  });

  factory Avatar.warning({required String letter, double size = 40}) => Avatar(
    letter: letter,
    size: size,
    background: BrandColors.warningContainer,
    foreground: BrandColors.onWarningContainer,
  );

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: background, shape: BoxShape.circle),
      child: Text(
        firstLetter(letter),
        style: alex(
          size: size * 0.4,
          weight: FontWeight.w700,
          color: foreground,
        ),
      ),
    );
  }
}

/// White card with the design's outline border.
class CardShell extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color? background;
  final Color border;
  final double radius;
  final VoidCallback? onTap;

  const CardShell({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(14),
    this.background = BrandColors.surfaceLowest,
    this.border = BrandColors.outlineVariant,
    this.radius = 16,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final card = Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(color: border),
      ),
      child: child,
    );
    if (onTap == null) return card;
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: card,
    );
  }
}

class SectionTitle extends StatelessWidget {
  final String title;
  final Widget? trailing;
  const SectionTitle({super.key, required this.title, this.trailing});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            title,
            style: alex(
              size: 16,
              weight: FontWeight.w700,
              color: BrandColors.onSurface,
            ),
          ),
          ?trailing,
        ],
      ),
    );
  }
}

/// Loading placeholder per the RTL-10 design: "جاري التحديث..." label over
/// skeleton bars pulsing softly (pulseSoft: opacity 0.45 <-> 0.9, 1.4s).
class LoadingBlock extends StatefulWidget {
  const LoadingBlock({super.key});

  @override
  State<LoadingBlock> createState() => _LoadingBlockState();
}

class _LoadingBlockState extends State<LoadingBlock>
    with SingleTickerProviderStateMixin {
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1400),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _pulse,
      builder: (context, _) {
        final opacity = 0.45 + 0.45 * _pulse.value;
        return Padding(
          padding: const EdgeInsets.fromLTRB(16, 20, 16, 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'جاري التحديث...',
                style: plex(
                  size: 12,
                  weight: FontWeight.w700,
                  color: BrandColors.primary,
                ),
              ),
              const SizedBox(height: 14),
              for (var i = 0; i < 3; i++) ...[
                Opacity(
                  opacity: opacity,
                  child: Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: BrandColors.surfaceLowest,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: BrandColors.outlineVariant),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _SkeletonBar(width: 150 - i * 20.0),
                        const SizedBox(height: 10),
                        const _SkeletonBar(width: 210),
                        const SizedBox(height: 10),
                        const _SkeletonBar(width: 120),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 12),
              ],
            ],
          ),
        );
      },
    );
  }
}

class _SkeletonBar extends StatelessWidget {
  final double width;
  const _SkeletonBar({required this.width});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      height: 14,
      decoration: BoxDecoration(
        color: BrandColors.surfaceContainer,
        borderRadius: BorderRadius.circular(7),
      ),
    );
  }
}

class EmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;
  final IconData actionIcon;
  const EmptyState({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    this.actionLabel,
    this.onAction,
    this.actionIcon = Icons.add,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 40, horizontal: 24),
      child: Column(
        children: [
          Container(
            width: 64,
            height: 64,
            decoration: const BoxDecoration(
              color: BrandColors.surfaceLow,
              shape: BoxShape.circle,
            ),
            child: Icon(icon, color: BrandColors.primary, size: 30),
          ),
          const SizedBox(height: 14),
          Text(
            title,
            textAlign: TextAlign.center,
            style: alex(
              size: 16,
              weight: FontWeight.w700,
              color: BrandColors.onSurface,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            subtitle,
            textAlign: TextAlign.center,
            style: plex(size: 13, color: BrandColors.onSurfaceVariant),
          ),
          if (actionLabel != null && onAction != null) ...[
            const SizedBox(height: 18),
            FilledButton.icon(
              onPressed: onAction,
              icon: Icon(actionIcon, size: 18),
              label: Text(
                actionLabel!,
                style: alex(size: 14, weight: FontWeight.w700),
              ),
              style: FilledButton.styleFrom(
                padding: const EdgeInsets.symmetric(
                  horizontal: 20,
                  vertical: 12,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Error placeholder per the RTL-10 design: pale-red card, wifi-off icon,
/// "تعذر تحميل البيانات" + retry guidance + red retry button.
class ErrorState extends StatelessWidget {
  final Object error;
  final VoidCallback? onRetry;
  const ErrorState({super.key, required this.error, this.onRetry});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 20),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 20),
        decoration: BoxDecoration(
          color: const Color(0xFFFEF2F2),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0xFFF5C6C6)),
        ),
        child: Column(
          children: [
            const Icon(Icons.wifi_off, color: BrandColors.error, size: 34),
            const SizedBox(height: 12),
            Text(
              'تعذر تحميل البيانات',
              textAlign: TextAlign.center,
              style: alex(
                size: 15,
                weight: FontWeight.w700,
                color: const Color(0xFF7F1D1D),
              ),
            ),
            const SizedBox(height: 6),
            Text(
              'تحقق من اتصال الإنترنت أو أعد المحاولة بعد لحظات.',
              textAlign: TextAlign.center,
              style: plex(size: 13, color: const Color(0xFF991B1B)),
            ),
            const SizedBox(height: 6),
            Text(
              '$error',
              textAlign: TextAlign.center,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: plex(size: 11, color: BrandColors.onSurfaceVariant),
            ),
            if (onRetry != null) ...[
              const SizedBox(height: 16),
              FilledButton.icon(
                onPressed: onRetry,
                icon: const Icon(Icons.refresh, size: 18),
                label: Text(
                  'إعادة المحاولة',
                  style: alex(size: 14, weight: FontWeight.w700),
                ),
                style: FilledButton.styleFrom(
                  backgroundColor: BrandColors.error,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 20,
                    vertical: 12,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Carrier logo (12-company set) with a letter-tile fallback.
class CarrierLogo extends StatelessWidget {
  final String? carrierName;
  final double size;
  const CarrierLogo({super.key, required this.carrierName, this.size = 28});

  @override
  Widget build(BuildContext context) {
    final info = carrierByName(carrierName);
    final name = (carrierName ?? '').trim();
    Widget fallback() => Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: BrandColors.surfaceLow,
        borderRadius: BorderRadius.circular(7),
      ),
      child: Text(
        name.isEmpty ? '؟' : name.substring(0, 1),
        style: alex(
          size: size * 0.42,
          weight: FontWeight.w700,
          color: BrandColors.primary,
        ),
      ),
    );
    if (info == null) return fallback();
    return ClipRRect(
      borderRadius: BorderRadius.circular(7),
      child: Image.asset(
        info.asset,
        width: size,
        height: size,
        fit: BoxFit.contain,
        errorBuilder: (_, _, _) => fallback(),
      ),
    );
  }
}

/// Staggered fade + rise entrance used for list cards (220ms surface motion
/// from the design system, with a small per-item delay).
class FadeSlideIn extends StatelessWidget {
  final Widget child;
  final int index;
  const FadeSlideIn({super.key, required this.child, this.index = 0});

  @override
  Widget build(BuildContext context) {
    const baseMs = 420;
    final delayMs = (index.clamp(0, 8) * 45).toDouble();
    final totalMs = baseMs + delayMs.toInt();
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: Duration(milliseconds: totalMs),
      curve: Curves.easeOutCubic,
      builder: (context, value, child) {
        final local = ((value * totalMs - delayMs) / baseMs).clamp(0.0, 1.0);
        return Opacity(
          opacity: local,
          child: Transform.translate(
            offset: Offset(0, 14 * (1 - local)),
            child: child,
          ),
        );
      },
      child: child,
    );
  }
}

/// Shipping label (bordereau) dialog: carrier, tracking barcode, customer
/// and COD amount, with copy-tracking and close actions.
Future<void> showBordereau(
  BuildContext context, {
  required String carrierName,
  required String trackingNumber,
  required String customerName,
  required String phone,
  required String addressLine,
  required double codAmount,
  String? orderLabel,
}) {
  const barPattern = <double>[
    3,
    1,
    2,
    1,
    1,
    4,
    1,
    2,
    2,
    1,
    3,
    1,
    1,
    2,
    4,
    1,
    2,
    1,
    3,
    2,
  ];
  return showDialog<void>(
    context: context,
    builder: (ctx) => AlertDialog(
      backgroundColor: BrandColors.surfaceLowest,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      contentPadding: const EdgeInsets.fromLTRB(20, 20, 20, 12),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              CarrierLogo(carrierName: carrierName, size: 34),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      carrierName,
                      style: alex(
                        size: 15,
                        weight: FontWeight.w700,
                        color: BrandColors.onSurface,
                      ),
                    ),
                    Text(
                      'بوليصة الشحن (Bordereau)',
                      style: plex(
                        size: 12,
                        color: BrandColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              if (orderLabel != null)
                Text(
                  orderLabel,
                  style: mono(
                    size: 12,
                    weight: FontWeight.w700,
                    color: BrandColors.primary,
                  ),
                ),
            ],
          ),
          const SizedBox(height: 14),
          const Divider(height: 1),
          const SizedBox(height: 12),
          _BordereauRow(label: 'العميل', value: customerName),
          _BordereauRow(label: 'الهاتف', value: formatPhone(phone)),
          _BordereauRow(label: 'العنوان', value: addressLine),
          _BordereauRow(
            label: 'المبلغ عند الاستلام',
            value: formatDA(codAmount),
          ),
          const SizedBox(height: 14),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              for (final w in barPattern)
                Container(
                  width: w,
                  height: 36,
                  margin: const EdgeInsets.symmetric(horizontal: 1.2),
                  color: BrandColors.onSurface,
                ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            trackingNumber,
            textAlign: TextAlign.center,
            textDirection: TextDirection.ltr,
            style: mono(
              size: 15,
              weight: FontWeight.w700,
              color: BrandColors.onSurface,
            ),
          ),
        ],
      ),
      actions: [
        TextButton.icon(
          onPressed: () async {
            await Clipboard.setData(ClipboardData(text: trackingNumber));
            if (ctx.mounted) {
              ScaffoldMessenger.of(ctx).showSnackBar(
                const SnackBar(content: Text('تم نسخ رقم التتبع')),
              );
            }
          },
          icon: const Icon(Icons.copy, size: 16),
          label: Text(
            'نسخ التتبع',
            style: plex(size: 13, weight: FontWeight.w700),
          ),
        ),
        FilledButton(
          onPressed: () => Navigator.of(ctx).pop(),
          child: Text('إغلاق', style: alex(size: 13, weight: FontWeight.w700)),
        ),
      ],
    ),
  );
}

class _BordereauRow extends StatelessWidget {
  final String label;
  final String value;
  const _BordereauRow({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 118,
            child: Text(
              label,
              style: plex(size: 12, color: BrandColors.onSurfaceVariant),
            ),
          ),
          Expanded(
            child: Text(
              value.isEmpty ? '—' : value,
              style: alex(
                size: 13,
                weight: FontWeight.w700,
                color: BrandColors.onSurface,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

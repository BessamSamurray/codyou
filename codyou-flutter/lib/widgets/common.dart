import 'package:material_ui/material_ui.dart';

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
      return StatusInfo('مؤكد', BrandColors.primaryContainer, BrandColors.onPrimaryContainer);
    case 'shipped':
      return StatusInfo('مرسل للشحن', BrandColors.accentContainer, BrandColors.onAccentContainer);
    case 'delivered':
      return StatusInfo('تم التوصيل', BrandColors.successContainer, BrandColors.onSuccessContainer);
    case 'returned':
      return StatusInfo('مرتجع', BrandColors.errorContainer, BrandColors.onErrorContainer);
    case 'canceled':
      return StatusInfo('ملغى', BrandColors.surfaceContainer, BrandColors.onSurfaceVariant);
    default:
      return StatusInfo('قيد التأكيد', BrandColors.warningContainer, BrandColors.onWarningContainer);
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
    final bg = good ? BrandColors.primaryContainer : BrandColors.warningContainer;
    final fg = good ? BrandColors.onPrimaryContainer : BrandColors.onWarningContainer;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(4)),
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
        style: alex(size: size * 0.4, weight: FontWeight.w700, color: foreground),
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
    return GestureDetector(onTap: onTap, behavior: HitTestBehavior.opaque, child: card);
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
          Text(title, style: alex(size: 16, weight: FontWeight.w700, color: BrandColors.onSurface)),
          ?trailing,
        ],
      ),
    );
  }
}

class LoadingBlock extends StatelessWidget {
  const LoadingBlock({super.key});

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.symmetric(vertical: 32),
      child: Center(
        child: CircularProgressIndicator(color: BrandColors.primary, strokeWidth: 3),
      ),
    );
  }
}

class EmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  const EmptyState({super.key, required this.icon, required this.title, required this.subtitle});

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
          Text(title,
              textAlign: TextAlign.center,
              style: alex(size: 16, weight: FontWeight.w700, color: BrandColors.onSurface)),
          const SizedBox(height: 6),
          Text(subtitle,
              textAlign: TextAlign.center,
              style: plex(size: 13, color: BrandColors.onSurfaceVariant)),
        ],
      ),
    );
  }
}

class ErrorState extends StatelessWidget {
  final Object error;
  final VoidCallback? onRetry;
  const ErrorState({super.key, required this.error, this.onRetry});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 20),
      child: Column(
        children: [
          const Icon(Icons.error_outline, color: BrandColors.error, size: 30),
          const SizedBox(height: 10),
          Text('حدث خطأ أثناء تحميل البيانات',
              style: alex(size: 14, weight: FontWeight.w700, color: BrandColors.onSurface)),
          const SizedBox(height: 4),
          Text('$error',
              textAlign: TextAlign.center,
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: plex(size: 12, color: BrandColors.onSurfaceVariant)),
          if (onRetry != null) ...[
            const SizedBox(height: 12),
            OutlinedButton(onPressed: onRetry, child: const Text('إعادة المحاولة')),
          ],
        ],
      ),
    );
  }
}

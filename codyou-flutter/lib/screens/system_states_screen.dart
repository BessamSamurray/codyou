import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';
import '../widgets/common.dart';

/// "حالات الواجهة (States)" (RTL-10) — the empty, loading and error states
/// as reusable cards, exactly as designed.
class SystemStatesScreen extends StatelessWidget {
  final VoidCallback? onAddOrder;
  const SystemStatesScreen({super.key, this.onAddOrder});

  void _addOrder(BuildContext context) {
    if (onAddOrder != null) {
      onAddOrder!.call();
      return;
    }
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('أضف طلباً جديداً من زر + في الأسفل')),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: BrandColors.surface,
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
          children: [
            Row(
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
                  'حالات الواجهة (States)',
                  style: alex(
                    size: 20,
                    weight: FontWeight.w700,
                    color: BrandColors.onSurface,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),
            CardShell(
              child: EmptyState(
                icon: Icons.inbox_outlined,
                title: 'لا توجد طلبات مطابقة',
                subtitle: 'جرّب تغيير الفلاتر أو أضف طلباً جديداً للبدء.',
                actionLabel: 'إضافة طلب جديد',
                onAction: () => _addOrder(context),
              ),
            ),
            const SizedBox(height: 14),
            Text(
              'حالة التحميل (Loading)',
              style: alex(
                size: 15,
                weight: FontWeight.w700,
                color: BrandColors.onSurface,
              ),
            ),
            const SizedBox(height: 8),
            const CardShell(child: LoadingBlock()),
            const SizedBox(height: 14),
            ErrorState(
              error: 'Network request failed',
              onRetry: () => ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('جارٍ إعادة المحاولة...')),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

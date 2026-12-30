import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/theme.dart';
import '../widgets/common.dart';
import 'app_shell.dart';

/// "المساعدة والدعم" — FAQ + contact channels (support@codyou.dz).
class HelpScreen extends StatelessWidget {
  final ShellController controller;
  const HelpScreen({super.key, required this.controller});

  static const _faqs = <(String, String)>[
    (
      'كيف أؤكد الطلبات بسرعة؟',
      'من تبويب الطلبات اضغط «تأكيد وإرسال» على الطلب، أو استخدم قائمة التأكيد الهاتفي للاتصال والواتساب دفعة واحدة. زر «تأكيد AI» يستخدم سكربت التأكيد التلقائي لفلترة الطلبات الوهمية.',
    ),
    (
      'كيف أربط شركة توصيل؟',
      'من «المزيد ← شركات الشحن» اختر الشركة واضغط «اتصال». بعض الشركات تحتاج بيانات حسابك (مفتاح API أو رمز) من موقعها، وبعضها يُربط بنقرة واحدة. بعد الربط يمكنك إرسال الطرود من تفاصيل أي طلب.',
    ),
    (
      'متى تصلني دفعات COD؟',
      'تحصّل شركات الشحن المبالغ عند التسليم ثم تحوّلها لك على دفعات. يمكنك تتبع «بانتظار التحصيل» والمحصّل الفعلي من شاشة التحصيلات، وتسجيل كل دفعة عند وصولها.',
    ),
    (
      'كيف أضيف منتجاً وأتابع المخزون؟',
      'من «المخزون» اضغط «إضافة منتج». عدّل الكميات من زر «تعديل المخزون» — تُسجّل كل حركة تلقائياً مع السبب والطلب المرتبط بها إن وجد.',
    ),
    (
      'نسيت كلمة المرور، ماذا أفعل؟',
      'من شاشة تسجيل الدخول اضغط «نسيت كلمة المرور؟» وسنرسل لك رابطاً لإعادة تعيينها على بريدك. تأكد من فتح الرابط على نفس الجهاز إن أمكن.',
    ),
  ];

  Future<void> _mail(BuildContext context, {String? subject}) async {
    final storeId = controller.store?.id ?? '';
    final uri = Uri(
      scheme: 'mailto',
      path: 'support@codyou.dz',
      queryParameters: {
        'subject': ?subject,
        'body': 'مرحباً فريق COD YOU،\n\n(متجر: $storeId)\n\n',
      },
    );
    final ok = await launchUrl(uri);
    if (!context.mounted) return;
    if (!ok) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر فتح تطبيق البريد')));
    }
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
                  'المساعدة والدعم',
                  style: alex(
                    size: 20,
                    weight: FontWeight.w700,
                    color: BrandColors.onSurface,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 18),
            SectionTitle(title: 'الأسئلة الشائعة'),
            const SizedBox(height: 10),
            CardShell(
              padding: EdgeInsets.zero,
              child: Column(
                children: [
                  for (var i = 0; i < _faqs.length; i++) ...[
                    if (i > 0) const Divider(height: 1),
                    ExpansionTile(
                      title: Text(
                        _faqs[i].$1,
                        style: plex(
                          size: 14,
                          weight: FontWeight.w700,
                          color: BrandColors.onSurface,
                        ),
                      ),
                      iconColor: BrandColors.primary,
                      collapsedIconColor: BrandColors.onSurfaceVariant,
                      children: [
                        Padding(
                          padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
                          child: Align(
                            alignment: AlignmentDirectional.centerStart,
                            child: Text(
                              _faqs[i].$2,
                              style: plex(
                                size: 13.5,
                                height: 21 / 13.5,
                                color: BrandColors.onSurfaceVariant,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 20),
            SectionTitle(title: 'تواصل معنا'),
            const SizedBox(height: 10),
            _contactTile(
              context,
              icon: Icons.mail_outline,
              title: 'البريد الإلكتروني',
              subtitle: 'support@codyou.dz — نرد خلال يوم عمل',
              onTap: () => _mail(context, subject: 'استفسار من تطبيق COD YOU'),
            ),
            const SizedBox(height: 10),
            _contactTile(
              context,
              icon: Icons.bug_report_outlined,
              title: 'الإبلاغ عن مشكلة',
              subtitle: 'أرسل لنا تفاصيل المشكلة وسنرد عليك',
              onTap: () =>
                  _mail(context, subject: 'بلاغ مشكلة — تطبيق COD YOU'),
            ),
            const SizedBox(height: 18),
            Center(
              child: Text(
                'COD YOU · الإصدار 1.0.0',
                style: plex(size: 12, color: BrandColors.onSurfaceVariant),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _contactTile(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: BrandColors.surfaceLowest,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: BrandColors.outlineVariant),
          ),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: BrandColors.primaryContainer,
                  borderRadius: BorderRadius.circular(13),
                ),
                child: Icon(
                  icon,
                  size: 22,
                  color: BrandColors.onPrimaryContainer,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: alex(
                        size: 15,
                        weight: FontWeight.w700,
                        color: BrandColors.onSurface,
                      ),
                    ),
                    Text(
                      subtitle,
                      style: plex(
                        size: 12.5,
                        color: BrandColors.onSurfaceVariant,
                      ),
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
      ),
    );
  }
}

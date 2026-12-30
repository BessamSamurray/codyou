import 'package:material_ui/material_ui.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'analytics_screen.dart';
import 'api_keys_screen.dart';
import 'app_settings_screen.dart';
import 'app_shell.dart';
import 'blacklist_screen.dart';
import 'carriers_screen.dart';
import 'confirmation_screen.dart';
import 'customers_screen.dart';
import 'expenses_screen.dart';
import 'help_screen.dart';
import 'new_order_screen.dart';
import 'notifications_screen.dart';
import 'orders_screen.dart';
import 'payouts_screen.dart';
import 'profit_calculator_screen.dart';
import 'sms_log_screen.dart';
import 'stock_screen.dart';
import 'system_states_screen.dart';
import 'team_screen.dart';
import 'templates_screen.dart';
import 'tour_dialog.dart';

/// "المزيد" — settlements, products, carriers and account actions.
class MoreScreen extends StatefulWidget {
  final ShellController controller;
  const MoreScreen({super.key, required this.controller});

  @override
  State<MoreScreen> createState() => _MoreScreenState();
}

class _MoreScreenState extends State<MoreScreen> {
  String _name = '';

  @override
  void initState() {
    super.initState();
    _loadName();
  }

  Future<void> _loadName() async {
    final n = await Api.fetchDisplayName();
    if (n != null && mounted) setState(() => _name = n);
  }

  @override
  Widget build(BuildContext context) {
    final store = widget.controller.store!;
    final stats = widget.controller.stats;

    return SafeArea(
      bottom: false,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
        children: [
          Text(
            'المزيد',
            style: alex(
              size: 24,
              weight: FontWeight.w700,
              color: BrandColors.onSurface,
            ),
          ),
          const SizedBox(height: 14),

          // Account card
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: BrandColors.surfaceLowest,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: BrandColors.outlineVariant),
            ),
            child: Row(
              children: [
                Avatar(letter: _name.isEmpty ? store.name : _name, size: 52),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _name.isEmpty ? 'تاجر COD YOU' : _name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: alex(
                          size: 16,
                          weight: FontWeight.w700,
                          color: BrandColors.onSurface,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        store.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: plex(
                          size: 13,
                          color: BrandColors.onSurfaceVariant,
                        ),
                      ),
                      if ((store.wilaya ?? '').isNotEmpty) ...[
                        const SizedBox(height: 2),
                        Text(
                          wilayaLabel(store.wilaya),
                          style: plex(
                            size: 12,
                            color: BrandColors.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),

          // Quick numbers
          Row(
            children: [
              Expanded(
                child: _StatTile(
                  value: '${stats?.totalOrders ?? 0}',
                  label: 'إجمالي الطلبات',
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _StatTile(
                  value: '${stats?.confirmRate.toStringAsFixed(0) ?? 0}%',
                  label: 'نسبة التأكيد',
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _StatTile(
                  value: formatDACompact(stats?.revenue ?? 0),
                  label: 'الإيرادات',
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),

          SectionTitle(title: 'أدوات'),
          const SizedBox(height: 8),
          Container(
            decoration: BoxDecoration(
              color: BrandColors.surfaceLowest,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: BrandColors.outlineVariant),
            ),
            child: Column(
              children: [
                _MenuTile(
                  icon: Icons.support_agent_outlined,
                  title: 'التأكيد الهاتفي',
                  subtitle: 'قائمة مكالمات التأكيد والواتساب الجماعي',
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) =>
                          ConfirmationScreen(controller: widget.controller),
                    ),
                  ),
                ),
                const Divider(height: 1),
                _MenuTile(
                  icon: Icons.inventory_2_outlined,
                  title: 'المخزون',
                  subtitle: 'الكميات والحركات والتعديلات',
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) =>
                          StockScreen(controller: widget.controller),
                    ),
                  ),
                ),
                const Divider(height: 1),
                _MenuTile(
                  icon: Icons.notifications_none,
                  title: 'الإشعارات',
                  subtitle: 'طلبات جديدة وشحنات عالقة وتنبيهات المخزون',
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) =>
                          NotificationsScreen(controller: widget.controller),
                    ),
                  ),
                ),
                const Divider(height: 1),
                _MenuTile(
                  icon: Icons.layers_outlined,
                  title: 'حالات النظام',
                  subtitle: 'الحالات الفارغة والتحميل والخطأ',
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => SystemStatesScreen(
                        onAddOrder: () => Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => NewOrderScreen(
                              storeId: widget.controller.store!.id,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          SectionTitle(title: 'أدوات الأعمال'),
          const SizedBox(height: 8),
          Container(
            decoration: BoxDecoration(
              color: BrandColors.surfaceLowest,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: BrandColors.outlineVariant),
            ),
            child: Column(
              children: [
                _businessTile(
                  Icons.people_outline,
                  'العملاء',
                  'سجل العملاء والتكرار والحظر',
                  CustomersScreen(controller: widget.controller),
                ),
                const Divider(height: 1),
                _businessTile(
                  Icons.bar_chart_outlined,
                  'التحليلات',
                  'المبيعات والأرباح وأفضل الولايات',
                  AnalyticsScreen(controller: widget.controller),
                ),
                const Divider(height: 1),
                _businessTile(
                  Icons.receipt_long_outlined,
                  'المصاريف والإعلانات',
                  'مصاريف التشغيل وحملات الإعلان',
                  ExpensesScreen(controller: widget.controller),
                ),
                const Divider(height: 1),
                _businessTile(
                  Icons.calculate_outlined,
                  'حاسبة الأرباح',
                  'احسب ربحك الحقيقي لكل طلب',
                  const ProfitCalculatorScreen(),
                ),
                const Divider(height: 1),
                _businessTile(
                  Icons.group_outlined,
                  'الفريق',
                  'الأعضاء والأدوار والدعوات',
                  TeamScreen(controller: widget.controller),
                ),
                const Divider(height: 1),
                _businessTile(
                  Icons.vpn_key_outlined,
                  'مفاتيح API',
                  'مفاتيح التكامل مع أنظمتك',
                  ApiKeysScreen(controller: widget.controller),
                ),
                const Divider(height: 1),
                _businessTile(
                  Icons.block_outlined,
                  'القائمة السوداء',
                  'الأرقام المحظورة وإدارتها',
                  BlacklistScreen(controller: widget.controller),
                ),
                const Divider(height: 1),
                _businessTile(
                  Icons.chat_outlined,
                  'قوالب واتساب',
                  'رسائل التأكيد والشحن والتسليم',
                  TemplatesScreen(controller: widget.controller),
                ),
                const Divider(height: 1),
                _businessTile(
                  Icons.sms_outlined,
                  'سجل الرسائل SMS',
                  'الرسائل المرسلة وإعادة الإرسال',
                  SmsLogScreen(controller: widget.controller),
                ),
                const Divider(height: 1),
                _businessTile(
                  Icons.settings_outlined,
                  'الإعدادات',
                  'المتجر والحساب واللغة والملخص اليومي',
                  AppSettingsScreen(controller: widget.controller),
                ),
                const Divider(height: 1),
                _MenuTile(
                  icon: Icons.school_outlined,
                  title: 'جولة تعريفية',
                  subtitle: 'تعرّف على أقسام التطبيق بسرعة',
                  onTap: () => showProductTour(context),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          SectionTitle(title: 'إدارة المتجر'),
          const SizedBox(height: 8),
          Container(
            decoration: BoxDecoration(
              color: BrandColors.surfaceLowest,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: BrandColors.outlineVariant),
            ),
            child: Column(
              children: [
                _MenuTile(
                  icon: Icons.receipt_long_outlined,
                  title: 'الطلبات',
                  subtitle: 'عرض وإدارة جميع الطلبات',
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) =>
                          OrdersScreen(controller: widget.controller),
                    ),
                  ),
                ),
                const Divider(height: 1),
                _MenuTile(
                  icon: Icons.inventory_2_outlined,
                  title: 'المنتجات والمخزون',
                  subtitle: 'متابعة المخزون والأسعار',
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) =>
                          StockScreen(controller: widget.controller),
                    ),
                  ),
                ),
                const Divider(height: 1),
                _MenuTile(
                  icon: Icons.local_shipping_outlined,
                  title: 'شركات الشحن',
                  subtitle: 'الناقلات المتصلة بمتجرك',
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) =>
                          CarriersScreen(controller: widget.controller),
                    ),
                  ),
                ),
                const Divider(height: 1),
                _MenuTile(
                  icon: Icons.account_balance_wallet_outlined,
                  title: 'التحصيلات',
                  subtitle: 'دفعات الناقلات الأخيرة',
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) =>
                          PayoutsScreen(controller: widget.controller),
                    ),
                  ),
                ),
                const Divider(height: 1),
                _MenuTile(
                  icon: Icons.support_agent_outlined,
                  title: 'الدعم والمساعدة',
                  subtitle: 'تواصل مع فريق COD YOU',
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => HelpScreen(controller: widget.controller),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          SectionTitle(title: 'الحساب'),
          const SizedBox(height: 8),
          Container(
            decoration: BoxDecoration(
              color: BrandColors.surfaceLowest,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: BrandColors.outlineVariant),
            ),
            child: Column(
              children: [
                _MenuTile(
                  icon: Icons.storefront_outlined,
                  title: store.name,
                  subtitle: 'بيانات المتجر',
                  onTap: _showStoreInfo,
                ),
                const Divider(height: 1),
                _MenuTile(
                  icon: Icons.logout,
                  title: 'تسجيل الخروج',
                  subtitle: 'إنهاء الجلسة الحالية',
                  danger: true,
                  onTap: _signOut,
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          Center(
            child: Text(
              'COD YOU · إصدار 1.0.0',
              style: plex(size: 12, color: BrandColors.onSurfaceVariant),
            ),
          ),
        ],
      ),
    );
  }

  Widget _businessTile(
    IconData icon,
    String title,
    String subtitle,
    Widget screen,
  ) {
    return _MenuTile(
      icon: icon,
      title: title,
      subtitle: subtitle,
      onTap: () =>
          Navigator.of(context).push(MaterialPageRoute(builder: (_) => screen)),
    );
  }

  Future<void> _signOut() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: BrandColors.surfaceLowest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'تسجيل الخروج',
          style: alex(size: 18, weight: FontWeight.w700),
        ),
        content: Text('هل تريد إنهاء الجلسة الحالية؟', style: plex(size: 14)),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(
              'إلغاء',
              style: plex(size: 14, color: BrandColors.onSurfaceVariant),
            ),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: FilledButton.styleFrom(backgroundColor: BrandColors.error),
            child: const Text('خروج'),
          ),
        ],
      ),
    );
    if (confirmed == true) await widget.controller.signOut();
  }

  void _showStoreInfo() {
    final store = widget.controller.store!;
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: BrandColors.surfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'بيانات المتجر',
              style: alex(
                size: 18,
                weight: FontWeight.w700,
                color: BrandColors.onSurface,
              ),
            ),
            const SizedBox(height: 14),
            _InfoRow(label: 'الاسم', value: store.name),
            _InfoRow(
              label: 'الولاية',
              value: wilayaLabel(store.wilaya).isEmpty
                  ? '—'
                  : wilayaLabel(store.wilaya),
            ),
            _InfoRow(
              label: 'الهاتف',
              value: formatPhone(store.phone).isEmpty
                  ? '—'
                  : formatPhone(store.phone),
            ),
            _InfoRow(label: 'البريد الإلكتروني', value: Api.user?.email ?? '—'),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }
}

class _StatTile extends StatelessWidget {
  final String value;
  final String label;
  const _StatTile({required this.value, required this.label});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: BrandColors.surfaceLowest,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: BrandColors.outlineVariant),
      ),
      child: Column(
        children: [
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: alex(
              size: 16,
              weight: FontWeight.w800,
              color: BrandColors.primary,
            ),
          ),
          const SizedBox(height: 3),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: plex(size: 11, color: BrandColors.onSurfaceVariant),
          ),
        ],
      ),
    );
  }
}

class _MenuTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final bool danger;

  const _MenuTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.danger = false,
  });

  @override
  Widget build(BuildContext context) {
    final color = danger ? BrandColors.error : BrandColors.onSurface;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            Container(
              width: 38,
              height: 38,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: danger
                    ? BrandColors.errorContainer
                    : BrandColors.surfaceLow,
                shape: BoxShape.circle,
              ),
              child: Icon(
                icon,
                size: 19,
                color: danger
                    ? BrandColors.onErrorContainer
                    : BrandColors.primary,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: alex(
                      size: 14,
                      weight: FontWeight.w700,
                      color: color,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: plex(size: 12, color: BrandColors.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            Icon(
              Icons.chevron_left,
              size: 20,
              color: BrandColors.onSurfaceVariant,
            ),
          ],
        ),
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  final String label;
  final String value;
  const _InfoRow({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: plex(size: 13, color: BrandColors.onSurfaceVariant),
          ),
          Flexible(
            child: Text(
              value,
              textDirection:
                  value.contains(RegExp(r'[A-Za-z0-9@.]')) &&
                      !value.contains(RegExp(r'[\u0600-\u06FF]'))
                  ? TextDirection.ltr
                  : TextDirection.rtl,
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

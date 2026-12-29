import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import 'delivery_screen.dart';
import 'home_screen.dart';
import 'more_screen.dart';
import 'new_order_screen.dart';
import 'orders_screen.dart';

/// Holds the store + headline stats and notifies every tab.
class ShellController extends ChangeNotifier {
  Store? store;
  DashboardStats? stats;
  bool loading = true;
  Object? error;

  Future<void> load() async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      final user = Api.user;
      if (user == null) throw Exception('انتهت الجلسة');
      store = await Api.fetchStore(user.id);
      if (store != null) {
        stats = await Api.stats(store!.id);
      }
    } catch (e) {
      error = e;
    }
    loading = false;
    notifyListeners();
  }

  Future<void> refreshStats() async {
    final id = store?.id;
    if (id == null) return;
    try {
      stats = await Api.stats(id);
      notifyListeners();
    } catch (_) {
      // Stats refresh is best-effort.
    }
  }

  Future<void> signOut() async {
    try {
      await Api.signOut();
    } catch (_) {}
  }
}

class AppShell extends StatefulWidget {
  const AppShell({super.key});

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  final _controller = ShellController();
  int _index = 0;

  @override
  void initState() {
    super.initState();
    _controller.load();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _go(int index) {
    setState(() => _index = index);
    // Refresh headline numbers when returning to the home tab.
    if (index == 0) _controller.refreshStats();
  }

  Future<void> _openNewOrder() async {
    final store = _controller.store;
    if (store == null) return;
    final created = await Navigator.of(context).push<bool>(
      MaterialPageRoute(builder: (_) => NewOrderScreen(storeId: store.id)),
    );
    if (created == true) _controller.refreshStats();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        final c = _controller;
        if (c.loading) {
          return const Scaffold(
            backgroundColor: BrandColors.surface,
            body: Center(
              child: CircularProgressIndicator(
                color: BrandColors.primary,
                strokeWidth: 3,
              ),
            ),
          );
        }
        if (c.error != null && c.store == null) {
          return _FailState(
            message: 'تعذر تحميل بيانات المتجر',
            onRetry: c.load,
            onSignOut: c.signOut,
          );
        }
        if (c.store == null) {
          return _FailState(
            message: 'لا يوجد متجر مرتبط بهذا الحساب',
            onRetry: c.load,
            onSignOut: c.signOut,
          );
        }

        final stats = c.stats;
        return Scaffold(
          backgroundColor: BrandColors.surface,
          body: IndexedStack(
            index: _index,
            children: [
              HomeScreen(
                controller: c,
                onOpenOrders: () => _go(1),
                onOpenTracking: () => _go(2),
              ),
              OrdersScreen(controller: c),
              DeliveryScreen(controller: c),
              MoreScreen(controller: c),
            ],
          ),
          bottomNavigationBar: _CodyouNavBar(
            index: _index,
            ordersCount: stats?.totalOrders ?? 0,
            onChanged: _go,
            onAdd: _openNewOrder,
          ),
        );
      },
    );
  }
}

class _FailState extends StatelessWidget {
  final String message;
  final VoidCallback onRetry;
  final VoidCallback onSignOut;
  const _FailState({
    required this.message,
    required this.onRetry,
    required this.onSignOut,
  });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: BrandColors.surface,
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(
                  Icons.storefront_outlined,
                  size: 44,
                  color: BrandColors.onSurfaceVariant,
                ),
                const SizedBox(height: 14),
                Text(
                  message,
                  textAlign: TextAlign.center,
                  style: alex(
                    size: 15,
                    weight: FontWeight.w700,
                    color: BrandColors.onSurface,
                  ),
                ),
                const SizedBox(height: 18),
                FilledButton(
                  onPressed: onRetry,
                  child: const Text('إعادة المحاولة'),
                ),
                const SizedBox(height: 8),
                TextButton(
                  onPressed: onSignOut,
                  child: Text(
                    'تسجيل الخروج',
                    style: plex(size: 13, color: BrandColors.onSurfaceVariant),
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

/// Bottom bar from the designs: الرئيسية / الطلبات / center "+" (new order)
/// / التتبع / المزيد.
class _CodyouNavBar extends StatelessWidget {
  final int index;
  final int ordersCount;
  final ValueChanged<int> onChanged;
  final VoidCallback onAdd;

  const _CodyouNavBar({
    required this.index,
    required this.ordersCount,
    required this.onChanged,
    required this.onAdd,
  });

  @override
  Widget build(BuildContext context) {
    final items = <_NavItem>[
      _NavItem('الرئيسية', Icons.home_outlined, Icons.home),
      _NavItem(
        'الطلبات',
        Icons.receipt_long_outlined,
        Icons.receipt_long,
        badge: ordersCount > 0 ? '$ordersCount' : null,
        badgeColor: BrandColors.primaryContainer,
      ),
      _NavItem('التتبع', Icons.local_shipping_outlined, Icons.local_shipping),
      _NavItem('المزيد', Icons.more_horiz, Icons.more_horiz),
    ];

    Widget button(int i) => Expanded(
      child: _NavButton(
        item: items[i],
        selected: i == index,
        onTap: () => onChanged(i),
      ),
    );

    return Stack(
      clipBehavior: Clip.none,
      children: [
        Container(
          decoration: const BoxDecoration(
            color: BrandColors.surfaceLowest,
            border: Border(top: BorderSide(color: BrandColors.outlineVariant)),
          ),
          child: SafeArea(
            top: false,
            child: SizedBox(
              height: 62,
              child: Row(
                children: [
                  button(0),
                  button(1),
                  const SizedBox(width: 72),
                  button(2),
                  button(3),
                ],
              ),
            ),
          ),
        ),
        Positioned(
          top: -24,
          left: 0,
          right: 0,
          child: Center(
            child: Material(
              color: BrandColors.primary,
              elevation: 6,
              shadowColor: BrandColors.primary.withValues(alpha: 0.4),
              shape: const CircleBorder(
                side: BorderSide(color: BrandColors.surfaceLowest, width: 4),
              ),
              child: InkWell(
                customBorder: const CircleBorder(),
                onTap: onAdd,
                child: const SizedBox(
                  width: 56,
                  height: 56,
                  child: Icon(
                    Icons.add,
                    size: 30,
                    color: BrandColors.onPrimary,
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _NavItem {
  final String label;
  final IconData icon;
  final IconData activeIcon;
  final String? badge;
  final Color? badgeColor;
  _NavItem(
    this.label,
    this.icon,
    this.activeIcon, {
    this.badge,
    this.badgeColor,
  });
}

class _NavButton extends StatelessWidget {
  final _NavItem item;
  final bool selected;
  final VoidCallback onTap;
  const _NavButton({
    required this.item,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final color = selected ? BrandColors.primary : BrandColors.onSurfaceVariant;
    return InkWell(
      onTap: onTap,
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Stack(
            clipBehavior: Clip.none,
            children: [
              Icon(
                selected ? item.activeIcon : item.icon,
                size: 24,
                color: color,
              ),
              if (item.badge != null)
                Positioned(
                  top: -6,
                  left: -14,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 5,
                      vertical: 1,
                    ),
                    decoration: BoxDecoration(
                      color: item.badgeColor ?? BrandColors.primaryContainer,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      item.badge!,
                      style: plex(
                        size: 9,
                        weight: FontWeight.w700,
                        color: BrandColors.onPrimaryContainer,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 3),
          Text(
            item.label,
            style: plex(
              size: 11,
              weight: selected ? FontWeight.w700 : FontWeight.w500,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}

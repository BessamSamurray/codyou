import 'package:material_ui/material_ui.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';

/// "المخزون" (RTL-9) — products with stock levels, manual adjustments via
/// the atomic `adjust_stock` RPC, and the stock movement history.
class StockScreen extends StatefulWidget {
  final ShellController controller;
  const StockScreen({super.key, required this.controller});

  @override
  State<StockScreen> createState() => _StockScreenState();
}

class _StockData {
  final List<Product> products;
  final List<StockMovement> movements;
  const _StockData({required this.products, required this.movements});
}

int _thresholdOf(Product p) =>
    p.lowStockThreshold > 0 ? p.lowStockThreshold : 5;

bool _isLow(Product p) => p.stock <= _thresholdOf(p);

class _StockScreenState extends State<StockScreen> {
  final _search = TextEditingController();
  String _searchText = '';
  String _category = 'الكل';
  Future<_StockData>? _future;

  static const _categories = ['الكل', 'إلكترونيات', 'ملابس', 'تجميل'];
  static const _categoryKeys = <String, List<String>>{
    'إلكترونيات': ['إلكترونيات', 'هواتف', 'electronics', 'phone'],
    'ملابس': ['ملابس', 'أزياء', 'clothing', 'clothes', 'fashion'],
    'تجميل': ['تجميل', 'عناية', 'beauty', 'cosmetic'],
  };

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<_StockData> _load() async {
    final storeId = widget.controller.store!.id;
    final results = await Future.wait([
      Api.fetchProducts(storeId),
      Api.fetchStockMovements(storeId, limit: 50),
    ]);
    return _StockData(
      products: results[0] as List<Product>,
      movements: results[1] as List<StockMovement>,
    );
  }

  void _reload() => setState(() => _future = _load());

  bool _matchesCategory(Product p) {
    if (_category == 'الكل') return true;
    final cat = (p.category ?? '').toLowerCase();
    return (_categoryKeys[_category] ?? const []).any(cat.contains);
  }

  Future<void> _adjustStock(Product product) async {
    final storeId = widget.controller.store!.id;
    final deltaController = TextEditingController();
    final reasonController = TextEditingController();
    bool busy = false;

    final newStock = await showModalBottomSheet<int>(
      context: context,
      isScrollControlled: true,
      backgroundColor: BrandColors.surfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            20,
            20,
            20 + MediaQuery.of(ctx).viewInsets.bottom,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Text(
                    'تعديل المخزون',
                    style: alex(
                      size: 17,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const Spacer(),
                  InkWell(
                    onTap: () => Navigator.of(ctx).pop(),
                    borderRadius: BorderRadius.circular(999),
                    child: Container(
                      width: 34,
                      height: 34,
                      alignment: Alignment.center,
                      decoration: const BoxDecoration(
                        color: BrandColors.surfaceLow,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.close,
                        size: 18,
                        color: BrandColors.onSurface,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                '${product.name} · الكمية الحالية: ${product.stock}',
                style: plex(size: 13, color: BrandColors.onSurfaceVariant),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: deltaController,
                keyboardType: TextInputType.number,
                textDirection: TextDirection.ltr,
                decoration: const InputDecoration(
                  labelText: 'التغيير (+ أو -)',
                  hintText: 'مثال: -1 أو +5',
                ),
                style: plex(size: 15, color: BrandColors.onSurface),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: reasonController,
                style: plex(size: 14, color: BrandColors.onSurface),
                decoration: const InputDecoration(
                  labelText: 'السبب (اختياري)',
                  hintText: 'تعديل يدوي',
                ),
              ),
              const SizedBox(height: 14),
              Wrap(
                spacing: 8,
                children: [
                  for (final v in ['-1', '+1', '-10', '+10'])
                    ActionChip(
                      label: Text(
                        v,
                        style: plex(size: 13, weight: FontWeight.w700),
                      ),
                      onPressed: () => setSheet(() => deltaController.text = v),
                    ),
                ],
              ),
              const SizedBox(height: 18),
              SizedBox(
                height: 52,
                child: FilledButton(
                  onPressed: busy
                      ? null
                      : () async {
                          final delta = int.tryParse(
                            deltaController.text.trim().replaceAll('+', ''),
                          );
                          if (delta == null || delta == 0) {
                            ScaffoldMessenger.of(ctx).showSnackBar(
                              const SnackBar(
                                content: Text('أدخل تغييراً صحيحاً غير صفري'),
                              ),
                            );
                            return;
                          }
                          setSheet(() => busy = true);
                          try {
                            final updated = await Api.adjustStock(
                              product.id,
                              delta,
                              reasonController.text.trim().isEmpty
                                  ? 'تعديل يدوي'
                                  : reasonController.text.trim(),
                            );
                            if (ctx.mounted) Navigator.of(ctx).pop(updated);
                          } catch (e) {
                            if (!ctx.mounted) return;
                            setSheet(() => busy = false);
                            ScaffoldMessenger.of(ctx).showSnackBar(
                              SnackBar(content: Text('تعذر التعديل: $e')),
                            );
                          }
                        },
                  child: busy
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                            strokeWidth: 2.5,
                            color: BrandColors.onPrimary,
                          ),
                        )
                      : Text(
                          'حفظ التعديل',
                          style: alex(size: 15, weight: FontWeight.w700),
                        ),
                ),
              ),
              const SizedBox(height: 6),
            ],
          ),
        ),
      ),
    );
    deltaController.dispose();
    reasonController.dispose();
    if (!mounted) return;
    if (newStock != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('تم التعديل — الكمية الجديدة: $newStock')),
      );
      _reload();
    }
    widget.controller.refreshStats();
    // storeId kept for symmetry with other sheets; RPC is product-scoped.
    assert(storeId.isNotEmpty);
  }

  Future<void> _showMovements(Product product) async {
    final storeId = widget.controller.store!.id;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: BrandColors.surfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.6,
        builder: (ctx, scrollController) => FutureBuilder<List<StockMovement>>(
          future: Api.fetchStockMovements(storeId, productId: product.id),
          builder: (context, snapshot) {
            if (snapshot.connectionState != ConnectionState.done) {
              return const Padding(
                padding: EdgeInsets.all(32),
                child: LoadingBlock(),
              );
            }
            final movements = snapshot.data ?? const <StockMovement>[];
            return ListView(
              controller: scrollController,
              padding: const EdgeInsets.all(20),
              children: [
                Text(
                  'سجل الحركات — ${product.name}',
                  style: alex(
                    size: 17,
                    weight: FontWeight.w700,
                    color: BrandColors.onSurface,
                  ),
                ),
                const SizedBox(height: 14),
                if (movements.isEmpty)
                  const EmptyState(
                    icon: Icons.inventory_2_outlined,
                    title: 'لا حركات بعد',
                    subtitle: 'ستظهر تعديلات المخزون والشحنات هنا',
                  )
                else
                  for (final m in movements) _movementRow(m, product.name),
              ],
            );
          },
        ),
      ),
    );
  }

  Future<void> _addProduct() async {
    final name = TextEditingController();
    final price = TextEditingController();
    final cost = TextEditingController();
    final stock = TextEditingController(text: '0');
    String category = 'إلكترونيات';
    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialog) => AlertDialog(
          backgroundColor: BrandColors.surfaceLowest,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
          ),
          title: Text(
            'إضافة منتج',
            style: alex(size: 18, weight: FontWeight.w700),
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: name,
                  style: plex(size: 14),
                  decoration: const InputDecoration(hintText: 'اسم المنتج'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: price,
                  keyboardType: TextInputType.number,
                  textDirection: TextDirection.ltr,
                  style: plex(size: 14),
                  decoration: const InputDecoration(hintText: 'السعر (دج)'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: cost,
                  keyboardType: TextInputType.number,
                  textDirection: TextDirection.ltr,
                  style: plex(size: 14),
                  decoration: const InputDecoration(hintText: 'التكلفة (دج)'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: stock,
                  keyboardType: TextInputType.number,
                  textDirection: TextDirection.ltr,
                  style: plex(size: 14),
                  decoration: const InputDecoration(
                    hintText: 'الكمية الابتدائية',
                  ),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: category,
                  style: plex(size: 14, color: BrandColors.onSurface),
                  dropdownColor: BrandColors.surfaceLowest,
                  decoration: const InputDecoration(hintText: 'التصنيف'),
                  items: const ['إلكترونيات', 'ملابس', 'تجميل']
                      .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                      .toList(),
                  onChanged: (v) => setDialog(() => category = v ?? category),
                ),
              ],
            ),
          ),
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
              child: const Text('حفظ'),
            ),
          ],
        ),
      ),
    );
    if (saved != true) return;
    try {
      await Api.createProduct(
        widget.controller.store!.id,
        name: name.text.trim(),
        price:
            double.tryParse(price.text.replaceAll(RegExp(r'[^\d.]'), '')) ?? 0,
        cost: double.tryParse(cost.text.replaceAll(RegExp(r'[^\d.]'), '')) ?? 0,
        stock: int.tryParse(stock.text.trim()) ?? 0,
        category: category,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تمت إضافة المنتج')));
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر إضافة المنتج')));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: BrandColors.surface,
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
              child: Row(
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
                    'المخزون',
                    style: alex(
                      size: 20,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const Spacer(),
                  FilledButton.icon(
                    onPressed: _addProduct,
                    icon: const Icon(Icons.add, size: 18),
                    label: const Text('إضافة منتج'),
                    style: FilledButton.styleFrom(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 10,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(999),
                      ),
                      textStyle: alex(size: 13, weight: FontWeight.w700),
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: FutureBuilder<_StockData>(
                future: _future,
                builder: (context, snapshot) {
                  if (snapshot.connectionState != ConnectionState.done) {
                    return const LoadingBlock();
                  }
                  if (snapshot.hasError) {
                    return ErrorState(
                      error: snapshot.error ?? '',
                      onRetry: _reload,
                    );
                  }
                  final data = snapshot.data;
                  if (data == null) return const SizedBox.shrink();

                  final products = data.products;
                  final value = products.fold<double>(
                    0,
                    (s, p) => s + p.price * p.stock,
                  );
                  final lowCount = products.where(_isLow).length;
                  final visible = products.where((p) {
                    final matchesSearch =
                        _searchText.isEmpty ||
                        p.name.toLowerCase().contains(
                          _searchText.toLowerCase(),
                        ) ||
                        (p.sku ?? '').toLowerCase().contains(
                          _searchText.toLowerCase(),
                        );
                    return matchesSearch && _matchesCategory(p);
                  }).toList();
                  final byId = {for (final p in products) p.id: p.name};

                  return RefreshIndicator(
                    color: BrandColors.primary,
                    onRefresh: () async => _reload(),
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: _statCard(
                                value: '${products.length}',
                                label: 'المنتجات',
                                background: BrandColors.surfaceLowest,
                                foreground: BrandColors.onSurface,
                                valueColor: BrandColors.onSurface,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _statCard(
                                value: formatDACompact(value),
                                label: 'قيمة المخزون',
                                background: BrandColors.primaryContainer,
                                foreground: BrandColors.onPrimaryContainer,
                                valueColor: BrandColors.primary,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _statCard(
                                value: '$lowCount',
                                label: 'منخفض / نافد',
                                background: const Color(0xFFFFEEEE),
                                foreground: BrandColors.onErrorContainer,
                                valueColor: BrandColors.error,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 14),
                        TextField(
                          controller: _search,
                          onChanged: (v) => setState(() => _searchText = v),
                          style: plex(size: 14),
                          decoration: InputDecoration(
                            hintText: 'ابحث باسم المنتج أو SKU...',
                            hintStyle: plex(
                              size: 13,
                              color: BrandColors.onSurfaceVariant,
                            ),
                            prefixIcon: const Icon(Icons.search, size: 20),
                            isDense: true,
                          ),
                        ),
                        const SizedBox(height: 12),
                        SingleChildScrollView(
                          scrollDirection: Axis.horizontal,
                          child: Row(
                            children: [
                              for (final c in _categories) ...[
                                _categoryPill(c, _category == c),
                                const SizedBox(width: 8),
                              ],
                            ],
                          ),
                        ),
                        const SizedBox(height: 14),
                        if (products.isEmpty)
                          EmptyState(
                            icon: Icons.inventory_2_outlined,
                            title: 'لا منتجات بعد',
                            subtitle: 'أضف منتجاتك لمتابعة المخزون والحركات',
                            actionLabel: 'إضافة منتج',
                            onAction: _addProduct,
                          )
                        else if (visible.isEmpty)
                          const EmptyState(
                            icon: Icons.search_off,
                            title: 'لا نتائج مطابقة',
                            subtitle: 'جرّب تغيير البحث أو التصنيف',
                          )
                        else
                          for (var i = 0; i < visible.length; i++) ...[
                            FadeSlideIn(
                              index: i,
                              child: _productCard(visible[i]),
                            ),
                            const SizedBox(height: 10),
                          ],
                        const SizedBox(height: 10),
                        SectionTitle(title: 'سجل حركات المخزون'),
                        const SizedBox(height: 8),
                        if (data.movements.isEmpty)
                          const CardShell(
                            child: EmptyState(
                              icon: Icons.receipt_long_outlined,
                              title: 'لا حركات بعد',
                              subtitle: 'ستظهر تعديلات المخزون هنا',
                            ),
                          )
                        else
                          Container(
                            decoration: BoxDecoration(
                              color: BrandColors.surfaceLowest,
                              borderRadius: BorderRadius.circular(16),
                              border: Border.all(
                                color: BrandColors.outlineVariant,
                              ),
                            ),
                            padding: const EdgeInsets.all(6),
                            child: Column(
                              children: [
                                for (final m in data.movements.take(5))
                                  _movementRow(
                                    m,
                                    byId[m.productId] ?? 'منتج',
                                    showOrder: true,
                                  ),
                              ],
                            ),
                          ),
                      ],
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _statCard({
    required String value,
    required String label,
    required Color background,
    required Color foreground,
    required Color valueColor,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: BrandColors.outlineVariant),
      ),
      child: Column(
        children: [
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: mono(size: 17, weight: FontWeight.w700, color: valueColor),
          ),
          const SizedBox(height: 3),
          Text(
            label,
            style: plex(size: 11, weight: FontWeight.w600, color: foreground),
          ),
        ],
      ),
    );
  }

  Widget _categoryPill(String label, bool selected) {
    return InkWell(
      onTap: () => setState(() => _category = label),
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
        decoration: BoxDecoration(
          color: selected ? BrandColors.primary : BrandColors.surfaceLow,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(
          label,
          style: plex(
            size: 12,
            weight: FontWeight.w700,
            color: selected
                ? BrandColors.onPrimary
                : BrandColors.onSurfaceVariant,
          ),
        ),
      ),
    );
  }

  Widget _productCard(Product p) {
    final threshold = _thresholdOf(p);
    final out = p.stock <= 0;
    final low = !out && p.stock <= threshold;
    final (pillLabel, pillBg, pillFg) = out
        ? (
            'نفد المخزون',
            BrandColors.errorContainer,
            BrandColors.onErrorContainer,
          )
        : low
        ? (
            'مخزون منخفض',
            BrandColors.warningContainer,
            BrandColors.onWarningContainer,
          )
        : (
            'متوفر',
            BrandColors.primaryContainer,
            BrandColors.onPrimaryContainer,
          );
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: BrandColors.surfaceLowest,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: BrandColors.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      p.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: alex(
                        size: 15,
                        weight: FontWeight.w700,
                        color: BrandColors.onSurface,
                      ),
                    ),
                    if ((p.sku ?? '').isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        'SKU: ${p.sku}',
                        style: mono(
                          size: 11,
                          color: BrandColors.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 4,
                ),
                decoration: BoxDecoration(
                  color: pillBg,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  pillLabel,
                  style: plex(size: 11, weight: FontWeight.w700, color: pillFg),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Text(
                formatDA(p.price),
                style: mono(
                  size: 15,
                  weight: FontWeight.w700,
                  color: BrandColors.onSurface,
                ),
              ),
              const Spacer(),
              Text(
                'الكمية: ',
                style: plex(size: 13, color: BrandColors.onSurfaceVariant),
              ),
              Text(
                '${p.stock}',
                style: alex(
                  size: 15,
                  weight: FontWeight.w800,
                  color: out
                      ? BrandColors.error
                      : low
                      ? BrandColors.warning
                      : BrandColors.onSurface,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: FilledButton(
                  onPressed: () => _adjustStock(p),
                  style: FilledButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 11),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                    textStyle: alex(size: 13, weight: FontWeight.w700),
                  ),
                  child: const Text('تعديل المخزون'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton(
                  onPressed: () => _showMovements(p),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 11),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                    textStyle: alex(size: 13, weight: FontWeight.w700),
                  ),
                  child: const Text('سجل الحركات'),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _movementRow(
    StockMovement m,
    String productName, {
    bool showOrder = false,
  }) {
    final positive = m.change >= 0;
    final reason = m.reason.trim().isEmpty
        ? (positive ? 'إرجاع للرف' : 'تعديل يدوي')
        : m.reason.trim();
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '$productName · $reason',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: alex(
                    size: 13,
                    weight: FontWeight.w700,
                    color: BrandColors.onSurface,
                  ),
                ),
                Text(
                  timeAgoAr(m.createdAt),
                  style: plex(size: 11, color: BrandColors.onSurfaceVariant),
                ),
              ],
            ),
          ),
          Text(
            '${positive ? '+' : ''}${m.change}',
            style: mono(
              size: 15,
              weight: FontWeight.w800,
              color: positive ? BrandColors.primary : BrandColors.error,
            ),
          ),
        ],
      ),
    );
  }
}

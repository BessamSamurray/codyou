import 'package:material_ui/material_ui.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';

/// Product create/edit (web `/products` parity): photo placeholder, name,
/// SKU, category, price/cost with live margin, stock + low-stock threshold.
class ProductEditScreen extends StatefulWidget {
  final String storeId;
  final Product? product;
  const ProductEditScreen({super.key, required this.storeId, this.product});

  @override
  State<ProductEditScreen> createState() => _ProductEditScreenState();
}

class _ProductEditScreenState extends State<ProductEditScreen> {
  final _name = TextEditingController();
  final _sku = TextEditingController();
  final _price = TextEditingController();
  final _cost = TextEditingController();
  final _stock = TextEditingController(text: '0');
  final _threshold = TextEditingController(text: '5');
  String _category = 'إلكترونيات';
  bool _active = true;
  bool _saving = false;
  String? _error;

  static const _categories = ['إلكترونيات', 'ملابس', 'تجميل', 'أخرى'];

  bool get _isEdit => widget.product != null;

  @override
  void initState() {
    super.initState();
    final p = widget.product;
    if (p != null) {
      _name.text = p.name;
      _sku.text = p.sku ?? '';
      _price.text = p.price.toStringAsFixed(0);
      _cost.text = p.cost.toStringAsFixed(0);
      _stock.text = '${p.stock}';
      _threshold.text = '${p.lowStockThreshold > 0 ? p.lowStockThreshold : 5}';
      if (_categories.contains(p.category)) _category = p.category!;
      _active = true;
    }
    _price.addListener(() => setState(() {}));
    _cost.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _name.dispose();
    _sku.dispose();
    _price.dispose();
    _cost.dispose();
    _stock.dispose();
    _threshold.dispose();
    super.dispose();
  }

  double get _priceValue =>
      double.tryParse(_price.text.replaceAll(RegExp(r'[^\d.]'), '')) ?? 0;
  double get _costValue =>
      double.tryParse(_cost.text.replaceAll(RegExp(r'[^\d.]'), '')) ?? 0;
  double get _margin =>
      _priceValue > 0 ? ((_priceValue - _costValue) / _priceValue) * 100 : 0;

  Future<void> _save() async {
    final name = _name.text.trim();
    if (name.isEmpty || _priceValue <= 0) {
      setState(() => _error = 'أدخل اسم المنتج والسعر');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final stock = int.tryParse(_stock.text.trim()) ?? 0;
      final threshold = int.tryParse(_threshold.text.trim()) ?? 5;
      if (_isEdit) {
        await Api.updateProduct(widget.storeId, widget.product!.id, {
          'name': name,
          'sku': _sku.text.trim().isEmpty ? null : _sku.text.trim(),
          'category': _category,
          'price': _priceValue,
          'cost': _costValue,
          'stock': stock,
          'low_stock_threshold': threshold,
          'active': _active,
        });
      } else {
        await Api.createProduct(
          widget.storeId,
          name: name,
          price: _priceValue,
          cost: _costValue,
          stock: stock,
          category: _category,
          sku: _sku.text.trim().isEmpty ? null : _sku.text.trim(),
          lowStockThreshold: threshold,
        );
      }
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = 'تعذر حفظ المنتج، حاول مجدداً';
      });
    }
  }

  Future<void> _delete() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: BrandColors.surfaceLowest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'حذف المنتج',
          style: alex(size: 17, weight: FontWeight.w700),
        ),
        content: Text(
          'حذف «${widget.product!.name}» نهائياً من المتجر؟',
          style: plex(size: 14),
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
            style: FilledButton.styleFrom(backgroundColor: BrandColors.error),
            child: const Text('حذف'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await Api.deleteProduct(widget.storeId, widget.product!.id);
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر حذف المنتج')));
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
                    _isEdit ? 'تعديل المنتج' : 'إضافة منتج',
                    style: alex(
                      size: 19,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    InkWell(
                      onTap: () => ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text(
                            'رفع الصور متاح من لوحة الويب — أضف الصورة من هناك',
                          ),
                        ),
                      ),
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
                              width: 52,
                              height: 52,
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                color: const Color(0xFFDEF3E4),
                                borderRadius: BorderRadius.circular(14),
                              ),
                              child: const Icon(
                                Icons.add_photo_alternate_outlined,
                                size: 24,
                                color: BrandColors.primary,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'صورة المنتج',
                                    style: alex(
                                      size: 15,
                                      weight: FontWeight.w700,
                                      color: BrandColors.onSurface,
                                    ),
                                  ),
                                  Text(
                                    'PNG أو JPG — من لوحة الويب',
                                    style: plex(
                                      size: 12,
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
                    const SizedBox(height: 16),
                    _field(
                      'اسم المنتج',
                      TextField(
                        controller: _name,
                        style: plex(size: 15),
                        decoration: const InputDecoration(
                          hintText: 'مثال: ساعة ذكية Pulse Pro',
                        ),
                      ),
                    ),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: _field(
                            'SKU (اختياري)',
                            TextField(
                              controller: _sku,
                              textDirection: TextDirection.ltr,
                              style: plex(size: 14),
                              decoration: const InputDecoration(
                                hintText: 'SW-PULSE-01',
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: _field(
                            'التصنيف',
                            DropdownButtonFormField<String>(
                              initialValue: _category,
                              style: plex(
                                size: 14,
                                color: BrandColors.onSurface,
                              ),
                              dropdownColor: BrandColors.surfaceLowest,
                              icon: const Icon(
                                Icons.keyboard_arrow_down,
                                size: 20,
                              ),
                              items: _categories
                                  .map(
                                    (c) => DropdownMenuItem(
                                      value: c,
                                      child: Text(c),
                                    ),
                                  )
                                  .toList(),
                              onChanged: (v) =>
                                  setState(() => _category = v ?? _category),
                            ),
                          ),
                        ),
                      ],
                    ),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: _field(
                            'سعر البيع (دج)',
                            TextField(
                              controller: _price,
                              keyboardType: TextInputType.number,
                              textDirection: TextDirection.ltr,
                              textAlign: TextAlign.end,
                              style: plex(size: 15),
                              decoration: const InputDecoration(hintText: '0'),
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: _field(
                            'التكلفة (دج)',
                            TextField(
                              controller: _cost,
                              keyboardType: TextInputType.number,
                              textDirection: TextDirection.ltr,
                              textAlign: TextAlign.end,
                              style: plex(size: 15),
                              decoration: const InputDecoration(hintText: '0'),
                            ),
                          ),
                        ),
                      ],
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 12,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFFDEF3E4),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.calculate_outlined,
                            size: 19,
                            color: BrandColors.primary,
                          ),
                          const SizedBox(width: 10),
                          Text(
                            'هامش الربح المتوقع',
                            style: plex(
                              size: 13,
                              weight: FontWeight.w600,
                              color: BrandColors.onPrimaryContainer,
                            ),
                          ),
                          const Spacer(),
                          Text(
                            '${formatDA(_priceValue - _costValue)} · ${_margin.toStringAsFixed(0)}%',
                            style: mono(
                              size: 13,
                              weight: FontWeight.w700,
                              color: BrandColors.primary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: _field(
                            'المخزون الحالي',
                            TextField(
                              controller: _stock,
                              keyboardType: TextInputType.number,
                              textDirection: TextDirection.ltr,
                              textAlign: TextAlign.end,
                              style: plex(size: 15),
                              decoration: const InputDecoration(hintText: '0'),
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: _field(
                            'حد التنبيه المنخفض',
                            TextField(
                              controller: _threshold,
                              keyboardType: TextInputType.number,
                              textDirection: TextDirection.ltr,
                              textAlign: TextAlign.end,
                              style: plex(size: 15),
                              decoration: const InputDecoration(hintText: '5'),
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (_isEdit)
                      SwitchListTile(
                        value: _active,
                        activeThumbColor: BrandColors.primary,
                        contentPadding: EdgeInsets.zero,
                        title: Text(
                          'المنتج مفعّل',
                          style: plex(size: 14, weight: FontWeight.w600),
                        ),
                        subtitle: Text(
                          'المنتجات المعطّلة لا تظهر في المتجر',
                          style: plex(
                            size: 12,
                            color: BrandColors.onSurfaceVariant,
                          ),
                        ),
                        onChanged: (v) => setState(() => _active = v),
                      ),
                    if (_error != null) ...[
                      const SizedBox(height: 8),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: BrandColors.errorContainer,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                          _error!,
                          style: plex(
                            size: 13,
                            color: BrandColors.onErrorContainer,
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
              child: Column(
                children: [
                  SizedBox(
                    width: double.infinity,
                    height: 54,
                    child: FilledButton(
                      onPressed: _saving ? null : _save,
                      child: _saving
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                strokeWidth: 2.5,
                                color: BrandColors.onPrimary,
                              ),
                            )
                          : Text(
                              _isEdit ? 'حفظ التعديلات' : 'إضافة المنتج',
                              style: alex(size: 16, weight: FontWeight.w700),
                            ),
                    ),
                  ),
                  if (_isEdit) ...[
                    const SizedBox(height: 10),
                    TextButton.icon(
                      onPressed: _delete,
                      icon: const Icon(Icons.delete_outline, size: 18),
                      label: const Text('حذف المنتج'),
                      style: TextButton.styleFrom(
                        foregroundColor: BrandColors.error,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _field(String label, Widget child) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: plex(
              size: 13,
              weight: FontWeight.w600,
              color: BrandColors.onSurfaceVariant,
            ),
          ),
          const SizedBox(height: 6),
          child,
        ],
      ),
    );
  }
}

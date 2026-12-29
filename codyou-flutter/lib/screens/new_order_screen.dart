import 'package:material_ui/material_ui.dart';

import '../core/carriers.dart';
import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';

/// "إنشاء طلب جديد" — manual order form per the RTL-4 design: customer,
/// wilaya/commune, product, amount + delivery fee, carrier grid, delivery
/// type (home / stop desk) and notes.
class NewOrderScreen extends StatefulWidget {
  final String storeId;
  const NewOrderScreen({super.key, required this.storeId});

  @override
  State<NewOrderScreen> createState() => _NewOrderScreenState();
}

const _sampleProducts = <Product>[
  Product(id: '', name: 'ساعة ذكية Pulse Pro', price: 4500),
  Product(id: '', name: 'طقم عناية طبيعي', price: 3200),
  Product(id: '', name: 'حذاء رياضي كاجوال', price: 5800),
  Product(id: '', name: 'سماعة بلوتوث Pro', price: 2900),
  Product(id: '', name: 'حقيبة جلدية كلاسيك', price: 4100),
];

class _NewOrderScreenState extends State<NewOrderScreen> {
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _commune = TextEditingController();
  final _amount = TextEditingController();
  final _fee = TextEditingController(text: '400');
  final _notes = TextEditingController();

  String _wilaya = '16';
  String _carrier = 'Yalidine';
  String _deliveryType = 'home'; // home | pickup
  String _office = 'باب الزوار';
  Product? _product;
  List<Product> _products = _sampleProducts;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _product = _sampleProducts.first;
    _amount.text = '4500';
    _loadProducts();
  }

  Future<void> _loadProducts() async {
    try {
      final products = await Api.fetchProducts(widget.storeId);
      if (!mounted || products.isEmpty) return;
      setState(() {
        _products = products;
        _product = products.first;
        _amount.text = products.first.price.toStringAsFixed(0);
      });
    } catch (_) {
      // Keep the sample catalog fallback.
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    _commune.dispose();
    _amount.dispose();
    _fee.dispose();
    _notes.dispose();
    super.dispose();
  }

  double get _amountValue =>
      double.tryParse(_amount.text.replaceAll(RegExp(r'[^\d.]'), '')) ?? 0;
  double get _feeValue =>
      double.tryParse(_fee.text.replaceAll(RegExp(r'[^\d.]'), '')) ?? 0;

  Future<void> _save() async {
    final name = _name.text.trim();
    final phone = _phone.text.trim();
    if (name.isEmpty || phoneDigits(phone).isEmpty) {
      setState(() => _error = 'أدخل اسم العميل ورقم الهاتف');
      return;
    }
    if (_amountValue <= 0) {
      setState(() => _error = 'أدخل مبلغ المنتج');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await Api.createOrder(
        widget.storeId,
        name: name,
        phone: phone,
        wilaya: _wilaya,
        commune: _deliveryType == 'pickup'
            ? 'مكتب $_carrier — $_office'
            : _commune.text.trim(),
        total: _amountValue,
        deliveryPrice: _feeValue,
        deliveryType: _deliveryType,
        carrier: _carrier,
        productName: _product?.name,
        productPrice: _product?.price,
        productId: (_product?.id.isNotEmpty ?? false) ? _product!.id : null,
        notes: _notes.text.trim(),
      );
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = 'تعذر حفظ الطلب، حاول مجدداً';
      });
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
                  const SizedBox(width: 40),
                  Expanded(
                    child: Text(
                      'إنشاء طلب جديد',
                      textAlign: TextAlign.center,
                      style: alex(
                        size: 18,
                        weight: FontWeight.w700,
                        color: BrandColors.onSurface,
                      ),
                    ),
                  ),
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
                        Icons.close,
                        size: 20,
                        color: BrandColors.onSurface,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _field(
                      'اسم العميل',
                      TextField(
                        controller: _name,
                        style: plex(size: 15, color: BrandColors.onSurface),
                        decoration: const InputDecoration(
                          hintText: 'اسم العميل',
                        ),
                      ),
                    ),
                    _field(
                      'رقم الهاتف',
                      TextField(
                        controller: _phone,
                        keyboardType: TextInputType.phone,
                        textDirection: TextDirection.ltr,
                        textAlign: TextAlign.end,
                        style: plex(size: 15, color: BrandColors.onSurface),
                        decoration: const InputDecoration(
                          hintText: '05xxxxxxxx',
                        ),
                      ),
                    ),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: _field(
                            'الولاية',
                            DropdownButtonFormField<String>(
                              initialValue: _wilaya,
                              style: plex(
                                size: 14,
                                color: BrandColors.onSurface,
                              ),
                              dropdownColor: BrandColors.surfaceLowest,
                              icon: const Icon(
                                Icons.keyboard_arrow_down,
                                size: 20,
                              ),
                              items: kWilayas.entries
                                  .map(
                                    (e) => DropdownMenuItem(
                                      value: e.key,
                                      child: Text(wilayaLabel(e.key)),
                                    ),
                                  )
                                  .toList(),
                              onChanged: (v) =>
                                  setState(() => _wilaya = v ?? '16'),
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: _field(
                            'البلدية',
                            TextField(
                              controller: _commune,
                              style: plex(
                                size: 14,
                                color: BrandColors.onSurface,
                              ),
                              decoration: const InputDecoration(
                                hintText: 'البلدية',
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                    _field(
                      'المنتج',
                      DropdownButtonFormField<Product>(
                        initialValue: _product,
                        isExpanded: true,
                        style: plex(size: 14, color: BrandColors.onSurface),
                        dropdownColor: BrandColors.surfaceLowest,
                        icon: const Icon(Icons.keyboard_arrow_down, size: 20),
                        items: _products
                            .map(
                              (p) => DropdownMenuItem(
                                value: p,
                                child: Text(
                                  '${p.name} (${formatDA(p.price)})',
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            )
                            .toList(),
                        onChanged: (p) {
                          if (p == null) return;
                          setState(() {
                            _product = p;
                            _amount.text = p.price.toStringAsFixed(0);
                          });
                        },
                      ),
                    ),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: _field(
                            'المبلغ (د.ج)',
                            TextField(
                              controller: _amount,
                              keyboardType: TextInputType.number,
                              textDirection: TextDirection.ltr,
                              textAlign: TextAlign.end,
                              style: plex(
                                size: 15,
                                color: BrandColors.onSurface,
                              ),
                              onChanged: (_) => setState(() {}),
                              decoration: const InputDecoration(hintText: '0'),
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: _field(
                            'رسوم التوصيل (د.ج)',
                            TextField(
                              controller: _fee,
                              keyboardType: TextInputType.number,
                              textDirection: TextDirection.ltr,
                              textAlign: TextAlign.end,
                              style: plex(
                                size: 15,
                                color: BrandColors.onSurface,
                              ),
                              onChanged: (_) => setState(() {}),
                              decoration: const InputDecoration(hintText: '0'),
                            ),
                          ),
                        ),
                      ],
                    ),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'شركة التوصيل',
                          style: alex(
                            size: 14,
                            weight: FontWeight.w700,
                            color: BrandColors.onSurface,
                          ),
                        ),
                        Text(
                          '${kCarriers.length} شركة متصلة',
                          style: plex(
                            size: 12,
                            weight: FontWeight.w700,
                            color: BrandColors.primary,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    GridView.builder(
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      gridDelegate:
                          const SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: 3,
                            mainAxisSpacing: 8,
                            crossAxisSpacing: 8,
                            childAspectRatio: 2.6,
                          ),
                      itemCount: kCarriers.length,
                      itemBuilder: (context, i) {
                        final c = kCarriers[i];
                        final selected = _carrier == c.name;
                        return Material(
                          color: Colors.transparent,
                          child: InkWell(
                            onTap: () => setState(() => _carrier = c.name),
                            borderRadius: BorderRadius.circular(10),
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 200),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8,
                              ),
                              decoration: BoxDecoration(
                                color: selected
                                    ? const Color(0xFFDEF3E4)
                                    : BrandColors.surfaceLowest,
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(
                                  color: selected
                                      ? BrandColors.primary
                                      : BrandColors.outlineVariant,
                                  width: selected ? 1.5 : 1,
                                ),
                              ),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  CarrierLogo(carrierName: c.name, size: 22),
                                  const SizedBox(width: 6),
                                  Flexible(
                                    child: Text(
                                      c.name,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: alex(
                                        size: 12,
                                        weight: FontWeight.w700,
                                        color: BrandColors.onSurface,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                    const SizedBox(height: 16),
                    Text(
                      'نوع التوصيل',
                      style: alex(
                        size: 14,
                        weight: FontWeight.w700,
                        color: BrandColors.onSurface,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: _typeOption(
                            label: 'للمنزل',
                            icon: Icons.home_outlined,
                            selected: _deliveryType == 'home',
                            onTap: () => setState(() => _deliveryType = 'home'),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: _typeOption(
                            label: 'للمكتب (Stop Desk)',
                            icon: Icons.storefront_outlined,
                            selected: _deliveryType == 'pickup',
                            onTap: () =>
                                setState(() => _deliveryType = 'pickup'),
                          ),
                        ),
                      ],
                    ),
                    if (_deliveryType == 'pickup') ...[
                      const SizedBox(height: 12),
                      _field(
                        'مكتب الاستلام',
                        DropdownButtonFormField<String>(
                          initialValue: _office,
                          style: plex(size: 14, color: BrandColors.onSurface),
                          dropdownColor: BrandColors.surfaceLowest,
                          icon: const Icon(Icons.keyboard_arrow_down, size: 20),
                          items: const ['باب الزوار', 'حيدرة', 'القبة']
                              .map(
                                (o) => DropdownMenuItem(
                                  value: o,
                                  child: Text('مكتب $_carrier — $o'),
                                ),
                              )
                              .toList(),
                          onChanged: (v) =>
                              setState(() => _office = v ?? 'باب الزوار'),
                        ),
                      ),
                    ],
                    const SizedBox(height: 16),
                    _field(
                      'ملاحظات',
                      TextField(
                        controller: _notes,
                        maxLines: 3,
                        style: plex(size: 14, color: BrandColors.onSurface),
                        decoration: const InputDecoration(
                          hintText: 'أضف ملاحظة للموزع...',
                        ),
                      ),
                    ),
                    if (_error != null) ...[
                      const SizedBox(height: 6),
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
              child: SizedBox(
                width: double.infinity,
                height: 54,
                child: FilledButton.icon(
                  onPressed: _saving ? null : _save,
                  icon: _saving
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                            strokeWidth: 2.5,
                            color: BrandColors.onPrimary,
                          ),
                        )
                      : const Icon(Icons.check_circle, size: 20),
                  label: Text(
                    'حفظ الطلب (${formatDA(_amountValue + _feeValue)})',
                    style: alex(size: 16, weight: FontWeight.w700),
                  ),
                  style: FilledButton.styleFrom(
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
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

  Widget _typeOption({
    required String label,
    required IconData icon,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          padding: const EdgeInsets.symmetric(vertical: 12),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: selected
                ? const Color(0xFFDEF3E4)
                : BrandColors.surfaceLowest,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: selected
                  ? BrandColors.primary
                  : BrandColors.outlineVariant,
              width: selected ? 1.5 : 1,
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                icon,
                size: 18,
                color: selected
                    ? BrandColors.primary
                    : BrandColors.onSurfaceVariant,
              ),
              const SizedBox(width: 8),
              Text(
                label,
                style: alex(
                  size: 14,
                  weight: FontWeight.w700,
                  color: selected ? BrandColors.primary : BrandColors.onSurface,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

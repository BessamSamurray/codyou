import 'package:material_ui/material_ui.dart';

import '../core/carriers.dart';
import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';

/// "تعديل الطلب" — full order edit form mirroring the new-order design
/// (customer, address, product + quantity, amounts, carrier, notes).
class OrderEditScreen extends StatefulWidget {
  final Order order;
  final String storeId;
  const OrderEditScreen({
    super.key,
    required this.order,
    required this.storeId,
  });

  @override
  State<OrderEditScreen> createState() => _OrderEditScreenState();
}

class _OrderEditScreenState extends State<OrderEditScreen> {
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _commune = TextEditingController();
  final _address = TextEditingController();
  final _product = TextEditingController();
  final _unitPrice = TextEditingController();
  final _fee = TextEditingController();
  final _notes = TextEditingController();

  String _wilaya = '16';
  String? _carrier;
  String _deliveryType = 'home';
  int _quantity = 1;
  String? _productId;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final o = widget.order;
    _name.text = o.customerName ?? '';
    _phone.text = o.phone ?? '';
    _commune.text = o.commune ?? '';
    _address.text = o.address ?? '';
    _notes.text = o.notes ?? '';
    _fee.text = o.deliveryPrice.toStringAsFixed(0);
    final digits = RegExp(r'\d+').firstMatch((o.wilaya ?? '').trim())?.group(0);
    if (digits != null && kWilayas.containsKey(digits.padLeft(2, '0'))) {
      _wilaya = digits.padLeft(2, '0');
    }
    _carrier = carrierByName(o.carrier)?.name;
    _deliveryType = o.deliveryType == 'pickup' ? 'pickup' : 'home';
    if (o.items.isNotEmpty) {
      final first = o.items.first;
      _product.text = first.name;
      _unitPrice.text = first.price.toStringAsFixed(0);
      _quantity = first.quantity;
      _productId = first.productId;
    } else {
      _product.text = o.productLine;
      _unitPrice.text = o.total.toStringAsFixed(0);
    }
    _unitPrice.addListener(() => setState(() {}));
    _fee.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    _commune.dispose();
    _address.dispose();
    _product.dispose();
    _unitPrice.dispose();
    _fee.dispose();
    _notes.dispose();
    super.dispose();
  }

  double get _unit =>
      double.tryParse(_unitPrice.text.replaceAll(RegExp(r'[^\d.]'), '')) ?? 0;
  double get _feeValue =>
      double.tryParse(_fee.text.replaceAll(RegExp(r'[^\d.]'), '')) ?? 0;
  double get _subtotal => _unit * _quantity;

  Future<void> _save() async {
    if (_name.text.trim().isEmpty || phoneDigits(_phone.text).isEmpty) {
      setState(() => _error = 'أدخل اسم العميل ورقم الهاتف');
      return;
    }
    if (_product.text.trim().isEmpty || _unit <= 0) {
      setState(() => _error = 'أدخل المنتج وسعره');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await Api.updateOrderFull(
        widget.storeId,
        widget.order.id,
        fields: {
          'customer_name': _name.text.trim(),
          'phone': _phone.text.trim(),
          'wilaya': _wilaya,
          'commune': _commune.text.trim().isEmpty ? null : _commune.text.trim(),
          'address': _address.text.trim().isEmpty ? null : _address.text.trim(),
          'total': _subtotal,
          'delivery_price': _feeValue,
          'delivery_type': _deliveryType,
          'carrier': _carrier,
          'notes': _notes.text.trim().isEmpty ? null : _notes.text.trim(),
        },
        items: [
          OrderItem(
            name: _product.text.trim(),
            quantity: _quantity,
            price: _unit,
            productId: _productId,
          ),
        ],
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تم حفظ تعديلات الطلب')));
      Navigator.of(context).pop(true);
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = 'تعذر حفظ التعديلات';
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
                    'تعديل الطلب ${orderNumber(widget.order.number)}',
                    style: alex(
                      size: 18,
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
                    _field(
                      'اسم العميل',
                      TextField(
                        controller: _name,
                        style: plex(size: 15),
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
                        style: plex(size: 15),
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
                              style: plex(size: 14),
                              decoration: const InputDecoration(
                                hintText: 'البلدية',
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                    _field(
                      'العنوان',
                      TextField(
                        controller: _address,
                        style: plex(size: 14),
                        decoration: const InputDecoration(
                          hintText: 'العنوان الكامل',
                        ),
                      ),
                    ),
                    _field(
                      'المنتج',
                      TextField(
                        controller: _product,
                        style: plex(size: 15),
                        decoration: const InputDecoration(
                          hintText: 'اسم المنتج',
                        ),
                      ),
                    ),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: _field(
                            'الكمية',
                            Container(
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                  color: BrandColors.outlineVariant,
                                ),
                              ),
                              child: Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  IconButton(
                                    onPressed: () => setState(() {
                                      if (_quantity > 1) _quantity--;
                                    }),
                                    icon: const Icon(Icons.remove, size: 18),
                                  ),
                                  Text(
                                    '$_quantity',
                                    style: alex(
                                      size: 16,
                                      weight: FontWeight.w800,
                                      color: BrandColors.onSurface,
                                    ),
                                  ),
                                  IconButton(
                                    onPressed: () =>
                                        setState(() => _quantity++),
                                    icon: const Icon(Icons.add, size: 18),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: _field(
                            'سعر الوحدة (دج)',
                            TextField(
                              controller: _unitPrice,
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
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: _field(
                            'رسوم التوصيل (دج)',
                            TextField(
                              controller: _fee,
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
                            'شركة التوصيل',
                            DropdownButtonFormField<String?>(
                              initialValue: _carrier,
                              hint: const Text('بدون شركة'),
                              style: plex(
                                size: 14,
                                color: BrandColors.onSurface,
                              ),
                              dropdownColor: BrandColors.surfaceLowest,
                              icon: const Icon(
                                Icons.keyboard_arrow_down,
                                size: 20,
                              ),
                              items: [
                                const DropdownMenuItem<String?>(
                                  value: null,
                                  child: Text('بدون شركة'),
                                ),
                                for (final c in kCarriers)
                                  DropdownMenuItem(
                                    value: c.name,
                                    child: Text(c.name),
                                  ),
                              ],
                              onChanged: (v) => setState(() => _carrier = v),
                            ),
                          ),
                        ),
                      ],
                    ),
                    _field(
                      'نوع التوصيل',
                      Row(
                        children: [
                          Expanded(
                            child: _typeOption(
                              label: 'للمنزل',
                              selected: _deliveryType == 'home',
                              onTap: () =>
                                  setState(() => _deliveryType = 'home'),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: _typeOption(
                              label: 'للمكتب',
                              selected: _deliveryType == 'pickup',
                              onTap: () =>
                                  setState(() => _deliveryType = 'pickup'),
                            ),
                          ),
                        ],
                      ),
                    ),
                    _field(
                      'ملاحظات',
                      TextField(
                        controller: _notes,
                        maxLines: 3,
                        style: plex(size: 14),
                        decoration: const InputDecoration(
                          hintText: 'ملاحظات إضافية',
                        ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: const Color(0xFFDEF3E4),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        children: [
                          Text(
                            'المبلغ عند الاستلام',
                            style: plex(
                              size: 13,
                              weight: FontWeight.w600,
                              color: BrandColors.onPrimaryContainer,
                            ),
                          ),
                          const Spacer(),
                          Text(
                            formatDA(_subtotal + _feeValue),
                            style: mono(
                              size: 16,
                              weight: FontWeight.w800,
                              color: BrandColors.primary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (_error != null) ...[
                      const SizedBox(height: 12),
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
                          'حفظ التعديلات',
                          style: alex(size: 16, weight: FontWeight.w700),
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
    required bool selected,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(vertical: 13),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: selected ? const Color(0xFFDEF3E4) : BrandColors.surfaceLowest,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: selected ? BrandColors.primary : BrandColors.outlineVariant,
            width: selected ? 1.5 : 1,
          ),
        ),
        child: Text(
          label,
          style: alex(
            size: 14,
            weight: FontWeight.w700,
            color: selected ? BrandColors.primary : BrandColors.onSurface,
          ),
        ),
      ),
    );
  }
}

import 'package:material_ui/material_ui.dart';

import '../core/formatters.dart';
import '../core/theme.dart';

/// "حاسبة الأرباح" (web `/profit-calculator` parity): per-order economics —
/// selling price, product cost, delivery charged vs actual carrier cost,
/// ad spend per order → net profit and margin, with live animated results.
class ProfitCalculatorScreen extends StatefulWidget {
  const ProfitCalculatorScreen({super.key});

  @override
  State<ProfitCalculatorScreen> createState() => _ProfitCalculatorScreenState();
}

class _ProfitCalculatorScreenState extends State<ProfitCalculatorScreen> {
  final _price = TextEditingController(text: '4500');
  final _cost = TextEditingController(text: '1800');
  final _deliveryCharged = TextEditingController(text: '400');
  final _deliveryCost = TextEditingController(text: '600');
  final _adSpend = TextEditingController(text: '150');

  @override
  void initState() {
    super.initState();
    for (final c in [
      _price,
      _cost,
      _deliveryCharged,
      _deliveryCost,
      _adSpend,
    ]) {
      c.addListener(() => setState(() {}));
    }
  }

  @override
  void dispose() {
    _price.dispose();
    _cost.dispose();
    _deliveryCharged.dispose();
    _deliveryCost.dispose();
    _adSpend.dispose();
    super.dispose();
  }

  double _v(TextEditingController c) =>
      double.tryParse(c.text.replaceAll(RegExp(r'[^\d.]'), '')) ?? 0;

  void _preset(
    double price,
    double cost,
    double charged,
    double actual,
    double ad,
  ) {
    setState(() {
      _price.text = price.toStringAsFixed(0);
      _cost.text = cost.toStringAsFixed(0);
      _deliveryCharged.text = charged.toStringAsFixed(0);
      _deliveryCost.text = actual.toStringAsFixed(0);
      _adSpend.text = ad.toStringAsFixed(0);
    });
  }

  @override
  Widget build(BuildContext context) {
    final price = _v(_price);
    final cost = _v(_cost);
    final charged = _v(_deliveryCharged);
    final deliveryCost = _v(_deliveryCost);
    final ad = _v(_adSpend);
    final cod = price + charged;
    final gross = price - cost;
    final net = cod - cost - deliveryCost - ad;
    final margin = cod > 0 ? (net / cod) * 100 : 0.0;
    final breakevenAd = cod - cost - deliveryCost;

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
                    'حاسبة الأرباح',
                    style: alex(
                      size: 20,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
                children: [
                  Text(
                    'احسب ربحك الحقيقي لكل طلب قبل أن تطلق إعلاناتك: سعر البيع، التكلفة، التوصيل والإعلان لكل طلب.',
                    style: plex(size: 13, color: BrandColors.onSurfaceVariant),
                  ),
                  const SizedBox(height: 14),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      _presetChip(
                        'ساعة ذكية',
                        () => _preset(4500, 1800, 400, 600, 150),
                      ),
                      _presetChip(
                        'طقم عناية',
                        () => _preset(3200, 1100, 400, 550, 120),
                      ),
                      _presetChip(
                        'حذاء رياضي',
                        () => _preset(5800, 2600, 600, 800, 250),
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  _numField('سعر البيع (دج)', _price),
                  _numField('تكلفة المنتج (دج)', _cost),
                  _numField(
                    'رسوم التوصيل المحمّلة للزبون (دج)',
                    _deliveryCharged,
                  ),
                  _numField('تكلفة التوصيل الفعلية للشركة (دج)', _deliveryCost),
                  _numField('الإعلان لكل طلب (دج)', _adSpend),
                  const SizedBox(height: 18),
                  Container(
                    padding: const EdgeInsets.all(18),
                    decoration: BoxDecoration(
                      color: BrandColors.primary,
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          'النتيجة لكل طلب',
                          style: plex(size: 12, color: const Color(0xE6FFFFFF)),
                        ),
                        const SizedBox(height: 6),
                        TweenAnimationBuilder<double>(
                          tween: Tween(begin: 0, end: net),
                          duration: const Duration(milliseconds: 450),
                          curve: Curves.easeOutCubic,
                          builder: (context, value, _) => Text(
                            formatDA(value),
                            style: mono(
                              size: 32,
                              weight: FontWeight.w800,
                              color: BrandColors.onPrimary,
                            ),
                          ),
                        ),
                        Text(
                          'صافي الربح لكل طلب',
                          style: plex(size: 12, color: const Color(0xE6FFFFFF)),
                        ),
                        const SizedBox(height: 14),
                        _resultRow('المبلغ عند الاستلام (COD)', formatDA(cod)),
                        _resultRow(
                          'الربح قبل الإعلان',
                          formatDA(gross + charged - deliveryCost),
                        ),
                        _resultRow(
                          'هامش الربح',
                          '${margin.toStringAsFixed(1)}%',
                        ),
                        _resultRow(
                          'أقصى إعلان لكل طلب دون خسارة',
                          breakevenAd > 0 ? formatDA(breakevenAd) : '—',
                        ),
                        const SizedBox(height: 10),
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: const Color(0x26FFFFFF),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text(
                            net < 0
                                ? 'تنبيه: هذا الطلب يخسر المال — اخفض تكلفة الإعلان أو ارفع السعر.'
                                : margin < 15
                                ? 'هامش ضعيف: أي مرتجعات إضافية قد تحوّل هذا الطلب إلى خسارة.'
                                : 'هامش صحي — يمكنك الاستثمار في الإعلان بثقة أكبر.',
                            style: plex(
                              size: 13,
                              weight: FontWeight.w600,
                              color: BrandColors.onPrimary,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _presetChip(String label, VoidCallback onTap) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(
          color: BrandColors.surfaceLow,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(color: BrandColors.outlineVariant),
        ),
        child: Text(
          label,
          style: plex(
            size: 12,
            weight: FontWeight.w700,
            color: BrandColors.onSurface,
          ),
        ),
      ),
    );
  }

  Widget _numField(String label, TextEditingController controller) {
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
          TextField(
            controller: controller,
            keyboardType: TextInputType.number,
            textDirection: TextDirection.ltr,
            textAlign: TextAlign.end,
            style: plex(size: 16),
            decoration: const InputDecoration(hintText: '0'),
          ),
        ],
      ),
    );
  }

  Widget _resultRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Text(label, style: plex(size: 13, color: const Color(0xE6FFFFFF))),
          const Spacer(),
          Text(
            value,
            style: mono(
              size: 14,
              weight: FontWeight.w700,
              color: BrandColors.onPrimary,
            ),
          ),
        ],
      ),
    );
  }
}

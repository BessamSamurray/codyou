import 'package:material_ui/material_ui.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';

/// "المصاريف والإعلانات" (web `/expenses` parity): expense entries with
/// categories and ad-campaign spend per platform.
class ExpensesScreen extends StatefulWidget {
  final ShellController controller;
  const ExpensesScreen({super.key, required this.controller});

  @override
  State<ExpensesScreen> createState() => _ExpensesScreenState();
}

class _ExpensesData {
  final List<Expense> expenses;
  final List<AdSpend> ads;
  const _ExpensesData({required this.expenses, required this.ads});
}

class _ExpensesScreenState extends State<ExpensesScreen> {
  String _tab = 'expenses'; // expenses | ads
  Future<_ExpensesData>? _future;

  static const _categories = <(String, String)>[
    ('عام', 'general'),
    ('شحن', 'shipping'),
    ('رواتب', 'salaries'),
    ('إيجار', 'rent'),
    ('أخرى', 'other'),
  ];
  static const _platforms = [
    'Facebook',
    'Instagram',
    'TikTok',
    'Google',
    'Snapchat',
    'أخرى',
  ];

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  Future<_ExpensesData> _load() async {
    final storeId = widget.controller.store!.id;
    Future<List<T>> safe<T>(Future<List<T>> f) async {
      try {
        return await f;
      } catch (_) {
        return <T>[];
      }
    }

    final results = await Future.wait([
      safe(Api.fetchExpenses(storeId)),
      safe(Api.fetchAdSpend(storeId)),
    ]);
    return _ExpensesData(
      expenses: results[0] as List<Expense>,
      ads: results[1] as List<AdSpend>,
    );
  }

  void _reload() => setState(() => _future = _load());

  String _categoryAr(String key) =>
      _categories.where((c) => c.$2 == key).firstOrNull?.$1 ?? key;

  Future<void> _addExpense() async {
    final amount = TextEditingController();
    final note = TextEditingController();
    String category = 'general';
    DateTime date = DateTime.now();
    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialog) => AlertDialog(
          backgroundColor: BrandColors.surfaceLowest,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
          ),
          title: Text(
            'إضافة مصروف',
            style: alex(size: 17, weight: FontWeight.w700),
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                TextField(
                  controller: amount,
                  keyboardType: TextInputType.number,
                  textDirection: TextDirection.ltr,
                  style: plex(size: 15),
                  decoration: const InputDecoration(labelText: 'المبلغ (دج)'),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: category,
                  style: plex(size: 14, color: BrandColors.onSurface),
                  dropdownColor: BrandColors.surfaceLowest,
                  decoration: const InputDecoration(labelText: 'التصنيف'),
                  items: _categories
                      .map(
                        (c) => DropdownMenuItem(value: c.$2, child: Text(c.$1)),
                      )
                      .toList(),
                  onChanged: (v) => setDialog(() => category = v ?? category),
                ),
                const SizedBox(height: 12),
                InkWell(
                  onTap: () async {
                    final picked = await showDatePicker(
                      context: ctx,
                      initialDate: date,
                      firstDate: DateTime(2020),
                      lastDate: DateTime.now().add(const Duration(days: 365)),
                    );
                    if (picked != null) setDialog(() => date = picked);
                  },
                  borderRadius: BorderRadius.circular(12),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 13,
                    ),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: BrandColors.outlineVariant),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.calendar_month_outlined, size: 18),
                        const SizedBox(width: 10),
                        Text(
                          shortDate(date.toIso8601String()),
                          style: plex(size: 14, weight: FontWeight.w600),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: note,
                  style: plex(size: 14),
                  decoration: const InputDecoration(
                    labelText: 'ملاحظة (اختياري)',
                  ),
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
    if (saved != true || !mounted) return;
    final value =
        double.tryParse(amount.text.replaceAll(RegExp(r'[^\d.]'), '')) ?? 0;
    if (value <= 0) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('أدخل مبلغاً صحيحاً')));
      return;
    }
    try {
      await Api.addExpense(
        widget.controller.store!.id,
        amount: value,
        category: category,
        date: date.toIso8601String().substring(0, 10),
        note: note.text,
      );
      if (!mounted) return;
      _reload();
      widget.controller.refreshStats();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر الحفظ')));
    }
  }

  Future<void> _addAd() async {
    final amount = TextEditingController();
    final note = TextEditingController();
    String platform = _platforms.first;
    DateTime date = DateTime.now();
    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialog) => AlertDialog(
          backgroundColor: BrandColors.surfaceLowest,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
          ),
          title: Text(
            'إضافة حملة إعلانية',
            style: alex(size: 17, weight: FontWeight.w700),
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                DropdownButtonFormField<String>(
                  initialValue: platform,
                  style: plex(size: 14, color: BrandColors.onSurface),
                  dropdownColor: BrandColors.surfaceLowest,
                  decoration: const InputDecoration(labelText: 'المنصة'),
                  items: _platforms
                      .map((p) => DropdownMenuItem(value: p, child: Text(p)))
                      .toList(),
                  onChanged: (v) => setDialog(() => platform = v ?? platform),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: amount,
                  keyboardType: TextInputType.number,
                  textDirection: TextDirection.ltr,
                  style: plex(size: 15),
                  decoration: const InputDecoration(
                    labelText: 'المبلغ المنفق (دج)',
                  ),
                ),
                const SizedBox(height: 12),
                InkWell(
                  onTap: () async {
                    final picked = await showDatePicker(
                      context: ctx,
                      initialDate: date,
                      firstDate: DateTime(2020),
                      lastDate: DateTime.now().add(const Duration(days: 365)),
                    );
                    if (picked != null) setDialog(() => date = picked);
                  },
                  borderRadius: BorderRadius.circular(12),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 13,
                    ),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: BrandColors.outlineVariant),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.calendar_month_outlined, size: 18),
                        const SizedBox(width: 10),
                        Text(
                          shortDate(date.toIso8601String()),
                          style: plex(size: 14, weight: FontWeight.w600),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: note,
                  style: plex(size: 14),
                  decoration: const InputDecoration(
                    labelText: 'ملاحظة (اختياري)',
                  ),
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
    if (saved != true || !mounted) return;
    final value =
        double.tryParse(amount.text.replaceAll(RegExp(r'[^\d.]'), '')) ?? 0;
    if (value <= 0) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('أدخل مبلغاً صحيحاً')));
      return;
    }
    try {
      await Api.addAdSpend(
        widget.controller.store!.id,
        platform: platform,
        amount: value,
        date: date.toIso8601String().substring(0, 10),
        note: note.text,
      );
      if (!mounted) return;
      _reload();
      widget.controller.refreshStats();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر الحفظ')));
    }
  }

  Future<void> _deleteExpense(Expense e) async {
    try {
      await Api.deleteExpense(widget.controller.store!.id, e.id);
      if (mounted) _reload();
    } catch (_) {}
  }

  Future<void> _deleteAd(AdSpend a) async {
    try {
      await Api.deleteAdSpend(widget.controller.store!.id, a.id);
      if (mounted) _reload();
    } catch (_) {}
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
                    'المصاريف والإعلانات',
                    style: alex(
                      size: 19,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
              child: Container(
                padding: const EdgeInsets.all(3),
                decoration: BoxDecoration(
                  color: BrandColors.surfaceLow,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: BrandColors.outlineVariant),
                ),
                child: Row(
                  children: [
                    _tabBtn('المصاريف', 'expenses'),
                    _tabBtn('الحملات الإعلانية', 'ads'),
                  ],
                ),
              ),
            ),
            Expanded(
              child: FutureBuilder<_ExpensesData>(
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
                  return RefreshIndicator(
                    color: BrandColors.primary,
                    onRefresh: () async => _reload(),
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 14, 16, 24),
                      children: _tab == 'expenses'
                          ? _expenseSection(data.expenses)
                          : _adsSection(data.ads),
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

  Widget _tabBtn(String label, String key) {
    final selected = _tab == key;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() => _tab = key),
        borderRadius: BorderRadius.circular(999),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          padding: const EdgeInsets.symmetric(vertical: 9),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: selected ? BrandColors.surfaceLowest : Colors.transparent,
            borderRadius: BorderRadius.circular(999),
            boxShadow: selected
                ? const [
                    BoxShadow(
                      color: Color(0x1A000000),
                      blurRadius: 4,
                      offset: Offset(0, 1),
                    ),
                  ]
                : null,
          ),
          child: Text(
            label,
            style: plex(
              size: 13,
              weight: FontWeight.w700,
              color: selected
                  ? BrandColors.primary
                  : BrandColors.onSurfaceVariant,
            ),
          ),
        ),
      ),
    );
  }

  List<Widget> _expenseSection(List<Expense> expenses) {
    final total = expenses.fold<double>(0, (s, e) => s + e.amount);
    return [
      _totalCard(
        'إجمالي المصاريف',
        formatDA(total),
        Icons.receipt_long_outlined,
      ),
      const SizedBox(height: 14),
      if (expenses.isEmpty)
        const CardShell(
          child: EmptyState(
            icon: Icons.receipt_long_outlined,
            title: 'لا مصاريف مسجلة',
            subtitle: 'أضف مصاريف التشغيل لتتبع أرباحك بدقة',
          ),
        )
      else
        for (final e in expenses)
          _rowCard(
            title: _categoryAr(e.category),
            subtitle: [
              shortDate(e.date),
              if ((e.note ?? '').isNotEmpty) e.note!,
            ].join(' · '),
            amount: e.amount,
            onDelete: () => _deleteExpense(e),
          ),
      const SizedBox(height: 16),
      FilledButton.icon(
        onPressed: _addExpense,
        icon: const Icon(Icons.add, size: 18),
        label: const Text('إضافة مصروف'),
        style: FilledButton.styleFrom(
          padding: const EdgeInsets.symmetric(vertical: 14),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          textStyle: alex(size: 15, weight: FontWeight.w700),
        ),
      ),
    ];
  }

  List<Widget> _adsSection(List<AdSpend> ads) {
    final total = ads.fold<double>(0, (s, a) => s + a.amount);
    return [
      _totalCard(
        'إجمالي الإنفاق الإعلاني',
        formatDA(total),
        Icons.campaign_outlined,
      ),
      const SizedBox(height: 14),
      if (ads.isEmpty)
        const CardShell(
          child: EmptyState(
            icon: Icons.campaign_outlined,
            title: 'لا حملات مسجلة',
            subtitle: 'سجّل إنفاقك الإعلاني لحساب الربح الصافي بدقة',
          ),
        )
      else
        for (final a in ads)
          _rowCard(
            title: a.platform,
            subtitle: [
              shortDate(a.date),
              if ((a.note ?? '').isNotEmpty) a.note!,
            ].join(' · '),
            amount: a.amount,
            onDelete: () => _deleteAd(a),
          ),
      const SizedBox(height: 16),
      FilledButton.icon(
        onPressed: _addAd,
        icon: const Icon(Icons.add, size: 18),
        label: const Text('إضافة حملة'),
        style: FilledButton.styleFrom(
          padding: const EdgeInsets.symmetric(vertical: 14),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          textStyle: alex(size: 15, weight: FontWeight.w700),
        ),
      ),
    ];
  }

  Widget _totalCard(String label, String value, IconData icon) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: BrandColors.primaryContainer,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        children: [
          Icon(icon, size: 26, color: BrandColors.onPrimaryContainer),
          const SizedBox(width: 12),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: plex(size: 12, color: BrandColors.onPrimaryContainer),
              ),
              Text(
                value,
                style: mono(
                  size: 21,
                  weight: FontWeight.w800,
                  color: BrandColors.onPrimaryContainer,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _rowCard({
    required String title,
    required String subtitle,
    required double amount,
    required VoidCallback onDelete,
  }) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: BrandColors.surfaceLowest,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: BrandColors.outlineVariant),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: alex(
                    size: 14,
                    weight: FontWeight.w700,
                    color: BrandColors.onSurface,
                  ),
                ),
                Text(
                  subtitle,
                  style: plex(size: 12, color: BrandColors.onSurfaceVariant),
                ),
              ],
            ),
          ),
          Text(
            formatDA(amount),
            style: mono(
              size: 15,
              weight: FontWeight.w800,
              color: BrandColors.onSurface,
            ),
          ),
          IconButton(
            onPressed: onDelete,
            icon: const Icon(Icons.delete_outline, size: 19),
            color: BrandColors.error,
            tooltip: 'حذف',
          ),
        ],
      ),
    );
  }
}

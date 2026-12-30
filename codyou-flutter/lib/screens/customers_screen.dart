import 'package:flutter/services.dart' show Clipboard, ClipboardData;
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';
import 'order_details_screen.dart';

/// Aggregated customer derived from orders (mirrors the web CRM grouping).
class CustomerAgg {
  final String key;
  String name;
  String phone;
  String? wilaya;
  final List<Order> orders;
  bool blacklisted;
  String? blacklistReason;

  CustomerAgg({
    required this.key,
    required this.name,
    required this.phone,
    this.wilaya,
    required this.orders,
    this.blacklisted = false,
    this.blacklistReason,
  });

  double get total => orders.fold(0.0, (s, o) => s + o.total);
  int get delivered => orders.where((o) => o.status == 'delivered').length;
  int get returned => orders.where((o) => o.status == 'returned').length;
  int get confirmed => orders.where((o) => o.isConfirmed).length;
  double get confirmRate =>
      orders.isEmpty ? 0 : (confirmed / orders.length) * 100;
  double get avgOrder => orders.isEmpty ? 0 : total / orders.length;
  String get firstDate => orders.isEmpty
      ? ''
      : (orders.map((o) => o.createdAt).where((d) => d.isNotEmpty).toList()
              ..sort())
            .first;
  String get lastDate => orders.isEmpty
      ? ''
      : (orders.map((o) => o.createdAt).where((d) => d.isNotEmpty).toList()
              ..sort())
            .last;

  /// Segment keys: new | repeat | risk | blacklisted.
  String get segment {
    if (blacklisted) return 'blacklisted';
    if (returned >= 2 || (orders.length >= 2 && confirmRate < 40)) {
      return 'risk';
    }
    if (orders.length >= 3) return 'repeat';
    if (orders.length == 1) return 'new';
    return 'repeat';
  }
}

List<CustomerAgg> aggregateCustomers(List<Order> orders) {
  final byKey = <String, CustomerAgg>{};
  for (final o in orders) {
    final digits = phoneDigits(o.phone);
    final key = digits.isNotEmpty
        ? digits
        : 'name:${(o.customerName ?? '').trim().toLowerCase()}';
    final agg = byKey.putIfAbsent(
      key,
      () => CustomerAgg(
        key: key,
        name: o.customerName ?? '',
        phone: o.phone ?? '',
        wilaya: o.wilaya,
        orders: [],
      ),
    );
    agg.orders.add(o);
    if ((o.customerName ?? '').trim().isNotEmpty) agg.name = o.customerName!;
    if ((o.phone ?? '').trim().isNotEmpty) agg.phone = o.phone!;
    if ((o.wilaya ?? '').trim().isNotEmpty) agg.wilaya = o.wilaya;
  }
  final list = byKey.values.toList()
    ..sort((a, b) => b.total.compareTo(a.total));
  return list;
}

String segmentLabelAr(String segment) {
  return switch (segment) {
    'blacklisted' => 'محظور',
    'risk' => 'معرّض للخطر',
    'repeat' => 'عميل متكرر',
    'new' => 'جديد',
    _ => 'الكل',
  };
}

/// "العملاء" — CRM list with segments, search and CSV export (web parity).
class CustomersScreen extends StatefulWidget {
  final ShellController controller;
  const CustomersScreen({super.key, required this.controller});

  @override
  State<CustomersScreen> createState() => _CustomersScreenState();
}

class _CustomersScreenState extends State<CustomersScreen> {
  final _searchController = TextEditingController();
  String _search = '';
  String _segment = 'all';
  Future<List<CustomerAgg>>? _future;

  static const _segments = <(String, String)>[
    ('الكل', 'all'),
    ('جديد', 'new'),
    ('متكرر', 'repeat'),
    ('معرّض للخطر', 'risk'),
    ('محظور', 'blacklisted'),
  ];

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<List<CustomerAgg>> _load() async {
    final storeId = widget.controller.store!.id;
    final results = await Future.wait([
      Api.fetchOrders(storeId, limit: 500),
      Api.fetchBlacklist(storeId),
    ]);
    final customers = aggregateCustomers(results[0] as List<Order>);
    final entries = results[1] as List<BlacklistEntry>;
    final byPhone = <String, BlacklistEntry>{
      for (final e in entries) phoneDigits(e.phone): e,
    };
    for (final c in customers) {
      final entry = byPhone[phoneDigits(c.phone)];
      if (entry != null) {
        c.blacklisted = true;
        c.blacklistReason = entry.reason;
      }
    }
    return customers;
  }

  void _reload() => setState(() => _future = _load());

  Future<void> _exportCsv(List<CustomerAgg> customers) async {
    if (customers.isEmpty) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('لا عملاء للتصدير')));
      return;
    }
    String clean(Object? v) => '${v ?? ''}'.replaceAll(',', ' ');
    final buf = StringBuffer(
      'الاسم,الهاتف,الولاية,الشريحة,الطلبات,المسلّمة,المرتجعة,المبيعات,آخر طلب,سبب الحظر\n',
    );
    for (final c in customers) {
      buf.writeln(
        [
          clean(c.name),
          clean(phoneDigits(c.phone)),
          clean(wilayaLabel(c.wilaya)),
          clean(segmentLabelAr(c.segment)),
          c.orders.length,
          c.delivered,
          c.returned,
          c.total.toStringAsFixed(0),
          clean(shortDate(c.lastDate)),
          clean(c.blacklistReason),
        ].join(','),
      );
    }
    await Clipboard.setData(ClipboardData(text: buf.toString()));
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('تم نسخ CSV (${customers.length} عميل)')),
    );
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
                    'العملاء',
                    style: alex(
                      size: 20,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const Spacer(),
                  FutureBuilder<List<CustomerAgg>>(
                    future: _future,
                    builder: (context, snapshot) {
                      final customers = snapshot.data ?? const <CustomerAgg>[];
                      return IconButton(
                        onPressed: customers.isEmpty
                            ? null
                            : () => _exportCsv(customers),
                        icon: const Icon(Icons.download, size: 20),
                        color: BrandColors.onSurface,
                        tooltip: 'تصدير CSV',
                      );
                    },
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 6, 16, 0),
              child: TextField(
                controller: _searchController,
                onChanged: (v) =>
                    setState(() => _search = v.trim().toLowerCase()),
                style: plex(size: 14),
                decoration: InputDecoration(
                  hintText: 'ابحث بالاسم أو الهاتف أو الولاية...',
                  hintStyle: plex(
                    size: 13,
                    color: BrandColors.onSurfaceVariant,
                  ),
                  prefixIcon: const Icon(Icons.search, size: 20),
                  isDense: true,
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 12,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            Expanded(
              child: FutureBuilder<List<CustomerAgg>>(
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
                  final all = snapshot.data ?? const <CustomerAgg>[];
                  final visible = all.where((c) {
                    final matchesSegment =
                        _segment == 'all' || c.segment == _segment;
                    final hay = '${c.name} ${c.phone} ${wilayaLabel(c.wilaya)}'
                        .toLowerCase();
                    return matchesSegment &&
                        (_search.isEmpty || hay.contains(_search));
                  }).toList();

                  return RefreshIndicator(
                    color: BrandColors.primary,
                    onRefresh: () async => _reload(),
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                      children: [
                        SizedBox(
                          height: 34,
                          child: ListView(
                            scrollDirection: Axis.horizontal,
                            children: [
                              for (final (label, key) in _segments) ...[
                                _segmentPill(
                                  label: key == 'all'
                                      ? '$label (${all.length})'
                                      : label,
                                  selected: _segment == key,
                                  onTap: () => setState(() => _segment = key),
                                ),
                                const SizedBox(width: 8),
                              ],
                            ],
                          ),
                        ),
                        const SizedBox(height: 14),
                        if (all.isEmpty)
                          const EmptyState(
                            icon: Icons.people_outline,
                            title: 'لا عملاء بعد',
                            subtitle: 'سيظهر عملاؤك هنا تلقائياً من الطلبات',
                          )
                        else if (visible.isEmpty)
                          const EmptyState(
                            icon: Icons.search_off,
                            title: 'لا نتائج مطابقة',
                            subtitle: 'جرّب تغيير البحث أو الشريحة',
                          )
                        else
                          for (var i = 0; i < visible.length; i++) ...[
                            FadeSlideIn(
                              index: i,
                              child: _customerCard(visible[i]),
                            ),
                            const SizedBox(height: 10),
                          ],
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

  Widget _segmentPill({
    required String label,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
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

  Widget _customerCard(CustomerAgg c) {
    final seg = c.segment;
    final (pillBg, pillFg) = switch (seg) {
      'blacklisted' => (
        BrandColors.errorContainer,
        BrandColors.onErrorContainer,
      ),
      'risk' => (BrandColors.warningContainer, BrandColors.onWarningContainer),
      'repeat' => (BrandColors.accentContainer, BrandColors.onAccentContainer),
      _ => (BrandColors.primaryContainer, BrandColors.onPrimaryContainer),
    };
    final name = c.name.isNotEmpty ? c.name : c.phone;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () async {
          await Navigator.of(context).push(
            MaterialPageRoute(
              builder: (_) => CustomerDetailScreen(
                customer: c,
                storeId: widget.controller.store!.id,
              ),
            ),
          );
          if (mounted) _reload();
        },
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: BrandColors.surfaceLowest,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: BrandColors.outlineVariant),
          ),
          child: Row(
            children: [
              Avatar(letter: name, size: 48),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: alex(
                              size: 15,
                              weight: FontWeight.w700,
                              color: BrandColors.onSurface,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: pillBg,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            segmentLabelAr(seg),
                            style: plex(
                              size: 11,
                              weight: FontWeight.w700,
                              color: pillFg,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 3),
                    Text(
                      '${formatPhone(c.phone)} · ${wilayaLabel(c.wilaya)}',
                      style: mono(
                        size: 12,
                        color: BrandColors.onSurfaceVariant,
                      ),
                    ),
                    Text(
                      '${c.orders.length} طلب · ${formatDA(c.total)}',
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
    );
  }
}

/// Customer 360° detail: stats, order history, notes, blacklist toggle.
class CustomerDetailScreen extends StatefulWidget {
  final CustomerAgg customer;
  final String storeId;
  const CustomerDetailScreen({
    super.key,
    required this.customer,
    required this.storeId,
  });

  @override
  State<CustomerDetailScreen> createState() => _CustomerDetailScreenState();
}

class _CustomerDetailScreenState extends State<CustomerDetailScreen> {
  late bool _blacklisted;
  String? _blacklistReason;
  List<CustomerNote> _notes = const [];
  bool _notesLoading = true;
  final _noteController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _blacklisted = widget.customer.blacklisted;
    _blacklistReason = widget.customer.blacklistReason;
    _loadNotes();
  }

  @override
  void dispose() {
    _noteController.dispose();
    super.dispose();
  }

  Future<void> _loadNotes() async {
    if (widget.customer.phone.isEmpty) {
      setState(() => _notesLoading = false);
      return;
    }
    try {
      final notes = await Api.fetchCustomerNotes(
        widget.storeId,
        widget.customer.phone,
      );
      if (mounted) {
        setState(() {
          _notes = notes;
          _notesLoading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _notesLoading = false);
    }
  }

  Future<void> _call() async {
    final digits = phoneDigits(widget.customer.phone);
    if (digits.isEmpty) return;
    await launchUrl(Uri.parse('tel:$digits'));
  }

  Future<void> _whatsapp() async {
    final digits = phoneDigits(widget.customer.phone);
    if (digits.isEmpty) return;
    final text = Uri.encodeComponent(
      'مرحباً ${widget.customer.name}، معك متجر COD YOU بخصوص طلباتك السابقة.',
    );
    await launchUrl(Uri.parse('https://wa.me/2$digits?text=$text'));
  }

  Future<void> _addNote() async {
    final body = _noteController.text.trim();
    if (body.isEmpty) return;
    try {
      await Api.addCustomerNote(widget.storeId, widget.customer.phone, body);
      _noteController.clear();
      if (mounted) _loadNotes();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر حفظ الملاحظة')));
    }
  }

  Future<void> _deleteNote(CustomerNote note) async {
    try {
      await Api.deleteCustomerNote(widget.storeId, note.id);
      if (mounted) _loadNotes();
    } catch (_) {}
  }

  Future<void> _toggleBlacklist() async {
    if (_blacklisted) {
      try {
        final entries = await Api.fetchBlacklist(widget.storeId);
        for (final e in entries) {
          if (phoneDigits(e.phone) == phoneDigits(widget.customer.phone)) {
            await Api.removeFromBlacklist(widget.storeId, e.id);
          }
        }
        if (!mounted) return;
        setState(() {
          _blacklisted = false;
          _blacklistReason = null;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('تمت إزالة العميل من القائمة السوداء')),
        );
      } catch (_) {
        if (!mounted) return;
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text('تعذر الإزالة')));
      }
      return;
    }
    final reasonController = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: BrandColors.surfaceLowest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'إضافة إلى القائمة السوداء',
          style: alex(size: 17, weight: FontWeight.w700),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'حظر العميل ${widget.customer.name} (${formatPhone(widget.customer.phone)})؟',
              style: plex(size: 14),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: reasonController,
              style: plex(size: 14),
              decoration: const InputDecoration(
                hintText: 'سبب الحظر (اختياري)',
              ),
            ),
          ],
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
            child: const Text('حظر العميل'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await Api.addToBlacklist(
        widget.storeId,
        widget.customer.phone,
        reasonController.text.trim(),
      );
      if (!mounted) return;
      setState(() {
        _blacklisted = true;
        _blacklistReason = reasonController.text.trim();
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تمت إضافة العميل إلى القائمة السوداء')),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر الحظر')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.customer;
    final name = c.name.isNotEmpty ? c.name : c.phone;
    final sortedOrders = [...c.orders]
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));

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
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: alex(
                            size: 18,
                            weight: FontWeight.w700,
                            color: BrandColors.onSurface,
                          ),
                        ),
                        Text(
                          '${formatPhone(c.phone)} · ${wilayaLabel(c.wilaya)}',
                          style: mono(
                            size: 12,
                            color: BrandColors.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: FilledButton.icon(
                          onPressed: _call,
                          icon: const Icon(Icons.call, size: 17),
                          label: const Text('اتصال'),
                          style: FilledButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 12),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                            textStyle: alex(size: 14, weight: FontWeight.w700),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: FilledButton.icon(
                          onPressed: _whatsapp,
                          icon: const Icon(Icons.chat, size: 17),
                          label: const Text('واتساب'),
                          style: FilledButton.styleFrom(
                            backgroundColor: BrandColors.primaryContainer,
                            foregroundColor: BrandColors.onPrimaryContainer,
                            elevation: 0,
                            padding: const EdgeInsets.symmetric(vertical: 12),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                            textStyle: alex(size: 14, weight: FontWeight.w700),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  GridView.count(
                    crossAxisCount: 2,
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    mainAxisSpacing: 10,
                    crossAxisSpacing: 10,
                    childAspectRatio: 1.9,
                    children: [
                      _stat('القيمة الإجمالية', formatDA(c.total)),
                      _stat('متوسط الطلب', formatDA(c.avgOrder)),
                      _stat('الطلبات', '${c.orders.length}'),
                      _stat('نسبة التأكيد', '${c.confirmRate.round()}%'),
                      _stat('أول طلب', shortDate(c.firstDate)),
                      _stat('آخر طلب', shortDate(c.lastDate)),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'تم التسليم: ${c.delivered} · المرتجعات: ${c.returned}',
                    style: plex(size: 13, color: BrandColors.onSurfaceVariant),
                  ),
                  const SizedBox(height: 14),
                  if (_blacklisted)
                    Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: BrandColors.errorContainer,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'محظور',
                            style: alex(
                              size: 14,
                              weight: FontWeight.w700,
                              color: BrandColors.onErrorContainer,
                            ),
                          ),
                          if ((_blacklistReason ?? '').isNotEmpty)
                            Text(
                              'السبب: $_blacklistReason',
                              style: plex(
                                size: 13,
                                color: BrandColors.onErrorContainer,
                              ),
                            ),
                          const SizedBox(height: 8),
                          OutlinedButton(
                            onPressed: _toggleBlacklist,
                            child: const Text('إزالة من القائمة السوداء'),
                          ),
                        ],
                      ),
                    )
                  else
                    OutlinedButton.icon(
                      onPressed: _toggleBlacklist,
                      icon: const Icon(Icons.block, size: 17),
                      label: const Text('إضافة إلى القائمة السوداء'),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: BrandColors.error,
                        padding: const EdgeInsets.symmetric(vertical: 12),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                        textStyle: alex(size: 14, weight: FontWeight.w700),
                      ),
                    ),
                  const SizedBox(height: 20),
                  SectionTitle(title: 'سجل الطلبات'),
                  const SizedBox(height: 8),
                  if (sortedOrders.isEmpty)
                    const CardShell(
                      child: EmptyState(
                        icon: Icons.receipt_long_outlined,
                        title: 'لا طلبات بعد',
                        subtitle: 'ستظهر طلبات هذا العميل هنا',
                      ),
                    )
                  else
                    for (final o in sortedOrders) ...[
                      Material(
                        color: Colors.transparent,
                        child: InkWell(
                          borderRadius: BorderRadius.circular(12),
                          onTap: () => Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => OrderDetailsScreen(
                                order: o,
                                storeId: widget.storeId,
                              ),
                            ),
                          ),
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 10,
                            ),
                            decoration: BoxDecoration(
                              color: BrandColors.surfaceLowest,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: BrandColors.outlineVariant,
                              ),
                            ),
                            child: Row(
                              children: [
                                Text(
                                  orderNumber(o.number),
                                  style: mono(
                                    size: 13,
                                    weight: FontWeight.w700,
                                    color: BrandColors.primary,
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    o.productLine,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: plex(
                                      size: 13,
                                      color: BrandColors.onSurface,
                                    ),
                                  ),
                                ),
                                StatusBadge(status: o.status, compact: true),
                                const SizedBox(width: 8),
                                Text(
                                  formatDA(o.total),
                                  style: mono(
                                    size: 13,
                                    weight: FontWeight.w700,
                                    color: BrandColors.onSurface,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 8),
                    ],
                  const SizedBox(height: 12),
                  SectionTitle(title: 'ملاحظات'),
                  const SizedBox(height: 8),
                  CardShell(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: TextField(
                                controller: _noteController,
                                style: plex(size: 14),
                                decoration: const InputDecoration(
                                  hintText: 'أضف ملاحظة عن هذا العميل...',
                                  isDense: true,
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            FilledButton(
                              onPressed: _addNote,
                              child: const Text('إضافة'),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        if (_notesLoading)
                          const Padding(
                            padding: EdgeInsets.symmetric(vertical: 16),
                            child: Center(
                              child: CircularProgressIndicator(
                                color: BrandColors.primary,
                                strokeWidth: 2.5,
                              ),
                            ),
                          )
                        else if (_notes.isEmpty)
                          Text(
                            'لا ملاحظات بعد',
                            style: plex(
                              size: 13,
                              color: BrandColors.onSurfaceVariant,
                            ),
                          )
                        else
                          for (final note in _notes) ...[
                            Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: BrandColors.surfaceLow,
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          note.body,
                                          style: plex(
                                            size: 13.5,
                                            color: BrandColors.onSurface,
                                          ),
                                        ),
                                        Text(
                                          timeAgoAr(note.createdAt),
                                          style: plex(
                                            size: 11,
                                            color: BrandColors.onSurfaceVariant,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  IconButton(
                                    onPressed: () => _deleteNote(note),
                                    icon: const Icon(
                                      Icons.delete_outline,
                                      size: 18,
                                    ),
                                    color: BrandColors.error,
                                    tooltip: 'حذف الملاحظة',
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 8),
                          ],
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

  Widget _stat(String label, String value) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: BrandColors.surfaceLowest,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: BrandColors.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            label,
            style: plex(size: 12, color: BrandColors.onSurfaceVariant),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: mono(
              size: 16,
              weight: FontWeight.w800,
              color: BrandColors.onSurface,
            ),
          ),
        ],
      ),
    );
  }
}

import 'dart:async';
import 'dart:convert';

import 'package:flutter/services.dart' show Clipboard, ClipboardData;
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/carriers.dart';
import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';
import 'delivery_screen.dart';
import 'new_order_screen.dart';
import 'order_details_screen.dart';
import 'order_edit_screen.dart';
import 'send_to_delivery_screen.dart';
import 'sms_log_screen.dart';
import 'templates_screen.dart';

/// "الطلبات" (RTL-2) — searchable/filterable order list with bulk selection,
/// carrier/wilaya/date filters, saved filters, CSV export, warning chips,
/// AI confirm, and per-order action sheets.
class OrdersScreen extends StatefulWidget {
  final ShellController controller;
  const OrdersScreen({super.key, required this.controller});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  final _searchController = TextEditingController();
  Timer? _debounce;

  String _filter = 'all'; // all | new | confirmed | shipped | delivered | returned | canceled
  String _search = '';
  String? _carrierFilter;
  String? _wilayaFilter;
  String _dateFilter = 'all'; // all | today | week | month
  int _limit = 100;

  bool _selectionMode = false;
  final Set<String> _selected = {};
  Set<String> _blacklist = const {};

  Future<List<Order>>? _ordersFuture;
  Map<String, double> _scores = const {};
  List<Order> _visibleOrders = const [];

  static const _statusOptions = <(String, String)>[
    ('الكل', 'all'),
    ('جديد', 'new'),
    ('مؤكد', 'confirmed'),
    ('مشحون', 'shipped'),
    ('تم التسليم', 'delivered'),
    ('مرتجع', 'returned'),
    ('ملغى', 'canceled'),
  ];

  @override
  void initState() {
    super.initState();
    _reload();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchController.dispose();
    super.dispose();
  }

  String? get _statusQuery => _filter == 'all' ? null : _filter;

  bool get _hasClientFilters =>
      _carrierFilter != null || _wilayaFilter != null || _dateFilter != 'all';

  DateTime? get _dateCutoff {
    final now = DateTime.now();
    return switch (_dateFilter) {
      'today' => DateTime(now.year, now.month, now.day),
      'week' => now.subtract(const Duration(days: 7)),
      'month' => now.subtract(const Duration(days: 30)),
      _ => null,
    };
  }

  Future<List<Order>> _fetch() async {
    final storeId = widget.controller.store!.id;
    final orders = await Api.fetchOrders(
      storeId,
      status: _statusQuery,
      search: _search,
      limit: _limit,
    );
    final scores = await Api.customerScores(
      storeId,
      orders.map((o) => o.phone ?? '').toList(),
    );
    final blacklist = await Api.fetchBlacklistPhones(storeId);
    if (mounted) {
      _scores = scores;
      _blacklist = blacklist;
    }
    var result = orders;
    if (_carrierFilter != null) {
      result = result
          .where((o) => carrierByName(o.carrier)?.name == _carrierFilter)
          .toList();
    }
    if (_wilayaFilter != null) {
      result = result.where((o) {
        final code = RegExp(r'\d+')
            .firstMatch((o.wilaya ?? '').trim())
            ?.group(0);
        return code != null && code.padLeft(2, '0') == _wilayaFilter;
      }).toList();
    }
    final cutoff = _dateCutoff;
    if (cutoff != null) {
      result = result.where((o) {
        final d = DateTime.tryParse(o.createdAt)?.toLocal();
        return d != null && !d.isBefore(cutoff);
      }).toList();
    }
    return result;
  }

  void _reload() {
    setState(() {
      _ordersFuture = _fetch();
      // Drop selections that may no longer exist after refetch.
      _selected.clear();
      _selectionMode = false;
    });
  }

  void _onSearchChanged(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 350), () {
      _search = value;
      _reload();
    });
  }

  Future<void> _openDetails(Order order) async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => OrderDetailsScreen(
          order: order,
          storeId: widget.controller.store!.id,
        ),
      ),
    );
    _reload();
    widget.controller.refreshStats();
  }

  Future<void> _openNewOrder() async {
    final created = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => NewOrderScreen(storeId: widget.controller.store!.id),
      ),
    );
    if (created == true) {
      _reload();
      widget.controller.refreshStats();
    }
  }

  Future<void> _openSend(Order order) async {
    final sent = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => SendToDeliveryScreen(
          order: order,
          storeId: widget.controller.store!.id,
        ),
      ),
    );
    if (sent == true) {
      _reload();
      widget.controller.refreshStats();
    }
  }

  Future<void> _call(Order order) async {
    final digits = phoneDigits(order.phone);
    if (digits.isEmpty) return;
    await launchUrl(Uri.parse('tel:$digits'));
  }

  Future<void> _whatsapp(Order order, {String? template}) async {
    final digits = phoneDigits(order.phone);
    if (digits.isEmpty) return;
    final text = Uri.encodeComponent(
      template ??
          'مرحباً ${order.customerName ?? ''}، بخصوص طلبك ${orderNumber(order.number)} بمبلغ ${formatDA(order.total)} — هل تأكده؟',
    );
    await launchUrl(Uri.parse('https://wa.me/2$digits?text=$text'));
  }

  Future<void> _confirm(Order order, {bool ai = false}) async {
    try {
      await Api.confirmOrder(widget.controller.store!.id, order);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            ai
                ? 'تم التأكيد بالذكاء الاصطناعي ${orderNumber(order.number)}'
                : 'تم تأكيد الطلب ${orderNumber(order.number)}',
          ),
        ),
      );
      _reload();
      widget.controller.refreshStats();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر تأكيد الطلب')));
    }
  }

  String _csvFor(List<Order> orders) {
    String clean(Object? v) =>
        '${v ?? ''}'.replaceAll(',', ' ').replaceAll('\n', ' ');
    final buf = StringBuffer(
      'رقم الطلب,العميل,الهاتف,الولاية,المنتج,المبلغ,الحالة,الشركة\n',
    );
    for (final o in orders) {
      buf.writeln(
        [
          clean(orderNumber(o.number)),
          clean(o.customerName),
          clean(phoneDigits(o.phone)),
          clean(wilayaLabel(o.wilaya)),
          clean(o.productLine),
          clean(o.total.toStringAsFixed(0)),
          clean(statusInfo(o.status).label),
          clean(o.carrier),
        ].join(','),
      );
    }
    return buf.toString();
  }

  Future<void> _exportCsv(List<Order> orders) async {
    if (orders.isEmpty) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('لا توجد طلبات للتصدير')));
      return;
    }
    await Clipboard.setData(ClipboardData(text: _csvFor(orders)));
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('تم نسخ CSV (${orders.length} طلب) إلى الحافظة')),
    );
  }

  // ---------------------------------------------------------- sheets

  Future<String?> _radioSheet({
    required String title,
    required List<(String label, String value)> options,
    required String current,
    Map<String, int>? counts,
  }) {
    return showModalBottomSheet<String>(
      context: context,
      backgroundColor: BrandColors.surfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 18, 20, 8),
              child: Row(
                children: [
                  Text(
                    title,
                    style: alex(
                      size: 16,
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
            ),
            for (final (label, value) in options)
              ListTile(
                title: Text(
                  label,
                  style: plex(
                    size: 15,
                    weight: value == current
                        ? FontWeight.w700
                        : FontWeight.w400,
                    color: BrandColors.onSurface,
                  ),
                ),
                trailing: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (counts != null && counts[value] != null)
                      Text(
                        '${counts[value]}',
                        style: plex(
                          size: 12,
                          color: BrandColors.onSurfaceVariant,
                        ),
                      ),
                    if (value == current)
                      const Padding(
                        padding: EdgeInsets.only(left: 8),
                        child: Icon(
                          Icons.check_circle,
                          size: 20,
                          color: BrandColors.primary,
                        ),
                      ),
                  ],
                ),
                onTap: () => Navigator.of(ctx).pop(value),
              ),
            const SizedBox(height: 12),
          ],
        ),
      ),
    );
  }

  Map<String, int> _carrierCounts(List<Order> orders) {
    final counts = <String, int>{};
    for (final o in orders) {
      final name = carrierByName(o.carrier)?.name;
      if (name != null) counts[name] = (counts[name] ?? 0) + 1;
    }
    return counts;
  }

  Future<void> _pickStatus() async {
    final picked = await _radioSheet(
      title: 'الحالة',
      options: _statusOptions,
      current: _filter,
    );
    if (picked != null && mounted) {
      setState(() => _filter = picked);
      _reload();
    }
  }

  Future<void> _pickWilaya() async {
    final picked = await _radioSheet(
      title: 'الولاية',
      options: [
        ('كل الولايات', ''),
        for (final e in kWilayas.entries) (wilayaLabel(e.key), e.key),
      ],
      current: _wilayaFilter ?? '',
    );
    if (picked != null && mounted) {
      setState(() => _wilayaFilter = picked.isEmpty ? null : picked);
      _reload();
    }
  }

  Future<void> _pickCarrier(List<Order> orders) async {
    final counts = _carrierCounts(orders);
    final total = widget.controller.stats?.totalOrders ?? orders.length;
    final picked = await _radioSheet(
      title: 'تصفية حسب شركة التوصيل (${kCarriers.length})',
      options: [
        ('جميع الشركات ($total)', ''),
        for (final c in kCarriers) (c.name, c.name),
      ],
      current: _carrierFilter ?? '',
      counts: counts,
    );
    if (picked != null && mounted) {
      setState(() => _carrierFilter = picked.isEmpty ? null : picked);
      _reload();
    }
  }

  Future<void> _pickDate() async {
    final picked = await _radioSheet(
      title: 'التاريخ',
      options: const [
        ('الكل', 'all'),
        ('اليوم', 'today'),
        ('آخر 7 أيام', 'week'),
        ('آخر 30 يوم', 'month'),
      ],
      current: _dateFilter,
    );
    if (picked != null && mounted) {
      setState(() => _dateFilter = picked);
      _reload();
    }
  }

  // ------------------------------------------------------- saved filters

  Future<List<Map<String, dynamic>>> _loadSavedFilters() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString('saved_order_filters');
      if (raw == null || raw.isEmpty) return [];
      final decoded = jsonDecode(raw) as List;
      return decoded.map((e) => Map<String, dynamic>.from(e as Map)).toList();
    } catch (_) {
      return [];
    }
  }

  Future<void> _saveCurrentFilter() async {
    final nameController = TextEditingController(
      text:
          'فلتر ${_statusOptions.firstWhere((o) => o.$2 == _filter, orElse: () => _statusOptions.first).$1}',
    );
    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: BrandColors.surfaceLowest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'حفظ الفلتر',
          style: alex(size: 17, weight: FontWeight.w700),
        ),
        content: TextField(
          controller: nameController,
          style: plex(size: 14),
          decoration: const InputDecoration(hintText: 'اسم الفلتر'),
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
    );
    if (saved != true || !mounted) return;
    final filters = await _loadSavedFilters();
    filters.add({
      'name': nameController.text.trim().isEmpty
          ? 'فلتر محفوظ'
          : nameController.text.trim(),
      'status': _filter,
      'carrier': _carrierFilter,
      'wilaya': _wilayaFilter,
      'date': _dateFilter,
    });
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('saved_order_filters', jsonEncode(filters));
    } catch (_) {}
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(const SnackBar(content: Text('تم حفظ الفلتر')));
  }

  Future<void> _showSavedFilters() async {
    final filters = await _loadSavedFilters();
    if (!mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: BrandColors.surfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 18, 20, 8),
              child: Row(
                children: [
                  Text(
                    'الفلاتر المحفوظة',
                    style: alex(
                      size: 16,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const Spacer(),
                  TextButton(
                    onPressed: () {
                      Navigator.of(ctx).pop();
                      _saveCurrentFilter();
                    },
                    child: Text(
                      'حفظ الحالي',
                      style: plex(
                        size: 13,
                        weight: FontWeight.w700,
                        color: BrandColors.primary,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            if (filters.isEmpty)
              const Padding(
                padding: EdgeInsets.fromLTRB(20, 8, 20, 24),
                child: Text(
                  'لا فلاتر محفوظة بعد — طبّق فلتراً ثم اختر "حفظ الحالي".',
                  style: TextStyle(color: BrandColors.onSurfaceVariant),
                ),
              )
            else
              for (var i = 0; i < filters.length; i++)
                ListTile(
                  leading: const Icon(
                    Icons.bookmark,
                    color: BrandColors.primary,
                  ),
                  title: Text(
                    '${filters[i]['name']}',
                    style: plex(
                      size: 15,
                      weight: FontWeight.w600,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  trailing: IconButton(
                    icon: const Icon(
                      Icons.delete_outline,
                      color: BrandColors.error,
                    ),
                    onPressed: () async {
                      filters.removeAt(i);
                      try {
                        final prefs = await SharedPreferences.getInstance();
                        await prefs.setString(
                          'saved_order_filters',
                          jsonEncode(filters),
                        );
                      } catch (_) {}
                      if (ctx.mounted) Navigator.of(ctx).pop();
                    },
                  ),
                  onTap: () {
                    Navigator.of(ctx).pop();
                    setState(() {
                      _filter = (filters[i]['status'] as String?) ?? 'all';
                      _carrierFilter = filters[i]['carrier'] as String?;
                      _wilayaFilter = filters[i]['wilaya'] as String?;
                      _dateFilter = (filters[i]['date'] as String?) ?? 'all';
                    });
                    _reload();
                  },
                ),
            const SizedBox(height: 12),
          ],
        ),
      ),
    );
  }

  // ------------------------------------------------------- bulk actions

  List<Order> _selectedOrders(List<Order> orders) =>
      orders.where((o) => _selected.contains(o.id)).toList();

  Future<void> _bulkSetCarrier(List<Order> orders) async {
    final picked = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: BrandColors.surfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            for (final c in kCarriers)
              ListTile(
                leading: CarrierLogo(carrierName: c.name, size: 26),
                title: Text(
                  c.name,
                  style: plex(
                    size: 15,
                    weight: FontWeight.w600,
                    color: BrandColors.onSurface,
                  ),
                ),
                onTap: () => Navigator.of(ctx).pop(c.name),
              ),
            const SizedBox(height: 12),
          ],
        ),
      ),
    );
    if (picked == null || !mounted) return;
    final selected = _selectedOrders(orders);
    try {
      for (final o in selected) {
        await Api.updateOrderField(
          widget.controller.store!.id,
          o.id,
          'carrier',
          picked,
        );
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('تم تعيين $picked على ${selected.length} طلب')),
      );
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر تحديث الشركات')));
    }
  }

  Future<void> _bulkSetStatus(List<Order> orders) async {
    final picked = await _radioSheet(
      title: 'الحالة',
      options: const [
        ('جديد', 'new'),
        ('مؤكد', 'confirmed'),
        ('مشحون', 'shipped'),
        ('تم التسليم', 'delivered'),
        ('مرتجع', 'returned'),
        ('ملغى', 'canceled'),
      ],
      current: '',
    );
    if (picked == null || !mounted) return;
    final selected = _selectedOrders(orders);
    try {
      for (final o in selected) {
        await Api.updateStatus(
          widget.controller.store!.id,
          o.id,
          o.status,
          picked,
        );
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('تم تحديث ${selected.length} طلب')),
      );
      _reload();
      widget.controller.refreshStats();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر تحديث الحالات')));
    }
  }

  void _bulkWhatsapp(List<Order> orders) {
    final selected = _selectedOrders(orders);
    if (selected.isEmpty) return;
    _whatsapp(selected.first);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          'تم فتح واتساب لأول طلب — أكمل الإرسال لبقية المحددين (${selected.length}) يدوياً',
        ),
      ),
    );
  }

  // ------------------------------------------------------- order actions

  Future<void> _orderActions(Order order) async {
    final storeId = widget.controller.store!.id;
    final action = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: BrandColors.surfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 18, 20, 4),
              child: Row(
                children: [
                  Text(
                    'إجراءات الطلب',
                    style: alex(
                      size: 16,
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
            ),
            if (order.status == 'new')
              _actionTile(
                ctx,
                Icons.smart_toy_outlined,
                'تأكيد تلقائي بالذكاء الاصطناعي (AI)',
                'ai',
              ),
            _actionTile(ctx, Icons.sms_outlined, 'إرسال رسالة SMS', 'sms'),
            _actionTile(ctx, Icons.chat, 'قوالب واتساب الجاهزة', 'templates'),
            _actionTile(ctx, Icons.edit_outlined, 'تعديل الطلب', 'edit'),
            _actionTile(
              ctx,
              Icons.receipt_long_outlined,
              'عرض التفاصيل',
              'details',
            ),
            _actionTile(
              ctx,
              Icons.block,
              'إضافة إلى القائمة السوداء',
              'blacklist',
              danger: true,
            ),
            const SizedBox(height: 12),
          ],
        ),
      ),
    );
    if (!mounted || action == null) return;
    switch (action) {
      case 'ai':
        await _confirm(order, ai: true);
      case 'sms':
        final digits = phoneDigits(order.phone);
        if (digits.isNotEmpty) {
          await launchUrl(Uri.parse('sms:$digits'));
        }
      case 'templates':
        await _whatsappTemplates(order);
      case 'edit':
        final savedEdit = await Navigator.of(context).push<bool>(
          MaterialPageRoute(
            builder: (_) => OrderEditScreen(
              order: order,
              storeId: widget.controller.store!.id,
            ),
          ),
        );
        if (savedEdit == true) {
          _reload();
          widget.controller.refreshStats();
        }
      case 'details':
        await _openDetails(order);
      case 'blacklist':
        final confirmed = await showDialog<bool>(
          context: context,
          builder: (ctx) => AlertDialog(
            backgroundColor: BrandColors.surfaceLowest,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(20),
            ),
            title: Text(
              'إضافة إلى القائمة السوداء',
              style: alex(size: 17, weight: FontWeight.w700),
            ),
            content: Text(
              'حظر العميل ${order.customerName ?? ''} (${formatPhone(order.phone)}) من هذا المتجر؟',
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
                style: FilledButton.styleFrom(
                  backgroundColor: BrandColors.error,
                ),
                child: const Text('حظر العميل'),
              ),
            ],
          ),
        );
        if (confirmed == true) {
          try {
            await Api.addToBlacklist(
              storeId,
              order.phone ?? '',
              'حظر يدوي من قائمة الطلبات',
            );
            if (!mounted) return;
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text('تمت إضافة العميل إلى القائمة السوداء'),
              ),
            );
            _reload();
          } catch (_) {
            if (!mounted) return;
            ScaffoldMessenger.of(context)
                .showSnackBar(const SnackBar(content: Text('تعذر الحظر')));
          }
        }
    }
  }

  Widget _actionTile(
    BuildContext ctx,
    IconData icon,
    String label,
    String value, {
    bool danger = false,
  }) {
    return ListTile(
      leading: Icon(
        icon,
        color: danger ? BrandColors.error : BrandColors.primary,
      ),
      title: Text(
        label,
        style: plex(
          size: 15,
          weight: FontWeight.w600,
          color: danger ? BrandColors.error : BrandColors.onSurface,
        ),
      ),
      onTap: () => Navigator.of(ctx).pop(value),
    );
  }

  Future<void> _whatsappTemplates(Order order) async {
    final storeTemplates = await loadWhatsAppTemplates(
      widget.controller.store!.id,
    );
    if (!mounted) return;
    String renderKind(String kind, String fallback) {
      final stored = storeTemplates[kind];
      if (stored == null) return fallback;
      return renderTemplate(stored, {
        'name': order.customerName ?? '',
        'number': orderNumber(order.number),
        'product': order.productLine,
        'amount': formatDA(order.total),
        'wilaya': wilayaLabel(order.wilaya),
        'store': widget.controller.store?.name ?? '',
      });
    }

    final templates = <String, String>{
      'تأكيد الطلب': renderKind(
        'confirmation',
        'مرحباً ${order.customerName ?? ''}، نؤكد طلبك ${orderNumber(order.number)} بمبلغ ${formatDA(order.total)} — هل تأكده؟',
      ),
      'تذكير بالدفع عند الاستلام': renderKind(
        'shipped',
        'مرحباً ${order.customerName ?? ''}، طلبك ${orderNumber(order.number)} في الطريق — جهّز ${formatDA(order.total)} للدفع عند الاستلام من فضلك.',
      ),
      'إشعار الشحن': renderKind(
        'delivered',
        'مرحباً ${order.customerName ?? ''}، تم شحن طلبك ${orderNumber(order.number)}${order.trackingNumber != null ? ' برقم تتبع ${order.trackingNumber}' : ''} وسيصلك قريباً.',
      ),
    };
    final picked = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: BrandColors.surfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final e in templates.entries)
              ListTile(
                leading: const Icon(Icons.chat, color: BrandColors.primary),
                title: Text(
                  e.key,
                  style: plex(
                    size: 15,
                    weight: FontWeight.w600,
                    color: BrandColors.onSurface,
                  ),
                ),
                subtitle: Text(
                  e.value,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: plex(size: 12, color: BrandColors.onSurfaceVariant),
                ),
                onTap: () => Navigator.of(ctx).pop(e.value),
              ),
            const SizedBox(height: 12),
          ],
        ),
      ),
    );
    if (picked != null && mounted) await _whatsapp(order, template: picked);
  }

  void _toggleSelect(Order order) {
    setState(() {
      if (_selected.contains(order.id)) {
        _selected.remove(order.id);
        if (_selected.isEmpty) _selectionMode = false;
      } else {
        _selected.add(order.id);
        _selectionMode = true;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final stats = widget.controller.stats;
    final statusLabel = _statusOptions
        .firstWhere((o) => o.$2 == _filter, orElse: () => _statusOptions.first)
        .$1;
    final dateLabel = switch (_dateFilter) {
      'today' => 'اليوم',
      'week' => 'آخر 7 أيام',
      'month' => 'آخر 30 يوم',
      _ => 'التاريخ',
    };

    return SafeArea(
      bottom: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            color: BrandColors.surfaceLowest,
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(
                      'الطلبات',
                      style: alex(
                        size: 24,
                        weight: FontWeight.w700,
                        color: BrandColors.onSurface,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: BrandColors.primaryContainer,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        '${stats?.totalOrders ?? 0}',
                        style: mono(
                          size: 13,
                          weight: FontWeight.w700,
                          color: BrandColors.onPrimaryContainer,
                        ),
                      ),
                    ),
                    const Spacer(),
                    InkWell(
                      onTap: () => setState(() {
                        _selectionMode = !_selectionMode;
                        if (!_selectionMode) _selected.clear();
                      }),
                      borderRadius: BorderRadius.circular(999),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 7,
                        ),
                        decoration: BoxDecoration(
                          color: _selectionMode
                              ? BrandColors.primary
                              : BrandColors.surfaceLow,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.checklist,
                              size: 16,
                              color: _selectionMode
                                  ? BrandColors.onPrimary
                                  : BrandColors.onSurface,
                            ),
                            const SizedBox(width: 5),
                            Text(
                              'تحديد',
                              style: alex(
                                size: 12,
                                weight: FontWeight.w700,
                                color: _selectionMode
                                    ? BrandColors.onPrimary
                                    : BrandColors.onSurface,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(width: 4),
                    IconButton(
                      onPressed: _headerMenu,
                      icon: const Icon(Icons.more_horiz, size: 22),
                      color: BrandColors.onSurface,
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _searchController,
                        onChanged: _onSearchChanged,
                        style: plex(size: 14),
                        decoration: InputDecoration(
                          hintText: 'ابحث برقم الطلب، العميل، الهاتف...',
                          hintStyle: plex(
                            size: 13,
                            color: BrandColors.onSurfaceVariant,
                          ),
                          prefixIcon: const Icon(
                            Icons.search,
                            size: 20,
                            color: BrandColors.onSurfaceVariant,
                          ),
                          isDense: true,
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 12,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    InkWell(
                      onTap: _showSavedFilters,
                      borderRadius: BorderRadius.circular(12),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 11,
                        ),
                        decoration: BoxDecoration(
                          color: BrandColors.surfaceLow,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: BrandColors.outlineVariant),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.bookmark_outline, size: 18),
                            const SizedBox(width: 4),
                            Text(
                              'محفوظة',
                              style: plex(
                                size: 12,
                                weight: FontWeight.w700,
                                color: BrandColors.onSurface,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      _filterChip(
                        label: 'الحالة: $statusLabel',
                        filled: true,
                        onTap: _pickStatus,
                      ),
                      const SizedBox(width: 8),
                      _filterChip(
                        label: _wilayaFilter == null
                            ? 'الولاية'
                            : wilayaLabel(_wilayaFilter),
                        filled: _wilayaFilter != null,
                        onTap: _pickWilaya,
                      ),
                      const SizedBox(width: 8),
                      _filterChip(
                        label: 'الشركة: ${_carrierFilter ?? 'الكل'}',
                        filled: _carrierFilter != null,
                        onTap: () => _pickCarrier(_visibleOrders),
                      ),
                      const SizedBox(width: 8),
                      _filterChip(
                        label: dateLabel,
                        filled: _dateFilter != 'all',
                        onTap: _pickDate,
                      ),
                      const SizedBox(width: 8),
                      _filterChip(
                        label: 'CSV',
                        filled: false,
                        icon: Icons.download,
                        onTap: () => _exportCsv(_visibleOrders),
                      ),
                    ],
                  ),
                ),
                if (_selectionMode && _selected.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  _bulkBar(),
                ],
              ],
            ),
          ),
          Expanded(
            child: FutureBuilder<List<Order>>(
              future: _ordersFuture,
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
                final orders = snapshot.data ?? const <Order>[];
                _visibleOrders = orders;
                if (orders.isEmpty) {
                  return EmptyState(
                    icon: Icons.inbox_outlined,
                    title: 'لا توجد طلبات مطابقة',
                    subtitle: 'جرّب تغيير الفلاتر أو أضف طلباً جديداً للبدء.',
                    actionLabel: 'إضافة طلب جديد',
                    onAction: _openNewOrder,
                  );
                }
                final phoneCounts = <String, int>{};
                for (final o in orders) {
                  final d = phoneDigits(o.phone);
                  if (d.isNotEmpty) phoneCounts[d] = (phoneCounts[d] ?? 0) + 1;
                }
                final total = stats?.totalOrders ?? orders.length;
                final remaining = total - orders.length;
                return RefreshIndicator(
                  color: BrandColors.primary,
                  onRefresh: () async => _reload(),
                  child: ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(16, 14, 16, 24),
                    itemCount: orders.length + 1,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (context, i) {
                      if (i >= orders.length) {
                        if (_hasClientFilters ||
                            remaining <= 0 ||
                            orders.length < _limit) {
                          return const SizedBox.shrink();
                        }
                        return OutlinedButton.icon(
                          onPressed: () {
                            setState(() => _limit += 100);
                            _reload();
                          },
                          icon: const Icon(Icons.expand_more, size: 18),
                          label: Text('تحميل المزيد ($remaining متبقي)'),
                          style: OutlinedButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 12),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                            textStyle: alex(size: 14, weight: FontWeight.w700),
                          ),
                        );
                      }
                      final order = orders[i];
                      final digits = phoneDigits(order.phone);
                      return FadeSlideIn(
                        index: i,
                        child: _OrderCard(
                          order: order,
                          score: _scores[digits],
                          selected: _selected.contains(order.id),
                          blacklisted:
                              digits.isNotEmpty && _blacklist.contains(digits),
                          duplicate:
                              digits.isNotEmpty &&
                              (phoneCounts[digits] ?? 0) > 1,
                          onTap: () => _openDetails(order),
                          onToggleSelect: () => _toggleSelect(order),
                          onCall: () => _call(order),
                          onConfirm: () => _confirm(order),
                          onAiConfirm: () => _confirm(order, ai: true),
                          onSend: () => _openSend(order),
                          onTrack: () => Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) =>
                                  DeliveryScreen(controller: widget.controller),
                            ),
                          ),
                          onMore: () => _orderActions(order),
                        ),
                      );
                    },
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _headerMenu() async {
    final action = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: BrandColors.surfaceLowest,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            _actionTile(
              ctx,
              Icons.download,
              'تصدير CSV (المعروض حالياً)',
              'csv',
            ),
            _actionTile(
              ctx,
              Icons.bookmark_outline,
              'الفلاتر المحفوظة',
              'saved',
            ),
            _actionTile(ctx, Icons.refresh, 'تحديث القائمة', 'refresh'),
            _actionTile(ctx, Icons.sms_outlined, 'سجل الرسائل SMS', 'smslog'),
          ],
        ),
      ),
    );
    if (!mounted || action == null) return;
    switch (action) {
      case 'csv':
        await _exportCsv(_visibleOrders);
      case 'saved':
        await _showSavedFilters();
      case 'smslog':
        await Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => SmsLogScreen(controller: widget.controller),
          ),
        );
      case 'refresh':
        _reload();
    }
  }

  Widget _filterChip({
    required String label,
    required bool filled,
    required VoidCallback onTap,
    IconData? icon,
  }) {
    final bg = filled ? BrandColors.primary : BrandColors.surfaceLow;
    final fg = filled ? BrandColors.onPrimary : BrandColors.onSurface;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(999),
          border: filled ? null : Border.all(color: BrandColors.outlineVariant),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null) ...[
              Icon(icon, size: 15, color: fg),
              const SizedBox(width: 5),
            ],
            Text(
              label,
              style: plex(size: 12, weight: FontWeight.w700, color: fg),
            ),
            if (icon == null) ...[
              const SizedBox(width: 3),
              Icon(Icons.expand_more, size: 16, color: fg),
            ],
          ],
        ),
      ),
    );
  }

  Widget _bulkBar() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: BrandColors.primaryContainer,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(
        children: [
          const Icon(Icons.check_circle, size: 18, color: BrandColors.primary),
          const SizedBox(width: 8),
          Text(
            'محدد: ${_selected.length} طلب',
            style: alex(
              size: 13,
              weight: FontWeight.w700,
              color: BrandColors.onPrimaryContainer,
            ),
          ),
          const Spacer(),
          _bulkAction(
            'الشركة',
            Icons.local_shipping_outlined,
            () => _bulkSetCarrier(_visibleOrders),
          ),
          _bulkAction(
            'الحالة',
            Icons.swap_horiz,
            () => _bulkSetStatus(_visibleOrders),
          ),
          _bulkAction(
            'واتساب',
            Icons.chat,
            () => _bulkWhatsapp(_visibleOrders),
          ),
          _bulkAction(
            'تصدير',
            Icons.download,
            () => _exportCsv(_selectedOrders(_visibleOrders)),
          ),
        ],
      ),
    );
  }

  Widget _bulkAction(String label, IconData icon, VoidCallback onTap) {
    return TextButton.icon(
      onPressed: onTap,
      icon: Icon(icon, size: 16),
      label: Text(label),
      style: TextButton.styleFrom(
        foregroundColor: BrandColors.onPrimaryContainer,
        padding: const EdgeInsets.symmetric(horizontal: 6),
        textStyle: plex(size: 12, weight: FontWeight.w700),
      ),
    );
  }
}

class _OrderCard extends StatelessWidget {
  final Order order;
  final double? score;
  final bool selected;
  final bool blacklisted;
  final bool duplicate;
  final VoidCallback onTap;
  final VoidCallback onToggleSelect;
  final VoidCallback onCall;
  final VoidCallback onConfirm;
  final VoidCallback onAiConfirm;
  final VoidCallback onSend;
  final VoidCallback onTrack;
  final VoidCallback onMore;

  const _OrderCard({
    required this.order,
    required this.score,
    required this.selected,
    required this.blacklisted,
    required this.duplicate,
    required this.onTap,
    required this.onToggleSelect,
    required this.onCall,
    required this.onConfirm,
    required this.onAiConfirm,
    required this.onSend,
    required this.onTrack,
    required this.onMore,
  });

  String get _timeLabel {
    final d = DateTime.tryParse(order.createdAt)?.toLocal();
    if (d == null) return '';
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final day = DateTime(d.year, d.month, d.day);
    final clock = clockOf(order.createdAt);
    if (day == today) return 'اليوم $clock';
    if (day == today.subtract(const Duration(days: 1))) return 'أمس $clock';
    return '${shortDate(order.createdAt)} $clock';
  }

  (String, Color, Color) get _statusPill {
    return switch (order.status) {
      'new' =>
        order.confirmationStatus == 'pending'
            ? (
                'للتأكيد',
                BrandColors.warningContainer,
                BrandColors.onWarningContainer,
              )
            : (
                'جديد',
                BrandColors.primaryContainer,
                BrandColors.onPrimaryContainer,
              ),
      'confirmed' => (
        'مؤكد',
        BrandColors.primaryContainer,
        BrandColors.onPrimaryContainer,
      ),
      'shipped' => (
        'مشحون',
        BrandColors.accentContainer,
        BrandColors.onAccentContainer,
      ),
      'delivered' => (
        'تم التسليم',
        BrandColors.successContainer,
        BrandColors.onSuccessContainer,
      ),
      'returned' => (
        'مرتجع',
        BrandColors.errorContainer,
        BrandColors.onErrorContainer,
      ),
      'canceled' => (
        'ملغى',
        BrandColors.surfaceContainer,
        BrandColors.onSurfaceVariant,
      ),
      _ => (
        statusInfo(order.status).label,
        statusInfo(order.status).background,
        statusInfo(order.status).foreground,
      ),
    };
  }

  @override
  Widget build(BuildContext context) {
    final name = (order.customerName ?? '').isEmpty
        ? 'بدون اسم'
        : order.customerName!;
    final (statusText, statusBg, statusFg) = _statusPill;
    final source = (order.source ?? '').trim();
    final highlighted = order.status == 'new';
    final warnings = <Widget>[];
    if (score != null && score! < 50) {
      warnings.add(
        _warnChip(
          Icons.warning_amber_outlined,
          'مرتجعات سابقة',
          BrandColors.errorContainer,
          BrandColors.onErrorContainer,
        ),
      );
    }
    if (duplicate) {
      warnings.add(
        _warnChip(
          Icons.content_copy,
          'طلب مكرر',
          BrandColors.warningContainer,
          BrandColors.onWarningContainer,
        ),
      );
    }
    if (blacklisted) {
      warnings.add(
        _warnChip(
          Icons.block,
          'قائمة سوداء',
          BrandColors.errorContainer,
          BrandColors.onErrorContainer,
        ),
      );
    }
    if ((order.wilaya ?? '').trim().isEmpty) {
      warnings.add(
        _warnChip(
          Icons.location_off_outlined,
          'ولاية غير مؤكدة',
          BrandColors.warningContainer,
          BrandColors.onWarningContainer,
        ),
      );
    }

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: BrandColors.surfaceLowest,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: highlighted || selected
                  ? const Color(0x4D2C6E49)
                  : BrandColors.outlineVariant,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  InkWell(
                    onTap: onToggleSelect,
                    borderRadius: BorderRadius.circular(999),
                    child: Container(
                      width: 24,
                      height: 24,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: selected
                            ? BrandColors.primary
                            : Colors.transparent,
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: selected
                              ? BrandColors.primary
                              : BrandColors.outlineVariant,
                          width: 1.5,
                        ),
                      ),
                      child: selected
                          ? const Icon(
                              Icons.check,
                              size: 14,
                              color: BrandColors.onPrimary,
                            )
                          : null,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        formatDA(order.total),
                        style: mono(
                          size: 15,
                          weight: FontWeight.w800,
                          color: BrandColors.onSurface,
                        ),
                      ),
                      Text(
                        _timeLabel,
                        style: plex(
                          size: 11,
                          color: BrandColors.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                  const Spacer(),
                  _pill(
                    source.isEmpty ? 'يدوي' : source,
                    BrandColors.surfaceLow,
                    BrandColors.onSurfaceVariant,
                  ),
                  const SizedBox(width: 6),
                  _pill(statusText, statusBg, statusFg),
                  const SizedBox(width: 6),
                  Text(
                    orderNumber(order.number),
                    style: mono(
                      size: 13,
                      weight: FontWeight.w700,
                      color: BrandColors.primary,
                    ),
                  ),
                  if (selected) ...[
                    const SizedBox(width: 4),
                    const Icon(
                      Icons.check_circle,
                      size: 18,
                      color: BrandColors.primary,
                    ),
                  ],
                ],
              ),
              const SizedBox(height: 8),
              Text(
                name,
                style: alex(
                  size: 14,
                  weight: FontWeight.w700,
                  color: BrandColors.onSurface,
                ),
              ),
              Text(
                '${formatPhone(order.phone)} · ${wilayaLabel(order.wilaya)}',
                style: mono(size: 12, color: BrandColors.onSurfaceVariant),
              ),
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 9,
                ),
                decoration: BoxDecoration(
                  color: BrandColors.surfaceLow,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        order.items.isEmpty
                            ? order.productLine
                            : order.items
                                  .map((e) => '${e.name} × ${e.quantity}')
                                  .join('، '),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: plex(size: 13, color: BrandColors.onSurface),
                      ),
                    ),
                    if ((order.carrier ?? '').isNotEmpty) ...[
                      CarrierLogo(carrierName: order.carrier, size: 24),
                      const SizedBox(width: 6),
                      Text(
                        carrierByName(order.carrier)?.name ?? order.carrier!,
                        style: alex(
                          size: 12,
                          weight: FontWeight.w700,
                          color: BrandColors.onSurface,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              if (warnings.isNotEmpty) ...[
                const SizedBox(height: 10),
                Wrap(spacing: 6, runSpacing: 6, children: warnings),
              ],
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _actionBtn(
                      label: 'عرض',
                      background: BrandColors.surfaceLow,
                      foreground: BrandColors.onSurface,
                      onTap: onTap,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _actionBtn(
                      label: 'اتصال',
                      icon: Icons.call,
                      background: BrandColors.primaryContainer,
                      foreground: BrandColors.onPrimaryContainer,
                      onTap: onCall,
                    ),
                  ),
                  const SizedBox(width: 8),
                  if (order.status == 'new') ...[
                    Expanded(
                      child: _actionBtn(
                        label: 'تأكيد AI',
                        icon: Icons.smart_toy_outlined,
                        background: const Color(0xFFDEF3E4),
                        foreground: BrandColors.primary,
                        onTap: onAiConfirm,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: _actionBtn(
                        label: 'تأكيد وإرسال',
                        icon: Icons.send,
                        background: BrandColors.primary,
                        foreground: BrandColors.onPrimary,
                        onTap: onConfirm,
                      ),
                    ),
                  ] else if (order.status == 'confirmed')
                    Expanded(
                      child: _actionBtn(
                        label: 'إرسال للتوصيل',
                        icon: Icons.local_shipping_outlined,
                        background: BrandColors.primary,
                        foreground: BrandColors.onPrimary,
                        onTap: onSend,
                      ),
                    )
                  else if (order.status == 'shipped' ||
                      order.status == 'delivered')
                    Expanded(
                      child: _actionBtn(
                        label: 'تتبع الطرد',
                        icon: Icons.local_shipping_outlined,
                        background: BrandColors.primary,
                        foreground: BrandColors.onPrimary,
                        onTap: onTrack,
                      ),
                    ),
                  const SizedBox(width: 4),
                  IconButton(
                    onPressed: onMore,
                    icon: const Icon(Icons.more_horiz, size: 20),
                    color: BrandColors.onSurfaceVariant,
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(minWidth: 32),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _pill(String text, Color bg, Color fg) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        text,
        style: plex(size: 11, weight: FontWeight.w700, color: fg),
      ),
    );
  }

  Widget _warnChip(IconData icon, String label, Color bg, Color fg) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 13, color: fg),
          const SizedBox(width: 4),
          Text(
            label,
            style: plex(size: 11, weight: FontWeight.w700, color: fg),
          ),
        ],
      ),
    );
  }

  Widget _actionBtn({
    required String label,
    IconData? icon,
    required Color background,
    required Color foreground,
    required VoidCallback onTap,
  }) {
    return FilledButton.icon(
      onPressed: onTap,
      icon: icon == null ? const SizedBox.shrink() : Icon(icon, size: 15),
      label: Text(label),
      style: FilledButton.styleFrom(
        backgroundColor: background,
        foregroundColor: foreground,
        elevation: 0,
        padding: const EdgeInsets.symmetric(vertical: 10),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        textStyle: alex(size: 13, weight: FontWeight.w700),
      ),
    );
  }
}

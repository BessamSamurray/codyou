import 'package:material_ui/material_ui.dart';

import '../core/carriers.dart';
import '../core/theme.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';

/// "شركات الشحن" — connected carriers management (web `/delivery` parity):
/// connected list with disconnect, catalog with connect flows.
class CarriersScreen extends StatefulWidget {
  final ShellController controller;
  const CarriersScreen({super.key, required this.controller});

  @override
  State<CarriersScreen> createState() => _CarriersScreenState();
}

class _CarriersScreenState extends State<CarriersScreen> {
  Future<List<String>>? _future;
  final Set<String> _busy = {};

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  Future<List<String>> _load() =>
      Api.fetchConnectedCarriers(widget.controller.store!.id);

  void _reload() => setState(() => _future = _load());

  bool _isConnected(String company, List<String> connected) {
    final info = carrierByName(company);
    return connected.any(
      (c) =>
          c == company ||
          carrierByName(c)?.name == info?.name ||
          c.contains(company) ||
          company.contains(c),
    );
  }

  String _displayName(String company) =>
      carrierByName(company)?.name ?? company;

  ConnectableCarrier? _connectableFor(CarrierInfo info) {
    for (final cc in kConnectableCarriers) {
      if (carrierByName(cc.webName)?.name == info.name) return cc;
    }
    return null;
  }

  Future<void> _connectQuick(CarrierInfo info) async {
    setState(() => _busy.add(info.name));
    try {
      await Api.connectCarrier(widget.controller.store!.id, info.name);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('تم ربط ${info.name} بنجاح')));
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('تعذر الربط، حاول مجدداً')));
    } finally {
      if (mounted) setState(() => _busy.remove(info.name));
    }
  }

  Future<void> _disconnect(String company) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: BrandColors.surfaceLowest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'فصل الشركة',
          style: alex(size: 17, weight: FontWeight.w700),
        ),
        content: Text(
          'فصل $company عن متجرك؟ يمكنك إعادة ربطها لاحقاً.',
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
            child: const Text('فصل'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() => _busy.add(company));
    try {
      await Api.disconnectCarrier(widget.controller.store!.id, company);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('تم فصل $company')));
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر الفصل')));
    } finally {
      if (mounted) setState(() => _busy.remove(company));
    }
  }

  Future<void> _openConnect(ConnectableCarrier cc) async {
    final done = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => ConnectCarrierScreen(
          storeId: widget.controller.store!.id,
          carrier: cc,
        ),
      ),
    );
    if (done == true && mounted) _reload();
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
                    'شركات الشحن',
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
              child: FutureBuilder<List<String>>(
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
                  final connected = snapshot.data ?? const <String>[];
                  final connectedInfos = <CarrierInfo>[];
                  final available = <CarrierInfo>[];
                  for (final info in kCarriers) {
                    final stored = connected
                        .where((c) => _isConnected(info.name, [c]))
                        .toList();
                    if (stored.isNotEmpty) {
                      connectedInfos.add(info);
                    } else {
                      available.add(info);
                    }
                  }
                  // Stored companies that don't map to the catalog still show.
                  final extras = connected
                      .where((c) => carrierByName(c) == null)
                      .toList();

                  return RefreshIndicator(
                    color: BrandColors.primary,
                    onRefresh: () async => _reload(),
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                      children: [
                        Text(
                          'اربط شركات التوصيل بمتجرك لإرسال الطرود وتتبعها مباشرة. الشركات المتصلة بـ API keys تحتاج بيانات حسابك لدى الشركة.',
                          style: plex(
                            size: 13,
                            color: BrandColors.onSurfaceVariant,
                          ),
                        ),
                        const SizedBox(height: 18),
                        SectionTitle(
                          title:
                              'متصلة الآن (${connectedInfos.length + extras.length})',
                        ),
                        const SizedBox(height: 10),
                        if (connectedInfos.isEmpty && extras.isEmpty)
                          const CardShell(
                            child: EmptyState(
                              icon: Icons.local_shipping_outlined,
                              title: 'لا شركات متصلة بعد',
                              subtitle:
                                  'اربط أول شركة توصيل من القائمة بالأسفل',
                            ),
                          )
                        else ...[
                          for (final info in connectedInfos)
                            _carrierCard(
                              info,
                              connected: true,
                              busy: _busy.contains(info.name),
                            ),
                          for (final name in extras) _extraCard(name),
                        ],
                        const SizedBox(height: 20),
                        SectionTitle(title: 'كل الشركات (${available.length})'),
                        const SizedBox(height: 10),
                        for (final info in available)
                          _carrierCard(
                            info,
                            connected: false,
                            busy: _busy.contains(info.name),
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

  Widget _extraCard(String name) {
    final busy = _busy.contains(name);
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
          CarrierLogo(carrierName: name, size: 44),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              _displayName(name),
              style: alex(
                size: 15,
                weight: FontWeight.w700,
                color: BrandColors.onSurface,
              ),
            ),
          ),
          _statusPill(connected: true),
          const SizedBox(width: 8),
          TextButton(
            onPressed: busy ? null : () => _disconnect(name),
            style: TextButton.styleFrom(foregroundColor: BrandColors.error),
            child: const Text('فصل'),
          ),
        ],
      ),
    );
  }

  Widget _carrierCard(
    CarrierInfo info, {
    required bool connected,
    required bool busy,
  }) {
    final cc = _connectableFor(info);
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
          CarrierLogo(carrierName: info.name, size: 44),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  info.name,
                  style: alex(
                    size: 15,
                    weight: FontWeight.w700,
                    color: BrandColors.onSurface,
                  ),
                ),
                Text(
                  connected
                      ? 'متصلة بمتجرك'
                      : cc != null
                      ? 'تتطلب بيانات حساب API'
                      : 'ربط سريع بدون بيانات إضافية',
                  style: plex(size: 12, color: BrandColors.onSurfaceVariant),
                ),
              ],
            ),
          ),
          _statusPill(connected: connected),
          const SizedBox(width: 6),
          if (connected)
            TextButton(
              onPressed: busy ? null : () => _disconnect(info.name),
              style: TextButton.styleFrom(foregroundColor: BrandColors.error),
              child: const Text('فصل'),
            )
          else
            FilledButton(
              onPressed: busy
                  ? null
                  : () {
                      if (cc != null) {
                        _openConnect(cc);
                      } else {
                        _connectQuick(info);
                      }
                    },
              style: FilledButton.styleFrom(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 8,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
                textStyle: alex(size: 13, weight: FontWeight.w700),
              ),
              child: busy
                  ? const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(
                        strokeWidth: 2.5,
                        color: BrandColors.onPrimary,
                      ),
                    )
                  : const Text('اتصال'),
            ),
        ],
      ),
    );
  }

  Widget _statusPill({required bool connected}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
      decoration: BoxDecoration(
        color: connected
            ? BrandColors.primaryContainer
            : BrandColors.surfaceLow,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        connected ? 'متصلة' : 'غير متصلة',
        style: plex(
          size: 11,
          weight: FontWeight.w700,
          color: connected
              ? BrandColors.onPrimaryContainer
              : BrandColors.onSurfaceVariant,
        ),
      ),
    );
  }
}

/// Credential form for one connectable carrier (web parity fields).
class ConnectCarrierScreen extends StatefulWidget {
  final String storeId;
  final ConnectableCarrier carrier;
  const ConnectCarrierScreen({
    super.key,
    required this.storeId,
    required this.carrier,
  });

  @override
  State<ConnectCarrierScreen> createState() => _ConnectCarrierScreenState();
}

class _ConnectCarrierScreenState extends State<ConnectCarrierScreen> {
  final Map<String, TextEditingController> _controllers = {};
  final Set<String> _obscured = {};
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    for (final f in widget.carrier.fields) {
      _controllers[f.$1] = TextEditingController();
      if (f.$1 != 'tenantId') _obscured.add(f.$1);
    }
  }

  @override
  void dispose() {
    for (final c in _controllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    final values = <String, String>{};
    for (final f in widget.carrier.fields) {
      final v = _controllers[f.$1]!.text.trim();
      if (v.isEmpty) {
        setState(() => _error = 'املأ جميع الحقول المطلوبة');
        return;
      }
      values[f.$1] = v;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await Api.connectCarrierWithCredentials(
        widget.storeId,
        widget.carrier.webName,
        values,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('تم ربط ${widget.carrier.webName} بنجاح')),
      );
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      final msg = '$e'.toLowerCase();
      setState(() {
        _saving = false;
        _error = msg.contains('401') || msg.contains('unauthorized')
            ? 'بيانات الاتصال غير صحيحة — تحقق من المفاتيح'
            : msg.contains('network') || msg.contains('socket')
            ? 'خطأ في الاتصال بالشبكة'
            : 'فشل الربط، تحقق من البيانات وحاول مجدداً';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final info = carrierByName(widget.carrier.webName);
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
                    'ربط ${widget.carrier.webName}',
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
                    CardShell(
                      child: Row(
                        children: [
                          CarrierLogo(
                            carrierName: info?.name ?? widget.carrier.webName,
                            size: 52,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  widget.carrier.webName,
                                  style: alex(
                                    size: 16,
                                    weight: FontWeight.w700,
                                    color: BrandColors.onSurface,
                                  ),
                                ),
                                Text(
                                  'أدخل بيانات حسابك لدى الشركة. تُحفظ البيانات بأمان وتُستخدم فقط لإرسال الطرود والتتبع.',
                                  style: plex(
                                    size: 12.5,
                                    color: BrandColors.onSurfaceVariant,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 18),
                    for (final f in widget.carrier.fields) ...[
                      Text(
                        f.$2,
                        style: plex(
                          size: 13,
                          weight: FontWeight.w600,
                          color: BrandColors.onSurfaceVariant,
                        ),
                      ),
                      const SizedBox(height: 6),
                      TextField(
                        controller: _controllers[f.$1],
                        obscureText: _obscured.contains(f.$1),
                        textDirection: TextDirection.ltr,
                        textAlign: TextAlign.end,
                        enableSuggestions: false,
                        style: plex(size: 15),
                        decoration: InputDecoration(
                          suffixIcon: f.$1 == 'tenantId'
                              ? null
                              : IconButton(
                                  icon: Icon(
                                    _obscured.contains(f.$1)
                                        ? Icons.visibility_off_outlined
                                        : Icons.visibility_outlined,
                                    size: 20,
                                  ),
                                  onPressed: () => setState(() {
                                    if (_obscured.contains(f.$1)) {
                                      _obscured.remove(f.$1);
                                    } else {
                                      _obscured.add(f.$1);
                                    }
                                  }),
                                ),
                        ),
                      ),
                      const SizedBox(height: 14),
                    ],
                    if (_error != null) ...[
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
                      const SizedBox(height: 14),
                    ],
                    SizedBox(
                      width: double.infinity,
                      height: 54,
                      child: FilledButton(
                        onPressed: _saving ? null : _submit,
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
                                'ربط الشركة',
                                style: alex(size: 16, weight: FontWeight.w700),
                              ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      'بالربط أنت توافق على مشاركة بيانات الطلبات مع الشركة لتوصيل الطرود.',
                      textAlign: TextAlign.center,
                      style: plex(
                        size: 12,
                        color: BrandColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

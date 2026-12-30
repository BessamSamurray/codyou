import 'package:material_ui/material_ui.dart';

import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'app_shell.dart';

String roleLabelAr(String role) {
  return switch (role) {
    'owner' => 'المالك',
    'manager' => 'مدير',
    'stock_keeper' => 'أمين مخزون',
    _ => 'موظف تأكيد',
  };
}

/// "الفريق" (web `/team` parity): members with roles, pending invites,
/// invite by email + role, cancel invite, remove member.
class TeamScreen extends StatefulWidget {
  final ShellController controller;
  const TeamScreen({super.key, required this.controller});

  @override
  State<TeamScreen> createState() => _TeamScreenState();
}

class _TeamData {
  final List<TeamMember> members;
  final List<TeamInvite> invites;
  final String? myRole;
  const _TeamData({
    required this.members,
    required this.invites,
    required this.myRole,
  });
}

class _TeamScreenState extends State<TeamScreen> {
  Future<_TeamData>? _future;

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  Future<_TeamData> _load() async {
    final storeId = widget.controller.store!.id;
    final results = await Future.wait([
      Api.fetchTeamMembers(storeId),
      Api.fetchInvites(storeId),
      Api.myRole(storeId),
    ]);
    return _TeamData(
      members: results[0] as List<TeamMember>,
      invites: (results[1] as List<TeamInvite>)
          .where((i) => i.status == 'pending')
          .toList(),
      myRole: results[2] as String?,
    );
  }

  void _reload() => setState(() => _future = _load());

  bool _canManage(String? myRole) => myRole == 'owner' || myRole == 'manager';

  Future<void> _invite() async {
    final email = TextEditingController();
    String role = 'agent';
    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialog) => AlertDialog(
          backgroundColor: BrandColors.surfaceLowest,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
          ),
          title: Text(
            'دعوة عضو جديد',
            style: alex(size: 17, weight: FontWeight.w700),
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                controller: email,
                keyboardType: TextInputType.emailAddress,
                textDirection: TextDirection.ltr,
                style: plex(size: 14),
                decoration: const InputDecoration(
                  labelText: 'البريد الإلكتروني',
                ),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: role,
                style: plex(size: 14, color: BrandColors.onSurface),
                dropdownColor: BrandColors.surfaceLowest,
                decoration: const InputDecoration(labelText: 'الدور'),
                items: const [
                  DropdownMenuItem(value: 'manager', child: Text('مدير')),
                  DropdownMenuItem(value: 'agent', child: Text('موظف تأكيد')),
                  DropdownMenuItem(
                    value: 'stock_keeper',
                    child: Text('أمين مخزون'),
                  ),
                ],
                onChanged: (v) => setDialog(() => role = v ?? role),
              ),
              const SizedBox(height: 8),
              Text(
                'سيتلقى العضو دعوة بالبريد للانضمام إلى متجرك بهذا الدور.',
                style: plex(size: 12, color: BrandColors.onSurfaceVariant),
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
              child: const Text('إرسال الدعوة'),
            ),
          ],
        ),
      ),
    );
    if (saved != true || !mounted) return;
    final mail = email.text.trim();
    if (!mail.contains('@')) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('أدخل بريداً إلكترونياً صحيحاً')),
      );
      return;
    }
    try {
      await Api.createInvite(widget.controller.store!.id, mail, role);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('تم إرسال الدعوة إلى $mail')));
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('تعذر إرسال الدعوة — ربما يوجد دعوة قائمة لهذا البريد'),
        ),
      );
    }
  }

  Future<void> _cancelInvite(TeamInvite invite) async {
    try {
      await Api.cancelInvite(widget.controller.store!.id, invite.id);
      if (mounted) _reload();
    } catch (_) {}
  }

  Future<void> _removeMember(TeamMember member) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: BrandColors.surfaceLowest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'إزالة العضو',
          style: alex(size: 17, weight: FontWeight.w700),
        ),
        content: Text(
          'إزالة ${member.displayName.isEmpty ? 'هذا العضو' : member.displayName} من المتجر؟ سيفقد الوصول فوراً.',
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
            child: const Text('إزالة'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await Api.removeMember(widget.controller.store!.id, member.userId);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تمت إزالة العضو')));
      _reload();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('تعذر الإزالة')));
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
                    'الفريق',
                    style: alex(
                      size: 20,
                      weight: FontWeight.w700,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const Spacer(),
                  FutureBuilder<_TeamData>(
                    future: _future,
                    builder: (context, snapshot) {
                      final canManage = _canManage(snapshot.data?.myRole);
                      if (!canManage) return const SizedBox.shrink();
                      return FilledButton.icon(
                        onPressed: _invite,
                        icon: const Icon(Icons.person_add_outlined, size: 17),
                        label: const Text('دعوة'),
                        style: FilledButton.styleFrom(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 9,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(999),
                          ),
                          textStyle: alex(size: 13, weight: FontWeight.w700),
                        ),
                      );
                    },
                  ),
                ],
              ),
            ),
            Expanded(
              child: FutureBuilder<_TeamData>(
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
                  final canManage = _canManage(data.myRole);
                  final myId = Api.user?.id;

                  return RefreshIndicator(
                    color: BrandColors.primary,
                    onRefresh: () async => _reload(),
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: _stat(
                                '${data.members.length}',
                                'إجمالي الأعضاء',
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _stat(
                                '${data.members.where((m) => m.role == 'agent').length}',
                                'موظفو التأكيد',
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _stat(
                                '${data.invites.length}',
                                'دعوات معلّقة',
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 18),
                        SectionTitle(title: 'الأعضاء (${data.members.length})'),
                        const SizedBox(height: 10),
                        if (data.members.isEmpty)
                          const CardShell(
                            child: EmptyState(
                              icon: Icons.people_outline,
                              title: 'لا أعضاء بعد',
                              subtitle: 'فريقك يعمل من هنا — ادعُ أعضاء جدداً',
                            ),
                          )
                        else
                          for (final m in data.members)
                            Container(
                              margin: const EdgeInsets.only(bottom: 10),
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: BrandColors.surfaceLowest,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(
                                  color: BrandColors.outlineVariant,
                                ),
                              ),
                              child: Row(
                                children: [
                                  Avatar(
                                    letter: m.displayName.isEmpty
                                        ? '؟'
                                        : m.displayName,
                                    size: 46,
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          m.displayName.isEmpty
                                              ? 'عضو في الفريق'
                                              : m.displayName,
                                          style: alex(
                                            size: 15,
                                            weight: FontWeight.w700,
                                            color: BrandColors.onSurface,
                                          ),
                                        ),
                                        Text(
                                          roleLabelAr(m.role),
                                          style: plex(
                                            size: 12,
                                            color: BrandColors.onSurfaceVariant,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 9,
                                      vertical: 3,
                                    ),
                                    decoration: BoxDecoration(
                                      color: m.role == 'owner'
                                          ? BrandColors.primaryContainer
                                          : BrandColors.surfaceLow,
                                      borderRadius: BorderRadius.circular(999),
                                    ),
                                    child: Text(
                                      roleLabelAr(m.role),
                                      style: plex(
                                        size: 11,
                                        weight: FontWeight.w700,
                                        color: m.role == 'owner'
                                            ? BrandColors.onPrimaryContainer
                                            : BrandColors.onSurfaceVariant,
                                      ),
                                    ),
                                  ),
                                  if (canManage &&
                                      m.userId != myId &&
                                      m.role != 'owner')
                                    IconButton(
                                      onPressed: () => _removeMember(m),
                                      icon: const Icon(
                                        Icons.person_remove_outlined,
                                        size: 20,
                                      ),
                                      color: BrandColors.error,
                                      tooltip: 'إزالة العضو',
                                    ),
                                ],
                              ),
                            ),
                        const SizedBox(height: 18),
                        SectionTitle(
                          title: 'دعوات معلّقة (${data.invites.length})',
                        ),
                        const SizedBox(height: 10),
                        if (data.invites.isEmpty)
                          Text(
                            'لا دعوات معلّقة',
                            style: plex(
                              size: 13,
                              color: BrandColors.onSurfaceVariant,
                            ),
                          )
                        else
                          for (final invite in data.invites)
                            Container(
                              margin: const EdgeInsets.only(bottom: 10),
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: BrandColors.surfaceLowest,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(
                                  color: BrandColors.outlineVariant,
                                ),
                              ),
                              child: Row(
                                children: [
                                  const Icon(
                                    Icons.mail_outline,
                                    size: 22,
                                    color: BrandColors.primary,
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          invite.email,
                                          style: alex(
                                            size: 14,
                                            weight: FontWeight.w700,
                                            color: BrandColors.onSurface,
                                          ),
                                        ),
                                        Text(
                                          '${roleLabelAr(invite.role)} · منذ ${shortDate(invite.createdAt)}',
                                          style: plex(
                                            size: 12,
                                            color: BrandColors.onSurfaceVariant,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  if (canManage)
                                    TextButton(
                                      onPressed: () => _cancelInvite(invite),
                                      style: TextButton.styleFrom(
                                        foregroundColor: BrandColors.error,
                                      ),
                                      child: const Text('إلغاء الدعوة'),
                                    ),
                                ],
                              ),
                            ),
                        const SizedBox(height: 8),
                        Text(
                          'الأدوار: المالك يدير كل شيء · المدير يدير الفريق والعمليات · موظف التأكيد يؤكد الطلبات فقط · أمين المخزون يدير المنتجات والمخزون.',
                          style: plex(
                            size: 12,
                            color: BrandColors.onSurfaceVariant,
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

  Widget _stat(String value, String label) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 8),
      decoration: BoxDecoration(
        color: BrandColors.surfaceLowest,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: BrandColors.outlineVariant),
      ),
      child: Column(
        children: [
          Text(
            value,
            style: mono(
              size: 20,
              weight: FontWeight.w800,
              color: BrandColors.onSurface,
            ),
          ),
          const SizedBox(height: 3),
          Text(
            label,
            textAlign: TextAlign.center,
            style: plex(size: 11, color: BrandColors.onSurfaceVariant),
          ),
        ],
      ),
    );
  }
}

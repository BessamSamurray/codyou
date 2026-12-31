import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/carriers.dart';
import 'auth_flow_screens.dart';
import '../core/theme.dart';
import '../services/api.dart';

/// English wilaya names (58) as shown in the sign-up design.
const kWilayasEn = <String, String>{
  '01': 'Adrar',
  '02': 'Chlef',
  '03': 'Laghouat',
  '04': 'Oum El Bouaghi',
  '05': 'Batna',
  '06': 'Béjaïa',
  '07': 'Biskra',
  '08': 'Béchar',
  '09': 'Blida',
  '10': 'Bouira',
  '11': 'Tamanrasset',
  '12': 'Tébessa',
  '13': 'Tlemcen',
  '14': 'Tiaret',
  '15': 'Tizi Ouzou',
  '16': 'Algiers (Alger)',
  '17': 'Djelfa',
  '18': 'Jijel',
  '19': 'Sétif',
  '20': 'Saïda',
  '21': 'Skikda',
  '22': 'Sidi Bel Abbès',
  '23': 'Annaba',
  '24': 'Guelma',
  '25': 'Constantine',
  '26': 'Médéa',
  '27': 'Mostaganem',
  '28': "M'Sila",
  '29': 'Mascara',
  '30': 'Ouargla',
  '31': 'Oran',
  '32': 'El Bayadh',
  '33': 'Illizi',
  '34': 'Bordj Bou Arréridj',
  '35': 'Boumerdès',
  '36': 'El Tarf',
  '37': 'Tindouf',
  '38': 'Tissemsilt',
  '39': 'El Oued',
  '40': 'Khenchela',
  '41': 'Souk Ahras',
  '42': 'Tipaza',
  '43': 'Mila',
  '44': 'Aïn Defla',
  '45': 'Naâma',
  '46': 'Aïn Témouchent',
  '47': 'Ghardaïa',
  '48': 'Relizane',
  '49': 'Timimoun',
  '50': 'Bordj Badji Mokhtar',
  '51': 'Ouled Djellal',
  '52': 'Béni Abbès',
  '53': 'In Salah',
  '54': 'In Guezzam',
  '55': 'Touggourt',
  '56': 'Djanet',
  '57': "El M'Ghair",
  '58': 'El Meniaa',
  '59': 'Aflou',
  '60': 'Barika',
  '61': 'El Kantara',
  '62': 'Bir El Ater',
  '63': 'El Aricha',
  '64': 'Ksar Chellala',
  '65': 'Aïn Oussera',
  '66': 'Messaad',
  '67': 'Ksar El Boukhari',
  '68': 'Bousaâda',
  '69': 'El Abiodh Sidi Cheikh',
};

/// Four-step sign-up wizard from the Stitch designs (English LTR):
/// 1 name + email, 2 password, 3 store + wilaya, 4 delivery companies.
class SignupScreen extends StatefulWidget {
  const SignupScreen({super.key});

  @override
  State<SignupScreen> createState() => _SignupScreenState();
}

class _SignupScreenState extends State<SignupScreen> {
  final _firstName = TextEditingController();
  final _lastName = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  final _storeName = TextEditingController();

  int _step = 0;
  String _wilaya = '16';
  bool _obscurePassword = true;
  bool _obscureConfirm = true;
  bool _loading = false;
  String? _error;
  String? _info;
  // Yalidine + ZR Express come preselected in the design screenshot.
  final Set<int> _carriers = {0, 1};
  bool _logoChosen = false;

  @override
  void initState() {
    super.initState();
    _password.addListener(() => setState(() {}));
    _confirm.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _firstName.dispose();
    _lastName.dispose();
    _email.dispose();
    _password.dispose();
    _confirm.dispose();
    _storeName.dispose();
    super.dispose();
  }

  bool get _passwordsMatch =>
      _password.text.isNotEmpty &&
      _password.text == _confirm.text &&
      _password.text.length >= 8;

  void _back() {
    if (_step > 0) {
      setState(() => _step--);
    } else {
      Navigator.of(context).pop();
    }
  }

  bool _validateStep() {
    setState(() => _error = null);
    switch (_step) {
      case 0:
        if (_firstName.text.trim().isEmpty ||
            _lastName.text.trim().isEmpty ||
            _email.text.trim().isEmpty) {
          setState(() => _error = 'Please fill in your name and email.');
          return false;
        }
        if (!_email.text.trim().contains('@')) {
          setState(() => _error = 'Please enter a valid email address.');
          return false;
        }
        return true;
      case 1:
        if (_password.text.length < 8) {
          setState(() => _error = 'Password must be at least 8 characters.');
          return false;
        }
        if (_password.text != _confirm.text) {
          setState(() => _error = 'Passwords do not match.');
          return false;
        }
        return true;
      case 2:
        if (_storeName.text.trim().isEmpty) {
          setState(() => _error = 'Please enter your store name.');
          return false;
        }
        return true;
      default:
        return true;
    }
  }

  Future<void> _submit({bool skipCarriers = false}) async {
    if (!_validateStep()) return;
    setState(() {
      _loading = true;
      _error = null;
      _info = null;
    });
    try {
      final name = '${_firstName.text.trim()} ${_lastName.text.trim()}'.trim();
      final result = await Api.signUp(
        name: name,
        storeName: _storeName.text.trim(),
        wilaya: _wilaya,
        email: _email.text.trim(),
        password: _password.text,
      );
      if (!mounted) return;
      if (result == 'confirm') {
        await Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => EmailConfirmationScreen(email: _email.text.trim()),
          ),
        );
        return;
      }
      // Session created: connect the chosen carriers (best effort), then the
      // auth gate swaps to the app shell.
      if (!skipCarriers) {
        try {
          final user = Api.user;
          final store = user == null ? null : await Api.fetchStore(user.id);
          if (store != null) {
            for (final i in _carriers) {
              try {
                await Api.connectCarrier(store.id, kCarriers[i].name);
              } catch (_) {}
            }
          }
        } catch (_) {}
      }
      if (!mounted) return;
      // Persist questionnaire answers onto the store (best effort).
      try {
        final prefs = await SharedPreferences.getInstance();
        final raw = prefs.getString('onboarding_answers');
        final uid = Api.user?.id;
        final store = uid == null ? null : await Api.fetchStore(uid);
        if (raw != null && store != null) {
          final decoded = jsonDecode(raw) as Map<String, dynamic>;
          final answers = decoded.map(
            (k, v) => MapEntry(k, (v as List).map((e) => '$e').toList()),
          );
          await Api.applyQuestionnaireAnswers(store.id, answers);
        }
      } catch (_) {}
      if (!mounted) return;
      Navigator.of(context).popUntil((route) => route.isFirst);
    } catch (e) {
      final msg = '$e'.toLowerCase();
      if (!mounted) return;
      setState(
        () => _error = msg.contains('already')
            ? 'This email is already registered.'
            : msg.contains('network')
            ? 'Network error, please try again.'
            : 'Could not create your account, please try again.',
      );
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Scaffold(
        backgroundColor: BrandColors.surfaceLowest,
        body: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(8, 10, 8, 4),
                child: Row(
                  children: [
                    IconButton(
                      onPressed: _back,
                      icon: const Icon(Icons.chevron_left, size: 26),
                      color: BrandColors.onSurface,
                    ),
                    Expanded(
                      child: Text(
                        'Step ${_step + 1} of 4',
                        textAlign: TextAlign.center,
                        style: mono(
                          size: 13,
                          weight: FontWeight.w500,
                          color: BrandColors.onSurfaceVariant,
                        ),
                      ),
                    ),
                    const SizedBox(width: 48),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 6, 20, 0),
                child: LayoutBuilder(
                  builder: (context, constraints) => ClipRRect(
                    borderRadius: BorderRadius.circular(999),
                    child: Stack(
                      children: [
                        Container(height: 5, color: BrandColors.surfaceLow),
                        AnimatedContainer(
                          duration: const Duration(milliseconds: 350),
                          curve: Curves.easeOutCubic,
                          width: constraints.maxWidth * ((_step + 1) / 4),
                          height: 5,
                          color: BrandColors.primary,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              Expanded(
                child: AnimatedSwitcher(
                  duration: const Duration(milliseconds: 300),
                  transitionBuilder: (child, animation) {
                    final slide = Tween<Offset>(
                      begin: const Offset(0.05, 0),
                      end: Offset.zero,
                    ).animate(animation);
                    return FadeTransition(
                      opacity: animation,
                      child: SlideTransition(position: slide, child: child),
                    );
                  },
                  child: SingleChildScrollView(
                    key: ValueKey(_step),
                    padding: const EdgeInsets.fromLTRB(20, 20, 20, 16),
                    child: _stepBody(),
                  ),
                ),
              ),
              if (_error != null || _info != null) ...[
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
                  child: Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: _info != null
                          ? BrandColors.primaryContainer
                          : BrandColors.errorContainer,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      _info ?? _error!,
                      style: enBody(
                        size: 13,
                        color: _info != null
                            ? BrandColors.onPrimaryContainer
                            : BrandColors.onErrorContainer,
                      ),
                    ),
                  ),
                ),
              ],
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 4, 20, 12),
                child: SizedBox(
                  width: double.infinity,
                  height: 54,
                  child: FilledButton(
                    onPressed: _loading
                        ? null
                        : () {
                            if (_step < 3) {
                              if (_validateStep()) setState(() => _step++);
                            } else {
                              _submit();
                            }
                          },
                    style: FilledButton.styleFrom(
                      backgroundColor: BrandColors.primary,
                      foregroundColor: BrandColors.onPrimary,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                      textStyle: enHead(
                        size: 17,
                        weight: FontWeight.w600,
                        height: 22 / 17,
                      ),
                    ),
                    child: _loading
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(
                              strokeWidth: 2.5,
                              color: BrandColors.onPrimary,
                            ),
                          )
                        : Text(_step == 3 ? 'Create account' : 'Continue'),
                  ),
                ),
              ),
              if (_step == 3)
                Padding(
                  padding: const EdgeInsets.only(bottom: 20),
                  child: TextButton(
                    onPressed: _loading
                        ? null
                        : () => _submit(skipCarriers: true),
                    child: Text(
                      'I will choose later',
                      style: enHead(
                        size: 15,
                        weight: FontWeight.w600,
                        color: BrandColors.onSurfaceVariant,
                      ),
                    ),
                  ),
                )
              else
                const SizedBox(height: 16),
            ],
          ),
        ),
      ),
    );
  }

  Widget _stepBody() {
    return switch (_step) {
      0 => _step1(),
      1 => _step2(),
      2 => _step3(),
      _ => _step4(),
    };
  }

  Widget _heading(String title, String subtitle) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: enHead(
            size: 28,
            weight: FontWeight.w700,
            height: 34 / 28,
            spacing: -0.3,
            color: BrandColors.onSurface,
          ),
        ),
        const SizedBox(height: 8),
        Text(
          subtitle,
          style: enBody(
            size: 15,
            height: 21 / 15,
            color: BrandColors.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 22),
      ],
    );
  }

  InputDecoration _fieldDecoration({Widget? suffix}) {
    return InputDecoration(
      filled: true,
      fillColor: BrandColors.surfaceLow,
      suffixIcon: suffix,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: BrandColors.outlineVariant),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: BrandColors.outlineVariant),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: BrandColors.primary, width: 1.5),
      ),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
    );
  }

  Widget _labelField(String label, Widget field) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: enHead(
            size: 14,
            weight: FontWeight.w600,
            color: BrandColors.onSurface,
          ),
        ),
        const SizedBox(height: 8),
        field,
        const SizedBox(height: 16),
      ],
    );
  }

  Widget _step1() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _heading(
          'Create your account',
          'Enter your name and work email to get started.',
        ),
        _labelField(
          'First name',
          TextField(
            controller: _firstName,
            style: enBody(size: 15, color: BrandColors.onSurface),
            decoration: _fieldDecoration(),
          ),
        ),
        _labelField(
          'Last name',
          TextField(
            controller: _lastName,
            style: enBody(size: 15, color: BrandColors.onSurface),
            decoration: _fieldDecoration(),
          ),
        ),
        _labelField(
          'Email',
          TextField(
            controller: _email,
            keyboardType: TextInputType.emailAddress,
            style: enBody(size: 15, color: BrandColors.onSurface),
            decoration: _fieldDecoration(),
          ),
        ),
      ],
    );
  }

  Widget _step2() {
    final hasBoth = _password.text.isNotEmpty && _confirm.text.isNotEmpty;
    final mismatch = hasBoth && _password.text != _confirm.text;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _heading(
          'Secure your account',
          'Choose a strong password with at least 8 characters.',
        ),
        _labelField(
          'Password',
          TextField(
            controller: _password,
            obscureText: _obscurePassword,
            style: enBody(size: 15, color: BrandColors.onSurface),
            decoration: _fieldDecoration(
              suffix: IconButton(
                icon: Icon(
                  _obscurePassword
                      ? Icons.visibility_off_outlined
                      : Icons.visibility_outlined,
                  size: 20,
                  color: BrandColors.onSurfaceVariant,
                ),
                onPressed: () =>
                    setState(() => _obscurePassword = !_obscurePassword),
              ),
            ),
          ),
        ),
        _labelField(
          'Confirm password',
          TextField(
            controller: _confirm,
            obscureText: _obscureConfirm,
            style: enBody(size: 15, color: BrandColors.onSurface),
            decoration: _fieldDecoration(
              suffix: IconButton(
                icon: Icon(
                  _obscureConfirm
                      ? Icons.visibility_off_outlined
                      : Icons.visibility_outlined,
                  size: 20,
                  color: BrandColors.onSurfaceVariant,
                ),
                onPressed: () =>
                    setState(() => _obscureConfirm = !_obscureConfirm),
              ),
            ),
          ),
        ),
        if (_passwordsMatch)
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFFDEF3E4),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: BrandColors.primary.withValues(alpha: 0.35),
              ),
            ),
            child: Row(
              children: [
                const Icon(
                  Icons.verified_user_outlined,
                  size: 20,
                  color: BrandColors.primary,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'Passwords match and meet security requirements',
                    style: enHead(
                      size: 14,
                      weight: FontWeight.w600,
                      height: 19 / 14,
                      color: BrandColors.primary,
                    ),
                  ),
                ),
              ],
            ),
          )
        else if (mismatch)
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: BrandColors.errorContainer,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                const Icon(
                  Icons.error_outline,
                  size: 20,
                  color: BrandColors.error,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'Passwords do not match',
                    style: enHead(
                      size: 14,
                      weight: FontWeight.w600,
                      color: BrandColors.onErrorContainer,
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }

  Widget _step3() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _heading(
          'Set up your store',
          'Used on shipping labels, invoices, and local carrier pickups.',
        ),
        Text(
          'Store logo (optional)',
          style: enHead(
            size: 14,
            weight: FontWeight.w600,
            color: BrandColors.onSurface,
          ),
        ),
        const SizedBox(height: 8),
        InkWell(
          onTap: () {
            setState(() => _logoChosen = true);
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text(
                  'Logo upload will be available from your dashboard after signup.',
                ),
              ),
            );
          },
          borderRadius: BorderRadius.circular(16),
          child: Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: BrandColors.surfaceLowest,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: BrandColors.outlineVariant),
            ),
            child: Row(
              children: [
                Container(
                  width: 48,
                  height: 48,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: const Color(0xFFDEF3E4),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Icon(
                    _logoChosen
                        ? Icons.check
                        : Icons.add_photo_alternate_outlined,
                    size: 22,
                    color: BrandColors.primary,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Upload store logo',
                        style: enHead(
                          size: 15,
                          weight: FontWeight.w600,
                          color: BrandColors.onSurface,
                        ),
                      ),
                      Text(
                        'PNG or JPG · For invoices',
                        style: enBody(
                          size: 12,
                          color: BrandColors.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
                OutlinedButton(
                  onPressed: () {
                    setState(() => _logoChosen = true);
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text(
                          'Logo upload will be available from your dashboard after signup.',
                        ),
                      ),
                    );
                  },
                  style: OutlinedButton.styleFrom(
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(999),
                    ),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 8,
                    ),
                  ),
                  child: Text(
                    'Choose',
                    style: enHead(
                      size: 13,
                      weight: FontWeight.w600,
                      color: BrandColors.primary,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        _labelField(
          'Store name',
          TextField(
            controller: _storeName,
            style: enBody(size: 15, color: BrandColors.onSurface),
            decoration: _fieldDecoration(),
          ),
        ),
        _labelField(
          'Wilaya',
          DropdownButtonFormField<String>(
            initialValue: _wilaya,
            style: enBody(size: 15, color: BrandColors.onSurface),
            decoration: _fieldDecoration(),
            dropdownColor: BrandColors.surfaceLowest,
            icon: const Icon(Icons.keyboard_arrow_down, size: 20),
            items: kWilayasEn.entries
                .map(
                  (e) => DropdownMenuItem(
                    value: e.key,
                    child: Text('${e.key} — ${e.value}'),
                  ),
                )
                .toList(),
            onChanged: (v) => setState(() => _wilaya = v ?? '16'),
          ),
        ),
      ],
    );
  }

  Widget _step4() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _heading(
          'Choose delivery companies',
          'Select one or more carriers to enable instant dispatch.',
        ),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 3,
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 0.84,
          ),
          itemCount: kCarriers.length,
          itemBuilder: (context, i) {
            final carrier = kCarriers[i];
            final selected = _carriers.contains(i);
            return Material(
              color: Colors.transparent,
              child: InkWell(
                onTap: () => setState(() {
                  if (!_carriers.remove(i)) _carriers.add(i);
                }),
                borderRadius: BorderRadius.circular(16),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  decoration: BoxDecoration(
                    color: selected
                        ? const Color(0xFFDEF3E4)
                        : BrandColors.surfaceLowest,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: selected
                          ? BrandColors.primary
                          : BrandColors.outlineVariant,
                      width: selected ? 1.5 : 1,
                    ),
                  ),
                  child: Stack(
                    children: [
                      Center(
                        child: Padding(
                          padding: const EdgeInsets.fromLTRB(8, 18, 8, 8),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              ClipRRect(
                                borderRadius: BorderRadius.circular(10),
                                child: Image.asset(
                                  carrier.asset,
                                  width: 52,
                                  height: 52,
                                  fit: BoxFit.contain,
                                  errorBuilder: (_, _, _) => Container(
                                    width: 52,
                                    height: 52,
                                    alignment: Alignment.center,
                                    decoration: BoxDecoration(
                                      color: BrandColors.surfaceLow,
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    child: Text(
                                      carrier.name.substring(0, 1),
                                      style: enHead(
                                        size: 20,
                                        weight: FontWeight.w700,
                                        color: BrandColors.primary,
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                carrier.name,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: enHead(
                                  size: 12.5,
                                  weight: FontWeight.w600,
                                  color: BrandColors.onSurface,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      Positioned(
                        top: 8,
                        right: 8,
                        child: AnimatedScale(
                          scale: selected ? 1 : 1,
                          duration: const Duration(milliseconds: 200),
                          curve: Curves.easeOutBack,
                          child: Container(
                            width: 22,
                            height: 22,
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
                                    size: 13,
                                    color: BrandColors.onPrimary,
                                  )
                                : null,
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
      ],
    );
  }
}

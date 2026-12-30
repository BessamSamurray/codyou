import 'dart:convert';

import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'core/theme.dart';
import 'screens/app_shell.dart';
import 'screens/login_screen.dart';
import 'screens/onboarding/dashboard_setup.dart';
import 'screens/onboarding/intro_flow.dart';
import 'screens/onboarding/motion_splash.dart';
import 'screens/onboarding/questionnaire_flow.dart';

const kSupabaseUrl = 'https://lxfgczdincyjtmfpyecm.supabase.co';
const kSupabaseKey = 'sb_publishable_ldodlrj9GH7fE-o7_OzNog_NNVOeZ4x';

const kOnboardingDoneKey = 'onboarding_done';

/// Lets the auth gate clear any pushed routes (sign-in / sign-up)
/// once a session exists, revealing the app shell underneath.
final GlobalKey<NavigatorState> navigatorKey = GlobalKey<NavigatorState>();

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Supabase.initialize(url: kSupabaseUrl, publishableKey: kSupabaseKey);
  runApp(const CodyouApp());
}

class CodyouApp extends StatelessWidget {
  const CodyouApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'COD YOU',
      debugShowCheckedModeBanner: false,
      theme: buildAppTheme(),
      navigatorKey: navigatorKey,
      // The merchant app is Arabic / right-to-left; the onboarding and auth
      // screens force LTR internally to match their designs.
      builder: (context, child) => Directionality(
        textDirection: TextDirection.rtl,
        child: child ?? const SizedBox.shrink(),
      ),
      home: const AuthGate(),
    );
  }
}

/// Routes between the first-launch onboarding flow (animated motion splash,
/// intro slides, questionnaire, dashboard preparing/ready), the sign-in
/// screen, and the signed-in app shell.
class AuthGate extends StatefulWidget {
  const AuthGate({super.key});

  @override
  State<AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<AuthGate> {
  bool _restored = false;
  bool _onboarded = false;
  Session? _session;

  /// 0 motion splash · 1 intro slides · 2 questionnaire · 3 preparing · 4 ready
  int _stage = 0;

  @override
  void initState() {
    super.initState();
    _restore();
    Supabase.instance.client.auth.onAuthStateChange.listen((state) {
      if (!mounted) return;
      setState(() => _session = state.session);
    });
  }

  Future<void> _restore() async {
    final prefs = await SharedPreferences.getInstance();
    final response = await Supabase.instance.client.auth.getSession();
    if (!mounted) return;
    setState(() {
      _onboarded = prefs.getBool(kOnboardingDoneKey) ?? false;
      _session = response;
      _restored = true;
    });
  }

  Future<void> _completeOnboarding() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(kOnboardingDoneKey, true);
    } catch (_) {}
    if (mounted) setState(() => _onboarded = true);
  }

  /// Drop pushed sign-in / sign-up routes so the shell is visible.
  void _revealShell() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      navigatorKey.currentState?.popUntil((route) => route.isFirst);
    });
  }

  Widget _onboarding() {
    return switch (_stage) {
      0 => MotionSplash(onFinished: () => setState(() => _stage = 1)),
      1 => IntroFlow(onFinished: () => setState(() => _stage = 2)),
      2 => QuestionnaireFlow(
        onFinished: (answers) async {
          try {
            final prefs = await SharedPreferences.getInstance();
            await prefs.setString('onboarding_answers', jsonEncode(answers));
          } catch (_) {}
          if (mounted) setState(() => _stage = 3);
        },
        onBack: () => setState(() => _stage = 1),
      ),
      3 => PreparingScreen(onFinished: () => setState(() => _stage = 4)),
      _ => DashboardReadyScreen(
        onFinished: _completeOnboarding,
        onBack: () => setState(() => _stage = 3),
      ),
    };
  }

  @override
  Widget build(BuildContext context) {
    if (!_restored) {
      return Scaffold(
        backgroundColor: BrandColors.surface,
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              SizedBox(
                width: 72,
                height: 72,
                child: SvgPicture.asset('assets/onboarding/logo_shield.svg'),
              ),
              const SizedBox(height: 16),
              Text(
                'COD YOU',
                style: alex(
                  size: 28,
                  weight: FontWeight.w800,
                  color: BrandColors.onSurface,
                ),
              ),
            ],
          ),
        ),
      );
    }
    if (_session != null) {
      _revealShell();
      return const AppShell();
    }
    if (!_onboarded) return _onboarding();
    return const LoginScreen();
  }
}

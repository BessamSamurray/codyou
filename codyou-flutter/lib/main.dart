import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'core/theme.dart';
import 'screens/app_shell.dart';
import 'screens/login_screen.dart';
import 'screens/onboarding/welcome_flow.dart';

const kSupabaseUrl = 'https://lxfgczdincyjtmfpyecm.supabase.co';
const kSupabaseKey = 'sb_publishable_ldodlrj9GH7fE-o7_OzNog_NNVOeZ4x';

const kOnboardingDoneKey = 'onboarding_done';

/// Lets the auth gate clear any pushed routes (get started / login / signup)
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
      // The whole app is Arabic / right-to-left.
      builder: (context, child) => Directionality(
        textDirection: TextDirection.rtl,
        child: child ?? const SizedBox.shrink(),
      ),
      home: const AuthGate(),
    );
  }
}

/// Shows a splash until the stored session is restored, then routes to the
/// login screen or the app shell.
class AuthGate extends StatefulWidget {
  const AuthGate({super.key});

  @override
  State<AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<AuthGate> {
  bool _restored = false;
  bool _onboarded = false;
  Session? _session;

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

  /// Marks the welcome flow as seen so it only shows on first launch.
  Future<void> _completeOnboarding() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(kOnboardingDoneKey, true);
    if (mounted) setState(() => _onboarded = true);
  }

  /// Drop get-started / login / signup routes so the shell is visible.
  void _revealShell() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      navigatorKey.currentState?.popUntil((route) => route.isFirst);
    });
  }

  @override
  Widget build(BuildContext context) {
    if (!_restored) {
      return const Scaffold(
        backgroundColor: BrandColors.surface,
        body: Center(
          child: Text('COD YOU', style: TextStyle(fontSize: 34, fontWeight: FontWeight.w800)),
        ),
      );
    }
    if (_session != null) {
      _revealShell();
      return const AppShell();
    }
    if (!_onboarded) return WelcomeFlow(onFinished: _completeOnboarding);
    return const LoginScreen();
  }
}

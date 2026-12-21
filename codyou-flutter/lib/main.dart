import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'core/theme.dart';
import 'screens/app_shell.dart';
import 'screens/login_screen.dart';

const kSupabaseUrl = 'https://lxfgczdincyjtmfpyecm.supabase.co';
const kSupabaseKey = 'sb_publishable_ldodlrj9GH7fE-o7_OzNog_NNVOeZ4x';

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
    final response = await Supabase.instance.client.auth.getSession();
    if (!mounted) return;
    setState(() {
      _session = response;
      _restored = true;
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
    if (_session == null) return const LoginScreen();
    return const AppShell();
  }
}

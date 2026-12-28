import 'package:material_ui/material_ui.dart';

import 'core/theme.dart';
import 'screens/onboarding/intro_flow.dart';

void main() => runApp(const CodyouApp());

/// A trimmed build of the COD YOU iOS app: the three intro slides exported
/// from Stitch (confirm / deliver / profit), English and left-to-right to
/// match the designs 1:1.
class CodyouApp extends StatelessWidget {
  const CodyouApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'COD YOU',
      debugShowCheckedModeBanner: false,
      theme: buildAppTheme(),
      // The designs are English + left-to-right, so the flow is laid out LTR.
      home: const Directionality(
        textDirection: TextDirection.ltr,
        child: IntroFlow(),
      ),
    );
  }
}

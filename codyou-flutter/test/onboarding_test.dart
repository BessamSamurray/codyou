import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:codyou/core/theme.dart';
import 'package:codyou/screens/onboarding/welcome_flow.dart';

void main() {
  Future<void> pumpFlow(WidgetTester tester, {required VoidCallback onFinished}) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: buildAppTheme(),
        builder: (context, child) =>
            Directionality(textDirection: TextDirection.rtl, child: child!),
        home: WelcomeFlow(onFinished: onFinished),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('welcome flow shows the first slide with its dots', (tester) async {
    var finished = false;
    await pumpFlow(tester, onFinished: () => finished = true);

    expect(find.text('كل طلباتك في مكان واحد'), findsOneWidget);
    expect(find.text('استقبل الطلبات من متجرك أو موقعك أو يدويًا، وتابعها من هاتفك.'),
        findsOneWidget);
    expect(find.text('تخطي'), findsOneWidget);
    expect(find.text('التالي'), findsOneWidget);

    // تخطي marks onboarding as seen and opens the get-started screen.
    await tester.tap(find.text('تخطي'));
    await tester.pumpAndSettle();

    expect(finished, isTrue);
    expect(find.text('ابدأ مع COD YOU'), findsOneWidget);
    expect(find.text('Continue with Email'), findsOneWidget);
    expect(find.text('لديك حساب؟'), findsOneWidget);
  });

  testWidgets('التالي walks through every slide to the notifications CTA',
      (tester) async {
    var finished = false;
    await pumpFlow(tester, onFinished: () => finished = true);

    for (final title in [
      'اشحن مع شركات التوصيل',
      'اعرف أرباحك الحقيقية',
      'لا يفوتك أي طلب',
    ]) {
      await tester.tap(find.text('التالي'));
      await tester.pumpAndSettle();
      expect(find.text(title), findsOneWidget);
    }

    // Last slide swaps the button pair.
    expect(find.text('تفعيل الإشعارات'), findsOneWidget);
    expect(find.text('ليس الآن'), findsOneWidget);

    await tester.tap(find.text('ليس الآن'));
    await tester.pumpAndSettle();
    expect(finished, isTrue);
    expect(find.text('ابدأ مع COD YOU'), findsOneWidget);
  });
}

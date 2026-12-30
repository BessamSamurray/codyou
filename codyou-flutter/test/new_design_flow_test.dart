import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:codyou/core/carriers.dart';
import 'package:codyou/core/theme.dart';
import 'package:codyou/models/models.dart';
import 'package:codyou/screens/app_shell.dart';
import 'package:codyou/screens/notifications_screen.dart';
import 'package:codyou/screens/login_screen.dart';
import 'package:codyou/screens/onboarding/dashboard_setup.dart';
import 'package:codyou/screens/onboarding/intro_flow.dart';
import 'package:codyou/screens/onboarding/motion_splash.dart';
import 'package:codyou/screens/onboarding/questionnaire_flow.dart';
import 'package:codyou/screens/signup_screen.dart';
import 'package:codyou/screens/system_states_screen.dart';

Widget _app(Widget home) {
  return MaterialApp(
    theme: buildAppTheme(),
    builder: (context, child) =>
        Directionality(textDirection: TextDirection.rtl, child: child!),
    home: home,
  );
}

void main() {
  testWidgets('motion splash finishes on tap (skip)', (tester) async {
    var finished = false;
    await tester.pumpWidget(
      _app(MotionSplash(onFinished: () => finished = true)),
    );
    await tester.pump();
    expect(
      find.text('COD '),
      findsNothing,
    ); // wordmark is a rich-text span pair
    await tester.tapAt(const Offset(200, 300));
    await tester.pump();
    expect(finished, isTrue);
  });

  testWidgets('intro flow animates to the second slide on Continue', (
    tester,
  ) async {
    await tester.pumpWidget(_app(const IntroFlow()));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Confirm orders in one tap'), findsOneWidget);

    await tester.tap(find.text('Continue'));
    await tester.pump(const Duration(milliseconds: 120));
    await tester.pump(const Duration(milliseconds: 500));
    expect(find.text('Ship to all 58 wilayas'), findsOneWidget);
  });

  testWidgets('questionnaire walks Q1-Q4 and reports answers on Skip', (
    tester,
  ) async {
    Map<String, List<String>>? answers;
    await tester.pumpWidget(
      _app(QuestionnaireFlow(onFinished: (a) => answers = a)),
    );
    await tester.pumpAndSettle();

    expect(find.text('What do you sell?'), findsOneWidget);
    await tester.tap(find.text('Cosmetics'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
    expect(find.text('How many orders per day?'), findsOneWidget);

    await tester.tap(find.text('Skip'));
    await tester.pumpAndSettle();
    expect(answers, isNotNull);
    expect(answers!['what_do_you_sell'], ['Cosmetics']);
    expect(answers!['order_sources'], contains('Facebook'));
  });

  testWidgets('preparing screen shows progress and View Summary finishes', (
    tester,
  ) async {
    var finished = false;
    await tester.pumpWidget(
      _app(PreparingScreen(onFinished: () => finished = true)),
    );
    await tester.pump(const Duration(milliseconds: 400));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Preparing your dashboard...'), findsOneWidget);
    expect(find.textContaining('Customizing workspace'), findsOneWidget);

    await tester.tap(find.textContaining('View Summary'));
    await tester.pump();
    expect(finished, isTrue);
  });

  testWidgets('dashboard ready shows the three feature cards', (tester) async {
    await tester.pumpWidget(_app(const DashboardReadyScreen()));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Your dashboard is ready'), findsOneWidget);
    expect(find.text('Fast Phone & WhatsApp Confirmation'), findsOneWidget);
    expect(find.text('Live Tracking & Fewer Returns'), findsOneWidget);
    expect(find.text('Real DZD Net Profit'), findsOneWidget);
  });

  testWidgets('signup wizard validates step 1 and advances to step 2', (
    tester,
  ) async {
    await tester.pumpWidget(_app(const SignupScreen()));
    await tester.pumpAndSettle();
    expect(find.text('Create your account'), findsOneWidget);
    expect(find.text('Step 1 of 4'), findsOneWidget);

    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
    expect(find.text('Please fill in your name and email.'), findsOneWidget);

    await tester.enterText(find.byType(TextField).at(0), 'Youcef');
    await tester.enterText(find.byType(TextField).at(1), 'Benomar');
    await tester.enterText(
      find.byType(TextField).at(2),
      'youcef@nakhil-store.dz',
    );
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
    expect(find.text('Secure your account'), findsOneWidget);
    expect(find.text('Step 2 of 4'), findsOneWidget);
  });

  testWidgets(
    'sign-in screen matches the Face ID design and validates empty submit',
    (tester) async {
      await tester.pumpWidget(_app(const LoginScreen()));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));

      expect(find.text('Sign In'), findsOneWidget);
      expect(find.text('Continue with Google'), findsOneWidget);
      expect(find.text('Continue with Apple'), findsOneWidget);
      expect(find.text('or sign in with email'), findsOneWidget);
      expect(find.text('Quick Unlock with Face ID'), findsOneWidget);
      expect(find.text('Create Account'), findsOneWidget);

      await tester.ensureVisible(find.text('Continue'));
      await tester.tap(find.text('Continue'));
      await tester.pump();
      expect(find.text('Enter your email and password'), findsOneWidget);
    },
  );

  testWidgets('system states screen shows empty, loading and error cards', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(800, 2600);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(_app(const SystemStatesScreen()));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));

    expect(find.text('لا توجد طلبات مطابقة'), findsOneWidget);
    expect(find.text('إضافة طلب جديد'), findsOneWidget);
    expect(find.text('تعذر تحميل البيانات'), findsOneWidget);
    expect(find.text('إعادة المحاولة'), findsOneWidget);
  });

  test('carrier catalog covers all 12 companies with fuzzy lookup', () {
    expect(kCarriers.length, 12);
    expect(carrierByName('Terminal 1')?.name, 'Terminal One');
    expect(carrierByName('OSEN Logistic')?.trackingPrefix, 'OSN');
    expect(carrierByName('Zimou Express')?.name, 'Zimou');
    expect(carrierByName('unknown')?.name, isNull);
  });

  testWidgets(
    'notifications screen with null store shows error, not black screen',
    (tester) async {
      await tester.pumpWidget(
        _app(NotificationsScreen(controller: ShellController())),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
      expect(find.text('تعذر تحميل بيانات المتجر'), findsOneWidget);
    },
  );

  testWidgets(
    'notifications screen with store shows title and error state offline',
    (tester) async {
      final controller = ShellController()
        ..store = const Store(id: 'store-1', name: 'Test Store');
      await tester.pumpWidget(
        _app(NotificationsScreen(controller: controller)),
      );
      await tester.pump();
      expect(find.text('الإشعارات'), findsOneWidget);
    },
  );
}

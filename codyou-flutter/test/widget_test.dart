import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:codyou/core/theme.dart';
import 'package:codyou/core/formatters.dart';

void main() {
  testWidgets('app theme builds with the COD YOU palette', (tester) async {
    final theme = buildAppTheme();

    expect(theme.useMaterial3, isTrue);
    expect(theme.colorScheme.primary, BrandColors.primary);
    expect(theme.scaffoldBackgroundColor, BrandColors.surface);
    expect(theme.textTheme.headlineLarge?.fontFamily, isNotNull);

    // Render a tiny surface to make sure the theme produces valid widgets.
    await tester.pumpWidget(
      MaterialApp(
        theme: theme,
        builder: (context, child) =>
            Directionality(textDirection: TextDirection.rtl, child: child!),
        home: const Scaffold(body: Text('COD YOU')),
      ),
    );
    expect(find.text('COD YOU'), findsOneWidget);
  });

  test('formatters produce merchant-facing labels', () {
    expect(formatDA(148500), '148,500 دج');
    expect(orderNumber('8492'), '#8492');
    expect(wilayaLabel('16'), '16 · الجزائر');
    expect(wilayaLabel('31'), '31 · وهران');
    expect(phoneDigits('0554 12 89 43'), '0554128943');
    expect(formatPhone('0554128943'), '0554 12 89 43');
  });
}

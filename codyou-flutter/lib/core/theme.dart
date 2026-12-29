import 'package:material_ui/material_ui.dart';
import 'package:google_fonts/google_fonts.dart';

/// Design tokens extracted from the Stitch iOS designs (COD YOU).
class BrandColors {
  static const primary = Color(0xFF2C6E49);
  static const onPrimary = Color(0xFFFFFFFF);
  static const primaryContainer = Color(0xFFADF2C3);
  static const onPrimaryContainer = Color(0xFF002110);

  static const accent = Color(0xFF52B788);
  static const onAccent = Color(0xFF002113);
  static const accentContainer = Color(0xFFBFFFDA);
  static const onAccentContainer = Color(0xFF002113);

  static const surface = Color(0xFFFAFDF7);
  static const surfaceLowest = Color(0xFFFFFFFF);
  static const surfaceLow = Color(0xFFEFF2EC);
  static const surfaceContainer = Color(0xFFE1E3DE);
  static const onSurface = Color(0xFF191C19);
  static const onSurfaceVariant = Color(0xFF404942);
  static const outline = Color(0xFF707971);
  static const outlineVariant = Color(0xFFDBE5DB);

  static const success = Color(0xFF286A46);
  static const successContainer = Color(0xFFC1FFD4);
  static const onSuccessContainer = Color(0xFF002110);

  static const warning = Color(0xFF8C5000);
  static const warningContainer = Color(0xFFFFDCBA);
  static const onWarningContainer = Color(0xFF2D1600);

  static const error = Color(0xFFBA1A1A);
  static const errorContainer = Color(0xFFFFDAD6);
  static const onErrorContainer = Color(0xFF410002);
}

/// Alexandria for headings/titles/numbers, IBM Plex Sans Arabic for body/labels.
TextStyle alex({
  double? size,
  FontWeight? weight,
  double? height,
  Color? color,
  double? spacing,
  TextDecoration? decoration,
}) {
  return GoogleFonts.alexandria(
    fontSize: size,
    fontWeight: weight,
    height: height,
    color: color,
    letterSpacing: spacing,
    decoration: decoration,
  );
}

TextStyle plex({
  double? size,
  FontWeight? weight,
  double? height,
  Color? color,
  double? spacing,
  TextDecoration? decoration,
}) {
  return GoogleFonts.ibmPlexSansArabic(
    fontSize: size,
    fontWeight: weight,
    height: height,
    color: color,
    letterSpacing: spacing,
    decoration: decoration,
  );
}

/// Plus Jakarta Sans for the English LTR onboarding/auth screens.
TextStyle enHead({
  double? size,
  FontWeight? weight,
  double? height,
  Color? color,
  double? spacing,
}) {
  return GoogleFonts.plusJakartaSans(
    fontSize: size,
    fontWeight: weight,
    height: height,
    color: color,
    letterSpacing: spacing,
  );
}

/// Inter for body copy on the English LTR onboarding/auth screens.
TextStyle enBody({
  double? size,
  FontWeight? weight,
  double? height,
  Color? color,
}) {
  return GoogleFonts.inter(
    fontSize: size,
    fontWeight: weight,
    height: height,
    color: color,
  );
}

/// Red Hat Mono, used for prices, order numbers and phone numbers.
TextStyle mono({
  double? size,
  FontWeight? weight,
  double? height,
  Color? color,
  double? spacing,
}) {
  return GoogleFonts.redHatMono(
    fontSize: size,
    fontWeight: weight,
    height: height,
    color: color,
    letterSpacing: spacing,
  );
}

TextTheme _buildTextTheme() {
  return TextTheme(
    displayLarge: alex(size: 40, weight: FontWeight.w800, height: 48 / 40),
    displayMedium: alex(size: 28, weight: FontWeight.w800, height: 36 / 28),
    displaySmall: alex(size: 24, weight: FontWeight.w800, height: 32 / 24),
    headlineLarge: alex(size: 34, weight: FontWeight.w700, height: 42 / 34),
    headlineMedium: alex(size: 24, weight: FontWeight.w700, height: 32 / 24),
    headlineSmall: alex(size: 20, weight: FontWeight.w700, height: 28 / 20),
    titleLarge: alex(size: 18, weight: FontWeight.w700, height: 26 / 18),
    titleMedium: alex(size: 16, weight: FontWeight.w700, height: 24 / 16),
    titleSmall: alex(size: 14, weight: FontWeight.w700, height: 20 / 14),
    bodyLarge: plex(size: 16, weight: FontWeight.w400, height: 24 / 16),
    bodyMedium: plex(size: 14, weight: FontWeight.w400, height: 22 / 14),
    bodySmall: plex(size: 12, weight: FontWeight.w400, height: 16 / 12),
    labelLarge: plex(size: 14, weight: FontWeight.w700, height: 20 / 14),
    labelMedium: plex(size: 12, weight: FontWeight.w700, height: 16 / 12),
    labelSmall: plex(size: 11, weight: FontWeight.w500, height: 14 / 11),
  );
}

ThemeData buildAppTheme() {
  const scheme = ColorScheme(
    brightness: Brightness.light,
    primary: BrandColors.primary,
    onPrimary: BrandColors.onPrimary,
    primaryContainer: BrandColors.primaryContainer,
    onPrimaryContainer: BrandColors.onPrimaryContainer,
    secondary: BrandColors.accent,
    onSecondary: BrandColors.onAccent,
    secondaryContainer: BrandColors.accentContainer,
    onSecondaryContainer: BrandColors.onAccentContainer,
    tertiary: BrandColors.success,
    onTertiary: BrandColors.onPrimary,
    tertiaryContainer: BrandColors.successContainer,
    onTertiaryContainer: BrandColors.onPrimaryContainer,
    error: BrandColors.error,
    onError: BrandColors.onPrimary,
    errorContainer: BrandColors.errorContainer,
    onErrorContainer: BrandColors.onErrorContainer,
    surface: BrandColors.surface,
    onSurface: BrandColors.onSurface,
    onSurfaceVariant: BrandColors.onSurfaceVariant,
    surfaceContainerLowest: BrandColors.surfaceLowest,
    surfaceContainerLow: BrandColors.surfaceLow,
    surfaceContainer: BrandColors.surfaceContainer,
    surfaceContainerHigh: BrandColors.surfaceContainer,
    surfaceContainerHighest: BrandColors.outlineVariant,
    outline: BrandColors.outline,
    outlineVariant: BrandColors.outlineVariant,
    shadow: Color(0xFF000000),
    inverseSurface: BrandColors.onSurface,
    onInverseSurface: BrandColors.surface,
    inversePrimary: BrandColors.primaryContainer,
    scrim: Color(0xFF000000),
  );

  final base = ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: BrandColors.surface,
    splashFactory: InkRipple.splashFactory,
  );

  return base.copyWith(
    textTheme: _buildTextTheme(),
    appBarTheme: AppBarTheme(
      backgroundColor: BrandColors.surfaceLowest,
      foregroundColor: BrandColors.onSurface,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: alex(
        size: 24,
        weight: FontWeight.w700,
        height: 32 / 24,
        color: BrandColors.onSurface,
      ),
    ),
    cardTheme: CardThemeData(
      color: BrandColors.surfaceLowest,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: BrandColors.outlineVariant),
      ),
    ),
    dividerTheme: const DividerThemeData(
      color: BrandColors.outlineVariant,
      thickness: 1,
      space: 1,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: BrandColors.surfaceLowest,
      hintStyle: plex(size: 14, color: BrandColors.onSurfaceVariant),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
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
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: BrandColors.onSurface,
      contentTextStyle: plex(size: 14, color: BrandColors.surfaceLowest),
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: BrandColors.primary,
        foregroundColor: BrandColors.onPrimary,
        textStyle: alex(size: 14, weight: FontWeight.w700),
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: BrandColors.onSurface,
        side: const BorderSide(color: BrandColors.outlineVariant),
        textStyle: alex(size: 14, weight: FontWeight.w700),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: ButtonStyle(
        backgroundColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.selected)
              ? BrandColors.surfaceLowest
              : BrandColors.surfaceLow,
        ),
        foregroundColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.selected)
              ? BrandColors.primary
              : BrandColors.onSurfaceVariant,
        ),
        side: WidgetStateProperty.all(
          const BorderSide(color: BrandColors.outlineVariant),
        ),
        textStyle: WidgetStateProperty.all(
          alex(size: 12, weight: FontWeight.w700),
        ),
      ),
    ),
  );
}

import 'package:flutter_svg/flutter_svg.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme.dart';

// The three iOS intro slides (confirm / deliver / profit) from the Stitch
// export. The app is English + left-to-right to match the designs 1:1.
//
// Fonts follow the design tokens: Plus Jakarta Sans for headings, Inter for
// body copy and Red Hat Mono for numbers.

TextStyle _jakarta({
  double? size,
  FontWeight? weight,
  double? height,
  double? spacing,
  Color? color,
}) {
  return GoogleFonts.plusJakartaSans(
    fontSize: size,
    fontWeight: weight,
    height: height,
    letterSpacing: spacing,
    color: color,
  );
}

TextStyle _inter({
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

TextStyle _mono({
  double? size,
  FontWeight? weight,
  double? height,
  Color? color,
}) {
  return GoogleFonts.redHatMono(
    fontSize: size,
    fontWeight: weight,
    height: height,
    color: color,
  );
}

/// Carrier marks shown in the "69 wilayas" card.
const _carriers = <String>[
  'assets/onboarding/carrier_zr_express.png',
  'assets/onboarding/carrier_yalidine.png',
  'assets/onboarding/carrier_maystro.png',
  'assets/onboarding/carrier_ecotrack.png',
  'assets/onboarding/carrier_noest.png',
  'assets/onboarding/carrier_guepex.png',
];

/// Per-slide artwork motion from the design CSS keyframes.
enum _SlideMotion { mascot, scooter, celebrate }

class _IntroSlide {
  final String illustration;
  final String title;
  final String body;
  final String cta;
  final Widget card;
  final _SlideMotion motion;
  final List<Widget> decorations;

  const _IntroSlide({
    required this.illustration,
    required this.title,
    required this.body,
    required this.cta,
    required this.card,
    required this.motion,
    this.decorations = const <Widget>[],
  });
}

const _slides = <_IntroSlide>[
  _IntroSlide(
    illustration: 'assets/onboarding/intro_confirm.png',
    title: 'Confirm orders in one tap',
    body: 'AI call scripts and instant WhatsApp checks filter fake orders before you ship.',
    cta: 'Continue',
    card: _ConfirmCard(),
    motion: _SlideMotion.mascot,
    decorations: <Widget>[
      Positioned.fill(
        child: Center(child: _RadarRing(color: Color(0x332C6E49))),
      ),
      Positioned.fill(
        child: Center(
          child: _RadarRing(color: Color(0x4052B788), delayMs: 1400),
        ),
      ),
      Positioned(
        left: 0,
        top: 24,
        child: _FloatBadge(
          dx: -5,
          dy: -9,
          durationMs: 3400,
          child: _Badge(
            icon: Icons.verified,
            background: BrandColors.surfaceLowest,
            foreground: BrandColors.primary,
            bordered: true,
          ),
        ),
      ),
      Positioned(
        right: 0,
        bottom: 32,
        child: _FloatBadge(
          dx: 6,
          dy: -7,
          durationMs: 3900,
          delayMs: 600,
          child: _Badge(
            icon: Icons.call,
            background: BrandColors.primary,
            foreground: BrandColors.onPrimary,
          ),
        ),
      ),
    ],
  ),
  _IntroSlide(
    illustration: 'assets/onboarding/intro_deliver.png',
    title: 'Ship to all 69 wilayas',
    body: 'Dispatch parcels to 8 Algerian carriers in bulk and track every delivery live.',
    cta: 'Continue',
    card: _DeliverCard(),
    motion: _SlideMotion.scooter,
    decorations: <Widget>[
      Positioned(
        left: 6,
        top: 96,
        child: _Wind(width: 32, color: Color(0x732C6E49)),
      ),
      Positioned(
        left: 0,
        top: 116,
        child: _Wind(width: 48, color: Color(0x9952B788), delayMs: 550),
      ),
      Positioned(
        left: 10,
        top: 136,
        child: _Wind(width: 24, color: Color(0x592C6E49), delayMs: 1100),
      ),
      Positioned(right: 22, top: 10, child: _PinBeacon()),
    ],
  ),
  _IntroSlide(
    illustration: 'assets/onboarding/intro_profit.png',
    title: 'Know your real DZD profit',
    body: 'Track ad spend, carrier fees, and net cash-on-delivery payouts in real time.',
    cta: 'Get Started',
    card: _ProfitCard(),
    motion: _SlideMotion.celebrate,
    decorations: <Widget>[
      Positioned(
        left: 2,
        top: 28,
        child: _FloatBadge(
          dx: 0,
          dy: -14,
          durationMs: 2800,
          scalePeak: 1.15,
          rotateDeg: 12,
          child: _Badge(
            icon: Icons.show_chart,
            background: BrandColors.accentContainer,
            foreground: BrandColors.primary,
          ),
        ),
      ),
      Positioned(
        right: 2,
        top: 40,
        child: _FloatBadge(
          dx: 0,
          dy: -12,
          durationMs: 3300,
          delayMs: 700,
          scalePeak: 1.1,
          rotateDeg: -10,
          child: _Badge(
            icon: Icons.payments,
            background: BrandColors.primary,
            foreground: BrandColors.onPrimary,
          ),
        ),
      ),
    ],
  ),
];

/// Standalone intro carousel. Calls [onFinished] when the customer taps "Skip"
/// or "Get Started" on the last slide.
class IntroFlow extends StatefulWidget {
  final VoidCallback? onFinished;
  const IntroFlow({super.key, this.onFinished});

  @override
  State<IntroFlow> createState() => _IntroFlowState();
}

class _IntroFlowState extends State<IntroFlow> {
  final _controller = PageController();
  int _index = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _finish() => widget.onFinished?.call();

  void _onPrimary() {
    if (_index >= _slides.length - 1) {
      _finish();
      return;
    }
    _controller.nextPage(
      duration: const Duration(milliseconds: 320),
      curve: Curves.easeOutCubic,
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: BrandColors.surfaceLowest,
      body: SafeArea(
        child: Column(
          children: [
            _Header(onSkip: _finish),
            Expanded(
              child: PageView.builder(
                controller: _controller,
                itemCount: _slides.length,
                onPageChanged: (i) => setState(() => _index = i),
                itemBuilder: (context, i) => _SlideView(slide: _slides[i]),
              ),
            ),
            _Footer(
              count: _slides.length,
              active: _index,
              label: _slides[_index].cta,
              onPressed: _onPrimary,
            ),
          ],
        ),
      ),
    );
  }
}

class _Header extends StatelessWidget {
  final VoidCallback onSkip;
  const _Header({required this.onSkip});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 16, 24, 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              SizedBox(
                width: 28,
                height: 28,
                child: SvgPicture.asset('assets/onboarding/intro_logo.svg'),
              ),
              const SizedBox(width: 8),
              Text(
                'COD YOU',
                style: _jakarta(
                  size: 17,
                  weight: FontWeight.w600,
                  height: 22 / 17,
                  spacing: -0.2,
                  color: BrandColors.onSurface,
                ),
              ),
            ],
          ),
          GestureDetector(
            onTap: onSkip,
            behavior: HitTestBehavior.opaque,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 2),
              child: Text(
                'Skip',
                style: _jakarta(
                  size: 17,
                  weight: FontWeight.w400,
                  height: 22 / 17,
                  color: BrandColors.primary,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SlideView extends StatelessWidget {
  final _IntroSlide slide;
  const _SlideView({required this.slide});

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) => SingleChildScrollView(
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: constraints.maxHeight),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                SizedBox(
                  width: 260,
                  height: 250,
                  child: Stack(
                    alignment: Alignment.center,
                    clipBehavior: Clip.none,
                    children: [
                      ...slide.decorations,
                      _AnimatedArtwork(
                        motion: slide.motion,
                        child: Image.asset(
                          slide.illustration,
                          width: 240,
                          height: 236,
                          fit: BoxFit.contain,
                          errorBuilder: (_, _, _) => const SizedBox.shrink(),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
                slide.card,
                const SizedBox(height: 20),
                Text(
                  slide.title,
                  textAlign: TextAlign.center,
                  style: _jakarta(
                    size: 28,
                    weight: FontWeight.w700,
                    height: 34 / 28,
                    spacing: -0.3,
                    color: BrandColors.onSurface,
                  ),
                ),
                const SizedBox(height: 8),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 305),
                  child: Text(
                    slide.body,
                    textAlign: TextAlign.center,
                    style: _inter(
                      size: 15,
                      height: 20 / 15,
                      color: BrandColors.onSurfaceVariant,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Footer extends StatelessWidget {
  final int count;
  final int active;
  final String label;
  final VoidCallback onPressed;

  const _Footer({
    required this.count,
    required this.active,
    required this.label,
    required this.onPressed,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 8, 24, 32),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              for (var i = 0; i < count; i++) _Dot(active: i == active),
            ],
          ),
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            height: 52,
            child: FilledButton(
              onPressed: onPressed,
              style: FilledButton.styleFrom(
                backgroundColor: BrandColors.primary,
                foregroundColor: BrandColors.onPrimary,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                textStyle: _jakarta(
                  size: 17,
                  weight: FontWeight.w600,
                  height: 22 / 17,
                ),
              ),
              child: Text(label),
            ),
          ),
        ],
      ),
    );
  }
}

class _Dot extends StatelessWidget {
  final bool active;
  const _Dot({required this.active});

  @override
  Widget build(BuildContext context) {
    return AnimatedContainer(
      duration: const Duration(milliseconds: 220),
      margin: const EdgeInsets.symmetric(horizontal: 4),
      width: active ? 20 : 8,
      height: 8,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(999),
        color: active ? BrandColors.primary : const Color(0x26191C19),
      ),
    );
  }
}

/// Rounded card that mirrors the iOS "live activity" banner.
class _ActivityCard extends StatelessWidget {
  final Widget child;
  const _ActivityCard({required this.child});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: BrandColors.surfaceLowest,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: BrandColors.outlineVariant),
        boxShadow: const <BoxShadow>[
          BoxShadow(
            color: Color(0x0F191C19),
            blurRadius: 24,
            offset: Offset(0, 8),
          ),
        ],
      ),
      child: child,
    );
  }
}

class _ConfirmCard extends StatelessWidget {
  const _ConfirmCard();

  @override
  Widget build(BuildContext context) {
    return _ActivityCard(
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              _PulseRing(
                child: Container(
                  width: 36,
                  height: 36,
                  alignment: Alignment.center,
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                    color: BrandColors.primaryContainer,
                  ),
                  child: const Icon(
                    Icons.check_circle,
                    size: 20,
                    color: BrandColors.primary,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Order #2834 Confirmed',
                    style: _jakarta(
                      size: 15,
                      weight: FontWeight.w600,
                      height: 20 / 15,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    'Algiers • AI Call Verified',
                    style: _inter(
                      size: 13,
                      height: 18 / 13,
                      color: BrandColors.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ],
          ),
          Text(
            '4,200 DZD',
            style: _mono(
              size: 13,
              weight: FontWeight.w600,
              height: 18 / 13,
              color: BrandColors.primary,
            ),
          ),
        ],
      ),
    );
  }
}

class _DeliverCard extends StatelessWidget {
  const _DeliverCard();

  @override
  Widget build(BuildContext context) {
    return _ActivityCard(
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              const _AvatarStack(),
              const SizedBox(width: 8),
              Text(
                'Algiers',
                style: _jakarta(
                  size: 13,
                  weight: FontWeight.w600,
                  height: 18 / 13,
                  color: BrandColors.onSurface,
                ),
              ),
            ],
          ),
          const _DashedLine(width: 48, color: BrandColors.primary),
          Text(
            '69 Wilayas',
            style: _mono(
              size: 13,
              weight: FontWeight.w600,
              height: 18 / 13,
              color: BrandColors.primary,
            ),
          ),
        ],
      ),
    );
  }
}

class _ProfitCard extends StatelessWidget {
  const _ProfitCard();

  @override
  Widget build(BuildContext context) {
    return _ActivityCard(
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Weekly Net Profit',
                style: _inter(
                  size: 13,
                  height: 18 / 13,
                  color: BrandColors.onSurfaceVariant,
                ),
              ),
              const SizedBox(height: 2),
              Row(
                crossAxisAlignment: CrossAxisAlignment.baseline,
                textBaseline: TextBaseline.alphabetic,
                children: [
                  Text(
                    '+148,500 DZD',
                    style: _mono(
                      size: 15,
                      weight: FontWeight.w600,
                      height: 20 / 15,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    '+22.4%',
                    style: _mono(
                      size: 11,
                      weight: FontWeight.w600,
                      height: 13 / 11,
                      color: BrandColors.primary,
                    ),
                  ),
                ],
              ),
            ],
          ),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: const <Widget>[
              _Bar(height: 16, color: Color(0x592C6E49)),
              SizedBox(width: 6),
              _Bar(height: 24, color: Color(0x992C6E49), delayMs: 500),
              SizedBox(width: 6),
              _Bar(height: 20, color: Color(0x802C6E49)),
              SizedBox(width: 6),
              _Bar(height: 32, color: Color(0xFF2C6E49), delayMs: 500),
            ],
          ),
        ],
      ),
    );
  }
}

class _AvatarStack extends StatelessWidget {
  const _AvatarStack();

  static const double _step = 16;
  static const double _size = 24;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: _size + (_carriers.length - 1) * _step,
      height: _size,
      child: Stack(
        children: <Widget>[
          for (var i = 0; i < _carriers.length; i++)
            Positioned(
              left: i * _step,
              child: _Avatar(asset: _carriers[i]),
            ),
        ],
      ),
    );
  }
}

class _Avatar extends StatelessWidget {
  final String asset;
  const _Avatar({required this.asset});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 24,
      height: 24,
      padding: const EdgeInsets.all(2),
      decoration: const BoxDecoration(
        shape: BoxShape.circle,
        color: BrandColors.surfaceLowest,
      ),
      child: ClipOval(
        child: Image.asset(
          asset,
          fit: BoxFit.cover,
          errorBuilder: (_, _, _) => const SizedBox.shrink(),
        ),
      ),
    );
  }
}

/// Route connector whose dashes march continuously (CSS routeDash:
/// stroke-dashoffset 32 -> 0, 1.6s linear infinite).
class _DashedLine extends StatefulWidget {
  final double width;
  final Color color;
  const _DashedLine({required this.width, required this.color});

  @override
  State<_DashedLine> createState() => _DashedLineState();
}

class _DashedLineState extends State<_DashedLine>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1600),
  )..repeat();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: widget.width,
      height: 14,
      child: AnimatedBuilder(
        animation: _controller,
        builder: (context, _) => CustomPaint(
          painter: _DashPainter(
            widget.color,
            offset: (1 - _controller.value) * 32,
          ),
        ),
      ),
    );
  }
}

class _DashPainter extends CustomPainter {
  final Color color;
  final double offset;
  const _DashPainter(this.color, {required this.offset});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 2
      ..strokeCap = StrokeCap.round;
    const dash = 5.0;
    const gap = 5.0;
    final y = size.height / 2;
    var x = -offset % (dash + gap);
    if (x > 0) x -= dash + gap;
    while (x < size.width) {
      final start = x < 0 ? 0.0 : x;
      final end = x + dash > size.width ? size.width : x + dash;
      if (end > start) canvas.drawLine(Offset(start, y), Offset(end, y), paint);
      x += dash + gap;
    }
  }

  @override
  bool shouldRepaint(covariant _DashPainter oldDelegate) =>
      oldDelegate.color != color || oldDelegate.offset != offset;
}

/// Wind streak bar drifting left and fading (CSS windStreak 1.6s ease-out,
/// staggered delays 0 / 0.55s / 1.1s).
class _Wind extends StatefulWidget {
  final double width;
  final Color color;
  final int delayMs;
  const _Wind({required this.width, required this.color, this.delayMs = 0});

  @override
  State<_Wind> createState() => _WindState();
}

class _WindState extends State<_Wind> with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: Duration(milliseconds: 1600 + widget.delayMs),
  )..repeat();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final phase = _delayedPhase(_controller.value, 1600, widget.delayMs);
    final dx = 18 - 52 * phase;
    final opacity = phase < 0.3
        ? 0.7 * (phase / 0.3)
        : 0.7 * (1 - (phase - 0.3) / 0.7);
    return Transform.translate(
      offset: Offset(dx, 0),
      child: Opacity(
        opacity: opacity.clamp(0.0, 1.0),
        child: Container(
          width: widget.width,
          height: 2.5,
          decoration: BoxDecoration(
            color: widget.color,
            borderRadius: BorderRadius.circular(2),
          ),
        ),
      ),
    );
  }
}

class _Badge extends StatelessWidget {
  final IconData icon;
  final Color background;
  final Color foreground;
  final bool bordered;
  const _Badge({
    required this.icon,
    required this.background,
    required this.foreground,
    this.bordered = false,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 36,
      height: 36,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: background,
        border: bordered ? Border.all(color: BrandColors.outlineVariant) : null,
        boxShadow: const <BoxShadow>[
          BoxShadow(
            color: Color(0x242C6E49),
            blurRadius: 16,
            offset: Offset(0, 6),
          ),
        ],
      ),
      child: Icon(icon, size: 18, color: foreground),
    );
  }
}

/// Mini profit bar pulsing from its baseline (CSS barPulse: scaleY 1 ->
/// 0.75 -> 1, 2.4s, alternate bars delayed 0.5s).
class _Bar extends StatefulWidget {
  final double height;
  final Color color;
  final int delayMs;
  const _Bar({required this.height, required this.color, this.delayMs = 0});

  @override
  State<_Bar> createState() => _BarState();
}

class _BarState extends State<_Bar> with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: Duration(milliseconds: 2400 + widget.delayMs),
  )..repeat();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final phase = _delayedPhase(_controller.value, 2400, widget.delayMs);
    final scaleY = phase < 0.5
        ? 1 - 0.25 * (phase * 2)
        : 0.75 + 0.25 * ((phase - 0.5) * 2);
    return Transform.scale(
      alignment: Alignment.bottomCenter,
      scaleY: scaleY,
      child: Container(
        width: 8,
        height: widget.height,
        decoration: BoxDecoration(
          color: widget.color,
          borderRadius: BorderRadius.circular(2),
        ),
      ),
    );
  }
}

/// Phase (0..1) of a looping CSS animation with a start delay, given a
/// controller whose duration is base + delay.
double _delayedPhase(double controllerValue, int baseMs, int delayMs) {
  final total = baseMs + delayMs;
  final elapsed = controllerValue * total;
  return ((elapsed - delayMs) / baseMs).clamp(0.0, 1.0);
}

/// Illustration artwork with the slide's looping CSS motion
/// (mascotMotion 4.4s / scooterMotion 3.2s / celebrateMotion 3.8s).
class _AnimatedArtwork extends StatefulWidget {
  final _SlideMotion motion;
  final Widget child;
  const _AnimatedArtwork({required this.motion, required this.child});

  @override
  State<_AnimatedArtwork> createState() => _AnimatedArtworkState();
}

class _AnimatedArtworkState extends State<_AnimatedArtwork>
    with SingleTickerProviderStateMixin {
  static const int _mascotMs = 4400;
  static const int _scooterMs = 3200;
  static const int _celebrateMs = 3800;

  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: Duration(
      milliseconds: switch (widget.motion) {
        _SlideMotion.mascot => _mascotMs,
        _SlideMotion.scooter => _scooterMs,
        _SlideMotion.celebrate => _celebrateMs,
      },
    ),
  )..repeat();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  // (pct, dx, dy, rotDeg, scale) stops taken from the design CSS.
  List<(double, double, double, double, double)> get _stops =>
      switch (widget.motion) {
        _SlideMotion.mascot => const [
          (0, 0, 0, 0, 1),
          (0.30, 0, -8, -0.8, 1.018),
          (0.65, 0, -3, 0.8, 1.008),
          (1, 0, 0, 0, 1),
        ],
        _SlideMotion.scooter => const [
          (0, 0, 0, 0, 1),
          (0.25, 4, -4, -1, 1),
          (0.50, 7, -1, 0.6, 1),
          (0.75, 2, -5, -0.6, 1),
          (1, 0, 0, 0, 1),
        ],
        _SlideMotion.celebrate => const [
          (0, 0, 0, 0, 1),
          (0.35, 0, -9, 0, 1.022),
          (0.70, 0, -2, 0, 1.005),
          (1, 0, 0, 0, 1),
        ],
      };

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, child) {
        final t = _controller.value;
        final stops = _stops;
        var i = 0;
        while (i < stops.length - 2 && t > stops[i + 1].$1) {
          i++;
        }
        final a = stops[i];
        final b = stops[i + 1];
        final span = (b.$1 - a.$1) == 0 ? 1.0 : (b.$1 - a.$1);
        var q = ((t - a.$1) / span).clamp(0.0, 1.0);
        q = q * q * (3 - 2 * q); // smoothstep between stops
        double lerp(double x, double y) => x + (y - x) * q;
        return Transform.translate(
          offset: Offset(lerp(a.$2, b.$2), lerp(a.$3, b.$3)),
          child: Transform.rotate(
            angle: lerp(a.$4, b.$4) * 0.0174533,
            child: Transform.scale(scale: lerp(a.$5, b.$5), child: child),
          ),
        );
      },
      child: widget.child,
    );
  }
}

/// Expanding radar ring behind the slide-1 illustration (radarPulse 2.8s,
/// second ring delayed 1.4s).
class _RadarRing extends StatefulWidget {
  final Color color;
  final int delayMs;
  const _RadarRing({required this.color, this.delayMs = 0});

  @override
  State<_RadarRing> createState() => _RadarRingState();
}

class _RadarRingState extends State<_RadarRing>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: Duration(milliseconds: 2800 + widget.delayMs),
  )..repeat();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final phase = _delayedPhase(_controller.value, 2800, widget.delayMs);
    final double scale;
    final double opacity;
    if (phase < 0.7) {
      final q = phase / 0.7;
      scale = 0.78 + 0.48 * q;
      opacity = 0.55 * (1 - q);
    } else {
      scale = 1.26;
      opacity = 0;
    }
    return Transform.scale(
      scale: scale,
      child: Opacity(
        opacity: opacity.clamp(0.0, 1.0),
        child: Container(
          width: 224,
          height: 224,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(color: widget.color, width: 2),
          ),
        ),
      ),
    );
  }
}

/// Badge floating on a small offset loop (badgeOrbitA/B, sparkFloatA/B).
class _FloatBadge extends StatefulWidget {
  final Widget child;
  final double dx;
  final double dy;
  final int durationMs;
  final int delayMs;
  final double scalePeak;
  final double rotateDeg;
  const _FloatBadge({
    required this.child,
    required this.dx,
    required this.dy,
    required this.durationMs,
    this.delayMs = 0,
    this.scalePeak = 1.06,
    this.rotateDeg = 0,
  });

  @override
  State<_FloatBadge> createState() => _FloatBadgeState();
}

class _FloatBadgeState extends State<_FloatBadge>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: Duration(milliseconds: widget.durationMs + widget.delayMs),
  )..repeat();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final phase = _delayedPhase(
      _controller.value,
      widget.durationMs,
      widget.delayMs,
    );
    final raw = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
    final q = Curves.easeInOut.transform(raw.clamp(0.0, 1.0));
    return Transform.translate(
      offset: Offset(widget.dx * q, widget.dy * q),
      child: Transform.rotate(
        angle: widget.rotateDeg * q * 0.0174533,
        child: Transform.scale(
          scale: 1 + (widget.scalePeak - 1) * q,
          child: widget.child,
        ),
      ),
    );
  }
}

/// Soft scale pulse for the confirm check (CSS pulseRing 2.2s).
class _PulseRing extends StatefulWidget {
  final Widget child;
  const _PulseRing({required this.child});

  @override
  State<_PulseRing> createState() => _PulseRingState();
}

class _PulseRingState extends State<_PulseRing>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2200),
  )..repeat();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final phase = _controller.value;
    final q = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
    return Transform.scale(
      scale: 1 + 0.12 * q,
      child: Opacity(opacity: 0.92 + 0.08 * q, child: widget.child),
    );
  }
}

/// Expanding beacon ring at the map pin (CSS pinBeacon 2.2s).
class _PinBeacon extends StatefulWidget {
  const _PinBeacon();

  @override
  State<_PinBeacon> createState() => _PinBeaconState();
}

class _PinBeaconState extends State<_PinBeacon>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2200),
  )..repeat();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final phase = Curves.easeOut.transform(_controller.value);
    return Transform.scale(
      scale: 0.5 + 1.4 * phase,
      child: Opacity(
        opacity: (0.75 * (1 - phase)).clamp(0.0, 1.0),
        child: Container(
          width: 48,
          height: 48,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(
              color: BrandColors.primary.withValues(alpha: 0.5),
              width: 2,
            ),
          ),
        ),
      ),
    );
  }
}

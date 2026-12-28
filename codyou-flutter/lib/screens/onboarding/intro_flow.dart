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

/// Carrier marks shown in the "58 wilayas" card.
const _carriers = <String>[
  'assets/onboarding/carrier_zr_express.png',
  'assets/onboarding/carrier_yalidine.png',
  'assets/onboarding/carrier_maystro.png',
  'assets/onboarding/carrier_ecotrack.png',
  'assets/onboarding/carrier_noest.png',
  'assets/onboarding/carrier_guepex.png',
];

class _IntroSlide {
  final String illustration;
  final String title;
  final String body;
  final String cta;
  final Widget card;
  final List<Widget> decorations;

  const _IntroSlide({
    required this.illustration,
    required this.title,
    required this.body,
    required this.cta,
    required this.card,
    this.decorations = const <Widget>[],
  });
}

const _slides = <_IntroSlide>[
  _IntroSlide(
    illustration: 'assets/onboarding/intro_confirm.png',
    title: 'Confirm orders in one tap',
    body:
        'AI call scripts and instant WhatsApp checks filter fake orders before you ship.',
    cta: 'Continue',
    card: _ConfirmCard(),
    decorations: <Widget>[
      Positioned.fill(child: Center(child: _Ring(size: 224, color: Color(0x332C6E49)))),
      Positioned.fill(child: Center(child: _Ring(size: 224, color: Color(0x4052B788)))),
      Positioned(
        left: 0,
        top: 24,
        child: _Badge(
          icon: Icons.verified,
          background: BrandColors.surfaceLowest,
          foreground: BrandColors.primary,
          bordered: true,
        ),
      ),
      Positioned(
        right: 0,
        bottom: 32,
        child: _Badge(
          icon: Icons.call,
          background: BrandColors.primary,
          foreground: BrandColors.onPrimary,
        ),
      ),
    ],
  ),
  _IntroSlide(
    illustration: 'assets/onboarding/intro_deliver.png',
    title: 'Ship to all 58 wilayas',
    body:
        'Dispatch parcels to 8 Algerian carriers in bulk and track every delivery live.',
    cta: 'Continue',
    card: _DeliverCard(),
    decorations: <Widget>[
      Positioned(left: 6, top: 96, child: _Wind(width: 32, color: Color(0x732C6E49))),
      Positioned(left: 0, top: 116, child: _Wind(width: 48, color: Color(0x9952B788))),
      Positioned(left: 10, top: 136, child: _Wind(width: 24, color: Color(0x592C6E49))),
    ],
  ),
  _IntroSlide(
    illustration: 'assets/onboarding/intro_profit.png',
    title: 'Know your real DZD profit',
    body:
        'Track ad spend, carrier fees, and net cash-on-delivery payouts in real time.',
    cta: 'Get Started',
    card: _ProfitCard(),
    decorations: <Widget>[
      Positioned(
        left: 2,
        top: 28,
        child: _Badge(
          icon: Icons.show_chart,
          background: BrandColors.accentContainer,
          foreground: BrandColors.primary,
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
    return Padding(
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
                Image.asset(
                  slide.illustration,
                  width: 240,
                  height: 236,
                  fit: BoxFit.contain,
                  errorBuilder: (_, __, ___) => const SizedBox.shrink(),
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
          BoxShadow(color: Color(0x0F191C19), blurRadius: 24, offset: Offset(0, 8)),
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
              const Container(
                width: 36,
                height: 36,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: BrandColors.primaryContainer,
                ),
                child: Icon(
                  Icons.check_circle,
                  size: 20,
                  color: BrandColors.primary,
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
            '58 Wilayas',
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
              _Bar(height: 24, color: Color(0x992C6E49)),
              SizedBox(width: 6),
              _Bar(height: 20, color: Color(0x802C6E49)),
              SizedBox(width: 6),
              _Bar(height: 32, color: Color(0xFF2C6E49)),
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
            Positioned(left: i * _step, child: _Avatar(asset: _carriers[i])),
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
          errorBuilder: (_, __, ___) => const SizedBox.shrink(),
        ),
      ),
    );
  }
}

class _DashedLine extends StatelessWidget {
  final double width;
  final Color color;
  const _DashedLine({required this.width, required this.color});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: width,
      height: 14,
      child: CustomPaint(painter: _DashPainter(color)),
    );
  }
}

class _DashPainter extends CustomPainter {
  final Color color;
  const _DashPainter(this.color);

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 2
      ..strokeCap = StrokeCap.round;
    const dash = 5.0;
    const gap = 5.0;
    final y = size.height / 2;
    var x = 0.0;
    while (x < size.width) {
      final end = x + dash > size.width ? size.width : x + dash;
      canvas.drawLine(Offset(x, y), Offset(end, y), paint);
      x += dash + gap;
    }
  }

  @override
  bool shouldRepaint(covariant _DashPainter oldDelegate) =>
      oldDelegate.color != color;
}

class _Ring extends StatelessWidget {
  final double size;
  final Color color;
  const _Ring({required this.size, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: color, width: 2),
      ),
    );
  }
}

class _Wind extends StatelessWidget {
  final double width;
  final Color color;
  const _Wind({required this.width, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      height: 2.5,
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(2),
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
          BoxShadow(color: Color(0x242C6E49), blurRadius: 16, offset: Offset(0, 6)),
        ],
      ),
      child: Icon(icon, size: 18, color: foreground),
    );
  }
}

class _Bar extends StatelessWidget {
  final double height;
  final Color color;
  const _Bar({required this.height, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 8,
      height: height,
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(2),
      ),
    );
  }
}

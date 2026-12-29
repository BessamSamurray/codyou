import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme.dart';

/// App intro motion graphic (Stitch "COD YOU — App Intro Motion Graphic").
///
/// Timeline recreated from the design's CSS (total 3550ms loop in the web
/// preview; here it plays once and calls [onFinished] when the white
/// curtain completes):
/// - 0.05s emblem spring (scale .52 -> 1.07 -> 1, rise 16px -> 0)
/// - 0.22s parcel snap inside the emblem, 0.36s mint wing slice
/// - 0.58s iris wipe mint -> deep emerald radial (circle 0% -> 125%)
/// - 0.62s emblem lift (scale .92, rise 6px), 0.65s ambient glow in
/// - 0.72s wordmark rise inside its mask, 1.1s replay pill fades in
/// - 2.55s white curtain slides up (top radius 36 -> 0), 2.95s dot pulse
///
/// Tapping anywhere skips to the next screen.
class MotionSplash extends StatefulWidget {
  final VoidCallback? onFinished;
  const MotionSplash({super.key, this.onFinished});

  @override
  State<MotionSplash> createState() => _MotionSplashState();
}

class _MotionSplashState extends State<MotionSplash>
    with SingleTickerProviderStateMixin {
  static const int _totalMs = 3550;

  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: _totalMs),
  )..forward();

  bool _finished = false;

  @override
  void initState() {
    super.initState();
    _controller.addStatusListener((status) {
      if (status == AnimationStatus.completed) _finish();
    });
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _finish() {
    if (_finished) return;
    _finished = true;
    widget.onFinished?.call();
  }

  /// Segment progress (0..1) for a CSS animation starting at [startMs]
  /// lasting [durationMs], from the master controller value.
  double _seg(double t, double startMs, double durationMs) {
    final elapsed = t * _totalMs;
    return ((elapsed - startMs) / durationMs).clamp(0.0, 1.0);
  }

  double _easeOut(double p) => Curves.easeOutCubic.transform(p);

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.ltr,
      child: GestureDetector(
        onTap: _finish,
        behavior: HitTestBehavior.opaque,
        child: AnimatedBuilder(
          animation: _controller,
          builder: (context, _) {
            final t = _controller.value;
            return _stage(context, t);
          },
        ),
      ),
    );
  }

  Widget _stage(BuildContext context, double t) {
    final size = MediaQuery.of(context).size;

    // Iris wipe (mint -> deep emerald), 0.58s + 0.72s.
    final iris = Curves.easeInOutCubic.transform(_seg(t, 580, 720));
    // Ambient glow, 0.65s + 0.8s.
    final glow = _easeOut(_seg(t, 650, 800));
    // Emblem spring, 0.05s + 0.65s, then lift 0.62s + 0.55s.
    final spring = _seg(t, 50, 650);
    final (springScale, springTy, springOpacity) = _springKeyframes(spring);
    final lift = _easeOut(_seg(t, 620, 550));
    final emblemScale = springScale * (1 - 0.08 * lift);
    final emblemTy = springTy - 6 * lift;
    // Parcel snap 0.22s + 0.45s, wing slice 0.36s + 0.48s.
    final parcel = _easeOut(_seg(t, 220, 450));
    final wingP = _seg(t, 360, 480);
    // Wordmark rise 0.72s + 0.55s.
    final wordmark = _easeOut(_seg(t, 720, 550));
    // Curtain up 2.55s + 0.65s, dot pulse 2.95s + 0.45s, replay pill 1.1s.
    final curtain = Curves.easeInOutCubic.transform(_seg(t, 2550, 650));
    final dot = _seg(t, 2950, 450);
    final pill = _seg(t, 1100, 400);

    final emblemOpacity = springOpacity.clamp(0.0, 1.0);
    final wing = _wingKeyframes(wingP);
    final dotOpacity = dot < 0.6 ? dot / 0.6 : 1 - (dot - 0.6) / 0.4;
    final dotScale = dot < 0.6
        ? 0.4 + 0.85 * (dot / 0.6)
        : 1.25 + 0.55 * ((dot - 0.6) / 0.4);

    return Scaffold(
      backgroundColor: const Color(0xFF52B788),
      body: Stack(
        children: [
          // Deep-emerald radial revealed by the iris wipe.
          Positioned.fill(
            child: ClipPath(
              clipper: _IrisClipper(radiusFactor: iris, size: size),
              child: Container(
                decoration: const BoxDecoration(
                  gradient: RadialGradient(
                    center: Alignment(0, -0.1),
                    radius: 1.1,
                    colors: [Color(0xFF144A2E), Color(0xFF0B2E1C)],
                    stops: [0, 0.72],
                  ),
                ),
              ),
            ),
          ),

          // Ambient glow behind the emblem.
          Center(
            child: Transform.translate(
              offset: const Offset(0, -40),
              child: Opacity(
                opacity: glow,
                child: Transform.scale(
                  scale: 0.6 + 0.4 * glow,
                  child: Container(
                    width: 260,
                    height: 260,
                    decoration: const BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: RadialGradient(
                        colors: [Color(0x4752B788), Color(0x0052B788)],
                        stops: [0, 0.7],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),

          // Emblem + wordmark lockup.
          Center(
            child: Padding(
              padding: const EdgeInsets.only(bottom: 24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Opacity(
                    opacity: emblemOpacity,
                    child: Transform.translate(
                      offset: Offset(0, emblemTy),
                      child: Transform.scale(
                        scale: emblemScale,
                        child: SizedBox(
                          width: 116,
                          height: 116,
                          child: Stack(
                            fit: StackFit.expand,
                            children: [
                              SvgPicture.asset(
                                'assets/onboarding/emblem_shield.svg',
                              ),
                              Opacity(
                                opacity: parcel,
                                child: Transform.translate(
                                  offset: Offset(0, -18 * (1 - parcel)),
                                  child: Transform.scale(
                                    scale: 0.9 + 0.1 * parcel,
                                    child: SvgPicture.asset(
                                      'assets/onboarding/emblem_parcel.svg',
                                    ),
                                  ),
                                ),
                              ),
                              Opacity(
                                opacity: wing.$3.clamp(0.0, 1.0),
                                child: Transform.translate(
                                  offset: Offset(wing.$1, wing.$2),
                                  child: Transform.scale(
                                    scale: wing.$4,
                                    child: SvgPicture.asset(
                                      'assets/onboarding/emblem_wing.svg',
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  SizedBox(
                    height: 46,
                    child: ClipRect(
                      child: Transform.translate(
                        offset: Offset(0, 50 * (1 - wordmark)),
                        child: Opacity(
                          opacity: wordmark,
                          child: Text.rich(
                            TextSpan(
                              text: 'COD ',
                              style: enHead(
                                size: 34,
                                weight: FontWeight.w800,
                                height: 1,
                                spacing: -1,
                                color: Colors.white,
                              ),
                              children: [
                                TextSpan(
                                  text: 'YOU',
                                  style: enHead(
                                    size: 34,
                                    weight: FontWeight.w800,
                                    height: 1,
                                    spacing: -1,
                                    color: const Color(0xFF63D499),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),

          // Replay pill (fades in at 1.1s, as in the design).
          Positioned(
            bottom: 22,
            left: 0,
            right: 0,
            child: Center(
              child: Opacity(
                opacity: pill.clamp(0.0, 1.0) * 0.9,
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: const Color(0x1F0B2E1C),
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: const Color(0x24FFFFFF)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        Icons.replay,
                        size: 12,
                        color: Color(0xB8FFFFFF),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        'Replay',
                        style: enBody(
                          size: 11,
                          weight: FontWeight.w700,
                          color: const Color(0xB8FFFFFF),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),

          // White enter-app curtain + pulse dot.
          Positioned.fill(
            child: Transform.translate(
              offset: Offset(0, size.height * (1 - curtain)),
              child: Container(
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.only(
                    topLeft: Radius.circular(36 * (1 - curtain)),
                    topRight: Radius.circular(36 * (1 - curtain)),
                  ),
                ),
                alignment: Alignment.center,
                child: Opacity(
                  opacity: dotOpacity.clamp(0.0, 1.0),
                  child: Transform.scale(
                    scale: dotScale,
                    child: Container(
                      width: 10,
                      height: 10,
                      decoration: const BoxDecoration(
                        color: BrandColors.primary,
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// emblemSpring keyframes: 0% (0, .52, 16px) -> 65% (1, 1.07, -2px) -> 100% (1, 1, 0).
  (double, double, double) _springKeyframes(double p) {
    final e = _easeOut(p);
    if (e < 0.65) {
      final q = e / 0.65;
      return (0.52 + 0.55 * q, 16 - 18 * q, q);
    }
    final q = (e - 0.65) / 0.35;
    return (1.07 - 0.07 * q, -2 + 2 * q, 1);
  }

  /// wingSlice keyframes: (dx, dy, opacity, scale).
  (double, double, double, double) _wingKeyframes(double p) {
    final e = _easeOut(p);
    if (e < 0.7) {
      final q = e / 0.7;
      return (-28 + 31 * q, 14 - 16 * q, q, 0.84 + 0.19 * q);
    }
    final q = (e - 0.7) / 0.3;
    return (3 - 3 * q, -2 + 2 * q, 1, 1.03 - 0.03 * q);
  }
}

class _IrisClipper extends CustomClipper<Path> {
  final double radiusFactor;
  final Size size;
  const _IrisClipper({required this.radiusFactor, required this.size});

  @override
  Path getClip(Size clipSize) {
    final longest = size.longestSide;
    final radius = radiusFactor * longest * 1.05;
    final center = Offset(size.width / 2, size.height * 0.45);
    return Path()..addOval(Rect.fromCircle(center: center, radius: radius));
  }

  @override
  bool shouldReclip(_IrisClipper oldDelegate) =>
      oldDelegate.radiusFactor != radiusFactor || oldDelegate.size != size;
}

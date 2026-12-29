import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme.dart';
import '../../widgets/common.dart';

Widget _brandRow({double size = 28}) {
  return Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      SizedBox(
        width: size,
        height: size,
        child: SvgPicture.asset('assets/onboarding/logo_shield.svg'),
      ),
      const SizedBox(width: 8),
      Text(
        'COD YOU',
        style: enHead(
          size: 17,
          weight: FontWeight.w600,
          height: 22 / 17,
          spacing: -0.2,
          color: BrandColors.onSurface,
        ),
      ),
    ],
  );
}

/// "Preparing your dashboard..." — pulsing emblem, expanding rings and a
/// progress bar (CSS barFill 12% -> 92% over 2.8s, adapted to run forward
/// to 100% with a live percentage, then hand over to the ready screen).
class PreparingScreen extends StatefulWidget {
  final VoidCallback? onFinished;
  const PreparingScreen({super.key, this.onFinished});

  @override
  State<PreparingScreen> createState() => _PreparingScreenState();
}

class _PreparingScreenState extends State<PreparingScreen>
    with TickerProviderStateMixin {
  late final AnimationController _progress = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2800),
  )..forward();
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2200),
  )..repeat(reverse: true);
  late final AnimationController _rings = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2200),
  )..repeat();

  bool _finished = false;

  @override
  void initState() {
    super.initState();
    _progress.addStatusListener((status) {
      if (status == AnimationStatus.completed) _finish();
    });
  }

  @override
  void dispose() {
    _progress.dispose();
    _pulse.dispose();
    _rings.dispose();
    super.dispose();
  }

  void _finish() {
    if (_finished) return;
    _finished = true;
    _progress.stop();
    widget.onFinished?.call();
  }

  Widget _ring(double phase) {
    final scale = 0.85 + 0.6 * phase;
    final opacity = (0.55 * (1 - phase)).clamp(0.0, 1.0);
    return Transform.scale(
      scale: scale,
      child: Opacity(
        opacity: opacity,
        child: Container(
          width: 112,
          height: 112,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(
              color: BrandColors.primary.withValues(alpha: 0.3),
              width: 2,
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Scaffold(
        backgroundColor: BrandColors.surfaceLowest,
        body: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.only(top: 16),
                child: Center(child: _brandRow()),
              ),
              Expanded(
                child: Center(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        SizedBox(
                          width: 160,
                          height: 160,
                          child: Stack(
                            alignment: Alignment.center,
                            children: [
                              AnimatedBuilder(
                                animation: _rings,
                                builder: (context, _) => _ring(_rings.value),
                              ),
                              AnimatedBuilder(
                                animation: _rings,
                                builder: (context, _) =>
                                    _ring((_rings.value + 0.5) % 1),
                              ),
                              AnimatedBuilder(
                                animation: _pulse,
                                builder: (context, child) => Transform.scale(
                                  scale: 1 + 0.06 * _pulse.value,
                                  child: child,
                                ),
                                child: SizedBox(
                                  width: 64,
                                  height: 64,
                                  child: SvgPicture.asset(
                                    'assets/onboarding/logo_shield.svg',
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 20),
                        Text(
                          'Preparing your dashboard...',
                          textAlign: TextAlign.center,
                          style: enHead(
                            size: 28,
                            weight: FontWeight.w700,
                            height: 34 / 28,
                            spacing: -0.3,
                            color: BrandColors.onSurface,
                          ),
                        ),
                        const SizedBox(height: 10),
                        ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 300),
                          child: Text(
                            'Configuring confirmation rules, carrier presets, and profit tracking.',
                            textAlign: TextAlign.center,
                            style: enBody(
                              size: 15,
                              height: 21 / 15,
                              color: BrandColors.onSurfaceVariant,
                            ),
                          ),
                        ),
                        const SizedBox(height: 28),
                        AnimatedBuilder(
                          animation: _progress,
                          builder: (context, _) {
                            final eased = Curves.easeInOut.transform(
                              _progress.value,
                            );
                            final value = 0.12 + 0.88 * eased;
                            return SizedBox(
                              width: 300,
                              child: Column(
                                children: [
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(999),
                                    child: LinearProgressIndicator(
                                      value: value,
                                      minHeight: 6,
                                      backgroundColor: BrandColors.surfaceLow,
                                      valueColor: const AlwaysStoppedAnimation(
                                        BrandColors.primary,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  Row(
                                    mainAxisAlignment:
                                        MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(
                                        'Customizing workspace',
                                        style: mono(
                                          size: 12,
                                          color: BrandColors.onSurfaceVariant,
                                        ),
                                      ),
                                      Text(
                                        '${(value * 100).round()}%',
                                        style: mono(
                                          size: 12,
                                          weight: FontWeight.w700,
                                          color: BrandColors.primary,
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.only(bottom: 28),
                child: TextButton(
                  onPressed: _finish,
                  child: Text(
                    'View Summary →',
                    style: enHead(
                      size: 15,
                      weight: FontWeight.w600,
                      color: BrandColors.primary,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// "Your dashboard is ready" — success summary with the three feature cards.
class DashboardReadyScreen extends StatelessWidget {
  final VoidCallback? onFinished;
  final VoidCallback? onBack;
  const DashboardReadyScreen({super.key, this.onFinished, this.onBack});

  void _back(BuildContext context) {
    if (onBack != null) {
      onBack!.call();
    } else if (Navigator.of(context).canPop()) {
      Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Scaffold(
        backgroundColor: BrandColors.surfaceLowest,
        body: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(8, 10, 20, 4),
                child: Row(
                  children: [
                    IconButton(
                      onPressed: () => _back(context),
                      icon: const Icon(Icons.chevron_left, size: 26),
                      color: BrandColors.onSurface,
                    ),
                    const Spacer(),
                    _brandRow(size: 24),
                  ],
                ),
              ),
              Expanded(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(20, 12, 20, 16),
                  child: Column(
                    children: [
                      TweenAnimationBuilder<double>(
                        tween: Tween(begin: 0, end: 1),
                        duration: const Duration(milliseconds: 550),
                        curve: Curves.easeOutBack,
                        builder: (context, value, child) => Transform.scale(
                          scale: value.clamp(0.0, 1.15),
                          child: child,
                        ),
                        child: Container(
                          width: 64,
                          height: 64,
                          alignment: Alignment.center,
                          decoration: const BoxDecoration(
                            color: BrandColors.primaryContainer,
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(
                            Icons.check_circle_outlined,
                            size: 34,
                            color: BrandColors.primary,
                          ),
                        ),
                      ),
                      const SizedBox(height: 20),
                      Text(
                        'Your dashboard is ready',
                        textAlign: TextAlign.center,
                        style: enHead(
                          size: 28,
                          weight: FontWeight.w700,
                          height: 34 / 28,
                          spacing: -0.3,
                          color: BrandColors.onSurface,
                        ),
                      ),
                      const SizedBox(height: 10),
                      ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 300),
                        child: Text(
                          'Everything you need to cut returns, confirm faster, and protect your DZD margin.',
                          textAlign: TextAlign.center,
                          style: enBody(
                            size: 15,
                            height: 21 / 15,
                            color: BrandColors.onSurfaceVariant,
                          ),
                        ),
                      ),
                      const SizedBox(height: 24),
                      const _ReadyCard(
                        index: 0,
                        icon: Icons.phone_in_talk_outlined,
                        title: 'Fast Phone & WhatsApp Confirmation',
                        body: 'Filter fake orders with one-tap call queues and automated WhatsApp checks before shipping.',
                      ),
                      const SizedBox(height: 12),
                      const _ReadyCard(
                        index: 1,
                        icon: Icons.local_shipping_outlined,
                        title: 'Live Tracking & Fewer Returns',
                        body: 'Dispatch to Algerian carriers in bulk and spot stalled parcels early to reduce return rates.',
                      ),
                      const SizedBox(height: 12),
                      const _ReadyCard(
                        index: 2,
                        icon: Icons.show_chart,
                        title: 'Real DZD Net Profit',
                        body: 'Automatically deduct ad spend, product cost, and carrier fees to see your true payout.',
                      ),
                    ],
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
                child: SizedBox(
                  width: double.infinity,
                  height: 54,
                  child: FilledButton(
                    onPressed: onFinished,
                    style: FilledButton.styleFrom(
                      backgroundColor: BrandColors.primary,
                      foregroundColor: BrandColors.onPrimary,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                      textStyle: enHead(
                        size: 17,
                        weight: FontWeight.w600,
                        height: 22 / 17,
                      ),
                    ),
                    child: const Text('Continue'),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ReadyCard extends StatelessWidget {
  final int index;
  final IconData icon;
  final String title;
  final String body;
  const _ReadyCard({
    required this.index,
    required this.icon,
    required this.title,
    required this.body,
  });

  @override
  Widget build(BuildContext context) {
    return FadeSlideIn(
      index: index,
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: BrandColors.surfaceLowest,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: BrandColors.outlineVariant),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: BrandColors.primary,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(icon, size: 22, color: BrandColors.onPrimary),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: enHead(
                      size: 16,
                      weight: FontWeight.w700,
                      height: 22 / 16,
                      color: BrandColors.onSurface,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    body,
                    style: enBody(
                      size: 14,
                      height: 20 / 14,
                      color: BrandColors.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

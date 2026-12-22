import 'package:material_ui/material_ui.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../../core/theme.dart';
import 'get_started_screen.dart';

class _Slide {
  final String asset;
  final String title;
  final String body;
  final bool last;
  const _Slide({
    required this.asset,
    required this.title,
    required this.body,
    this.last = false,
  });
}

/// The four welcome slides from the Stitch export (slide 2 of the original
/// 5-step design was not included in the export, so the flow has 4 pages).
const _slides = <_Slide>[
  _Slide(
    asset: 'assets/onboarding/slide_orders.svg',
    title: 'كل طلباتك في مكان واحد',
    body: 'استقبل الطلبات من متجرك أو موقعك أو يدويًا، وتابعها من هاتفك.',
  ),
  _Slide(
    asset: 'assets/onboarding/slide_carriers.svg',
    title: 'اشحن مع شركات التوصيل',
    body: 'أرسل الطلبات إلى شركة التوصيل التي تتعامل معها، وتتبّع كل شحنة والمبالغ المحصّلة.',
  ),
  _Slide(
    asset: 'assets/onboarding/slide_profits.svg',
    title: 'اعرف أرباحك الحقيقية',
    body: 'اطّلع على المبيعات والمرتجعات والتكاليف، لتعرف ما يربحه متجرك فعلًا.',
  ),
  _Slide(
    asset: 'assets/onboarding/slide_notifications.svg',
    title: 'لا يفوتك أي طلب',
    body: 'فعّل الإشعارات لتصلك الطلبات الجديدة والشحنات المتأخرة فورًا.',
    last: true,
  ),
];

/// Onboarding carousel shown on first launch. Calls [onFinished] (which marks
/// onboarding as seen) and hands over to the get-started / login flow.
class WelcomeFlow extends StatefulWidget {
  final VoidCallback onFinished;
  const WelcomeFlow({super.key, required this.onFinished});

  @override
  State<WelcomeFlow> createState() => _WelcomeFlowState();
}

class _WelcomeFlowState extends State<WelcomeFlow> {
  final _controller = PageController();
  int _index = 0;

  static const _mint = <Color>[
    Color(0xFFE7F7EE),
    Color(0xFFF1FBF5),
    Color(0xFFFFFFFF),
  ];

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _openGetStarted() {
    // Push first so the route survives the parent swapping to the login screen.
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => const GetStartedScreen()),
    );
    widget.onFinished();
  }

  void _next() {
    if (_index >= _slides.length - 1) {
      _openGetStarted();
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
        bottom: false,
        child: Column(
          children: [
            // ------------------------------------------------ mint stage
            Expanded(
              flex: 55,
              child: Container(
                width: double.infinity,
                decoration: const BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    stops: [0, 0.6, 1],
                    colors: _mint,
                  ),
                ),
                child: Column(
                  children: [
                    // تخطي
                    Padding(
                      padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
                      child: Align(
                        alignment: AlignmentDirectional.centerStart,
                        child: TextButton(
                          onPressed: _openGetStarted,
                          child: Text(
                            'تخطي',
                            style: alex(
                              size: 15,
                              weight: FontWeight.w600,
                              color: BrandColors.onSurfaceVariant,
                            ),
                          ),
                        ),
                      ),
                    ),
                    Expanded(
                      child: PageView.builder(
                        controller: _controller,
                        itemCount: _slides.length,
                        onPageChanged: (i) => setState(() => _index = i),
                        itemBuilder: (context, i) => Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 28),
                          child: Center(
                            child: SvgPicture.asset(
                              _slides[i].asset,
                              width: 330,
                              fit: BoxFit.contain,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),

            // ------------------------------------------------ content
            Expanded(
              flex: 45,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(24, 8, 24, 18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const SizedBox(height: 8),
                    Text(
                      _slides[_index].title,
                      textAlign: TextAlign.center,
                      style: alex(
                        size: 28,
                        weight: FontWeight.w700,
                        height: 36 / 28,
                        color: BrandColors.onSurface,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      _slides[_index].body,
                      textAlign: TextAlign.center,
                      style: plex(size: 15, height: 24 / 15, color: BrandColors.onSurfaceVariant),
                    ),
                    const Spacer(),
                    _Dots(count: _slides.length, active: _index),
                    const SizedBox(height: 22),
                    if (_slides[_index].last) ...[
                      FilledButton(
                        onPressed: _openGetStarted,
                        style: FilledButton.styleFrom(
                          padding: const EdgeInsets.symmetric(vertical: 14),
                          backgroundColor: BrandColors.primary,
                          foregroundColor: BrandColors.onPrimary,
                        ),
                        child: Text('تفعيل الإشعارات',
                            style: alex(size: 16, weight: FontWeight.w700)),
                      ),
                      const SizedBox(height: 6),
                      TextButton(
                        onPressed: _openGetStarted,
                        child: Text(
                          'ليس الآن',
                          style: alex(size: 15, weight: FontWeight.w600, color: BrandColors.primary),
                        ),
                      ),
                    ] else ...[
                      FilledButton(
                        onPressed: _next,
                        style: FilledButton.styleFrom(
                          padding: const EdgeInsets.symmetric(vertical: 14),
                          backgroundColor: BrandColors.primary,
                          foregroundColor: BrandColors.onPrimary,
                        ),
                        child:
                            Text('التالي', style: alex(size: 16, weight: FontWeight.w700)),
                      ),
                    ],
                    const SizedBox(height: 4),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Dots extends StatelessWidget {
  final int count;
  final int active;
  const _Dots({required this.count, required this.active});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        for (var i = 0; i < count; i++)
          AnimatedContainer(
            duration: const Duration(milliseconds: 220),
            margin: const EdgeInsets.symmetric(horizontal: 4),
            width: i == active ? 10 : 8,
            height: i == active ? 10 : 8,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: i == active ? BrandColors.primary : BrandColors.surfaceContainer,
            ),
          ),
      ],
    );
  }
}

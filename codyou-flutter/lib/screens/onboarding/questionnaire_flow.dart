import 'package:material_ui/material_ui.dart';

import '../../core/theme.dart';
import '../../widgets/common.dart';

class _Option {
  final String label;
  final IconData? icon;
  final Widget? brandTile;
  const _Option(this.label, {this.icon, this.brandTile});
}

class _Question {
  final String key;
  final String title;
  final String subtitle;
  final bool multi;
  final List<_Option> options;
  const _Question({
    required this.key,
    required this.title,
    required this.subtitle,
    required this.multi,
    required this.options,
  });
}

Widget _facebookTile() => Container(
  width: 44,
  height: 44,
  alignment: Alignment.center,
  decoration: const BoxDecoration(
    color: Color(0xFF1877F2),
    shape: BoxShape.circle,
  ),
  child: Text(
    'f',
    style: enHead(
      size: 24,
      weight: FontWeight.w800,
      color: Colors.white,
      height: 1,
    ),
  ),
);

Widget _instagramTile() => Container(
  width: 44,
  height: 44,
  alignment: Alignment.center,
  decoration: BoxDecoration(
    borderRadius: BorderRadius.circular(12),
    gradient: const LinearGradient(
      colors: [Color(0xFF833AB4), Color(0xFFFD1D1D), Color(0xFFFCB045)],
      begin: Alignment.topLeft,
      end: Alignment.bottomRight,
    ),
  ),
  child: const Icon(Icons.camera_alt_outlined, color: Colors.white, size: 22),
);

Widget _tiktokTile() => Container(
  width: 44,
  height: 44,
  alignment: Alignment.center,
  decoration: BoxDecoration(
    color: BrandColors.surfaceLow,
    borderRadius: BorderRadius.circular(12),
  ),
  child: const Icon(Icons.music_note, color: BrandColors.onSurface, size: 22),
);

const _questions = <_Question>[
  _Question(
    key: 'what_do_you_sell',
    title: 'What do you sell?',
    subtitle:
        "We'll tailor confirmation scripts and store defaults for your niche.",
    multi: false,
    options: [
      _Option('Clothes', icon: Icons.checkroom_outlined),
      _Option('Cosmetics', icon: Icons.spa_outlined),
      _Option('Electronics', icon: Icons.devices_outlined),
      _Option('Home items', icon: Icons.chair_outlined),
      _Option('Other', icon: Icons.category_outlined),
    ],
  ),
  _Question(
    key: 'daily_orders',
    title: 'How many orders per day?',
    subtitle: 'Helps us size your confirmation queue and bulk dispatch tools.',
    multi: false,
    options: [
      _Option('Just starting', icon: Icons.rocket_launch_outlined),
      _Option('1–10', icon: Icons.local_mall_outlined),
      _Option('10–50', icon: Icons.trending_up),
      _Option('More than 50', icon: Icons.bolt_outlined),
    ],
  ),
  _Question(
    key: 'order_sources',
    title: 'Where do your orders come from?',
    subtitle: 'Select all that apply so we can pre-connect your channels.',
    multi: true,
    options: [
      _Option('Facebook', brandTile: null),
      _Option('Instagram', brandTile: null),
      _Option('TikTok', brandTile: null),
      _Option('Website', icon: Icons.language),
      _Option('Local stores', icon: Icons.storefront_outlined),
    ],
  ),
  _Question(
    key: 'biggest_problem',
    title: 'What is your biggest problem?',
    subtitle: 'Select all that apply so we can prioritize your tools.',
    multi: true,
    options: [
      _Option('Returns', icon: Icons.assignment_return_outlined),
      _Option('Phone confirmation', icon: Icons.phone_in_talk_outlined),
      _Option('Parcel tracking', icon: Icons.local_shipping_outlined),
      _Option('Knowing real profit', icon: Icons.bar_chart_outlined),
    ],
  ),
];

/// Q1–Q4 onboarding questionnaire (English LTR, per the Stitch designs).
/// Defaults match the design screenshots; [onFinished] receives the answers
/// keyed by question. Skip finishes at any step.
class QuestionnaireFlow extends StatefulWidget {
  final ValueChanged<Map<String, List<String>>>? onFinished;
  final VoidCallback? onBack;
  const QuestionnaireFlow({super.key, this.onFinished, this.onBack});

  @override
  State<QuestionnaireFlow> createState() => _QuestionnaireFlowState();
}

class _QuestionnaireFlowState extends State<QuestionnaireFlow> {
  int _step = 0;
  // Preselected exactly as shown in the design screenshots.
  final List<Set<int>> _selected = [
    {0},
    {1},
    {0, 1},
    {0, 1},
  ];

  _Question get _q => _questions[_step];

  void _toggle(int index) {
    setState(() {
      if (_q.multi) {
        if (!_selected[_step].remove(index)) _selected[_step].add(index);
      } else {
        _selected[_step] = {index};
      }
    });
  }

  Map<String, List<String>> _answers() => {
    for (var i = 0; i < _questions.length; i++)
      _questions[i].key: [
        for (final idx in _selected[i]) _questions[i].options[idx].label,
      ],
  };

  void _finish() => widget.onFinished?.call(_answers());

  void _next() {
    if (_step >= _questions.length - 1) {
      _finish();
      return;
    }
    setState(() => _step++);
  }

  void _back() {
    if (_step > 0) {
      setState(() => _step--);
    } else if (widget.onBack != null) {
      widget.onBack!.call();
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
                      onPressed: _back,
                      icon: const Icon(Icons.chevron_left, size: 26),
                      color: BrandColors.onSurface,
                    ),
                    Expanded(
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(999),
                        child: LinearProgressIndicator(
                          value: (_step + 1) / _questions.length,
                          minHeight: 5,
                          backgroundColor: BrandColors.surfaceLow,
                          valueColor: const AlwaysStoppedAnimation(
                            BrandColors.primary,
                          ),
                        ),
                      ),
                    ),
                    TextButton(
                      onPressed: _finish,
                      child: Text(
                        'Skip',
                        style: enHead(
                          size: 15,
                          weight: FontWeight.w600,
                          color: BrandColors.primary,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: AnimatedSwitcher(
                  duration: const Duration(milliseconds: 300),
                  transitionBuilder: (child, animation) {
                    final slide = Tween<Offset>(
                      begin: const Offset(0.06, 0),
                      end: Offset.zero,
                    ).animate(animation);
                    return FadeTransition(
                      opacity: animation,
                      child: SlideTransition(position: slide, child: child),
                    );
                  },
                  child: SingleChildScrollView(
                    key: ValueKey(_step),
                    padding: const EdgeInsets.fromLTRB(20, 16, 20, 16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _q.title,
                          style: enHead(
                            size: 28,
                            weight: FontWeight.w700,
                            height: 34 / 28,
                            spacing: -0.3,
                            color: BrandColors.onSurface,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          _q.subtitle,
                          style: enBody(
                            size: 15,
                            height: 21 / 15,
                            color: BrandColors.onSurfaceVariant,
                          ),
                        ),
                        const SizedBox(height: 20),
                        for (var i = 0; i < _q.options.length; i++) ...[
                          FadeSlideIn(
                            index: i,
                            child: _OptionTile(
                              option: _q.options[i],
                              multi: _q.multi,
                              selected: _selected[_step].contains(i),
                              onTap: () => _toggle(i),
                              brand: _brandFor(_step, i),
                            ),
                          ),
                          const SizedBox(height: 12),
                        ],
                      ],
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
                child: SizedBox(
                  width: double.infinity,
                  height: 54,
                  child: FilledButton(
                    onPressed: _next,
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

  Widget? _brandFor(int step, int index) {
    if (step != 2) return null;
    return switch (index) {
      0 => _facebookTile(),
      1 => _instagramTile(),
      2 => _tiktokTile(),
      _ => null,
    };
  }
}

class _OptionTile extends StatelessWidget {
  final _Option option;
  final bool multi;
  final bool selected;
  final VoidCallback onTap;
  final Widget? brand;
  const _OptionTile({
    required this.option,
    required this.multi,
    required this.selected,
    required this.onTap,
    this.brand,
  });

  @override
  Widget build(BuildContext context) {
    final tile =
        brand ??
        AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          width: 44,
          height: 44,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: selected ? BrandColors.primary : BrandColors.surfaceLow,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(
            option.icon,
            size: 22,
            color: selected ? BrandColors.onPrimary : BrandColors.primary,
          ),
        );
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          decoration: BoxDecoration(
            color: selected
                ? const Color(0xFFDEF3E4)
                : BrandColors.surfaceLowest,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: selected
                  ? BrandColors.primary
                  : BrandColors.outlineVariant,
              width: selected ? 1.5 : 1,
            ),
          ),
          child: Row(
            children: [
              tile,
              const SizedBox(width: 14),
              Expanded(
                child: Text(
                  option.label,
                  style: enHead(
                    size: 16,
                    weight: FontWeight.w600,
                    color: BrandColors.onSurface,
                  ),
                ),
              ),
              AnimatedScale(
                scale: selected ? 1 : 0.85,
                duration: const Duration(milliseconds: 200),
                curve: Curves.easeOutBack,
                child: Container(
                  width: 26,
                  height: 26,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: selected ? BrandColors.primary : Colors.transparent,
                    borderRadius: BorderRadius.circular(multi ? 8 : 999),
                    border: Border.all(
                      color: selected
                          ? BrandColors.primary
                          : BrandColors.outlineVariant,
                      width: 1.5,
                    ),
                  ),
                  child: selected
                      ? const Icon(
                          Icons.check,
                          size: 15,
                          color: BrandColors.onPrimary,
                        )
                      : null,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

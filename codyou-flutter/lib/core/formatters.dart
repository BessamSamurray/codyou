import 'package:intl/intl.dart';

/// Algerian wilayas (69) by code, Arabic names.
const Map<String, String> kWilayas = {
  '01': 'أدرار',
  '02': 'الشلف',
  '03': 'الأغواط',
  '04': 'أم البواقي',
  '05': 'باتنة',
  '06': 'بجاية',
  '07': 'بسكرة',
  '08': 'بشار',
  '09': 'البليدة',
  '10': 'البويرة',
  '11': 'تمنراست',
  '12': 'تبسة',
  '13': 'تلمسان',
  '14': 'تيارت',
  '15': 'تيزي وزو',
  '16': 'الجزائر',
  '17': 'الجلفة',
  '18': 'جيجل',
  '19': 'سطيف',
  '20': 'سعيدة',
  '21': 'سكيكدة',
  '22': 'سيدي بلعباس',
  '23': 'عنابة',
  '24': 'قالمة',
  '25': 'قسنطينة',
  '26': 'المدية',
  '27': 'مستغانم',
  '28': 'المسيلة',
  '29': 'معسكر',
  '30': 'ورقلة',
  '31': 'وهران',
  '32': 'البيّض',
  '33': 'إليزي',
  '34': 'برج بوعريريج',
  '35': 'بومرداس',
  '36': 'الطارف',
  '37': 'تندوف',
  '38': 'تيسمسيلت',
  '39': 'الوادي',
  '40': 'خنشلة',
  '41': 'سوق أهراس',
  '42': 'تيبازة',
  '43': 'ميلة',
  '44': 'عين الدفلى',
  '45': 'النعامة',
  '46': 'عين تموشنت',
  '47': 'غرداية',
  '48': 'غليزان',
  '49': 'تيميمون',
  '50': 'برج باجي مختار',
  '51': 'أولاد جلال',
  '52': 'بني عباس',
  '53': 'عين صالح',
  '54': 'عين قزام',
  '55': 'تقرت',
  '56': 'جانت',
  '57': 'المغير',
  '58': 'المنيعة',
  '59': 'آفلو',
  '60': 'بريكة',
  '61': 'القنطرة',
  '62': 'بئر العاتر',
  '63': 'العريشة',
  '64': 'قصر الشلالة',
  '65': 'عين وسارة',
  '66': 'مسعد',
  '67': 'قصر البخاري',
  '68': 'بوسعادة',
  '69': 'الأبيض سيدي الشيخ',
};

/// Relative Arabic time: "منذ 12 د", "منذ ساعتين", "منذ 3 أيام".
String timeAgoAr(String? iso) {
  final d = DateTime.tryParse(iso ?? '');
  if (d == null) return '';
  final diff = DateTime.now().difference(d.toLocal());
  if (diff.inMinutes < 1) return 'الآن';
  if (diff.inMinutes < 60) return 'منذ ${diff.inMinutes} د';
  if (diff.inHours == 1) return 'منذ ساعة';
  if (diff.inHours == 2) return 'منذ ساعتين';
  if (diff.inHours < 24) return 'منذ ${diff.inHours} س';
  if (diff.inDays == 1) return 'منذ يوم';
  if (diff.inDays == 2) return 'منذ يومين';
  return 'منذ ${diff.inDays} أيام';
}

/// "148500" -> "148,500 دج"
String formatDA(num value) {
  final n = value is int ? value : value.round();
  return '${NumberFormat('#,###', 'en').format(n)} دج';
}

/// Compact money for tight spaces: 148500 -> "148.5 ألف دج"
String formatDACompact(num value) {
  final n = value.toDouble();
  if (n.abs() >= 1000000) {
    return '${(n / 1000000).toStringAsFixed(1)} مليون دج';
  }
  if (n.abs() >= 10000) {
    return '${(n / 1000).toStringAsFixed(1)} ألف دج';
  }
  return formatDA(n);
}

/// Order number -> "#CY-8492"
String orderNumber(Object? number, {String fallback = ''}) {
  final raw = '${number ?? ''}'.trim();
  if (raw.isEmpty) return fallback;
  return raw.startsWith('#') ? raw : '#$raw';
}

/// Accepts "16", "16 - الجزائر" or "الجزائر" -> "16 · الجزائر"
String wilayaLabel(String? value) {
  final raw = (value ?? '').trim();
  if (raw.isEmpty) return '';
  final codeOnly = RegExp(r'^\d{1,2}$').hasMatch(raw);
  if (codeOnly) {
    final code = raw.padLeft(2, '0');
    final name = kWilayas[code];
    return name == null ? code : '$code · $name';
  }
  // Already a name (or "16 - الجزائر").
  final code = raw.split(RegExp(r'\s*[-·]\s*')).first.trim();
  if (code.length <= 2 && RegExp(r'^\d{1,2}$').hasMatch(code)) {
    final name = kWilayas[code.padLeft(2, '0')];
    if (name != null) return '${code.padLeft(2, '0')} · $name';
  }
  return raw;
}

/// Short wilaya label used inside dense card subtitles: "31 · وهران"
String wilayaShort(String? value) => wilayaLabel(value);

/// Formats a phone for display: "0554128943" -> "0554 12 89 43"
String formatPhone(String? value) {
  final digits = (value ?? '').replaceAll(RegExp(r'[^\d]'), '');
  if (digits.isEmpty) return '';
  if (digits.length == 10) {
    return '${digits.substring(0, 4)} ${digits.substring(4, 6)} ${digits.substring(6, 8)} ${digits.substring(8)}';
  }
  return value!.trim();
}

/// Phone digits only, for tel:/wa.me links.
String phoneDigits(String? value) =>
    (value ?? '').replaceAll(RegExp(r'[^\d]'), '');

/// "2026-12-21T09:41:00Z" -> "21 déc." style short Arabic date.
String shortDate(String? iso) {
  final d = DateTime.tryParse(iso ?? '');
  if (d == null) return '';
  return DateFormat('d MMM', 'ar').format(d.toLocal());
}

/// Time like "09:41"
String clockOf(String? iso) {
  final d = DateTime.tryParse(iso ?? '');
  if (d == null) return '';
  return DateFormat('HH:mm', 'en').format(d.toLocal());
}

/// Today's start (local) as an ISO string for gte filters.
String todayIsoStart() {
  final now = DateTime.now();
  final start = DateTime(now.year, now.month, now.day);
  return start.toUtc().toIso8601String();
}

String firstLetter(String? name) {
  final t = (name ?? '').trim();
  if (t.isEmpty) return '؟';
  return t.substring(0, 1);
}

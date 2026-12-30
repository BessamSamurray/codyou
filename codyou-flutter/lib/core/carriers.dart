/// The 12 Algerian delivery companies from the Stitch designs, in grid order.
class CarrierInfo {
  final String name;
  final String asset;
  final String trackingPrefix;

  const CarrierInfo({
    required this.name,
    required this.asset,
    required this.trackingPrefix,
  });
}

const kCarriers = <CarrierInfo>[
  CarrierInfo(
    name: 'Yalidine',
    asset: 'assets/onboarding/carrier_yalidine.png',
    trackingPrefix: 'YAL',
  ),
  CarrierInfo(
    name: 'ZR Express',
    asset: 'assets/onboarding/carrier_zr_express.png',
    trackingPrefix: 'ZR',
  ),
  CarrierInfo(
    name: 'DHD',
    asset: 'assets/onboarding/carrier_dhd.png',
    trackingPrefix: 'DHD',
  ),
  CarrierInfo(
    name: 'Maystro',
    asset: 'assets/onboarding/carrier_maystro.png',
    trackingPrefix: 'MAY',
  ),
  CarrierInfo(
    name: 'Noest',
    asset: 'assets/onboarding/carrier_noest.png',
    trackingPrefix: 'NST',
  ),
  CarrierInfo(
    name: 'Ecotrack',
    asset: 'assets/onboarding/carrier_ecotrack.png',
    trackingPrefix: 'ECO',
  ),
  CarrierInfo(
    name: 'Guepex',
    asset: 'assets/onboarding/carrier_guepex.png',
    trackingPrefix: 'GPX',
  ),
  CarrierInfo(
    name: 'Zimou',
    asset: 'assets/onboarding/carrier_zimou.png',
    trackingPrefix: 'ZIM',
  ),
  CarrierInfo(
    name: 'Ecom',
    asset: 'assets/onboarding/carrier_ecom.png',
    trackingPrefix: 'ECM',
  ),
  CarrierInfo(
    name: 'OSEN',
    asset: 'assets/onboarding/carrier_osen.png',
    trackingPrefix: 'OSN',
  ),
  CarrierInfo(
    name: 'Terminal One',
    asset: 'assets/onboarding/carrier_terminal_one.png',
    trackingPrefix: 'T1',
  ),
  CarrierInfo(
    name: 'Procolis',
    asset: 'assets/onboarding/carrier_procolis.png',
    trackingPrefix: 'PRO',
  ),
];

/// Carriers merchants can link with their own API credentials (mirrors the
/// web app's CONNECTABLE map in delivery settings).
class ConnectableCarrier {
  /// Display name sent to the `carrier-connect` edge function (web naming).
  final String webName;
  final String key;
  final List<(String id, String labelAr)> fields;

  const ConnectableCarrier({
    required this.webName,
    required this.key,
    required this.fields,
  });
}

const kConnectableCarriers = <ConnectableCarrier>[
  ConnectableCarrier(
    webName: 'ZR Express',
    key: 'zrexpress',
    fields: [('apiKey', 'مفتاح API'), ('tenantId', 'Tenant ID')],
  ),
  ConnectableCarrier(
    webName: 'Ecom Delivery',
    key: 'ecomdelivery',
    fields: [('apiKey', 'مفتاح API'), ('apiToken', 'رمز API')],
  ),
  ConnectableCarrier(
    webName: 'OSEN Logistic',
    key: 'osenexpress',
    fields: [('token', 'الرمز (Token)')],
  ),
  ConnectableCarrier(
    webName: 'Terminal One Delivery',
    key: 'terminaldelivery',
    fields: [('token', 'الرمز (Token)')],
  ),
  ConnectableCarrier(
    webName: 'Zimou Express',
    key: 'zimou',
    fields: [('token', 'الرمز (Token)')],
  ),
];

/// Fuzzy lookup so stored carrier names ("Terminal 1", "OSEN Logistic",
/// "Zimou Express", ...) resolve to a logo + tracking prefix.
CarrierInfo? carrierByName(String? name) {
  final n = (name ?? '').trim().toLowerCase();
  if (n.isEmpty) return null;
  for (final c in kCarriers) {
    if (c.name.toLowerCase() == n) return c;
  }
  for (final c in kCarriers) {
    final key = c.name.toLowerCase().split(' ').first;
    if (key.length >= 3 && n.contains(key)) return c;
  }
  return null;
}

import '../core/formatters.dart' show wilayaLabel;

class Store {
  final String id;
  final String name;
  final String? wilaya;
  final String? phone;
  final bool onboardingCompleted;

  const Store({
    required this.id,
    required this.name,
    this.wilaya,
    this.phone,
    this.onboardingCompleted = false,
  });

  factory Store.fromJson(Map<String, dynamic> j) => Store(
    id: j['id'] as String,
    name: (j['name'] as String?) ?? 'متجر',
    wilaya: j['wilaya'] as String?,
    phone: j['phone'] as String?,
    onboardingCompleted: (j['onboarding_completed'] as bool?) ?? false,
  );
}

class OrderItem {
  final String name;
  final int quantity;
  final double price;
  final String? productId;

  const OrderItem({
    required this.name,
    required this.quantity,
    required this.price,
    this.productId,
  });

  factory OrderItem.fromJson(Map<String, dynamic> j) => OrderItem(
    name: (j['name'] as String?) ?? '',
    quantity: (j['quantity'] as num?)?.toInt() ?? 1,
    price: ((j['price'] as num?) ?? 0).toDouble(),
    productId: j['product_id'] as String?,
  );
}

class Order {
  final String id;
  final String? number;
  final String? customerName;
  final String? phone;
  final String? wilaya;
  final String? commune;
  final String? address;
  final double total;
  final double deliveryPrice;
  final String deliveryType;
  final String status;
  final String confirmationStatus;
  final String? carrier;
  final String? notes;
  final String? trackingNumber;
  final String? source;
  final bool returnRestock;
  final String createdAt;
  final List<OrderItem> items;

  const Order({
    required this.id,
    this.number,
    this.customerName,
    this.phone,
    this.wilaya,
    this.commune,
    this.address,
    this.total = 0,
    this.deliveryPrice = 0,
    this.deliveryType = 'home',
    this.status = 'new',
    this.confirmationStatus = 'pending',
    this.carrier,
    this.notes,
    this.trackingNumber,
    this.source,
    this.returnRestock = false,
    this.createdAt = '',
    this.items = const [],
  });

  factory Order.fromJson(Map<String, dynamic> j) {
    final rawItems = j['order_items'];
    return Order(
      id: j['id'] as String,
      number: j['number'] as String?,
      customerName: j['customer_name'] as String?,
      phone: j['phone'] as String?,
      wilaya: j['wilaya'] as String?,
      commune: j['commune'] as String?,
      address: j['address'] as String?,
      total: ((j['total'] as num?) ?? 0).toDouble(),
      deliveryPrice: ((j['delivery_price'] as num?) ?? 0).toDouble(),
      deliveryType: (j['delivery_type'] as String?) ?? 'home',
      status: (j['status'] as String?) ?? 'new',
      confirmationStatus: (j['confirmation_status'] as String?) ?? 'pending',
      carrier: j['carrier'] as String?,
      notes: j['notes'] as String?,
      trackingNumber: j['tracking_number'] as String?,
      source: j['source'] as String?,
      returnRestock: (j['return_restock'] as bool?) ?? false,
      createdAt: (j['created_at'] as String?) ?? '',
      items: rawItems is List
          ? rawItems
                .map((e) => OrderItem.fromJson(e as Map<String, dynamic>))
                .toList()
          : const [],
    );
  }

  bool get isConfirmed =>
      status == 'confirmed' || status == 'shipped' || status == 'delivered';

  /// "31 · وهران · نقطة استلام"
  String get subtitle {
    final w = wilayaLabel(wilaya);
    final parts = <String>[
      if (w.isNotEmpty) w,
      if ((commune ?? '').isNotEmpty) commune!,
      if (deliveryType == 'pickup') 'نقطة استلام' else 'للمنزل',
    ];
    return parts.join(' · ');
  }

  String get productLine =>
      items.isEmpty ? (notes ?? '') : items.map((e) => e.name).join('، ');
}

class Shipment {
  final String id;
  final String orderId;
  final String carrier;
  final String? carrierKey;
  final double codAmount;
  final bool collected;
  final String status;
  final String? trackingNumber;
  final String? payoutId;
  final String createdAt;

  const Shipment({
    required this.id,
    required this.orderId,
    required this.carrier,
    this.carrierKey,
    this.codAmount = 0,
    this.collected = false,
    this.status = 'pending',
    this.trackingNumber,
    this.payoutId,
    this.createdAt = '',
  });

  factory Shipment.fromJson(Map<String, dynamic> j) => Shipment(
    id: j['id'] as String,
    orderId: (j['order_id'] as String?) ?? '',
    carrier: (j['carrier'] as String?) ?? '—',
    carrierKey: j['carrier_key'] as String?,
    codAmount: ((j['cod_amount'] as num?) ?? 0).toDouble(),
    collected: (j['collected'] as bool?) ?? false,
    status: (j['status'] as String?) ?? 'pending',
    trackingNumber: j['tracking_number'] as String?,
    payoutId: j['payout_id'] as String?,
    createdAt: (j['created_at'] as String?) ?? '',
  );

  bool get active => !['delivered', 'returned', 'canceled'].contains(status);
}

class Payout {
  final String id;
  final double amount;
  final String carrier;
  final String paidAt;
  final String? note;

  const Payout({
    required this.id,
    required this.amount,
    required this.carrier,
    required this.paidAt,
    this.note,
  });

  factory Payout.fromJson(Map<String, dynamic> j) => Payout(
    id: j['id'] as String,
    amount: ((j['amount'] as num?) ?? 0).toDouble(),
    carrier: (j['carrier'] as String?) ?? '—',
    paidAt: (j['paid_at'] as String?) ?? '',
    note: j['note'] as String?,
  );
}

class Product {
  final String id;
  final String name;
  final String? sku;
  final double price;
  final double cost;
  final int stock;
  final int lowStockThreshold;
  final String? category;

  const Product({
    required this.id,
    required this.name,
    this.sku,
    this.price = 0,
    this.cost = 0,
    this.stock = 0,
    this.lowStockThreshold = 0,
    this.category,
  });

  factory Product.fromJson(Map<String, dynamic> j) => Product(
    id: j['id'] as String,
    name: (j['name'] as String?) ?? '',
    sku: j['sku'] as String?,
    price: ((j['price'] as num?) ?? 0).toDouble(),
    cost: ((j['cost'] as num?) ?? 0).toDouble(),
    stock: ((j['stock'] as num?) ?? 0).toInt(),
    lowStockThreshold: ((j['low_stock_threshold'] as num?) ?? 0).toInt(),
    category: j['category'] as String?,
  );
}

/// Payload of `get_dashboard_stats`.
class DashboardStats {
  final int totalOrders;
  final Map<String, int> byStatus;
  final double revenue;
  final double productCosts;
  final double deliveryCosts;
  final double adSpend;
  final double expenses;
  final double netProfit;

  const DashboardStats({
    required this.totalOrders,
    required this.byStatus,
    required this.revenue,
    required this.productCosts,
    required this.deliveryCosts,
    required this.adSpend,
    required this.expenses,
    required this.netProfit,
  });

  factory DashboardStats.fromRpc(dynamic data) {
    final row = data is List
        ? (data.isNotEmpty ? data.first as Map<String, dynamic> : null)
        : data as Map<String, dynamic>?;
    final byStatus = <String, int>{};
    final raw = row?['orders_by_status'];
    if (raw is Map) {
      raw.forEach((k, v) => byStatus['$k'] = ((v as num?) ?? 0).toInt());
    }
    num n(String key) => ((row?[key] as num?) ?? 0);
    return DashboardStats(
      totalOrders: n('total_orders').toInt(),
      byStatus: byStatus,
      revenue: n('revenue').toDouble(),
      productCosts: n('product_costs').toDouble(),
      deliveryCosts: n('delivery_costs').toDouble(),
      adSpend: n('ad_spend').toDouble(),
      expenses: n('expenses').toDouble(),
      netProfit: n('net_profit').toDouble(),
    );
  }

  int statusCount(String status) => byStatus[status] ?? 0;

  /// confirmed + shipped + delivered
  int get confirmedCount =>
      statusCount('confirmed') +
      statusCount('shipped') +
      statusCount('delivered');

  int get pendingCount => statusCount('new');

  double get confirmRate =>
      totalOrders == 0 ? 0 : (confirmedCount / totalOrders) * 100;
}

/// One row of `order_events` (timeline entries).
class OrderEvent {
  final String id;
  final String orderId;
  final String type;
  final String? note;
  final String? fromStatus;
  final String? toStatus;
  final String createdAt;

  const OrderEvent({
    required this.id,
    required this.orderId,
    required this.type,
    this.note,
    this.fromStatus,
    this.toStatus,
    required this.createdAt,
  });

  factory OrderEvent.fromJson(Map<String, dynamic> j) => OrderEvent(
    id: j['id'] as String,
    orderId: (j['order_id'] as String?) ?? '',
    type: (j['type'] as String?) ?? '',
    note: j['note'] as String?,
    fromStatus: j['from_status'] as String?,
    toStatus: j['to_status'] as String?,
    createdAt: (j['created_at'] as String?) ?? '',
  );
}

/// One row of `stock_movements`.
class StockMovement {
  final String id;
  final String productId;
  final String? orderId;
  final int change;
  final String reason;
  final String createdAt;

  const StockMovement({
    required this.id,
    required this.productId,
    this.orderId,
    required this.change,
    required this.reason,
    required this.createdAt,
  });

  factory StockMovement.fromJson(Map<String, dynamic> j) => StockMovement(
    id: j['id'] as String,
    productId: (j['product_id'] as String?) ?? '',
    orderId: j['order_id'] as String?,
    change: (j['change'] as num?)?.toInt() ?? 0,
    reason: (j['reason'] as String?) ?? '',
    createdAt: (j['created_at'] as String?) ?? '',
  );
}

/// One row of `expenses`.
class Expense {
  final String id;
  final double amount;
  final String category;
  final String date;
  final String? note;

  const Expense({
    required this.id,
    required this.amount,
    required this.category,
    required this.date,
    this.note,
  });

  factory Expense.fromJson(Map<String, dynamic> j) => Expense(
    id: j['id'] as String,
    amount: ((j['amount'] as num?) ?? 0).toDouble(),
    category: (j['category'] as String?) ?? 'general',
    date: (j['date'] as String?) ?? '',
    note: j['note'] as String?,
  );
}

/// One row of `ad_spend` (advertising campaign spend).
class AdSpend {
  final String id;
  final String platform;
  final double amount;
  final String date;
  final String? note;

  const AdSpend({
    required this.id,
    required this.platform,
    required this.amount,
    required this.date,
    this.note,
  });

  factory AdSpend.fromJson(Map<String, dynamic> j) => AdSpend(
    id: j['id'] as String,
    platform: (j['platform'] as String?) ?? '',
    amount: ((j['amount'] as num?) ?? 0).toDouble(),
    date: (j['date'] as String?) ?? '',
    note: j['note'] as String?,
  );
}

/// One row of `user_roles` joined with the profile display name.
class TeamMember {
  final String userId;
  final String role;
  final String displayName;

  const TeamMember({
    required this.userId,
    required this.role,
    required this.displayName,
  });
}

/// One row of `team_invites`.
class TeamInvite {
  final String id;
  final String email;
  final String role;
  final String status;
  final String createdAt;

  const TeamInvite({
    required this.id,
    required this.email,
    required this.role,
    required this.status,
    required this.createdAt,
  });

  factory TeamInvite.fromJson(Map<String, dynamic> j) => TeamInvite(
    id: j['id'] as String,
    email: (j['email'] as String?) ?? '',
    role: (j['role'] as String?) ?? 'agent',
    status: (j['status'] as String?) ?? 'pending',
    createdAt: (j['created_at'] as String?) ?? '',
  );
}

/// One row of `api_keys` (secret only ever shown once at creation).
class ApiKeyEntry {
  final String id;
  final String name;
  final String keyPrefix;
  final String createdAt;
  final String? lastUsedAt;
  final String? revokedAt;

  const ApiKeyEntry({
    required this.id,
    required this.name,
    required this.keyPrefix,
    required this.createdAt,
    this.lastUsedAt,
    this.revokedAt,
  });

  bool get revoked => revokedAt != null;

  factory ApiKeyEntry.fromJson(Map<String, dynamic> j) => ApiKeyEntry(
    id: j['id'] as String,
    name: (j['name'] as String?) ?? '',
    keyPrefix: (j['key_prefix'] as String?) ?? '',
    createdAt: (j['created_at'] as String?) ?? '',
    lastUsedAt: j['last_used_at'] as String?,
    revokedAt: j['revoked_at'] as String?,
  );
}

/// One row of `blacklist`.
class BlacklistEntry {
  final String id;
  final String phone;
  final String? reason;
  final String createdAt;

  const BlacklistEntry({
    required this.id,
    required this.phone,
    this.reason,
    required this.createdAt,
  });

  factory BlacklistEntry.fromJson(Map<String, dynamic> j) => BlacklistEntry(
    id: j['id'] as String,
    phone: (j['phone'] as String?) ?? '',
    reason: j['reason'] as String?,
    createdAt: (j['created_at'] as String?) ?? '',
  );
}

/// One row of `sms_notifications`.
class SmsNotification {
  final String id;
  final String? orderId;
  final String phone;
  final String status;
  final String provider;
  final String message;
  final String? error;
  final String createdAt;

  const SmsNotification({
    required this.id,
    this.orderId,
    required this.phone,
    required this.status,
    required this.provider,
    required this.message,
    this.error,
    required this.createdAt,
  });

  factory SmsNotification.fromJson(Map<String, dynamic> j) => SmsNotification(
    id: j['id'] as String,
    orderId: j['order_id'] as String?,
    phone: (j['phone'] as String?) ?? '',
    status: (j['status'] as String?) ?? '',
    provider: (j['provider'] as String?) ?? '',
    message: (j['message'] as String?) ?? '',
    error: j['error'] as String?,
    createdAt: (j['created_at'] as String?) ?? '',
  );
}

/// One row of `customer_notes`.
class CustomerNote {
  final String id;
  final String body;
  final String? authorId;
  final String createdAt;

  const CustomerNote({
    required this.id,
    required this.body,
    this.authorId,
    required this.createdAt,
  });

  factory CustomerNote.fromJson(Map<String, dynamic> j) => CustomerNote(
    id: j['id'] as String,
    body: (j['body'] as String?) ?? '',
    authorId: j['author_id'] as String?,
    createdAt: (j['created_at'] as String?) ?? '',
  );
}

/// One day of `get_dashboard_daily_series`.
class DailyPoint {
  final String day;
  final double sales;
  final double profit;
  final int orders;
  final int delivered;

  const DailyPoint({
    required this.day,
    required this.sales,
    required this.profit,
    required this.orders,
    required this.delivered,
  });

  factory DailyPoint.fromJson(Map<String, dynamic> j) => DailyPoint(
    day: (j['day'] as String?) ?? '',
    sales: ((j['sales'] as num?) ?? 0).toDouble(),
    profit: ((j['profit'] as num?) ?? 0).toDouble(),
    orders: ((j['total_orders'] as num?) ?? 0).toInt(),
    delivered: ((j['delivered_count'] as num?)?.toInt() ?? 0),
  );
}

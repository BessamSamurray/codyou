import 'package:supabase_flutter/supabase_flutter.dart';

import '../core/carriers.dart';
import '../core/formatters.dart';
import '../models/models.dart';

/// All Supabase access for the app, mirroring the web app's queries.
class Api {
  Api._();

  static SupabaseClient get _db => Supabase.instance.client;
  static User? get user => _db.auth.currentUser;

  static String get _orderSelect => '*, order_items(name, quantity, price)';

  // ---------------------------------------------------------------- auth

  static Future<void> signIn(String email, String password) async {
    await _db.auth.signInWithPassword(email: email.trim(), password: password);
  }

  /// Returns "ok" when a session was created, "confirm" when Supabase asks
  /// the user to confirm the e-mail first.
  static Future<String> signUp({
    required String name,
    required String storeName,
    required String wilaya,
    String phone = '',
    required String email,
    required String password,
  }) async {
    final parts = name.trim().split(RegExp(r'\s+'));
    final response = await _db.auth.signUp(
      email: email.trim(),
      password: password,
      data: {
        'first_name': parts.isNotEmpty ? parts.first : name,
        'last_name': parts.length > 1 ? parts.sublist(1).join(' ') : '',
        'display_name': name.trim(),
        'full_name': name.trim(),
        'phone': phone.trim(),
        'store_name': storeName.trim(),
        'wilaya': wilaya,
      },
    );
    final created = response.user;
    if (created == null) throw Exception('تعذر إنشاء الحساب');
    if (response.session == null) return 'confirm';

    // A database trigger creates the store row on sign-up; patch it like the
    // web signup wizard does.
    try {
      final store = await _db
          .from('stores')
          .select('id')
          .eq('owner_id', created.id)
          .limit(1)
          .maybeSingle();
      if (store != null) {
        await _db
            .from('stores')
            .update({
              'name': storeName.trim(),
              'wilaya': wilaya,
              if (phone.trim().isNotEmpty) 'phone': phone.trim(),
            })
            .eq('id', store['id'] as String);
      }
    } catch (_) {
      // The store backfill must not block account creation.
    }
    return 'ok';
  }

  static Future<void> signOut() => _db.auth.signOut();

  // --------------------------------------------------------------- store

  static Future<Store?> fetchStore(String userId) async {
    final row = await _db
        .from('stores')
        .select('id, name, wilaya, phone, onboarding_completed')
        .eq('owner_id', userId)
        .limit(1)
        .maybeSingle();
    return row == null ? null : Store.fromJson(row);
  }

  static Future<String?> fetchDisplayName() async {
    final u = user;
    if (u == null) return null;
    try {
      final row = await _db
          .from('profiles')
          .select('display_name')
          .eq('id', u.id)
          .maybeSingle();
      final fromProfile = (row?['display_name'] as String?)?.trim();
      if (fromProfile != null && fromProfile.isNotEmpty) return fromProfile;
    } catch (_) {
      // Profiles may be unavailable; fall back to auth metadata.
    }
    final meta = u.userMetadata ?? const {};
    final metaName =
        (meta['display_name'] ?? meta['full_name'] ?? meta['name']) as String?;
    return metaName?.trim().isNotEmpty == true
        ? metaName!.trim()
        : (u.email ?? '');
  }

  // -------------------------------------------------------------- stats

  static Future<DashboardStats> stats(
    String storeId, {
    String? from,
    String? to,
  }) async {
    final data = await _db.rpc(
      'get_dashboard_stats',
      params: {'_store_id': storeId, '_from': from, '_to': to},
    );
    return DashboardStats.fromRpc(data);
  }

  /// Sum of `total` for confirmed/shipped/delivered orders (COD sales locked in).
  static Future<double> confirmedSales(
    String storeId, {
    String? from,
    String? to,
  }) async {
    var q = _db.from('orders').select('total').eq('store_id', storeId).inFilter(
      'status',
      ['confirmed', 'shipped', 'delivered'],
    );
    if (from != null) q = q.gte('created_at', from);
    if (to != null) q = q.lte('created_at', to);
    final rows = await q.limit(5000);
    var sum = 0.0;
    for (final r in rows) {
      sum += ((r['total'] as num?) ?? 0).toDouble();
    }
    return sum;
  }

  /// COD amount still held by carriers (not collected yet), grouped per carrier.
  static Future<(double amount, int carriers)> uncollectedCod(
    String storeId,
  ) async {
    final rows = await _db
        .from('shipments')
        .select('cod_amount, carrier')
        .eq('store_id', storeId)
        .eq('collected', false)
        .limit(5000);
    var sum = 0.0;
    final carriers = <String>{};
    for (final r in rows) {
      sum += ((r['cod_amount'] as num?) ?? 0).toDouble();
      final c = (r['carrier'] as String?) ?? '';
      if (c.isNotEmpty) carriers.add(c);
    }
    return (sum, carriers.length);
  }

  /// Shipments created today, counted per carrier (top carriers on home).
  static Future<Map<String, int>> todayShipmentsByCarrier(
    String storeId,
  ) async {
    final rows = await _db
        .from('shipments')
        .select('carrier')
        .eq('store_id', storeId)
        .gte('created_at', todayIsoStart())
        .limit(2000);
    final counts = <String, int>{};
    for (final r in rows) {
      final c = (r['carrier'] as String?) ?? '—';
      counts[c] = (counts[c] ?? 0) + 1;
    }
    return counts;
  }

  // ------------------------------------------------------------- orders

  static Future<List<Order>> fetchOrders(
    String storeId, {
    String? status,
    String search = '',
    int limit = 100,
  }) async {
    var q = _db.from('orders').select(_orderSelect).eq('store_id', storeId);
    if (status != null && status.isNotEmpty) q = q.eq('status', status);
    final term = search.trim().replaceAll(RegExp(r'[%_,()]'), ' ').trim();
    if (term.isNotEmpty) {
      final pattern = '%$term%';
      q = q.or(
        'customer_name.ilike.$pattern,phone.ilike.$pattern,wilaya.ilike.$pattern,number.ilike.$pattern',
      );
    }
    final rows = await q.order('created_at', ascending: false).limit(limit);
    return rows.map(Order.fromJson).toList();
  }

  static Future<List<Order>> fetchPendingOrders(
    String storeId, {
    int limit = 100,
  }) => fetchOrders(storeId, status: 'new', limit: limit);

  static Future<Order?> fetchOrder(String storeId, String orderId) async {
    final row = await _db
        .from('orders')
        .select(_orderSelect)
        .eq('id', orderId)
        .eq('store_id', storeId)
        .maybeSingle();
    return row == null ? null : Order.fromJson(row);
  }

  /// Confirmation attempt number per order (count of prior confirmation events).
  static Future<Map<String, int>> confirmationAttempts(
    String storeId,
    List<String> orderIds,
  ) async {
    if (orderIds.isEmpty) return {};
    final rows = await _db
        .from('order_events')
        .select('order_id')
        .eq('store_id', storeId)
        .eq('type', 'confirmation')
        .inFilter('order_id', orderIds)
        .limit(2000);
    final counts = <String, int>{};
    for (final r in rows) {
      final id = r['order_id'] as String?;
      if (id != null) counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  }

  /// Customer reliability score (delivered vs returned) for a set of phones.
  /// Returns phone -> percent; phones without history are omitted.
  static Future<Map<String, double>> customerScores(
    String storeId,
    List<String> phones,
  ) async {
    final clean = phones
        .map(phoneDigits)
        .where((p) => p.isNotEmpty)
        .toSet()
        .toList();
    if (clean.isEmpty) return {};
    try {
      final rows = await _db
          .from('orders')
          .select('phone, status')
          .eq('store_id', storeId)
          .inFilter('phone', clean)
          .limit(5000);
      final delivered = <String, int>{};
      final returned = <String, int>{};
      for (final r in rows) {
        final p = phoneDigits(r['phone'] as String?);
        if (p.isEmpty) continue;
        final s = r['status'];
        if (s == 'delivered') delivered[p] = (delivered[p] ?? 0) + 1;
        if (s == 'returned' || s == 'canceled') {
          returned[p] = (returned[p] ?? 0) + 1;
        }
      }
      final out = <String, double>{};
      for (final p in delivered.keys) {
        final d = delivered[p] ?? 0;
        final r = returned[p] ?? 0;
        if (d + r == 0) continue;
        out[p] = d / (d + r) * 100;
      }
      return out;
    } catch (_) {
      return {};
    }
  }

  static Future<void> recordConfirmation(
    String storeId,
    String orderId,
    String result,
  ) async {
    await _db
        .from('orders')
        .update({'confirmation_status': result})
        .eq('id', orderId)
        .eq('store_id', storeId);
    await _db.from('order_events').insert({
      'order_id': orderId,
      'store_id': storeId,
      'type': 'confirmation',
      'note': result,
      'user_id': user?.id,
    });
  }

  static Future<void> updateStatus(
    String storeId,
    String orderId,
    String fromStatus,
    String status,
  ) async {
    final current = await _db
        .from('orders')
        .select('status, payload')
        .eq('id', orderId)
        .eq('store_id', storeId)
        .maybeSingle();
    final payload = <String, dynamic>{'status': status};
    final prev = current?['payload'];
    if (prev is Map) {
      prev.forEach((k, v) => payload['$k'] = v);
      payload['status'] = status;
    }
    await _db
        .from('orders')
        .update({'status': status, 'payload': payload})
        .eq('id', orderId)
        .eq('store_id', storeId);
    await _db.from('order_events').insert({
      'order_id': orderId,
      'store_id': storeId,
      'type': 'status_change',
      'from_status': fromStatus,
      'to_status': status,
      'user_id': user?.id,
    });
  }

  /// Confirmation queue: "تم التأكيد" = answered + confirmed.
  static Future<void> confirmOrder(String storeId, Order order) async {
    await recordConfirmation(storeId, order.id, 'answered');
    await updateStatus(storeId, order.id, order.status, 'confirmed');
  }

  /// "إلغاء الطلب" = refused + canceled.
  static Future<void> refuseOrder(String storeId, Order order) async {
    await recordConfirmation(storeId, order.id, 'refused');
    await updateStatus(storeId, order.id, order.status, 'canceled');
  }

  static Future<void> setConfirmationResult(
    String storeId,
    String orderId,
    String result,
  ) => recordConfirmation(storeId, orderId, result);

  /// Create a manual order (quick add from the orders screen).
  static Future<void> createOrder(
    String storeId, {
    required String name,
    required String phone,
    required String wilaya,
    required double total,
    String notes = '',
    String commune = '',
    String address = '',
    double deliveryPrice = 0,
    String deliveryType = 'home',
    String? carrier,
    String? productName,
    double? productPrice,
    String? productId,
  }) async {
    final data = await _db
        .from('orders')
        .insert({
          'store_id': storeId,
          'status': 'new',
          'confirmation_status': 'pending',
          'source': 'manual',
          'customer_name': name.trim(),
          'phone': phone.trim(),
          'wilaya': wilaya,
          if (commune.trim().isNotEmpty) 'commune': commune.trim(),
          if (address.trim().isNotEmpty) 'address': address.trim(),
          'total': total,
          'delivery_type': deliveryType,
          'delivery_price': deliveryPrice,
          if (carrier != null && carrier.isNotEmpty) 'carrier': carrier,
          'notes': notes.trim().isEmpty ? null : notes.trim(),
          'payload': {'status': 'new'},
        })
        .select('id')
        .single();
    final orderId = data['id'] as String;
    if (productName != null && productName.trim().isNotEmpty) {
      await _db.from('order_items').insert({
        'store_id': storeId,
        'order_id': orderId,
        'product_id': productId,
        'name': productName.trim(),
        'quantity': 1,
        'price': productPrice ?? total,
      });
    }
    await _db.from('order_events').insert({
      'order_id': orderId,
      'store_id': storeId,
      'type': 'created',
      'to_status': 'new',
      'user_id': user?.id,
    });
  }

  /// Patch a single order column (wilaya / carrier edits from details).
  static Future<void> updateOrderField(
    String storeId,
    String orderId,
    String field,
    Object? value,
  ) async {
    await _db
        .from('orders')
        .update({field: value})
        .eq('id', orderId)
        .eq('store_id', storeId);
  }

  /// Timeline rows for one order, oldest first.
  static Future<List<OrderEvent>> fetchOrderEvents(
    String storeId,
    String orderId,
  ) async {
    final rows = await _db
        .from('order_events')
        .select('*')
        .eq('store_id', storeId)
        .eq('order_id', orderId)
        .order('created_at', ascending: true)
        .limit(100);
    return rows.map(OrderEvent.fromJson).toList();
  }

  /// Most recent order events across the store (home activity feed).
  static Future<List<OrderEvent>> fetchRecentEvents(
    String storeId, {
    int limit = 5,
  }) async {
    final rows = await _db
        .from('order_events')
        .select('*')
        .eq('store_id', storeId)
        .order('created_at', ascending: false)
        .limit(limit);
    return rows.map(OrderEvent.fromJson).toList();
  }

  /// Register a return: status -> returned, optional stock restock through
  /// the atomic `adjust_stock` RPC (one call per item with a product id),
  /// and a timeline event carrying the reason.
  static Future<void> registerReturn(
    String storeId,
    Order order, {
    required String reason,
    required bool restock,
  }) async {
    await updateStatus(storeId, order.id, order.status, 'returned');
    await _db
        .from('orders')
        .update({'return_restock': restock})
        .eq('id', order.id)
        .eq('store_id', storeId);
    await _db.from('order_events').insert({
      'order_id': order.id,
      'store_id': storeId,
      'type': 'return',
      'from_status': order.status,
      'to_status': 'returned',
      'note': reason,
      'user_id': user?.id,
    });
    if (restock) {
      for (final item in order.items) {
        final pid = item.productId;
        if (pid == null || pid.isEmpty) continue;
        try {
          await adjustStock(pid, item.quantity, 'return_restock');
        } catch (_) {
          // Restock is best-effort per item; the return itself succeeded.
        }
      }
    }
  }

  // ---------------------------------------------------------- shipments

  static Future<List<Shipment>> fetchShipments(
    String storeId, {
    int limit = 300,
  }) async {
    final rows = await _db
        .from('shipments')
        .select('*')
        .eq('store_id', storeId)
        .order('created_at', ascending: false)
        .limit(limit);
    return rows.map(Shipment.fromJson).toList();
  }

  // ------------------------------------------------------------- payouts

  static Future<List<Payout>> fetchPayouts(
    String storeId, {
    int limit = 100,
  }) async {
    final rows = await _db
        .from('payouts')
        .select('*')
        .eq('store_id', storeId)
        .order('paid_at', ascending: false)
        .limit(limit);
    return rows.map(Payout.fromJson).toList();
  }

  // -------------------------------------------------------- carriers

  static Future<List<String>> fetchConnectedCarriers(String storeId) async {
    final rows = await _db
        .from('store_delivery_companies')
        .select('company')
        .eq('store_id', storeId)
        .order('created_at', ascending: true)
        .limit(100);
    return rows
        .map((r) => (r['company'] as String?) ?? '')
        .where((c) => c.isNotEmpty)
        .toList();
  }

  static Future<void> connectCarrier(String storeId, String company) async {
    await _db.from('store_delivery_companies').insert({
      'store_id': storeId,
      'company': company,
    });
  }

  // ------------------------------------------------------------ products

  static Future<List<Product>> fetchProducts(
    String storeId, {
    int limit = 200,
  }) async {
    final rows = await _db
        .from('products')
        .select('*')
        .eq('store_id', storeId)
        .eq('active', true)
        .order('created_at', ascending: false)
        .limit(limit);
    return rows.map(Product.fromJson).toList();
  }

  static Future<void> createProduct(
    String storeId, {
    required String name,
    required double price,
    double cost = 0,
    int stock = 0,
    String? category,
    String? sku,
    int lowStockThreshold = 5,
  }) async {
    await _db.from('products').insert({
      'store_id': storeId,
      'name': name.trim(),
      'price': price,
      'cost': cost,
      'stock': stock,
      'active': true,
      'low_stock_threshold': lowStockThreshold,
      if (category != null && category.isNotEmpty) 'category': category,
      if (sku != null && sku.trim().isNotEmpty) 'sku': sku.trim(),
    });
  }

  /// Manual stock adjustment through the atomic three-argument
  /// `adjust_stock` RPC (locks the product and writes quantity + movement
  /// in one transaction). Never insert a `stock_movements` row directly.
  static Future<int> adjustStock(
    String productId,
    int delta,
    String reason,
  ) async {
    final data = await _db.rpc(
      'adjust_stock',
      params: {
        'p_product_id': productId,
        'p_change': delta,
        'p_reason': reason,
      },
    );
    return (data as num?)?.toInt() ?? 0;
  }

  static Future<List<StockMovement>> fetchStockMovements(
    String storeId, {
    String? productId,
    int limit = 100,
  }) async {
    var q = _db.from('stock_movements').select('*').eq('store_id', storeId);
    if (productId != null && productId.isNotEmpty) {
      q = q.eq('product_id', productId);
    }
    final rows = await q.order('created_at', ascending: false).limit(limit);
    return rows.map(StockMovement.fromJson).toList();
  }

  // ---------------------------------------------------------- shipments

  /// (total COD, collected, uncollected) across all shipments.
  static Future<(double, double, double)> codSummary(String storeId) async {
    final rows = await _db
        .from('shipments')
        .select('cod_amount, collected')
        .eq('store_id', storeId)
        .limit(5000);
    var total = 0.0;
    var collected = 0.0;
    for (final r in rows) {
      final amount = ((r['cod_amount'] as num?) ?? 0).toDouble();
      total += amount;
      if ((r['collected'] as bool?) ?? false) collected += amount;
    }
    return (total, collected, total - collected);
  }

  /// Create a parcel for [order] with [carrierName]: inserts the shipment,
  /// stamps the order with carrier + tracking number, and moves it to
  /// `shipped`. Returns the generated tracking number.
  static Future<String> createParcel(
    String storeId,
    Order order,
    String carrierName,
  ) async {
    final info = carrierByName(carrierName);
    final prefix =
        info?.trackingPrefix ??
        carrierName
            .replaceAll(RegExp(r'[^A-Za-z]'), '')
            .toUpperCase()
            .padRight(3, 'X')
            .substring(0, 3);
    var digits = phoneDigits(order.number);
    if (digits.length < 6) {
      digits = '${DateTime.now().microsecondsSinceEpoch}$digits';
    }
    final suffix = prefix == 'YAL' ? 'DZ' : '';
    final tracking = '$prefix-${digits.substring(digits.length - 6)}$suffix';
    await _db
        .from('shipments')
        .insert({
          'store_id': storeId,
          'order_id': order.id,
          'carrier': carrierName,
          'carrier_key': carrierName.toLowerCase(),
          'cod_amount': order.total,
          'tracking_number': tracking,
          'status': 'pending',
        })
        .select('id')
        .single();
    await _db
        .from('orders')
        .update({'carrier': carrierName, 'tracking_number': tracking})
        .eq('id', order.id)
        .eq('store_id', storeId);
    await updateStatus(storeId, order.id, order.status, 'shipped');
    return tracking;
  }

  static Future<void> updateShipmentStatus(
    String storeId,
    String shipmentId,
    String status,
  ) async {
    await _db
        .from('shipments')
        .update({'status': status})
        .eq('id', shipmentId)
        .eq('store_id', storeId);
  }

  static Future<void> deleteShipment(String storeId, String shipmentId) async {
    await _db
        .from('shipments')
        .delete()
        .eq('id', shipmentId)
        .eq('store_id', storeId);
  }

  // ---------------------------------------------------------- blacklist

  static Future<void> addToBlacklist(
    String storeId,
    String phone,
    String reason,
  ) async {
    final digits = phoneDigits(phone);
    if (digits.isEmpty) return;
    await _db.from('blacklist').insert({
      'store_id': storeId,
      'phone': digits,
      'reason': reason,
    });
  }

  static Future<Set<String>> fetchBlacklistPhones(String storeId) async {
    try {
      final rows = await _db
          .from('blacklist')
          .select('phone')
          .eq('store_id', storeId)
          .limit(2000);
      return rows
          .map((r) => phoneDigits(r['phone'] as String?))
          .where((p) => p.isNotEmpty)
          .toSet();
    } catch (_) {
      return const {};
    }
  }

  // ---------------------------------------------------------------- auth

  static Future<void> resetPassword(String email) async {
    await _db.auth.resetPasswordForEmail(email.trim());
  }

  static Future<void> resendConfirmation(String email) async {
    await _db.auth.resend(type: OtpType.signup, email: email.trim());
  }

  static Future<void> updatePassword(String newPassword) async {
    await _db.auth.updateUser(UserAttributes(password: newPassword));
  }

  static Future<void> updateDisplayName(String name) async {
    final uid = user?.id;
    if (uid == null) throw Exception('no session');
    await _db
        .from('profiles')
        .update({'display_name': name.trim()})
        .eq('id', uid);
    await _db.auth.updateUser(
      UserAttributes(data: {'display_name': name.trim()}),
    );
  }

  static Future<void> updateLanguage(String lang) async {
    final uid = user?.id;
    if (uid == null) return;
    await _db.from('profiles').update({'language': lang}).eq('id', uid);
  }

  // --------------------------------------------------------------- store

  static Future<void> updateStore(
    String storeId, {
    String? name,
    String? phone,
    String? wilaya,
  }) async {
    await _db
        .from('stores')
        .update({
          'name': ?name?.trim(),
          'phone': ?(phone != null && phone.trim().isNotEmpty
              ? phone.trim()
              : null),
          'wilaya': ?wilaya,
        })
        .eq('id', storeId);
  }

  /// Persist questionnaire answers onto the store row (mirrors the web
  /// onboarding wizard fields). Best-effort.
  static Future<void> applyQuestionnaireAnswers(
    String storeId,
    Map<String, List<String>> answers,
  ) async {
    try {
      await _db
          .from('stores')
          .update({
            if ((answers['what_do_you_sell'] ?? const []).isNotEmpty)
              'business_type': answers['what_do_you_sell']!.first,
            if ((answers['daily_orders'] ?? const []).isNotEmpty)
              'monthly_orders': answers['daily_orders']!.first,
            if ((answers['order_sources'] ?? const []).isNotEmpty)
              'sales_channels': answers['order_sources'],
          })
          .eq('id', storeId);
    } catch (_) {
      // Questionnaire backfill must not block signup.
    }
  }

  // -------------------------------------------------------------- series

  static Future<List<DailyPoint>> fetchDailySeries(
    String storeId, {
    String? from,
    String? to,
  }) async {
    final data = await _db.rpc(
      'get_dashboard_daily_series',
      params: {'_store_id': storeId, '_from': from, '_to': to},
    );
    final rows = (data as List).cast<Map<String, dynamic>>();
    return rows.map(DailyPoint.fromJson).toList();
  }

  // -------------------------------------------------------- customer notes

  static List<String> _phoneVariants(String? phone) {
    final digits = phoneDigits(phone);
    if (digits.isEmpty) return const [];
    final variants = <String>{digits, phone?.trim() ?? ''};
    if (digits.startsWith('0')) {
      variants.add('+213${digits.substring(1)}');
      variants.add('213${digits.substring(1)}');
      variants.add('+213${digits.substring(1)}');
    } else if (digits.startsWith('213')) {
      variants.add('0${digits.substring(3)}');
      variants.add('+$digits');
    }
    return variants.where((v) => v.isNotEmpty).toList();
  }

  static Future<List<CustomerNote>> fetchCustomerNotes(
    String storeId,
    String phone,
  ) async {
    final variants = _phoneVariants(phone);
    if (variants.isEmpty) return const [];
    final rows = await _db
        .from('customer_notes')
        .select('*')
        .eq('store_id', storeId)
        .inFilter('customer_phone', variants)
        .order('created_at', ascending: false)
        .limit(100);
    return rows.map(CustomerNote.fromJson).toList();
  }

  static Future<void> addCustomerNote(
    String storeId,
    String phone,
    String body,
  ) async {
    await _db.from('customer_notes').insert({
      'store_id': storeId,
      'customer_phone': phoneDigits(phone),
      'body': body.trim(),
      'author_id': user?.id,
    });
  }

  static Future<void> updateCustomerNote(
    String storeId,
    String noteId,
    String body,
  ) async {
    await _db
        .from('customer_notes')
        .update({'body': body.trim()})
        .eq('id', noteId)
        .eq('store_id', storeId);
  }

  static Future<void> deleteCustomerNote(String storeId, String noteId) async {
    await _db
        .from('customer_notes')
        .delete()
        .eq('id', noteId)
        .eq('store_id', storeId);
  }

  // ------------------------------------------------------------- products

  static Future<void> updateProduct(
    String storeId,
    String productId,
    Map<String, Object?> fields,
  ) async {
    await _db
        .from('products')
        .update(fields)
        .eq('id', productId)
        .eq('store_id', storeId);
  }

  /// Soft delete: inactive products disappear from fetchProducts lists.
  static Future<void> deleteProduct(String storeId, String productId) async {
    await _db
        .from('products')
        .update({'active': false})
        .eq('id', productId)
        .eq('store_id', storeId);
  }

  static Future<void> updateOrderFull(
    String storeId,
    String orderId, {
    required Map<String, Object?> fields,
    required List<OrderItem> items,
  }) async {
    await _db
        .from('orders')
        .update(fields)
        .eq('id', orderId)
        .eq('store_id', storeId);
    await _db
        .from('order_items')
        .delete()
        .eq('order_id', orderId)
        .eq('store_id', storeId);
    if (items.isNotEmpty) {
      await _db.from('order_items').insert([
        for (final i in items)
          {
            'store_id': storeId,
            'order_id': orderId,
            'product_id': i.productId,
            'name': i.name,
            'quantity': i.quantity,
            'price': i.price,
          },
      ]);
    }
  }

  // ---------------------------------------------------- expenses & ads

  static Future<List<Expense>> fetchExpenses(String storeId) async {
    final rows = await _db
        .from('expenses')
        .select('*')
        .eq('store_id', storeId)
        .order('date', ascending: false)
        .limit(300);
    return rows.map(Expense.fromJson).toList();
  }

  static Future<void> addExpense(
    String storeId, {
    required double amount,
    required String category,
    required String date,
    String? note,
  }) async {
    await _db.from('expenses').insert({
      'store_id': storeId,
      'amount': amount,
      'category': category,
      'date': date,
      'note': note?.trim().isEmpty ?? true ? null : note!.trim(),
    });
  }

  static Future<void> deleteExpense(String storeId, String id) async {
    await _db.from('expenses').delete().eq('id', id).eq('store_id', storeId);
  }

  static Future<List<AdSpend>> fetchAdSpend(String storeId) async {
    final rows = await _db
        .from('ad_spend')
        .select('*')
        .eq('store_id', storeId)
        .order('date', ascending: false)
        .limit(300);
    return rows.map(AdSpend.fromJson).toList();
  }

  static Future<void> addAdSpend(
    String storeId, {
    required String platform,
    required double amount,
    required String date,
    String? note,
  }) async {
    await _db.from('ad_spend').insert({
      'store_id': storeId,
      'platform': platform.trim(),
      'amount': amount,
      'date': date,
      'note': note?.trim().isEmpty ?? true ? null : note!.trim(),
    });
  }

  static Future<void> deleteAdSpend(String storeId, String id) async {
    await _db.from('ad_spend').delete().eq('id', id).eq('store_id', storeId);
  }

  // --------------------------------------------------------------- payouts

  /// Record a carrier payout and link the collected shipments to it
  /// (`shipments.payout_id`, `collected = true`).
  static Future<void> recordPayout(
    String storeId, {
    required String carrier,
    required double amount,
    required String paidAt,
    String? note,
    List<String> shipmentIds = const [],
  }) async {
    final row = await _db
        .from('payouts')
        .insert({
          'store_id': storeId,
          'carrier': carrier,
          'amount': amount,
          'paid_at': paidAt,
          'note': note?.trim().isEmpty ?? true ? null : note!.trim(),
          'created_by': user?.id,
        })
        .select('id')
        .single();
    if (shipmentIds.isNotEmpty) {
      await _db
          .from('shipments')
          .update({
            'collected': true,
            'collected_at': DateTime.now().toUtc().toIso8601String(),
            'payout_id': row['id'],
          })
          .eq('store_id', storeId)
          .inFilter('id', shipmentIds);
    }
  }

  static Future<void> deletePayout(String storeId, String id) async {
    await _db.from('payouts').delete().eq('id', id).eq('store_id', storeId);
  }

  static Future<void> setShipmentCollected(
    String storeId,
    String shipmentId,
    bool collected,
  ) async {
    await _db
        .from('shipments')
        .update({
          'collected': collected,
          'collected_at': collected
              ? DateTime.now().toUtc().toIso8601String()
              : null,
        })
        .eq('id', shipmentId)
        .eq('store_id', storeId);
  }

  static Future<void> updateShipment(
    String storeId,
    String shipmentId, {
    String? trackingNumber,
    String? carrier,
  }) async {
    await _db
        .from('shipments')
        .update({
          'tracking_number': ?trackingNumber?.trim(),
          'carrier': ?carrier,
        })
        .eq('id', shipmentId)
        .eq('store_id', storeId);
  }

  // --------------------------------------------------------------- carriers

  static Future<void> disconnectCarrier(String storeId, String company) async {
    await _db
        .from('store_delivery_companies')
        .delete()
        .eq('store_id', storeId)
        .eq('company', company);
  }

  /// Connect a carrier with merchant credentials via the same
  /// `carrier-connect` edge function the web app uses.
  static Future<void> connectCarrierWithCredentials(
    String storeId,
    String carrier,
    Map<String, String> values,
  ) async {
    final response = await _db.functions.invoke(
      'carrier-connect',
      body: {
        'store_id': storeId,
        'carrier': carrier,
        ...values,
        'credentials': values,
      },
    );
    final data = response.data;
    if (data is Map && data['error'] != null) {
      throw Exception('${data['error']}');
    }
  }

  // ------------------------------------------------------------------ team

  static Future<String?> myRole(String storeId) async {
    final uid = user?.id;
    if (uid == null) return null;
    try {
      final row = await _db
          .from('user_roles')
          .select('role')
          .eq('user_id', uid)
          .eq('store_id', storeId)
          .maybeSingle();
      return row?['role'] as String?;
    } catch (_) {
      return null;
    }
  }

  static Future<List<TeamMember>> fetchTeamMembers(String storeId) async {
    final rows = await _db
        .from('user_roles')
        .select('user_id, role')
        .eq('store_id', storeId)
        .order('created_at', ascending: true)
        .limit(100);
    final ids = rows.map((r) => r['user_id'] as String).toList();
    final names = <String, String>{};
    if (ids.isNotEmpty) {
      try {
        final profiles = await _db
            .from('profiles')
            .select('id, display_name')
            .inFilter('id', ids);
        for (final p in profiles) {
          names[p['id'] as String] = (p['display_name'] as String?) ?? '';
        }
      } catch (_) {}
    }
    return [
      for (final r in rows)
        TeamMember(
          userId: r['user_id'] as String,
          role: (r['role'] as String?) ?? 'agent',
          displayName: names[r['user_id']] ?? '',
        ),
    ];
  }

  static Future<List<TeamInvite>> fetchInvites(String storeId) async {
    final rows = await _db
        .from('team_invites')
        .select('*')
        .eq('store_id', storeId)
        .order('created_at', ascending: false)
        .limit(100);
    return rows.map(TeamInvite.fromJson).toList();
  }

  static Future<void> createInvite(
    String storeId,
    String email,
    String role,
  ) async {
    await _db.from('team_invites').insert({
      'store_id': storeId,
      'email': email.trim().toLowerCase(),
      'role': role,
      'status': 'pending',
    });
  }

  static Future<void> cancelInvite(String storeId, String inviteId) async {
    await _db
        .from('team_invites')
        .delete()
        .eq('id', inviteId)
        .eq('store_id', storeId);
  }

  static Future<void> removeMember(String storeId, String userId) async {
    await _db
        .from('user_roles')
        .delete()
        .eq('store_id', storeId)
        .eq('user_id', userId);
  }

  // -------------------------------------------------------------- api keys

  static Future<List<ApiKeyEntry>> fetchApiKeys(String storeId) async {
    final rows = await _db
        .from('api_keys')
        .select('id, name, key_prefix, created_at, last_used_at, revoked_at')
        .eq('store_id', storeId)
        .order('created_at', ascending: false)
        .limit(100);
    return rows.map(ApiKeyEntry.fromJson).toList();
  }

  /// Creates a key via the `create_api_key` RPC; returns the one-time secret.
  static Future<String> createApiKey(String storeId, String name) async {
    final data = await _db.rpc(
      'create_api_key',
      params: {'p_name': name.trim(), 'p_store_id': storeId},
    );
    if (data is Map) {
      final key = data['api_key'] ?? data['key'] ?? data['secret'];
      if (key != null) return '$key';
    }
    throw Exception('تعذر إنشاء المفتاح');
  }

  static Future<void> revokeApiKey(String storeId, String keyId) async {
    await _db
        .from('api_keys')
        .update({'revoked_at': DateTime.now().toUtc().toIso8601String()})
        .eq('id', keyId)
        .eq('store_id', storeId);
  }

  // -------------------------------------------------------------- blacklist

  static Future<List<BlacklistEntry>> fetchBlacklist(String storeId) async {
    final rows = await _db
        .from('blacklist')
        .select('*')
        .eq('store_id', storeId)
        .order('created_at', ascending: false)
        .limit(500);
    return rows.map(BlacklistEntry.fromJson).toList();
  }

  static Future<void> removeFromBlacklist(String storeId, String id) async {
    await _db.from('blacklist').delete().eq('id', id).eq('store_id', storeId);
  }

  // -------------------------------------------------------------------- sms

  static Future<List<SmsNotification>> fetchSmsNotifications(
    String storeId,
  ) async {
    final rows = await _db
        .from('sms_notifications')
        .select('*')
        .eq('store_id', storeId)
        .order('created_at', ascending: false)
        .limit(100);
    return rows.map(SmsNotification.fromJson).toList();
  }

  static Future<void> resendSms(SmsNotification notification) async {
    final response = await _db.functions.invoke(
      'send-sms',
      body: {
        'order_id': notification.orderId,
        'phone': notification.phone,
        'message': notification.message,
        'status_kind': 'manual',
      },
    );
    final data = response.data;
    if (data is Map && data['success'] != true) {
      throw Exception('${data['error'] ?? 'فشل الإرسال'}');
    }
  }

  // --------------------------------------------------------- daily summary

  static Future<Map<String, dynamic>> dailySummaryStatus(String storeId) async {
    final response = await _db.functions.invoke(
      'daily-summary',
      body: {'action': 'status', 'store_id': storeId},
    );
    final data = response.data;
    return data is Map ? Map<String, dynamic>.from(data) : {};
  }

  static Future<void> saveDailySummary(
    String storeId, {
    required bool enabled,
    required String time,
    required String phone,
    required String lang,
  }) async {
    final response = await _db.functions.invoke(
      'daily-summary',
      body: {
        'action': 'save_settings',
        'store_id': storeId,
        'status': enabled ? 'active' : 'paused',
        'settings': {'time': time, 'phone': phone, 'lang': lang},
      },
    );
    final data = response.data;
    if (data is Map && data['error'] != null) {
      throw Exception('${data['error']}');
    }
  }

  static Future<void> sendDailyTest(
    String storeId, {
    required String phone,
    required String lang,
  }) async {
    final response = await _db.functions.invoke(
      'daily-summary',
      body: {
        'action': 'send_test',
        'store_id': storeId,
        'settings': {'phone': phone, 'lang': lang},
      },
    );
    final data = response.data;
    if (data is Map && data['error'] != null) {
      throw Exception('${data['error']}');
    }
  }
}

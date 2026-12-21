import 'package:supabase_flutter/supabase_flutter.dart';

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
        await _db.from('stores').update({
          'name': storeName.trim(),
          'wilaya': wilaya,
          if (phone.trim().isNotEmpty) 'phone': phone.trim(),
        }).eq('id', store['id'] as String);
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
      final row =
          await _db.from('profiles').select('display_name').eq('id', u.id).maybeSingle();
      final fromProfile = (row?['display_name'] as String?)?.trim();
      if (fromProfile != null && fromProfile.isNotEmpty) return fromProfile;
    } catch (_) {
      // Profiles may be unavailable; fall back to auth metadata.
    }
    final meta = u.userMetadata ?? const {};
    final metaName = (meta['display_name'] ?? meta['full_name'] ?? meta['name']) as String?;
    return metaName?.trim().isNotEmpty == true ? metaName!.trim() : (u.email ?? '');
  }

  // -------------------------------------------------------------- stats

  static Future<DashboardStats> stats(String storeId, {String? from, String? to}) async {
    final data = await _db.rpc(
      'get_dashboard_stats',
      params: {'_store_id': storeId, '_from': from, '_to': to},
    );
    return DashboardStats.fromRpc(data);
  }

  /// Sum of `total` for confirmed/shipped/delivered orders (COD sales locked in).
  static Future<double> confirmedSales(String storeId, {String? from, String? to}) async {
    var q = _db
        .from('orders')
        .select('total')
        .eq('store_id', storeId)
        .inFilter('status', ['confirmed', 'shipped', 'delivered']);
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
  static Future<(double amount, int carriers)> uncollectedCod(String storeId) async {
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
  static Future<Map<String, int>> todayShipmentsByCarrier(String storeId) async {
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

  static Future<List<Order>> fetchPendingOrders(String storeId, {int limit = 100}) =>
      fetchOrders(storeId, status: 'new', limit: limit);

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
      String storeId, List<String> orderIds) async {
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
      String storeId, List<String> phones) async {
    final clean = phones.map(phoneDigits).where((p) => p.isNotEmpty).toSet().toList();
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
        if (s == 'returned' || s == 'canceled') returned[p] = (returned[p] ?? 0) + 1;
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
      String storeId, String orderId, String result) async {
    await _db
        .from('orders')
        .update({'confirmation_status': result}).eq('id', orderId).eq('store_id', storeId);
    await _db.from('order_events').insert({
      'order_id': orderId,
      'store_id': storeId,
      'type': 'confirmation',
      'note': result,
      'user_id': user?.id,
    });
  }

  static Future<void> updateStatus(
      String storeId, String orderId, String fromStatus, String status) async {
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
    await _db.from('orders').update({
      'status': status,
      'payload': payload,
    }).eq('id', orderId).eq('store_id', storeId);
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
      String storeId, String orderId, String result) =>
      recordConfirmation(storeId, orderId, result);

  /// Create a manual order (quick add from the orders screen).
  static Future<void> createOrder(
    String storeId, {
    required String name,
    required String phone,
    required String wilaya,
    required double total,
    String notes = '',
  }) async {
    final data = await _db.from('orders').insert({
      'store_id': storeId,
      'status': 'new',
      'confirmation_status': 'pending',
      'source': 'manual',
      'customer_name': name.trim(),
      'phone': phone.trim(),
      'wilaya': wilaya,
      'total': total,
      'delivery_type': 'home',
      'delivery_price': 0,
      'notes': notes.trim().isEmpty ? null : notes.trim(),
      'payload': {'status': 'new'},
    }).select('id').single();
    await _db.from('order_events').insert({
      'order_id': data['id'],
      'store_id': storeId,
      'type': 'created',
      'to_status': 'new',
      'user_id': user?.id,
    });
  }

  // ---------------------------------------------------------- shipments

  static Future<List<Shipment>> fetchShipments(String storeId, {int limit = 300}) async {
    final rows = await _db
        .from('shipments')
        .select('*')
        .eq('store_id', storeId)
        .order('created_at', ascending: false)
        .limit(limit);
    return rows.map(Shipment.fromJson).toList();
  }

  // ------------------------------------------------------------- payouts

  static Future<List<Payout>> fetchPayouts(String storeId, {int limit = 100}) async {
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
    return rows.map((r) => (r['company'] as String?) ?? '').where((c) => c.isNotEmpty).toList();
  }

  static Future<void> connectCarrier(String storeId, String company) async {
    await _db.from('store_delivery_companies').insert({'store_id': storeId, 'company': company});
  }

  // ------------------------------------------------------------ products

  static Future<List<Product>> fetchProducts(String storeId, {int limit = 200}) async {
    final rows = await _db
        .from('products')
        .select('*')
        .eq('store_id', storeId)
        .eq('active', true)
        .order('created_at', ascending: false)
        .limit(limit);
    return rows.map(Product.fromJson).toList();
  }
}

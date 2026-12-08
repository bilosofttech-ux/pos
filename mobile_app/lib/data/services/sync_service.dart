import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'api_client.dart';

class SyncResult {
  final bool success;
  final int pushedCount;
  final int remainingQueueCount;
  final int pulledProducts;
  final int pulledCustomers;
  final int pulledInvoices;
  final String? errorMessage;
  final List<String> itemErrors;
  final DateTime? syncedAt;

  const SyncResult({
    required this.success,
    this.pushedCount = 0,
    this.remainingQueueCount = 0,
    this.pulledProducts = 0,
    this.pulledCustomers = 0,
    this.pulledInvoices = 0,
    this.errorMessage,
    this.itemErrors = const [],
    this.syncedAt,
  });
}

class SyncService {
  static const String _keyQueue = 'pos_offline_queue';
  static const String _keyLastSync = 'pos_last_sync_at';
  static const String _cachePrefix = 'pos_cache_';

  static bool isNetworkError(Object error) {
    return error is SocketException ||
        error is TimeoutException ||
        error is http.ClientException ||
        error.toString().contains('SocketException') ||
        error.toString().contains('Failed host lookup') ||
        error.toString().contains('Connection refused') ||
        error.toString().contains('Network is unreachable') ||
        error.toString().contains('TimeoutException');
  }

  String _cacheKey(String path, [Map<String, dynamic>? query]) {
    final cleanPath = path.startsWith('/') ? path : '/$path';
    if (query == null || query.isEmpty) {
      return '$_cachePrefix$cleanPath';
    }
    final sortedKeys = query.keys.toList()..sort();
    final qp = sortedKeys
        .where((k) => query[k] != null && query[k].toString().isNotEmpty)
        .map((k) => '$k=${query[k]}')
        .join('&');
    return qp.isEmpty ? '$_cachePrefix$cleanPath' : '$_cachePrefix$cleanPath?$qp';
  }

  Future<void> cacheGetResponse(String path, Map<String, dynamic>? query, dynamic data) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_cacheKey(path, query), jsonEncode(data));
    } catch (_) {}
  }

  Future<dynamic> getCachedResponse(String path, [Map<String, dynamic>? query]) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final exact = prefs.getString(_cacheKey(path, query));
      if (exact != null && exact.isNotEmpty) {
        return jsonDecode(exact);
      }
      // Fallback to base path cache (e.g. /products even if query params differed)
      final base = prefs.getString(_cacheKey(path));
      if (base != null && base.isNotEmpty) {
        return jsonDecode(base);
      }
    } catch (_) {}
    return null;
  }

  Future<DateTime?> getLastSyncAt() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_keyLastSync);
    if (raw == null || raw.isEmpty) return null;
    return DateTime.tryParse(raw);
  }

  Future<void> _setLastSyncAt(DateTime dt) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_keyLastSync, dt.toIso8601String());
  }

  Future<List<Map<String, dynamic>>> getPendingQueue() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_keyQueue);
    if (raw == null || raw.isEmpty) return [];
    try {
      final list = jsonDecode(raw);
      if (list is List) {
        return list.map((e) => Map<String, dynamic>.from(e as Map)).toList();
      }
    } catch (_) {}
    return [];
  }

  Future<int> getPendingCount() async {
    final q = await getPendingQueue();
    return q.length;
  }

  Future<String> enqueueOperation({
    required String method,
    required String path,
    dynamic body,
    Map<String, dynamic>? query,
    required String label,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    final queue = await getPendingQueue();
    final id = 'offline_${DateTime.now().millisecondsSinceEpoch}_${queue.length}';
    queue.add({
      'id': id,
      'method': method.toUpperCase(),
      'path': path,
      'body': body,
      'query': query,
      'label': label,
      'createdAt': DateTime.now().toIso8601String(),
    });
    await prefs.setString(_keyQueue, jsonEncode(queue));
    return id;
  }

  Future<void> _saveQueue(List<Map<String, dynamic>> queue) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_keyQueue, jsonEncode(queue));
  }

  Future<void> clearQueue() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_keyQueue);
  }

  /// Pushes all queued offline operations in chronological order, then pulls
  /// the latest database snapshot from `/api/sync/pull` so all devices stay consistent.
  Future<SyncResult> syncNow(ApiClient api) async {
    final queue = await getPendingQueue();
    final remaining = <Map<String, dynamic>>[];
    final itemErrors = <String>[];
    int pushed = 0;

    // 1. Push pending offline mutations sequentially
    for (int i = 0; i < queue.length; i++) {
      final op = queue[i];
      final method = (op['method'] ?? 'POST').toString().toUpperCase();
      final path = (op['path'] ?? '').toString();
      final body = op['body'];
      final query = op['query'] is Map ? Map<String, dynamic>.from(op['query']) : null;
      final label = (op['label'] ?? path).toString();

      try {
        if (method == 'POST') {
          await api.post(path, body: body, query: query);
        } else if (method == 'PUT') {
          await api.put(path, body: body, query: query);
        } else if (method == 'PATCH') {
          await api.patch(path, body: body, query: query);
        } else if (method == 'DELETE') {
          await api.delete(path, query: query);
        }
        pushed++;
      } catch (e) {
        if (isNetworkError(e)) {
          // Network dropped mid-sync; keep this and all later items queued
          remaining.addAll(queue.sublist(i));
          await _saveQueue(remaining);
          return SyncResult(
            success: false,
            pushedCount: pushed,
            remainingQueueCount: remaining.length,
            errorMessage: 'No internet/WiFi connection. ${remaining.length} item(s) still queued.',
            itemErrors: itemErrors,
            syncedAt: await getLastSyncAt(),
          );
        } else {
          // Server rejected item (e.g. validation); keep or report error
          itemErrors.add('$label: $e');
        }
      }
    }

    await _saveQueue(remaining);

    // 2. Pull latest server database snapshot
    try {
      final pullRes = await api.get('/sync/pull', query: {'full': 'true'});
      int prodCount = 0;
      int custCount = 0;
      int invCount = 0;

      if (pullRes is Map && pullRes['data'] is Map) {
        final data = Map<String, dynamic>.from(pullRes['data'] as Map);

        if (data['products'] is List) {
          final list = data['products'] as List;
          prodCount = list.length;
          await cacheGetResponse('/products', null, list);
        }
        if (data['customers'] is List) {
          final list = data['customers'] as List;
          custCount = list.length;
          await cacheGetResponse('/customers', null, list);
        }
        if (data['vendors'] is List) {
          await cacheGetResponse('/vendors', null, data['vendors']);
        }
        if (data['invoices'] is List) {
          final list = data['invoices'] as List;
          invCount = list.length;
          await cacheGetResponse('/invoices', null, list);
        }
        if (data['purchases'] is List) {
          await cacheGetResponse('/purchases', null, data['purchases']);
        }
        if (data['transactions'] is List) {
          await cacheGetResponse('/accounts/transactions', null, data['transactions']);
        }
        if (data['company'] != null) {
          await cacheGetResponse('/company', null, data['company']);
        }
      }

      final now = DateTime.now();
      await _setLastSyncAt(now);

      return SyncResult(
        success: true,
        pushedCount: pushed,
        remainingQueueCount: remaining.length,
        pulledProducts: prodCount,
        pulledCustomers: custCount,
        pulledInvoices: invCount,
        itemErrors: itemErrors,
        syncedAt: now,
      );
    } catch (e) {
      return SyncResult(
        success: false,
        pushedCount: pushed,
        remainingQueueCount: remaining.length,
        errorMessage: isNetworkError(e)
            ? 'Unable to reach server. Check WiFi or Server URL.'
            : e.toString(),
        itemErrors: itemErrors,
        syncedAt: await getLastSyncAt(),
      );
    }
  }
}

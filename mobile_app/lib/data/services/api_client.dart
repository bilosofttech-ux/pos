import 'dart:convert';
import 'package:http/http.dart' as http;
import 'sync_service.dart';

class ApiException implements Exception {
  final int statusCode;
  final String message;
  final bool trialExpired;
  final Map<String, dynamic>? data;

  ApiException({
    required this.statusCode,
    required this.message,
    this.trialExpired = false,
    this.data,
  });

  @override
  String toString() => message;
}

class ApiClient {
  String baseUrl;
  String? userId;
  String? userRole;
  void Function()? onTrialExpired;
  SyncService? syncService;
  void Function()? onOfflineQueueChanged;
  void Function(bool offline)? onConnectivityChanged;

  ApiClient({
    required this.baseUrl,
    this.userId,
    this.userRole,
    this.onTrialExpired,
    this.syncService,
    this.onOfflineQueueChanged,
    this.onConnectivityChanged,
  });

  Map<String, String> _headers() {
    return {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      if (userId != null && userId!.isNotEmpty) 'x-user-id': userId!,
      if (userRole != null && userRole!.isNotEmpty) 'x-user-role': userRole!,
    };
  }

  Uri _uri(String path, [Map<String, dynamic>? query]) {
    final cleanPath = path.startsWith('/') ? path : '/$path';
    final uri = Uri.parse('$baseUrl$cleanPath');
    if (query == null || query.isEmpty) return uri;
    final qp = <String, String>{};
    query.forEach((k, v) {
      if (v != null && v.toString().isNotEmpty) {
        qp[k] = v.toString();
      }
    });
    return uri.replace(queryParameters: qp.isEmpty ? null : qp);
  }

  dynamic _handleResponse(http.Response res) {
    dynamic decoded;
    try {
      decoded = res.body.isNotEmpty ? jsonDecode(res.body) : {};
    } catch (_) {
      decoded = {'message': res.body};
    }

    if (res.statusCode >= 200 && res.statusCode < 300) {
      return decoded;
    }

    String errMsg = 'Request failed (${res.statusCode})';
    bool trialExpired = false;
    Map<String, dynamic>? errMap;
    if (decoded is Map<String, dynamic>) {
      errMap = decoded;
      errMsg = (decoded['error'] ?? decoded['message'] ?? errMsg).toString();
      trialExpired = decoded['trialExpired'] == true;
    }

    if (res.statusCode == 403 && trialExpired) {
      onTrialExpired?.call();
    }

    throw ApiException(
      statusCode: res.statusCode,
      message: errMsg,
      trialExpired: trialExpired,
      data: errMap,
    );
  }

  Future<dynamic> get(
    String path, {
    Map<String, dynamic>? query,
    bool useCacheOnOffline = true,
  }) async {
    try {
      final res = await http
          .get(_uri(path, query), headers: _headers())
          .timeout(const Duration(seconds: 30));
      final data = _handleResponse(res);
      onConnectivityChanged?.call(false);
      if (syncService != null && !path.contains('/sync/pull')) {
        await syncService!.cacheGetResponse(path, query, data);
      }
      return data;
    } catch (e) {
      if (useCacheOnOffline && syncService != null && SyncService.isNetworkError(e)) {
        final cached = await syncService!.getCachedResponse(path, query);
        if (cached != null) {
          onConnectivityChanged?.call(true);
          return cached;
        }
      }
      rethrow;
    }
  }

  Future<dynamic> postWithOfflineQueue(
    String path, {
    dynamic body,
    Map<String, dynamic>? query,
    required String offlineLabel,
  }) async {
    try {
      final data = await post(path, body: body, query: query);
      onConnectivityChanged?.call(false);
      return data;
    } catch (e) {
      if (syncService != null && SyncService.isNetworkError(e)) {
        final id = await syncService!.enqueueOperation(
          method: 'POST',
          path: path,
          body: body,
          query: query,
          label: offlineLabel,
        );
        onConnectivityChanged?.call(true);
        onOfflineQueueChanged?.call();
        return {
          'queuedOffline': true,
          'offlineId': id,
          'message': 'Saved offline — tap Sync when WiFi reconnects.',
        };
      }
      rethrow;
    }
  }

  Future<dynamic> post(String path, {dynamic body, Map<String, dynamic>? query}) async {
    final res = await http
        .post(
          _uri(path, query),
          headers: _headers(),
          body: body != null ? jsonEncode(body) : null,
        )
        .timeout(const Duration(seconds: 30));
    return _handleResponse(res);
  }

  Future<dynamic> put(String path, {dynamic body, Map<String, dynamic>? query}) async {
    final res = await http
        .put(
          _uri(path, query),
          headers: _headers(),
          body: body != null ? jsonEncode(body) : null,
        )
        .timeout(const Duration(seconds: 30));
    return _handleResponse(res);
  }

  Future<dynamic> patch(String path, {dynamic body, Map<String, dynamic>? query}) async {
    final res = await http
        .patch(
          _uri(path, query),
          headers: _headers(),
          body: body != null ? jsonEncode(body) : null,
        )
        .timeout(const Duration(seconds: 30));
    return _handleResponse(res);
  }

  Future<dynamic> delete(String path, {Map<String, dynamic>? query}) async {
    final res = await http.delete(_uri(path, query), headers: _headers()).timeout(const Duration(seconds: 30));
    return _handleResponse(res);
  }
}

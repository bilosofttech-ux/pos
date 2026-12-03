import 'dart:convert';
import 'package:http/http.dart' as http;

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

  ApiClient({
    required this.baseUrl,
    this.userId,
    this.userRole,
    this.onTrialExpired,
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

  Future<dynamic> get(String path, {Map<String, dynamic>? query}) async {
    final res = await http.get(_uri(path, query), headers: _headers()).timeout(const Duration(seconds: 30));
    return _handleResponse(res);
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

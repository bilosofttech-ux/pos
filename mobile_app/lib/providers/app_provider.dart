import 'package:flutter/material.dart';
import '../data/services/api_client.dart';
import '../data/services/storage_service.dart';
import '../data/services/sync_service.dart';

class AppProvider extends ChangeNotifier {
  final StorageService _storage = StorageService();
  final SyncService _syncService = SyncService();
  SyncService get syncService => _syncService;
  late ApiClient api;

  bool _isInitialized = false;
  bool get isInitialized => _isInitialized;

  bool _isDarkMode = true;
  bool get isDarkMode => _isDarkMode;

  String _businessType = 'pharmacy';
  String get businessType => _businessType;
  bool get isPharmacy => _businessType == 'pharmacy';

  Map<String, dynamic>? _currentUser;
  Map<String, dynamic>? get currentUser => _currentUser;
  bool get isLoggedIn => _currentUser != null && _currentUser!['id'] != null;

  Map<String, dynamic>? _company;
  Map<String, dynamic>? get company => _company;

  String get currencySymbol => (_company?['currencySymbol'] ?? 'Rs.').toString();

  int _pendingOrdersCount = 0;
  int get pendingOrdersCount => _pendingOrdersCount;

  Map<String, dynamic>? _trialInfo;
  Map<String, dynamic>? get trialInfo => _trialInfo;

  bool _isTrialExpired = false;
  bool get isTrialExpired => _isTrialExpired;

  String _baseUrl = StorageService.defaultBaseUrl;
  String get baseUrl => _baseUrl;

  bool _isSyncing = false;
  bool get isSyncing => _isSyncing;

  bool _isOffline = false;
  bool get isOffline => _isOffline;

  int _pendingSyncCount = 0;
  int get pendingSyncCount => _pendingSyncCount;

  DateTime? _lastSyncAt;
  DateTime? get lastSyncAt => _lastSyncAt;

  AppProvider() {
    api = _buildApiClient(_baseUrl);
  }

  ApiClient _buildApiClient(String url, {String? userId, String? userRole}) {
    return ApiClient(
      baseUrl: url,
      userId: userId,
      userRole: userRole,
      syncService: _syncService,
      onTrialExpired: () {
        _isTrialExpired = true;
        notifyListeners();
      },
      onOfflineQueueChanged: () {
        refreshSyncStatus();
      },
      onConnectivityChanged: (offline) {
        if (_isOffline != offline) {
          _isOffline = offline;
          notifyListeners();
        }
      },
    );
  }

  Future<void> refreshSyncStatus() async {
    _pendingSyncCount = await _syncService.getPendingCount();
    _lastSyncAt = await _syncService.getLastSyncAt();
    notifyListeners();
  }

  Future<SyncResult> syncNow() async {
    if (_isSyncing) {
      return SyncResult(
        success: false,
        remainingQueueCount: _pendingSyncCount,
        errorMessage: 'Sync already in progress',
        syncedAt: _lastSyncAt,
      );
    }
    _isSyncing = true;
    notifyListeners();
    try {
      final result = await _syncService.syncNow(api);
      _pendingSyncCount = result.remainingQueueCount;
      _lastSyncAt = result.syncedAt ?? await _syncService.getLastSyncAt();
      if (result.success) {
        _isOffline = false;
        await refreshSessionData();
      }
      return result;
    } finally {
      _isSyncing = false;
      notifyListeners();
    }
  }

  Future<void> init() async {
    _baseUrl = await _storage.getBaseUrl();
    _isDarkMode = await _storage.isDarkMode();
    _businessType = await _storage.getBusinessType();
    _currentUser = await _storage.getUser();
    _company = await _storage.getCompany();

    api = _buildApiClient(
      _baseUrl,
      userId: _currentUser?['id']?.toString(),
      userRole: _currentUser?['role']?.toString(),
    );

    _pendingSyncCount = await _syncService.getPendingCount();
    _lastSyncAt = await _syncService.getLastSyncAt();

    _isInitialized = true;
    notifyListeners();

    if (isLoggedIn) {
      refreshSessionData();
    }
  }

  Future<void> refreshSessionData() async {
    if (!isLoggedIn) return;
    try {
      final compRes = await api.get('/company');
      if (compRes is Map<String, dynamic> && compRes['name'] != null) {
        _company = compRes;
        await _storage.saveCompany(_company);
      }
    } catch (_) {}

    try {
      final trialRes = await api.get('/users/trial-status');
      if (trialRes is Map<String, dynamic>) {
        _trialInfo = trialRes;
        _isTrialExpired = trialRes['trialExpired'] == true;
      }
    } catch (_) {}

    try {
      final ordRes = await api.get('/orders/pending-count');
      if (ordRes is Map<String, dynamic>) {
        _pendingOrdersCount = (ordRes['count'] as num?)?.toInt() ?? 0;
      }
    } catch (_) {}

    notifyListeners();
  }

  Future<void> setBaseUrl(String url) async {
    await _storage.setBaseUrl(url);
    _baseUrl = await _storage.getBaseUrl();
    api.baseUrl = _baseUrl;
    notifyListeners();
  }

  Future<void> toggleTheme() async {
    _isDarkMode = !_isDarkMode;
    await _storage.setDarkMode(_isDarkMode);
    notifyListeners();
  }

  Future<void> setBusinessType(String type) async {
    _businessType = type;
    await _storage.setBusinessType(type);
    notifyListeners();
  }

  Future<void> setUserSession(Map<String, dynamic> user) async {
    _currentUser = user;
    if (user['company'] is Map<String, dynamic>) {
      _company = Map<String, dynamic>.from(user['company']);
      await _storage.saveCompany(_company);
    }
    await _storage.saveUser(user);
    api.userId = user['id']?.toString();
    api.userRole = user['role']?.toString();
    _isTrialExpired = false;
    notifyListeners();
    await refreshSessionData();
  }

  Future<void> updateCompany(Map<String, dynamic> comp) async {
    _company = comp;
    await _storage.saveCompany(comp);
    notifyListeners();
  }

  Future<void> logout() async {
    _currentUser = null;
    _company = null;
    _trialInfo = null;
    _isTrialExpired = false;
    _pendingOrdersCount = 0;
    api.userId = null;
    api.userRole = null;
    await _storage.clearSession();
    notifyListeners();
  }

  bool hasPermission(String module, {String action = 'canView'}) {
    if (_currentUser == null) return false;
    final role = (_currentUser!['role'] ?? '').toString();
    if (role == 'Admin' || role == 'SuperAdmin') return true;
    final perms = _currentUser!['permissions'];
    if (perms is! List) return true;
    for (final p in perms) {
      if (p is Map && (p['module'] ?? '').toString().toLowerCase() == module.toLowerCase()) {
        return p[action] == true;
      }
    }
    return true;
  }

  void clearTrialExpired() {
    _isTrialExpired = false;
    notifyListeners();
  }
}

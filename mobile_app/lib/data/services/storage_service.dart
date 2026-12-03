import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

class StorageService {
  static const String _keyUser = 'pos_current_user';
  static const String _keyCompany = 'pos_company_info';
  static const String _keyBaseUrl = 'pos_api_base_url';
  static const String _keyThemeDark = 'pos_theme_dark';
  static const String _keyBusinessType = 'pos_business_type';

  static const String defaultBaseUrl = 'https://bilosoftech.com/api';

  Future<String> getBaseUrl() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_keyBaseUrl) ?? defaultBaseUrl;
  }

  Future<void> setBaseUrl(String url) async {
    final prefs = await SharedPreferences.getInstance();
    var clean = url.trim();
    if (clean.endsWith('/')) clean = clean.substring(0, clean.length - 1);
    if (!clean.endsWith('/api')) clean = '$clean/api';
    await prefs.setString(_keyBaseUrl, clean);
  }

  Future<Map<String, dynamic>?> getUser() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_keyUser);
    if (raw == null || raw.isEmpty) return null;
    try {
      return Map<String, dynamic>.from(jsonDecode(raw));
    } catch (_) {
      return null;
    }
  }

  Future<void> saveUser(Map<String, dynamic>? user) async {
    final prefs = await SharedPreferences.getInstance();
    if (user == null) {
      await prefs.remove(_keyUser);
    } else {
      await prefs.setString(_keyUser, jsonEncode(user));
    }
  }

  Future<Map<String, dynamic>?> getCompany() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_keyCompany);
    if (raw == null || raw.isEmpty) return null;
    try {
      return Map<String, dynamic>.from(jsonDecode(raw));
    } catch (_) {
      return null;
    }
  }

  Future<void> saveCompany(Map<String, dynamic>? company) async {
    final prefs = await SharedPreferences.getInstance();
    if (company == null) {
      await prefs.remove(_keyCompany);
    } else {
      await prefs.setString(_keyCompany, jsonEncode(company));
    }
  }

  Future<bool> isDarkMode() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getBool(_keyThemeDark) ?? true;
  }

  Future<void> setDarkMode(bool value) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_keyThemeDark, value);
  }

  Future<String> getBusinessType() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_keyBusinessType) ?? 'pharmacy';
  }

  Future<void> setBusinessType(String type) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_keyBusinessType, type);
  }

  Future<void> clearSession() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_keyUser);
    await prefs.remove(_keyCompany);
  }
}

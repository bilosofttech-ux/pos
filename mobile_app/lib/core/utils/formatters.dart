import 'package:intl/intl.dart';

class Fmt {
  static final NumberFormat _currencyFmt = NumberFormat('#,##0.00');
  static final NumberFormat _intFmt = NumberFormat('#,##0');

  static double numVal(dynamic v, [double fallback = 0]) {
    if (v == null) return fallback;
    if (v is num) return v.toDouble();
    return double.tryParse(v.toString().replaceAll(',', '').trim()) ?? fallback;
  }

  static int intVal(dynamic v, [int fallback = 0]) {
    if (v == null) return fallback;
    if (v is int) return v;
    if (v is num) return v.toInt();
    return int.tryParse(v.toString().trim()) ?? fallback;
  }

  static String money(dynamic v, {String symbol = 'Rs.'}) {
    final n = numVal(v);
    if (n < 0) {
      return '-$symbol ${_currencyFmt.format(n.abs())}';
    }
    return '$symbol ${_currencyFmt.format(n)}';
  }

  static String qty(dynamic v) => _intFmt.format(intVal(v));

  static String date(dynamic raw) {
    if (raw == null) return 'N/A';
    try {
      final dt = raw is DateTime ? raw : DateTime.parse(raw.toString()).toLocal();
      return DateFormat('dd MMM yyyy').format(dt);
    } catch (_) {
      return raw.toString();
    }
  }

  static String dateTime(dynamic raw) {
    if (raw == null) return 'N/A';
    try {
      final dt = raw is DateTime ? raw : DateTime.parse(raw.toString()).toLocal();
      return DateFormat('dd MMM yyyy, hh:mm a').format(dt);
    } catch (_) {
      return raw.toString();
    }
  }

  static String isoDate(DateTime dt) => DateFormat('yyyy-MM-dd').format(dt);
}

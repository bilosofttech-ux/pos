import 'package:flutter/material.dart';
import '../utils/formatters.dart';

class DateFilterBar extends StatelessWidget {
  final String selected; // 'all' | 'today' | 'yesterday' | 'month' | 'custom'
  final DateTime? customDate;
  final ValueChanged<String> onSelect;
  final ValueChanged<DateTime> onPickCustomDate;

  const DateFilterBar({
    super.key,
    required this.selected,
    required this.customDate,
    required this.onSelect,
    required this.onPickCustomDate,
  });

  static DateTime parseDate(dynamic raw) {
    if (raw == null) return DateTime.now();
    try {
      return DateTime.parse(raw.toString()).toLocal();
    } catch (_) {
      return DateTime.now();
    }
  }

  static bool matches(dynamic rawDate, String filter, DateTime? customDate) {
    if (filter == 'all') return true;
    final dt = parseDate(rawDate);
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final d = DateTime(dt.year, dt.month, dt.day);

    if (filter == 'today') return d == today;
    if (filter == 'yesterday') return d == today.subtract(const Duration(days: 1));
    if (filter == 'month') return dt.year == now.year && dt.month == now.month;
    if (filter == 'custom' && customDate != null) {
      final cd = DateTime(customDate.year, customDate.month, customDate.day);
      return d == cd;
    }
    return true;
  }

  Future<void> _pick(BuildContext context) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: customDate ?? DateTime.now(),
      firstDate: DateTime(2020),
      lastDate: DateTime(2035),
    );
    if (picked != null) {
      onPickCustomDate(picked);
    }
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
      child: Row(
        children: [
          for (final item in const [
            ('all', 'All Dates'),
            ('today', 'Today'),
            ('yesterday', 'Yesterday'),
            ('month', 'This Month'),
          ])
            Padding(
              padding: const EdgeInsets.only(right: 6),
              child: ChoiceChip(
                label: Text(item.$2, style: const TextStyle(fontSize: 12)),
                selected: selected == item.$1,
                onSelected: (_) => onSelect(item.$1),
              ),
            ),
          if (selected == 'custom' && customDate != null)
            Padding(
              padding: const EdgeInsets.only(right: 6),
              child: InputChip(
                label: Text(Fmt.date(customDate), style: const TextStyle(fontSize: 12)),
                selected: true,
                onDeleted: () => onSelect('all'),
              ),
            ),
          ActionChip(
            avatar: const Icon(Icons.calendar_month_outlined, size: 16),
            label: const Text('Pick Date', style: TextStyle(fontSize: 12)),
            onPressed: () => _pick(context),
          ),
        ],
      ),
    );
  }
}

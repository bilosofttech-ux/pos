import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../core/widgets/date_filter_bar.dart';
import '../../providers/app_provider.dart';

class ItemSearchScreen extends StatefulWidget {
  const ItemSearchScreen({super.key});

  @override
  State<ItemSearchScreen> createState() => _ItemSearchScreenState();
}

class _ItemSearchScreenState extends State<ItemSearchScreen> {
  final _searchCtrl = TextEditingController();
  bool _loading = false;
  List<Map<String, dynamic>> _results = [];
  String _dateFilter = 'all';
  DateTime? _customDate;

  @override
  void initState() {
    super.initState();
    _search();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _search() async {
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final res = await app.api.get('/invoices/item-sales-history', query: {
        if (_searchCtrl.text.trim().isNotEmpty) 'search': _searchCtrl.text.trim(),
      });
      setState(() {
        _results = res is List ? List<Map<String, dynamic>>.from(res) : [];
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Search failed: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final filtered = _results.where((r) {
      return DateFilterBar.matches(r['invoiceDate'] ?? r['createdAt'], _dateFilter, _customDate);
    }).toList();
    return Scaffold(
      appBar: AppBar(title: const Text('Item Sales History')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
            child: Row(
              children: [
                Expanded(
                  child: AppSearchField(
                    controller: _searchCtrl,
                    hint: 'Search product or customer...',
                    onChanged: (_) {},
                  ),
                ),
                const SizedBox(width: 8),
                ElevatedButton(onPressed: _search, child: const Text('Search')),
              ],
            ),
          ),
          DateFilterBar(
            selected: _dateFilter,
            customDate: _customDate,
            onSelect: (v) => setState(() => _dateFilter = v),
            onPickCustomDate: (d) => setState(() {
              _customDate = d;
              _dateFilter = 'custom';
            }),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : filtered.isEmpty
                    ? const EmptyState(icon: Icons.search_off, title: 'No item sales history found')
                    : ListView.builder(
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        itemCount: filtered.length,
                        itemBuilder: (_, i) {
                          final r = filtered[i];
                          return Card(
                            margin: const EdgeInsets.only(bottom: 8),
                            child: ListTile(
                              title: Text(r['productName']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w800)),
                              subtitle: Text(
                                'Inv #${r['invoiceNo']} • ${r['customerName'] ?? ''}\nQty: ${r['quantity']} • ${Fmt.date(r['invoiceDate'])}',
                              ),
                              trailing: Text(
                                Fmt.money(r['netAmount'], symbol: app.currencySymbol),
                                style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.emerald),
                              ),
                            ),
                          );
                        },
                      ),
          ),
        ],
      ),
    );
  }
}

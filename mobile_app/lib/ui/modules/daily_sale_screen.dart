import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../providers/app_provider.dart';

class DailySaleScreen extends StatefulWidget {
  const DailySaleScreen({super.key});

  @override
  State<DailySaleScreen> createState() => _DailySaleScreenState();
}

class _DailySaleScreenState extends State<DailySaleScreen> {
  bool _loading = true;
  String _preset = 'today'; // 'today' | 'week' | 'month' | 'all'
  Map<String, dynamic> _data = {};

  @override
  void initState() {
    super.initState();
    _loadProfitSummary();
  }

  Future<void> _loadProfitSummary() async {
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final now = DateTime.now();
      String? startDate;
      String? endDate;
      if (_preset == 'today') {
        startDate = Fmt.isoDate(now);
        endDate = Fmt.isoDate(now);
      } else if (_preset == 'week') {
        startDate = Fmt.isoDate(now.subtract(const Duration(days: 7)));
        endDate = Fmt.isoDate(now);
      } else if (_preset == 'month') {
        startDate = Fmt.isoDate(DateTime(now.year, now.month, 1));
        endDate = Fmt.isoDate(now);
      }
      final res = await app.api.get('/invoices/profit-summary', query: {
        'startDate': ?startDate,
        'endDate': ?endDate,
      });
      setState(() {
        _data = res is Map<String, dynamic> ? res : {};
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load analytics: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final sym = app.currencySymbol;
    final topProducts = _data['topProducts'] as List? ?? [];

    return Scaffold(
      appBar: AppBar(
        title: const Text('Sales & Profitability'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _loadProfitSummary)],
      ),
      body: Column(
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            child: Row(
              children: [
                ('today', 'Today'),
                ('week', 'Last 7 Days'),
                ('month', 'This Month'),
                ('all', 'All Time'),
              ].map((e) {
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(e.$2),
                    selected: _preset == e.$1,
                    onSelected: (_) {
                      setState(() => _preset = e.$1);
                      _loadProfitSummary();
                    },
                  ),
                );
              }).toList(),
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : ListView(
                    padding: const EdgeInsets.all(12),
                    children: [
                      GridView.count(
                        crossAxisCount: 2,
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        crossAxisSpacing: 8,
                        mainAxisSpacing: 8,
                        childAspectRatio: 1.5,
                        children: [
                          StatCard(
                            label: 'Gross Sales',
                            value: Fmt.money(_data['totalRevenue'] ?? _data['totalSales'], symbol: sym),
                            subtitle: '${_data['invoiceCount'] ?? 0} Invoices',
                            color: AppColors.primaryLight,
                            icon: Icons.point_of_sale,
                          ),
                          StatCard(
                            label: 'Cost of Goods',
                            value: Fmt.money(_data['totalCost'], symbol: sym),
                            color: AppColors.amber,
                            icon: Icons.inventory,
                          ),
                          StatCard(
                            label: 'Gross Profit',
                            value: Fmt.money(_data['grossProfit'] ?? _data['totalProfit'], symbol: sym),
                            color: AppColors.emerald,
                            icon: Icons.trending_up,
                          ),
                          StatCard(
                            label: 'Margin %',
                            value: '${Fmt.numVal(_data['profitMargin']).toStringAsFixed(1)}%',
                            color: AppColors.indigo,
                            icon: Icons.percent,
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      const Text('Top Selling Items', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                      const SizedBox(height: 8),
                      if (topProducts.isEmpty)
                        const Card(
                          child: Padding(
                            padding: EdgeInsets.all(20),
                            child: Text('No sales recorded in this period.', textAlign: TextAlign.center),
                          ),
                        )
                      else
                        ...topProducts.map((p) => Card(
                              margin: const EdgeInsets.only(bottom: 8),
                              child: ListTile(
                                title: Text(p['name']?.toString() ?? 'Item', style: const TextStyle(fontWeight: FontWeight.w700)),
                                subtitle: Text('Qty Sold: ${p['quantity'] ?? 0}'),
                                trailing: Text(
                                  Fmt.money(p['revenue'] ?? p['total'], symbol: sym),
                                  style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.emerald),
                                ),
                              ),
                            )),
                    ],
                  ),
          ),
        ],
      ),
    );
  }
}

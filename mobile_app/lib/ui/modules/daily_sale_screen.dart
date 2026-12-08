import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../core/widgets/date_filter_bar.dart';
import '../../providers/app_provider.dart';

class DailySaleScreen extends StatefulWidget {
  const DailySaleScreen({super.key});

  @override
  State<DailySaleScreen> createState() => _DailySaleScreenState();
}

class _DailySaleScreenState extends State<DailySaleScreen> {
  bool _loading = true;
  String _preset = 'month'; // 'today' | 'yesterday' | 'week' | 'month' | 'all' | 'custom'
  DateTime? _customDate;

  List<Map<String, dynamic>> _invoices = [];
  List<Map<String, dynamic>> _transactions = [];

  @override
  void initState() {
    super.initState();
    _loadAnalytics();
  }

  Future<void> _loadAnalytics() async {
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final res = await Future.wait([
        app.api.get('/invoices'),
        app.api.get('/accounts/transactions').catchError((_) => []),
      ]);
      setState(() {
        _invoices = res[0] is List ? List<Map<String, dynamic>>.from(res[0]) : [];
        _transactions = res[1] is List ? List<Map<String, dynamic>>.from(res[1]) : [];
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load analytics: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  bool _matchesRange(dynamic rawDate) {
    if (_preset == 'all') return true;
    final dt = DateFilterBar.parseDate(rawDate);
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final d = DateTime(dt.year, dt.month, dt.day);

    if (_preset == 'today') return d == today;
    if (_preset == 'yesterday') return d == today.subtract(const Duration(days: 1));
    if (_preset == 'week') return !d.isBefore(today.subtract(const Duration(days: 6)));
    if (_preset == 'month') return dt.year == now.year && dt.month == now.month;
    if (_preset == 'custom' && _customDate != null) {
      final cd = DateTime(_customDate!.year, _customDate!.month, _customDate!.day);
      return d == cd;
    }
    return true;
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final sym = app.currencySymbol;

    // Filter invoices & transactions by selected period
    final periodInvoices = _invoices.where((inv) => _matchesRange(inv['invoiceDate'] ?? inv['createdAt'])).toList();
    final periodTxs = _transactions.where((tx) => _matchesRange(tx['transactionDate'] ?? tx['createdAt'])).toList();

    double grossSales = 0;
    double returnedSales = 0;
    double grossCost = 0;
    double returnedCost = 0;
    int activeInvCount = 0;
    int returnedInvCount = 0;

    final Map<String, _AggRow> custMap = {};
    final Map<String, _AggRow> itemMap = {};
    final Map<String, _AggRow> salesmanMap = {};
    final Map<String, _DayBucket> dayMap = {};

    for (final inv in periodInvoices) {
      final isRet = inv['isReturned'] == true || inv['status'] == 'Returned';
      final invTotal = Fmt.numVal(inv['totalAmount']);
      double invCost = 0;

      final items = inv['items'] as List? ?? [];
      for (final it in items) {
        final q = Fmt.intVal(it['quantity'], 1);
        final b = Fmt.intVal(it['bonus']);
        final stp = Fmt.numVal(it['stp']);
        var unitCost = Fmt.numVal(it['costPrice']);
        if (unitCost <= 0 && it['product'] is Map) {
          unitCost = Fmt.numVal(it['product']['costPrice']);
          if (unitCost <= 0) unitCost = Fmt.numVal(it['product']['tradePrice']) * 0.85;
        }
        if (unitCost <= 0) unitCost = stp * 0.85;
        final itemCost = unitCost * (q + b);
        invCost += itemCost;

        if (!isRet) {
          final pName = (it['product']?['name'] ?? it['productName'] ?? 'Item').toString();
          final net = Fmt.numVal(it['netAmount']);
          final row = itemMap.putIfAbsent(pName, () => _AggRow(pName));
          row.amount += net;
          row.profit += (net - itemCost);
          row.qty += q + b;
          row.count += 1;
        }
      }

      if (isRet) {
        returnedSales += invTotal;
        returnedCost += invCost;
        returnedInvCount++;
      } else {
        grossSales += invTotal;
        grossCost += invCost;
        activeInvCount++;

        final cName = (inv['customerName'] ?? inv['customer']?['name'] ?? 'Counter Sale').toString();
        final cRow = custMap.putIfAbsent(cName, () => _AggRow(cName));
        cRow.amount += invTotal;
        cRow.profit += (invTotal - invCost);
        cRow.count += 1;

        final sName = (inv['salesman'] ?? 'Counter Cashier').toString();
        final sRow = salesmanMap.putIfAbsent(sName, () => _AggRow(sName));
        sRow.amount += invTotal;
        sRow.profit += (invTotal - invCost);
        sRow.count += 1;

        final dt = DateFilterBar.parseDate(inv['invoiceDate'] ?? inv['createdAt']);
        final dayKey = '${dt.year}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';
        final label = '${dt.day}/${dt.month}';
        final bucket = dayMap.putIfAbsent(dayKey, () => _DayBucket(dayKey, label));
        bucket.sales += invTotal;
        bucket.profit += (invTotal - invCost);
      }
    }

    final netSales = grossSales - returnedSales;
    final netCost = grossCost - returnedCost;
    final grossProfit = netSales - netCost;
    final marginPct = netSales > 0 ? (grossProfit / netSales) * 100 : 0.0;

    double expenses = 0;
    double cashIn = 0;
    double bankIn = 0;
    for (final tx in periodTxs) {
      final type = (tx['transactionType'] ?? '').toString();
      final amt = Fmt.numVal(tx['amount']);
      final method = (tx['paymentMethod'] ?? 'Cash').toString().toLowerCase();
      final isBank = method.contains('bank') || method.contains('card') || method.contains('online');
      if (type == 'Expense') {
        expenses += amt;
      } else if (type == 'CustomerReceipt') {
        if (isBank) {
          bankIn += amt;
        } else {
          cashIn += amt;
        }
      }
    }
    final netStoreProfit = grossProfit - expenses;

    final top5Customers = custMap.values.toList()..sort((a, b) => b.amount.compareTo(a.amount));
    final top5Items = itemMap.values.toList()..sort((a, b) => b.amount.compareTo(a.amount));
    final salesmanList = salesmanMap.values.toList()..sort((a, b) => b.amount.compareTo(a.amount));
    final dayBuckets = dayMap.values.toList()..sort((a, b) => a.key.compareTo(b.key));

    return Scaffold(
      appBar: AppBar(
        title: const Text('Sales & Profitability Analytics'),
        actions: [
          IconButton(
            tooltip: 'Pick Date',
            icon: const Icon(Icons.calendar_month_outlined),
            onPressed: () async {
              final picked = await showDatePicker(
                context: context,
                initialDate: _customDate ?? DateTime.now(),
                firstDate: DateTime(2020),
                lastDate: DateTime(2035),
              );
              if (picked != null) {
                setState(() {
                  _customDate = picked;
                  _preset = 'custom';
                });
              }
            },
          ),
          IconButton(icon: const Icon(Icons.refresh), onPressed: _loadAnalytics),
        ],
      ),
      body: Column(
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            child: Row(
              children: [
                for (final e in const [
                  ('today', 'Today'),
                  ('yesterday', 'Yesterday'),
                  ('week', 'Last 7 Days'),
                  ('month', 'This Month'),
                  ('all', 'All Time'),
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      label: Text(e.$2, style: const TextStyle(fontSize: 12)),
                      selected: _preset == e.$1,
                      onSelected: (_) => setState(() => _preset = e.$1),
                    ),
                  ),
                if (_preset == 'custom' && _customDate != null)
                  InputChip(
                    label: Text(Fmt.date(_customDate), style: const TextStyle(fontSize: 12)),
                    selected: true,
                    onDeleted: () => setState(() => _preset = 'month'),
                  ),
              ],
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : ListView(
                    padding: const EdgeInsets.fromLTRB(12, 4, 12, 24),
                    children: [
                      // 1. 6 KPI Cards
                      GridView.count(
                        crossAxisCount: 2,
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        crossAxisSpacing: 8,
                        mainAxisSpacing: 8,
                        childAspectRatio: 1.5,
                        children: [
                          StatCard(
                            label: 'Net Sales',
                            value: Fmt.money(netSales, symbol: sym),
                            subtitle: '$activeInvCount Active • $returnedInvCount Ret',
                            color: AppColors.primaryLight,
                            icon: Icons.point_of_sale,
                          ),
                          StatCard(
                            label: 'Cost of Goods',
                            value: Fmt.money(netCost, symbol: sym),
                            color: AppColors.amber,
                            icon: Icons.inventory_2_outlined,
                          ),
                          StatCard(
                            label: 'Gross Profit',
                            value: Fmt.money(grossProfit, symbol: sym),
                            subtitle: 'Margin: ${marginPct.toStringAsFixed(1)}%',
                            color: grossProfit >= 0 ? AppColors.emerald : AppColors.rose,
                            icon: Icons.trending_up,
                          ),
                          StatCard(
                            label: 'Expenses',
                            value: Fmt.money(expenses, symbol: sym),
                            color: AppColors.rose,
                            icon: Icons.money_off,
                          ),
                          StatCard(
                            label: 'Net Store Profit',
                            value: Fmt.money(netStoreProfit, symbol: sym),
                            subtitle: 'After Expenses',
                            color: netStoreProfit >= 0 ? AppColors.emerald : AppColors.rose,
                            icon: Icons.account_balance_wallet,
                          ),
                          StatCard(
                            label: 'Receipts (Cash/Bank)',
                            value: Fmt.money(cashIn + bankIn, symbol: sym),
                            subtitle: 'Cash: ${Fmt.money(cashIn, symbol: sym)}',
                            color: AppColors.cyan,
                            icon: Icons.payments_outlined,
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),

                      // 2. Sales & Profit Trend Chart
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  const Text('Sales & Profit Trend Graph', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800)),
                                  Row(
                                    children: [
                                      _LegendDot(color: AppColors.primaryLight, label: 'Sales'),
                                      const SizedBox(width: 8),
                                      _LegendDot(color: AppColors.emerald, label: 'Profit'),
                                    ],
                                  ),
                                ],
                              ),
                              const SizedBox(height: 12),
                              if (dayBuckets.isEmpty)
                                const Padding(
                                  padding: EdgeInsets.symmetric(vertical: 24),
                                  child: Center(child: Text('No daily sales data in this period.')),
                                )
                              else
                                SizedBox(
                                  height: 170,
                                  child: CustomPaint(
                                    size: const Size(double.infinity, 170),
                                    painter: _SalesTrendPainter(dayBuckets.length > 10 ? dayBuckets.sublist(dayBuckets.length - 10) : dayBuckets),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),

                      // 3. Top 5 Customers
                      _buildRankedSection(
                        title: 'Top 5 Customers',
                        icon: Icons.people_outline,
                        color: AppColors.indigo,
                        rows: top5Customers.take(5).toList(),
                        sym: sym,
                        emptyMsg: 'No customer sales in this period.',
                      ),
                      const SizedBox(height: 12),

                      // 4. Top 5 Selling Items
                      _buildRankedSection(
                        title: 'Top 5 Selling Items',
                        icon: Icons.medication_outlined,
                        color: AppColors.emerald,
                        rows: top5Items.take(5).toList(),
                        sym: sym,
                        showQty: true,
                        emptyMsg: 'No item sales in this period.',
                      ),
                      const SizedBox(height: 12),

                      // 5. Salesman Performance
                      _buildRankedSection(
                        title: 'Salesman Performance',
                        icon: Icons.badge_outlined,
                        color: AppColors.amber,
                        rows: salesmanList.take(5).toList(),
                        sym: sym,
                        emptyMsg: 'No salesman records in this period.',
                      ),
                    ],
                  ),
          ),
        ],
      ),
    );
  }

  Widget _buildRankedSection({
    required String title,
    required IconData icon,
    required Color color,
    required List<_AggRow> rows,
    required String sym,
    required String emptyMsg,
    bool showQty = false,
  }) {
    final maxAmt = rows.isNotEmpty ? rows.map((r) => r.amount).reduce((a, b) => a > b ? a : b) : 1.0;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(icon, color: color, size: 18),
                const SizedBox(width: 8),
                Text(title, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800)),
              ],
            ),
            const SizedBox(height: 10),
            if (rows.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 12),
                child: Text(emptyMsg, style: const TextStyle(fontSize: 12.5)),
              )
            else
              ...rows.asMap().entries.map((entry) {
                final idx = entry.key;
                final r = entry.value;
                final ratio = maxAmt > 0 ? (r.amount / maxAmt).clamp(0.05, 1.0) : 0.0;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Text(
                              '${idx + 1}. ${r.name}',
                              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          Text(
                            Fmt.money(r.amount, symbol: sym),
                            style: TextStyle(fontWeight: FontWeight.w900, fontSize: 13, color: color),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(4),
                        child: LinearProgressIndicator(
                          value: ratio,
                          minHeight: 6,
                          backgroundColor: color.withValues(alpha: 0.12),
                          valueColor: AlwaysStoppedAnimation(color),
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        showQty
                            ? 'Qty Sold: ${r.qty} • Profit: ${Fmt.money(r.profit, symbol: sym)}'
                            : '${r.count} Invoice(s) • Profit: ${Fmt.money(r.profit, symbol: sym)}',
                        style: TextStyle(fontSize: 11, color: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.65)),
                      ),
                    ],
                  ),
                );
              }),
          ],
        ),
      ),
    );
  }
}

class _AggRow {
  final String name;
  double amount = 0;
  double profit = 0;
  int qty = 0;
  int count = 0;
  _AggRow(this.name);
}

class _DayBucket {
  final String key;
  final String label;
  double sales = 0;
  double profit = 0;
  _DayBucket(this.key, this.label);
}

class _LegendDot extends StatelessWidget {
  final Color color;
  final String label;
  const _LegendDot({required this.color, required this.label});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(width: 8, height: 8, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
        const SizedBox(width: 4),
        Text(label, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
      ],
    );
  }
}

class _SalesTrendPainter extends CustomPainter {
  final List<_DayBucket> buckets;
  _SalesTrendPainter(this.buckets);

  @override
  void paint(Canvas canvas, Size size) {
    if (buckets.isEmpty) return;
    final maxVal = buckets.fold<double>(1.0, (m, b) => b.sales > m ? b.sales : m);
    final chartH = size.height - 26;
    final groupW = size.width / buckets.length;
    final barW = (groupW * 0.28).clamp(6.0, 18.0);

    final salesPaint = Paint()..color = AppColors.primaryLight;
    final profitPaint = Paint()..color = AppColors.emerald;
    final gridPaint = Paint()
      ..color = Colors.grey.withValues(alpha: 0.2)
      ..strokeWidth = 1;

    for (var g = 0; g <= 3; g++) {
      final y = chartH - (chartH * (g / 3));
      canvas.drawLine(Offset(0, y), Offset(size.width, y), gridPaint);
    }

    for (var i = 0; i < buckets.length; i++) {
      final b = buckets[i];
      final cx = (i * groupW) + (groupW / 2);
      final sH = (b.sales / maxVal) * (chartH - 10);
      final pH = (b.profit.clamp(0, maxVal) / maxVal) * (chartH - 10);

      canvas.drawRRect(
        RRect.fromRectAndRadius(Rect.fromLTWH(cx - barW - 1, chartH - sH, barW, sH), const Radius.circular(4)),
        salesPaint,
      );
      canvas.drawRRect(
        RRect.fromRectAndRadius(Rect.fromLTWH(cx + 1, chartH - pH, barW, pH), const Radius.circular(4)),
        profitPaint,
      );

      final tp = TextPainter(
        text: TextSpan(text: b.label, style: const TextStyle(color: Colors.grey, fontSize: 10, fontWeight: FontWeight.w600)),
        textDirection: TextDirection.ltr,
      )..layout();
      tp.paint(canvas, Offset(cx - tp.width / 2, chartH + 6));
    }
  }

  @override
  bool shouldRepaint(covariant _SalesTrendPainter oldDelegate) => oldDelegate.buckets != buckets;
}

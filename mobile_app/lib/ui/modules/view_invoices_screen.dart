import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../providers/app_provider.dart';
import 'sale_invoice_screen.dart';

class ViewInvoicesScreen extends StatefulWidget {
  const ViewInvoicesScreen({super.key});

  @override
  State<ViewInvoicesScreen> createState() => _ViewInvoicesScreenState();
}

class _ViewInvoicesScreenState extends State<ViewInvoicesScreen> {
  final _searchCtrl = TextEditingController();
  bool _loading = true;
  List<Map<String, dynamic>> _invoices = [];

  String _dateFilter = 'all'; // 'today' | 'yesterday' | 'month' | 'all' | 'custom'
  String _statusFilter = 'ALL'; // 'ALL' | 'ACTIVE' | 'RETURNED'
  DateTime? _customDate;

  @override
  void initState() {
    super.initState();
    _loadInvoices();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadInvoices() async {
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final res = await app.api.get('/invoices');
      setState(() {
        _invoices = res is List ? List<Map<String, dynamic>>.from(res) : [];
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load invoices: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  DateTime _parseInvDate(Map<String, dynamic> inv) {
    final raw = inv['invoiceDate'] ?? inv['createdAt'];
    if (raw == null) return DateTime.now();
    try {
      return DateTime.parse(raw.toString()).toLocal();
    } catch (_) {
      return DateTime.now();
    }
  }

  bool _matchesDate(DateTime dt) {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final d = DateTime(dt.year, dt.month, dt.day);

    if (_dateFilter == 'today') return d == today;
    if (_dateFilter == 'yesterday') return d == today.subtract(const Duration(days: 1));
    if (_dateFilter == 'month') return dt.year == now.year && dt.month == now.month;
    if (_dateFilter == 'custom' && _customDate != null) {
      final cd = DateTime(_customDate!.year, _customDate!.month, _customDate!.day);
      return d == cd;
    }
    return true;
  }

  Future<void> _pickCustomDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _customDate ?? DateTime.now(),
      firstDate: DateTime(2020),
      lastDate: DateTime(2035),
    );
    if (picked != null) {
      setState(() {
        _customDate = picked;
        _dateFilter = 'custom';
      });
    }
  }

  Future<void> _returnInvoice(Map<String, dynamic> inv) async {
    String refundMethod = 'Cash';
    final reasonCtrl = TextEditingController(text: 'Customer Return');
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          title: Text('Return Invoice #${inv['invoiceNo']}?'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text('Total Amount: ${Fmt.money(inv['totalAmount'])}'),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: refundMethod,
                decoration: const InputDecoration(labelText: 'Refund Method'),
                items: const [
                  DropdownMenuItem(value: 'Cash', child: Text('Cash Refund')),
                  DropdownMenuItem(value: 'BankTransfer', child: Text('Bank Refund')),
                  DropdownMenuItem(value: 'AccountCredit', child: Text('Account Credit')),
                ],
                onChanged: (v) => setD(() => refundMethod = v ?? 'Cash'),
              ),
              const SizedBox(height: 10),
              TextField(controller: reasonCtrl, decoration: const InputDecoration(labelText: 'Return Reason')),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            ElevatedButton(
              style: ElevatedButton.styleFrom(backgroundColor: AppColors.rose),
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Confirm Return'),
            ),
          ],
        ),
      ),
    );
    if (confirmed != true || !mounted) return;

    try {
      final app = context.read<AppProvider>();
      await app.api.post('/invoices/${inv['invoiceNo']}/return', body: {
        'refundMethod': refundMethod,
        'reason': reasonCtrl.text.trim(),
        'returnedBy': app.currentUser?['fullName'] ?? 'Admin',
      });
      if (mounted) showAppSnack(context, 'Invoice #${inv['invoiceNo']} returned.');
      _loadInvoices();
    } catch (e) {
      if (mounted) showAppSnack(context, 'Return failed: $e', isError: true);
    }
  }

  void _showInvoiceDetail(Map<String, dynamic> inv) {
    final app = context.read<AppProvider>();
    final sym = app.currencySymbol;
    final items = inv['items'] as List? ?? [];
    final isReturned = inv['isReturned'] == true || inv['status'] == 'Returned';

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 18),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                width: 42,
                height: 4,
                decoration: BoxDecoration(
                  color: Colors.grey.withValues(alpha: 0.4),
                  borderRadius: BorderRadius.circular(4),
                ),
              ),
            ),
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    'Invoice #${inv['invoiceNo']}',
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900),
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                StatusBadge(
                  text: isReturned ? 'Returned' : 'Completed',
                  color: isReturned ? AppColors.rose : AppColors.emerald,
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              'Customer: ${inv['customerName'] ?? inv['customer']?['name'] ?? 'Counter Sale'}',
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            Text(
              '${Fmt.dateTime(inv['invoiceDate'] ?? inv['createdAt'])} • Salesman: ${inv['salesman'] ?? '-'}',
              style: TextStyle(fontSize: 12, color: Theme.of(ctx).colorScheme.onSurface.withValues(alpha: 0.65)),
            ),
            const Divider(height: 20),
            ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 270),
              child: ListView.builder(
                shrinkWrap: true,
                itemCount: items.length,
                itemBuilder: (_, i) {
                  final it = items[i];
                  return Card(
                    margin: const EdgeInsets.only(bottom: 6),
                    child: ListTile(
                      dense: true,
                      title: Text(it['product']?['name'] ?? it['productName'] ?? 'Item',
                          style: const TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: Text(
                        'Qty: ${it['quantity']} • Rate: ${Fmt.money(it['stp'], symbol: sym)} • Disc: ${it['discount'] ?? 0}%',
                        style: const TextStyle(fontSize: 11.5),
                      ),
                      trailing: Text(
                        Fmt.money(it['netAmount'], symbol: sym),
                        style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.emerald),
                      ),
                    ),
                  );
                },
              ),
            ),
            const Divider(),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Net Total', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                Text(
                  Fmt.money(inv['totalAmount'], symbol: sym),
                  style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w900, color: AppColors.emerald),
                ),
              ],
            ),
            const SizedBox(height: 14),
            if (!isReturned)
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      icon: const Icon(Icons.edit),
                      label: const Text('Edit'),
                      onPressed: () async {
                        Navigator.pop(ctx);
                        final changed = await Navigator.push<bool>(
                          context,
                          MaterialPageRoute(builder: (_) => SaleInvoiceScreen(editingInvoice: inv)),
                        );
                        if (changed == true) _loadInvoices();
                      },
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(backgroundColor: AppColors.rose),
                      icon: const Icon(Icons.assignment_return),
                      label: const Text('Return'),
                      onPressed: () {
                        Navigator.pop(ctx);
                        _returnInvoice(inv);
                      },
                    ),
                  ),
                ],
              ),
          ],
        ),
      ),
    );
  }

  String _dateHeaderLabel(String dateKey) {
    final now = DateTime.now();
    final todayKey = Fmt.date(now);
    final yesterdayKey = Fmt.date(now.subtract(const Duration(days: 1)));
    if (dateKey == todayKey) return '$dateKey • Today';
    if (dateKey == yesterdayKey) return '$dateKey • Yesterday';
    return dateKey;
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final sym = app.currencySymbol;
    final q = _searchCtrl.text.trim().toLowerCase();

    final filtered = _invoices.where((inv) {
      final dt = _parseInvDate(inv);
      if (!_matchesDate(dt)) return false;

      final isReturned = inv['isReturned'] == true || inv['status'] == 'Returned';
      if (_statusFilter == 'ACTIVE' && isReturned) return false;
      if (_statusFilter == 'RETURNED' && !isReturned) return false;

      if (q.isEmpty) return true;
      return (inv['invoiceNo'] ?? '').toString().toLowerCase().contains(q) ||
          (inv['customerName'] ?? '').toString().toLowerCase().contains(q) ||
          (inv['salesman'] ?? '').toString().toLowerCase().contains(q);
    }).toList();

    // Sort newest first
    filtered.sort((a, b) => _parseInvDate(b).compareTo(_parseInvDate(a)));

    double periodTotal = 0;
    int activeCount = 0;
    int returnedCount = 0;
    for (final inv in filtered) {
      final isRet = inv['isReturned'] == true || inv['status'] == 'Returned';
      if (isRet) {
        returnedCount++;
      } else {
        activeCount++;
        periodTotal += Fmt.numVal(inv['totalAmount']);
      }
    }

    // Group date-wise preserving order
    final Map<String, List<Map<String, dynamic>>> grouped = {};
    for (final inv in filtered) {
      final key = Fmt.date(_parseInvDate(inv));
      grouped.putIfAbsent(key, () => []).add(inv);
    }
    final dateKeys = grouped.keys.toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Sales Invoices Register'),
        actions: [
          IconButton(tooltip: 'Pick Date', icon: const Icon(Icons.calendar_month_outlined), onPressed: _pickCustomDate),
          IconButton(icon: const Icon(Icons.refresh), onPressed: _loadInvoices),
        ],
      ),
      body: Column(
        children: [
          // Search + Date Filter Chips
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 6),
            child: AppSearchField(
              controller: _searchCtrl,
              hint: 'Search invoice #, customer, salesman...',
              onChanged: (_) => setState(() {}),
            ),
          ),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Row(
              children: [
                for (final item in [
                  ('all', 'All Dates'),
                  ('today', 'Today'),
                  ('yesterday', 'Yesterday'),
                  ('month', 'This Month'),
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      label: Text(item.$2, style: const TextStyle(fontSize: 12)),
                      selected: _dateFilter == item.$1,
                      onSelected: (_) => setState(() => _dateFilter = item.$1),
                    ),
                  ),
                if (_dateFilter == 'custom' && _customDate != null)
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: InputChip(
                      label: Text(Fmt.date(_customDate), style: const TextStyle(fontSize: 12)),
                      selected: true,
                      onDeleted: () => setState(() => _dateFilter = 'all'),
                    ),
                  ),
                const SizedBox(width: 4),
                for (final st in ['ALL', 'ACTIVE', 'RETURNED'])
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: FilterChip(
                      label: Text(st, style: const TextStyle(fontSize: 11)),
                      selected: _statusFilter == st,
                      onSelected: (_) => setState(() => _statusFilter = st),
                    ),
                  ),
              ],
            ),
          ),
          // Summary Strip
          if (!_loading)
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 6, 12, 4),
              child: Row(
                children: [
                  Expanded(
                    child: StatCard(
                      label: 'Period Sales',
                      value: Fmt.money(periodTotal, symbol: sym),
                      color: AppColors.emerald,
                      icon: Icons.payments_outlined,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: StatCard(
                      label: 'Invoices',
                      value: '$activeCount Active',
                      subtitle: '$returnedCount Returned',
                      color: AppColors.primaryLight,
                      icon: Icons.receipt_long,
                    ),
                  ),
                ],
              ),
            ),
          // Date-Wise Grouped List
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : dateKeys.isEmpty
                    ? const EmptyState(icon: Icons.receipt_long, title: 'No invoices found for selected date')
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(12, 4, 12, 20),
                        itemCount: dateKeys.length,
                        itemBuilder: (_, dIdx) {
                          final dateKey = dateKeys[dIdx];
                          final dayInvoices = grouped[dateKey]!;
                          final dayTotal = dayInvoices.fold<double>(0.0, (sum, inv) {
                            final isRet = inv['isReturned'] == true || inv['status'] == 'Returned';
                            return isRet ? sum : sum + Fmt.numVal(inv['totalAmount']);
                          });

                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              // Date Section Header
                              Container(
                                margin: const EdgeInsets.only(top: 10, bottom: 6),
                                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                                decoration: BoxDecoration(
                                  color: AppColors.primary.withValues(alpha: 0.12),
                                  borderRadius: BorderRadius.circular(10),
                                  border: Border.all(color: AppColors.primary.withValues(alpha: 0.3)),
                                ),
                                child: Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Row(
                                      children: [
                                        const Icon(Icons.calendar_today, size: 14, color: AppColors.primaryLight),
                                        const SizedBox(width: 6),
                                        Text(
                                          _dateHeaderLabel(dateKey),
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w800,
                                            fontSize: 12.5,
                                            color: AppColors.primaryLight,
                                          ),
                                        ),
                                      ],
                                    ),
                                    Text(
                                      '${dayInvoices.length} Inv • ${Fmt.money(dayTotal, symbol: sym)}',
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w800,
                                        fontSize: 12,
                                        color: AppColors.emerald,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              // Day's Invoices
                              ...dayInvoices.map((inv) {
                                final isReturned = inv['isReturned'] == true || inv['status'] == 'Returned';
                                final items = inv['items'] as List? ?? [];
                                final accent = isReturned ? AppColors.rose : AppColors.emerald;
                                final dt = _parseInvDate(inv);
                                final timeStr = '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';

                                return Card(
                                  margin: const EdgeInsets.only(bottom: 8),
                                  child: InkWell(
                                    borderRadius: BorderRadius.circular(16),
                                    onTap: () => _showInvoiceDetail(inv),
                                    child: Container(
                                      decoration: BoxDecoration(
                                        borderRadius: BorderRadius.circular(16),
                                        border: Border(left: BorderSide(color: accent, width: 4)),
                                      ),
                                      padding: const EdgeInsets.all(12),
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Row(
                                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                            children: [
                                              Expanded(
                                                child: Row(
                                                  children: [
                                                    Flexible(
                                                      child: Text(
                                                        '#${inv['invoiceNo']}',
                                                        style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 14.5),
                                                        overflow: TextOverflow.ellipsis,
                                                      ),
                                                    ),
                                                    const SizedBox(width: 6),
                                                    StatusBadge(
                                                      text: isReturned ? 'RETURNED' : 'BILLED',
                                                      color: accent,
                                                    ),
                                                  ],
                                                ),
                                              ),
                                              const SizedBox(width: 8),
                                              Text(
                                                Fmt.money(inv['totalAmount'], symbol: sym),
                                                style: TextStyle(
                                                  fontWeight: FontWeight.w900,
                                                  fontSize: 15.5,
                                                  color: isReturned ? AppColors.rose : AppColors.emerald,
                                                  decoration: isReturned ? TextDecoration.lineThrough : null,
                                                ),
                                              ),
                                            ],
                                          ),
                                          const SizedBox(height: 6),
                                          Row(
                                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                            children: [
                                              Expanded(
                                                child: Text(
                                                  inv['customerName'] ?? inv['customer']?['name'] ?? 'Counter Sale',
                                                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
                                                  overflow: TextOverflow.ellipsis,
                                                ),
                                              ),
                                              Text(
                                                '${items.length} item(s)',
                                                style: TextStyle(
                                                  fontSize: 11.5,
                                                  fontWeight: FontWeight.w600,
                                                  color: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.65),
                                                ),
                                              ),
                                            ],
                                          ),
                                          const SizedBox(height: 4),
                                          Row(
                                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                            children: [
                                              Text(
                                                'Time: $timeStr • Salesman: ${inv['salesman'] ?? '-'}',
                                                style: TextStyle(
                                                  fontSize: 11,
                                                  color: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.6),
                                                ),
                                              ),
                                              const Icon(Icons.chevron_right, size: 18, color: AppColors.primaryLight),
                                            ],
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                );
                              }),
                            ],
                          );
                        },
                      ),
          ),
        ],
      ),
    );
  }
}

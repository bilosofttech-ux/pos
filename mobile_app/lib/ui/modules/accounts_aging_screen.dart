import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/utils/pdf_exporter.dart';
import '../../core/widgets/common_widgets.dart';
import '../../core/widgets/date_filter_bar.dart';
import '../../providers/app_provider.dart';

class AccountsAgingScreen extends StatefulWidget {
  const AccountsAgingScreen({super.key});

  @override
  State<AccountsAgingScreen> createState() => _AccountsAgingScreenState();
}

class _AccountsAgingScreenState extends State<AccountsAgingScreen> with SingleTickerProviderStateMixin {
  late TabController _tabCtrl;
  bool _loading = true;

  Map<String, dynamic> _summary = {};
  List<Map<String, dynamic>> _customerAging = [];
  List<Map<String, dynamic>> _supplierAging = [];
  List<Map<String, dynamic>> _transactions = [];

  String _custStatusFilter = 'ALL'; // 'ALL' | 'DUE' | 'PAID'
  String _custDateFilter = 'all';
  DateTime? _custCustomDate;
  String _suppStatusFilter = 'ALL'; // 'ALL' | 'DUE' | 'PAID'
  String _suppDateFilter = 'all';
  DateTime? _suppCustomDate;
  String _txFilter = 'ALL'; // 'ALL' | 'IN' | 'OUT' | 'EXPENSE'
  String _txDateFilter = 'all';
  DateTime? _txCustomDate;
  final _custSearchCtrl = TextEditingController();
  final _suppSearchCtrl = TextEditingController();
  final _txSearchCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(length: 3, vsync: this);
    _loadData();
  }

  @override
  void dispose() {
    _tabCtrl.dispose();
    _custSearchCtrl.dispose();
    _suppSearchCtrl.dispose();
    _txSearchCtrl.dispose();
    super.dispose();
  }

  Map<String, String> _dateQueryFor(String filter, DateTime? custom) {
    final now = DateTime.now();
    if (filter == 'today') {
      final s = Fmt.isoDate(now);
      return {'startDate': s, 'endDate': s};
    }
    if (filter == 'yesterday') {
      final s = Fmt.isoDate(now.subtract(const Duration(days: 1)));
      return {'startDate': s, 'endDate': s};
    }
    if (filter == 'month') {
      return {
        'startDate': Fmt.isoDate(DateTime(now.year, now.month, 1)),
        'endDate': Fmt.isoDate(now),
      };
    }
    if (filter == 'custom' && custom != null) {
      final s = Fmt.isoDate(custom);
      return {'startDate': s, 'endDate': s};
    }
    return {};
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final res = await Future.wait([
        app.api.get('/accounts/summary'),
        app.api.get('/accounts/customer-aging', query: _dateQueryFor(_custDateFilter, _custCustomDate)),
        app.api.get('/accounts/supplier-aging', query: _dateQueryFor(_suppDateFilter, _suppCustomDate)),
        app.api.get('/accounts/transactions'),
      ]);

      final rawCustAging = res[1] is List ? List<Map<String, dynamic>>.from(res[1]) : <Map<String, dynamic>>[];
      final seenCustAcc = <int>{};
      final dedupCustAging = <Map<String, dynamic>>[];
      for (final c in rawCustAging) {
        final acc = Fmt.intVal(c['accountNo']);
        if (acc == 1 && seenCustAcc.contains(1)) continue;
        if (acc > 0) seenCustAcc.add(acc);
        dedupCustAging.add(c);
      }

      final rawSuppAging = res[2] is List ? List<Map<String, dynamic>>.from(res[2]) : <Map<String, dynamic>>[];
      final seenSuppNo = <int>{};
      final dedupSuppAging = <Map<String, dynamic>>[];
      for (final s in rawSuppAging) {
        final vNo = Fmt.intVal(s['vendorNo']);
        if (vNo == 1 && seenSuppNo.contains(1)) continue;
        if (vNo > 0) seenSuppNo.add(vNo);
        dedupSuppAging.add(s);
      }

      setState(() {
        _summary = res[0] is Map<String, dynamic> ? res[0] : {};
        _customerAging = dedupCustAging;
        _supplierAging = dedupSuppAging;
        _transactions = res[3] is List ? List<Map<String, dynamic>>.from(res[3]) : [];
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load accounts: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _recheckLedgers() async {
    try {
      final app = context.read<AppProvider>();
      final res = await app.api.post('/accounts/recheck-ledgers', body: {});
      if (mounted) showAppSnack(context, res['message']?.toString() ?? 'Ledgers re-audited!');
      _loadData();
    } catch (e) {
      if (mounted) showAppSnack(context, 'Re-audit failed: $e', isError: true);
    }
  }

  Future<void> _openVoucherDialog({
    String? initialType,
    String? partyType,
    String? partyId,
    String? partyName,
    double? suggestedAmount,
  }) async {
    String txType = initialType ?? 'CustomerReceipt';
    String payMethod = 'Cash';
    final amtCtrl = TextEditingController(
      text: suggestedAmount != null && suggestedAmount > 0 ? suggestedAmount.toStringAsFixed(2) : '',
    );
    final descCtrl = TextEditingController();
    final refCtrl = TextEditingController();
    final sym = context.read<AppProvider>().currencySymbol;

    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          title: Text(partyName != null ? 'Voucher: $partyName' : 'New Financial Voucher'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                DropdownButtonFormField<String>(
                  initialValue: txType,
                  decoration: const InputDecoration(labelText: 'Voucher Type'),
                  items: const [
                    DropdownMenuItem(value: 'CustomerReceipt', child: Text('Customer Receipt (+)')),
                    DropdownMenuItem(value: 'SupplierPayment', child: Text('Supplier Payment (-)')),
                    DropdownMenuItem(value: 'Expense', child: Text('Business Expense (-)')),
                    DropdownMenuItem(value: 'OwnerInvestment', child: Text('Owner Investment (+)')),
                    DropdownMenuItem(value: 'OwnerDrawing', child: Text('Owner Drawing (-)')),
                  ],
                  onChanged: (v) => setD(() => txType = v ?? 'CustomerReceipt'),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: payMethod,
                  decoration: const InputDecoration(labelText: 'Payment Method'),
                  items: const [
                    DropdownMenuItem(value: 'Cash', child: Text('Cash In Hand')),
                    DropdownMenuItem(value: 'BankTransfer', child: Text('Bank / Online')),
                  ],
                  onChanged: (v) => setD(() => payMethod = v ?? 'Cash'),
                ),
                const SizedBox(height: 10),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: AppColors.primary.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    'Available Cash: ${Fmt.money(_summary['cashInHand'], symbol: sym)} • Bank: ${Fmt.money(_summary['bankBalance'], symbol: sym)}',
                    style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: AppColors.primaryLight),
                  ),
                ),
                const SizedBox(height: 10),
                TextField(controller: amtCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Amount *')),
                const SizedBox(height: 10),
                TextField(controller: refCtrl, decoration: const InputDecoration(labelText: 'Reference / Cheque #')),
                const SizedBox(height: 10),
                TextField(controller: descCtrl, decoration: const InputDecoration(labelText: 'Description / Particular')),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            ElevatedButton(
              onPressed: () async {
                final amt = Fmt.numVal(amtCtrl.text);
                if (amt <= 0) {
                  showAppSnack(ctx, 'Enter amount > 0.', isError: true);
                  return;
                }
                try {
                  final res = await context.read<AppProvider>().api.postWithOfflineQueue(
                    '/accounts/voucher',
                    offlineLabel: '$txType (${partyName ?? 'General'} • $amt)',
                    body: {
                      'transactionType': txType,
                      'partyType': partyType ?? (txType == 'SupplierPayment' ? 'Vendor' : txType == 'CustomerReceipt' ? 'Customer' : 'Expense'),
                      'partyId': ?partyId,
                      'partyName': ?partyName,
                      'amount': amt,
                      'paymentMethod': payMethod,
                      'referenceNo': refCtrl.text.trim(),
                      'description': descCtrl.text.trim(),
                    },
                  );
                  if (ctx.mounted) {
                    Navigator.pop(ctx);
                    if (res is Map && res['queuedOffline'] == true) {
                      showAppSnack(ctx, 'Voucher saved offline — tap Sync Now when WiFi reconnects.');
                    }
                  }
                  _loadData();
                } catch (e) {
                  if (ctx.mounted) showAppSnack(ctx, 'Failed: $e', isError: true);
                }
              },
              child: const Text('Post Voucher'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openPartyStatement(String partyType, String partyId, String partyName) async {
    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => _PartyStatementScreen(
          partyType: partyType,
          partyId: partyId,
          partyName: partyName,
        ),
      ),
    );
    _loadData();
  }

  Widget _buildAgingPills(Map<String, dynamic>? aging, String sym) {
    if (aging == null) return const SizedBox.shrink();
    final b0 = Fmt.numVal(aging['current0to30']);
    final b31 = Fmt.numVal(aging['days31to60']);
    final b61 = Fmt.numVal(aging['days61to90']);
    final b90 = Fmt.numVal(aging['daysOver90']);
    if (b0 + b31 + b61 + b90 <= 0) return const SizedBox.shrink();

    return Padding(
      padding: const EdgeInsets.only(top: 6),
      child: Wrap(
        spacing: 6,
        runSpacing: 4,
        children: [
          if (b0 > 0) StatusBadge(text: '0-30d: ${Fmt.money(b0, symbol: sym)}', color: AppColors.emerald),
          if (b31 > 0) StatusBadge(text: '31-60d: ${Fmt.money(b31, symbol: sym)}', color: AppColors.amber),
          if (b61 > 0) StatusBadge(text: '61-90d: ${Fmt.money(b61, symbol: sym)}', color: AppColors.rose),
          if (b90 > 0) StatusBadge(text: '90+d: ${Fmt.money(b90, symbol: sym)}', color: AppColors.rose),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final sym = app.currencySymbol;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Financial Accounts & Aging'),
        actions: [
          IconButton(tooltip: 'Re-Audit Ledgers', icon: const Icon(Icons.fact_check_outlined), onPressed: _recheckLedgers),
          IconButton(icon: const Icon(Icons.refresh), onPressed: _loadData),
        ],
        bottom: TabBar(
          controller: _tabCtrl,
          tabs: const [
            Tab(text: 'Summary & Cash'),
            Tab(text: 'Customer Credit'),
            Tab(text: 'Supplier Payables'),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _openVoucherDialog(),
        icon: const Icon(Icons.add),
        label: const Text('New Voucher'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabCtrl,
              children: [
                _buildSummaryTab(sym, app),
                _buildCustomersTab(sym),
                _buildSuppliersTab(sym),
              ],
            ),
    );
  }

  Widget _buildSummaryTab(String sym, AppProvider app) {
    final q = _txSearchCtrl.text.trim().toLowerCase();
    final filteredTx = _transactions.where((t) {
      if (!DateFilterBar.matches(t['transactionDate'] ?? t['createdAt'], _txDateFilter, _txCustomDate)) {
        return false;
      }
      final type = (t['transactionType'] ?? '').toString();
      final isIn = type == 'CustomerReceipt' || type == 'OwnerInvestment';
      if (_txFilter == 'IN' && !isIn) return false;
      if (_txFilter == 'OUT' && isIn) return false;
      if (_txFilter == 'EXPENSE' && type != 'Expense') return false;
      if (q.isEmpty) return true;
      return (t['voucherNo'] ?? '').toString().toLowerCase().contains(q) ||
          (t['partyName'] ?? '').toString().toLowerCase().contains(q) ||
          (t['description'] ?? '').toString().toLowerCase().contains(q);
    }).toList();

    return ListView(
      padding: const EdgeInsets.fromLTRB(12, 12, 12, 85),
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
              label: 'Cash In Hand',
              value: Fmt.money(_summary['cashInHand'], symbol: sym),
              color: AppColors.emerald,
              icon: Icons.payments_outlined,
            ),
            StatCard(
              label: 'Bank / Online',
              value: Fmt.money(_summary['bankBalance'], symbol: sym),
              color: AppColors.cyan,
              icon: Icons.account_balance,
            ),
            StatCard(
              label: 'Customer Credit',
              value: Fmt.money(_summary['totalReceivables'], symbol: sym),
              color: AppColors.amber,
              icon: Icons.arrow_downward,
            ),
            StatCard(
              label: 'Vendor Payables',
              value: Fmt.money(_summary['totalPayables'], symbol: sym),
              color: AppColors.rose,
              icon: Icons.arrow_upward,
            ),
          ],
        ),
        const SizedBox(height: 10),
        // Quick Voucher Buttons
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              ElevatedButton.icon(
                style: ElevatedButton.styleFrom(backgroundColor: AppColors.emerald),
                icon: const Icon(Icons.add_circle_outline, size: 16),
                label: const Text('Collect Receipt'),
                onPressed: () => _openVoucherDialog(initialType: 'CustomerReceipt'),
              ),
              const SizedBox(width: 8),
              ElevatedButton.icon(
                style: ElevatedButton.styleFrom(backgroundColor: AppColors.amber, foregroundColor: Colors.black),
                icon: const Icon(Icons.payment, size: 16),
                label: const Text('Pay Supplier'),
                onPressed: () => _openVoucherDialog(initialType: 'SupplierPayment'),
              ),
              const SizedBox(width: 8),
              OutlinedButton.icon(
                icon: const Icon(Icons.money_off, size: 16),
                label: const Text('Log Expense'),
                onPressed: () => _openVoucherDialog(initialType: 'Expense'),
              ),
              const SizedBox(width: 8),
              OutlinedButton.icon(
                icon: const Icon(Icons.savings_outlined, size: 16),
                label: const Text('Owner Capital (+)'),
                onPressed: () => _openVoucherDialog(initialType: 'OwnerInvestment'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        const Text('All Vouchers & Register', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
        const SizedBox(height: 8),
        AppSearchField(controller: _txSearchCtrl, hint: 'Search voucher #, party, description...', onChanged: (_) => setState(() {})),
        const SizedBox(height: 4),
        DateFilterBar(
          selected: _txDateFilter,
          customDate: _txCustomDate,
          onSelect: (v) => setState(() => _txDateFilter = v),
          onPickCustomDate: (d) => setState(() {
            _txCustomDate = d;
            _txDateFilter = 'custom';
          }),
        ),
        const SizedBox(height: 4),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final f in [
                ('ALL', 'All'),
                ('IN', 'Cash/Bank In (+)'),
                ('OUT', 'Payments Out (-)'),
                ('EXPENSE', 'Expenses'),
              ])
                Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: ChoiceChip(
                    label: Text(f.$2, style: const TextStyle(fontSize: 11.5)),
                    selected: _txFilter == f.$1,
                    onSelected: (_) => setState(() => _txFilter = f.$1),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        if (filteredTx.isEmpty)
          const EmptyState(icon: Icons.receipt_long_outlined, title: 'No vouchers found')
        else
          ...filteredTx.take(50).map((t) {
            final type = (t['transactionType'] ?? '').toString();
            final isIn = type == 'CustomerReceipt' || type == 'OwnerInvestment';
            final accent = isIn ? AppColors.emerald : AppColors.rose;
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: Container(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(16),
                  border: Border(left: BorderSide(color: accent, width: 4)),
                ),
                child: ListTile(
                  title: Text('${t['voucherNo'] ?? ''} • ${t['partyName'] ?? type}',
                      style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5)),
                  subtitle: Text('$type via ${t['paymentMethod'] ?? 'Cash'} • ${Fmt.dateTime(t['createdAt'])}',
                      style: const TextStyle(fontSize: 11.5)),
                  trailing: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        '${isIn ? '+' : '-'}${Fmt.money(t['amount'], symbol: sym)}',
                        style: TextStyle(fontWeight: FontWeight.w900, color: accent),
                      ),
                      IconButton(
                        icon: const Icon(Icons.delete_outline, size: 18, color: AppColors.rose),
                        onPressed: () async {
                          await app.api.delete('/accounts/vouchers/${t['id']}');
                          _loadData();
                        },
                      ),
                    ],
                  ),
                ),
              ),
            );
          }),
      ],
    );
  }

  Widget _buildCustomersTab(String sym) {
    final q = _custSearchCtrl.text.trim().toLowerCase();
    final custFiltered = _customerAging.where((c) {
      final bal = Fmt.numVal(c['currentBalance'] ?? c['netOutstanding'] ?? c['balance'] ?? c['netBalance']);
      if (_custStatusFilter == 'DUE' && bal <= 0.01) return false;
      if (_custStatusFilter == 'PAID' && bal > 0.01) return false;
      if (q.isEmpty) return true;
      return (c['name'] ?? '').toString().toLowerCase().contains(q) ||
          (c['accountNo'] ?? '').toString().toLowerCase().contains(q);
    }).toList();

    double totalReceivables = 0;
    double newBillsPeriod = 0;
    double receivedPeriod = 0;
    for (final c in custFiltered) {
      final bal = Fmt.numVal(c['currentBalance'] ?? c['netOutstanding'] ?? c['balance'] ?? c['netBalance']);
      if (bal > 0) totalReceivables += bal;
      newBillsPeriod += Fmt.numVal(c['newBill']);
      receivedPeriod += Fmt.numVal(c['totalReceipts'] ?? c['totalPaid']);
    }

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 4),
          child: AppSearchField(
            controller: _custSearchCtrl,
            hint: 'Search customer account or name...',
            onChanged: (_) => setState(() {}),
          ),
        ),
        DateFilterBar(
          selected: _custDateFilter,
          customDate: _custCustomDate,
          onSelect: (v) {
            setState(() => _custDateFilter = v);
            _loadData();
          },
          onPickCustomDate: (d) {
            setState(() {
              _custCustomDate = d;
              _custDateFilter = 'custom';
            });
            _loadData();
          },
        ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
          child: Row(
            children: [
              for (final f in [
                ('ALL', 'All Accounts (${_customerAging.length})'),
                ('DUE', 'Unpaid / Credit Only'),
                ('PAID', 'Fully Paid'),
              ])
                Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: ChoiceChip(
                    label: Text(f.$2, style: const TextStyle(fontSize: 12)),
                    selected: _custStatusFilter == f.$1,
                    onSelected: (_) => setState(() => _custStatusFilter = f.$1),
                  ),
                ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 4, 12, 4),
          child: Row(
            children: [
              Expanded(
                child: StatCard(
                  label: 'Total Receivables',
                  value: Fmt.money(totalReceivables, symbol: sym),
                  color: AppColors.amber,
                  icon: Icons.account_balance_wallet,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: StatCard(
                  label: _custDateFilter == 'today' ? 'New Bills Today' : 'New Bills',
                  value: Fmt.money(newBillsPeriod, symbol: sym),
                  subtitle: 'Rec: ${Fmt.money(receivedPeriod, symbol: sym)}',
                  color: AppColors.primaryLight,
                  icon: Icons.receipt_long,
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: custFiltered.isEmpty
              ? const EmptyState(icon: Icons.people_outline, title: 'No matching customer ledgers')
              : ListView.builder(
                  padding: const EdgeInsets.fromLTRB(12, 6, 12, 85),
                  itemCount: custFiltered.length,
                  itemBuilder: (_, i) {
                    final c = custFiltered[i];
                    final bal = Fmt.numVal(c['currentBalance'] ?? c['netOutstanding'] ?? c['balance'] ?? c['netBalance']);
                    final oldBal = Fmt.numVal(c['oldBalance']);
                    final newBill = Fmt.numVal(c['newBill']);
                    final paid = Fmt.numVal(c['totalReceipts'] ?? c['totalPaid']);
                    final isDue = bal > 0.01;
                    final accent = isDue ? AppColors.rose : AppColors.emerald;
                    return Card(
                      margin: const EdgeInsets.only(bottom: 10),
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
                                  child: Text('#${c['accountNo'] ?? ''} ${c['name'] ?? ''}',
                                      style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                                ),
                                StatusBadge(text: isDue ? 'UNPAID / DUE' : 'FULLY PAID', color: accent),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: Text(
                                    'Old: ${Fmt.money(oldBal, symbol: sym)} • New Bill: ${Fmt.money(newBill, symbol: sym)}\nReceived: ${Fmt.money(paid, symbol: sym)}',
                                    style: const TextStyle(fontSize: 11.5),
                                  ),
                                ),
                                Text(Fmt.money(bal, symbol: sym),
                                    style: TextStyle(fontWeight: FontWeight.w900, fontSize: 15.5, color: accent)),
                              ],
                            ),
                            _buildAgingPills(c['aging'] as Map<String, dynamic>?, sym),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                Expanded(
                                  child: OutlinedButton.icon(
                                    icon: const Icon(Icons.description_outlined, size: 16),
                                    label: const Text('Statement'),
                                    onPressed: () => _openPartyStatement('Customer', c['id'].toString(), c['name'].toString()),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: ElevatedButton.icon(
                                    style: ElevatedButton.styleFrom(backgroundColor: AppColors.emerald),
                                    icon: const Icon(Icons.payments_outlined, size: 16),
                                    label: const Text('Collect Payment'),
                                    onPressed: () => _openVoucherDialog(
                                      initialType: 'CustomerReceipt',
                                      partyType: 'Customer',
                                      partyId: c['id'].toString(),
                                      partyName: c['name'].toString(),
                                      suggestedAmount: bal > 0 ? bal : null,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }

  Widget _buildSuppliersTab(String sym) {
    final q = _suppSearchCtrl.text.trim().toLowerCase();
    final suppFiltered = _supplierAging.where((v) {
      final bal = Fmt.numVal(v['netPayable'] ?? v['balance'] ?? v['netBalance']);
      if (_suppStatusFilter == 'DUE' && bal <= 0.01) return false;
      if (_suppStatusFilter == 'PAID' && bal > 0.01) return false;
      if (q.isEmpty) return true;
      return (v['name'] ?? '').toString().toLowerCase().contains(q) ||
          (v['vendorNo'] ?? '').toString().toLowerCase().contains(q);
    }).toList();

    double totalPayables = 0;
    double newBillsPeriod = 0;
    double paidPeriod = 0;
    for (final v in suppFiltered) {
      final bal = Fmt.numVal(v['netPayable'] ?? v['balance'] ?? v['netBalance']);
      if (bal > 0) totalPayables += bal;
      newBillsPeriod += Fmt.numVal(v['newBill']);
      paidPeriod += Fmt.numVal(v['totalPayments'] ?? v['totalPaid']);
    }

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 4),
          child: AppSearchField(
            controller: _suppSearchCtrl,
            hint: 'Search supplier code or name...',
            onChanged: (_) => setState(() {}),
          ),
        ),
        DateFilterBar(
          selected: _suppDateFilter,
          customDate: _suppCustomDate,
          onSelect: (v) {
            setState(() => _suppDateFilter = v);
            _loadData();
          },
          onPickCustomDate: (d) {
            setState(() {
              _suppCustomDate = d;
              _suppDateFilter = 'custom';
            });
            _loadData();
          },
        ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
          child: Row(
            children: [
              for (final f in [
                ('ALL', 'All Vendors (${_supplierAging.length})'),
                ('DUE', 'Payable Only'),
                ('PAID', 'Settled'),
              ])
                Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: ChoiceChip(
                    label: Text(f.$2, style: const TextStyle(fontSize: 12)),
                    selected: _suppStatusFilter == f.$1,
                    onSelected: (_) => setState(() => _suppStatusFilter = f.$1),
                  ),
                ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 4, 12, 4),
          child: Row(
            children: [
              Expanded(
                child: StatCard(
                  label: 'Total Payables',
                  value: Fmt.money(totalPayables, symbol: sym),
                  color: AppColors.rose,
                  icon: Icons.arrow_upward,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: StatCard(
                  label: _suppDateFilter == 'today' ? 'New Bills Today' : 'New Bills',
                  value: Fmt.money(newBillsPeriod, symbol: sym),
                  subtitle: 'Paid: ${Fmt.money(paidPeriod, symbol: sym)}',
                  color: AppColors.indigo,
                  icon: Icons.shopping_cart_outlined,
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: suppFiltered.isEmpty
              ? const EmptyState(icon: Icons.store_outlined, title: 'No matching supplier ledgers')
              : ListView.builder(
                  padding: const EdgeInsets.fromLTRB(12, 6, 12, 85),
                  itemCount: suppFiltered.length,
                  itemBuilder: (_, i) {
                    final v = suppFiltered[i];
                    final bal = Fmt.numVal(v['netPayable'] ?? v['balance'] ?? v['netBalance']);
                    final oldBal = Fmt.numVal(v['oldBalance']);
                    final newBill = Fmt.numVal(v['newBill']);
                    final paid = Fmt.numVal(v['totalPayments'] ?? v['totalPaid']);
                    final isDue = bal > 0.01;
                    final accent = isDue ? AppColors.amber : AppColors.emerald;
                    return Card(
                      margin: const EdgeInsets.only(bottom: 10),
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
                                  child: Text('#${v['vendorNo'] ?? ''} ${v['name'] ?? ''}',
                                      style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                                ),
                                StatusBadge(text: isDue ? 'PAYABLE' : 'SETTLED', color: accent),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: Text(
                                    'Old: ${Fmt.money(oldBal, symbol: sym)} • New Bill: ${Fmt.money(newBill, symbol: sym)}\nPaid: ${Fmt.money(paid, symbol: sym)}',
                                    style: const TextStyle(fontSize: 11.5),
                                  ),
                                ),
                                Text(Fmt.money(bal, symbol: sym),
                                    style: TextStyle(fontWeight: FontWeight.w900, fontSize: 15.5, color: isDue ? AppColors.rose : AppColors.emerald)),
                              ],
                            ),
                            _buildAgingPills(v['aging'] as Map<String, dynamic>?, sym),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                Expanded(
                                  child: OutlinedButton.icon(
                                    icon: const Icon(Icons.description_outlined, size: 16),
                                    label: const Text('Statement'),
                                    onPressed: () => _openPartyStatement('Vendor', v['id'].toString(), v['name'].toString()),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: ElevatedButton.icon(
                                    style: ElevatedButton.styleFrom(backgroundColor: AppColors.amber, foregroundColor: Colors.black),
                                    icon: const Icon(Icons.payment, size: 16),
                                    label: const Text('Pay Supplier'),
                                    onPressed: () => _openVoucherDialog(
                                      initialType: 'SupplierPayment',
                                      partyType: 'Vendor',
                                      partyId: v['id'].toString(),
                                      partyName: v['name'].toString(),
                                      suggestedAmount: bal > 0 ? bal : null,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}

class _PartyStatementScreen extends StatefulWidget {
  final String partyType;
  final String partyId;
  final String partyName;

  const _PartyStatementScreen({
    required this.partyType,
    required this.partyId,
    required this.partyName,
  });

  @override
  State<_PartyStatementScreen> createState() => _PartyStatementScreenState();
}

class _PartyStatementScreenState extends State<_PartyStatementScreen> {
  bool _loading = true;
  String _dateFilter = 'all';
  DateTime? _customDate;
  Map<String, dynamic> _statement = {};

  @override
  void initState() {
    super.initState();
    _loadStatement();
  }

  Future<void> _loadStatement() async {
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final now = DateTime.now();
      String? startDate;
      String? endDate;
      if (_dateFilter == 'today') {
        startDate = Fmt.isoDate(now);
        endDate = Fmt.isoDate(now);
      } else if (_dateFilter == 'yesterday') {
        final y = now.subtract(const Duration(days: 1));
        startDate = Fmt.isoDate(y);
        endDate = Fmt.isoDate(y);
      } else if (_dateFilter == 'month') {
        startDate = Fmt.isoDate(DateTime(now.year, now.month, 1));
        endDate = Fmt.isoDate(now);
      } else if (_dateFilter == 'custom' && _customDate != null) {
        startDate = Fmt.isoDate(_customDate!);
        endDate = Fmt.isoDate(_customDate!);
      }

      final res = await app.api.get(
        '/accounts/statement/${widget.partyType}/${widget.partyId}',
        query: {
          'startDate': ?startDate,
          'endDate': ?endDate,
        },
      );
      setState(() {
        _statement = res is Map<String, dynamic> ? res : {};
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load statement: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _exportPdf() async {
    final app = context.read<AppProvider>();
    final entries = _statement['entries'] as List? ?? [];
    final openBal = Fmt.numVal(_statement['openingBalance']);
    final debits = Fmt.numVal(_statement['periodDebits'] ?? _statement['totalDebit']);
    final credits = Fmt.numVal(_statement['periodCredits'] ?? _statement['totalCredit']);
    final closing = Fmt.numVal(_statement['closingBalance']);

    try {
      final path = await PdfExporter.exportPartyStatementPdf(
        storeName: (app.company?['name'] ?? 'CloudPOS & ERP').toString(),
        currencySymbol: app.currencySymbol,
        partyType: widget.partyType,
        partyName: widget.partyName,
        openingBalance: openBal,
        periodDebits: debits,
        periodCredits: credits,
        closingBalance: closing,
        entries: entries,
      );
      final preview = StringBuffer()
        ..writeln('${widget.partyType} STATEMENT: ${widget.partyName}')
        ..writeln('Open: ${Fmt.money(openBal, symbol: app.currencySymbol)} | Billed: ${Fmt.money(debits, symbol: app.currencySymbol)} | Paid: ${Fmt.money(credits, symbol: app.currencySymbol)} | Net: ${Fmt.money(closing, symbol: app.currencySymbol)}')
        ..writeln('----------------------------------------');
      for (final e in entries.take(50)) {
        preview.writeln('${Fmt.date(e['date'])} | ${e['voucherNo']} | ${e['type'] ?? ''} | D:${Fmt.numVal(e['debit'])} C:${Fmt.numVal(e['credit'])} | Bal:${Fmt.numVal(e['runningBalance'])}');
      }
      if (mounted) {
        await PdfExporter.showPdfSavedDialog(context, path, previewText: preview.toString());
      }
    } catch (e) {
      if (mounted) showAppSnack(context, 'PDF export failed: $e', isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final sym = app.currencySymbol;
    final entries = _statement['entries'] as List? ?? [];
    final openBal = Fmt.numVal(_statement['openingBalance']);
    final debits = Fmt.numVal(_statement['periodDebits'] ?? _statement['totalDebit']);
    final credits = Fmt.numVal(_statement['periodCredits'] ?? _statement['totalCredit']);
    final closing = Fmt.numVal(_statement['closingBalance']);

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('${widget.partyType} Statement', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
            Text(widget.partyName, style: const TextStyle(fontSize: 11.5, color: AppColors.primaryLight)),
          ],
        ),
        actions: [
          IconButton(tooltip: 'Export PDF', icon: const Icon(Icons.picture_as_pdf_outlined), onPressed: _loading ? null : _exportPdf),
          IconButton(icon: const Icon(Icons.refresh), onPressed: _loadStatement),
        ],
      ),
      body: Column(
        children: [
          DateFilterBar(
            selected: _dateFilter,
            customDate: _customDate,
            onSelect: (v) {
              setState(() => _dateFilter = v);
              _loadStatement();
            },
            onPickCustomDate: (d) {
              setState(() {
                _customDate = d;
                _dateFilter = 'custom';
              });
              _loadStatement();
            },
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : ListView(
                    padding: const EdgeInsets.fromLTRB(12, 6, 12, 24),
                    children: [
                      // Executive Statement Summary Banner
                      Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          gradient: const LinearGradient(
                            colors: [Color(0xFF0F172A), Color(0xFF1E293B)],
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                          ),
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(color: AppColors.primary.withValues(alpha: 0.35)),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        '${widget.partyType.toUpperCase()} ACCOUNT STATEMENT',
                                        style: const TextStyle(
                                          color: AppColors.primaryLight,
                                          fontSize: 10,
                                          fontWeight: FontWeight.w800,
                                          letterSpacing: 0.8,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        widget.partyName,
                                        style: const TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w900),
                                      ),
                                    ],
                                  ),
                                ),
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.end,
                                  children: [
                                    const Text(
                                      'NET CLOSING',
                                      style: TextStyle(color: Colors.white60, fontSize: 9.5, fontWeight: FontWeight.w700),
                                    ),
                                    Text(
                                      Fmt.money(closing, symbol: sym),
                                      style: TextStyle(
                                        color: closing > 0 ? AppColors.amber : AppColors.emerald,
                                        fontSize: 18,
                                        fontWeight: FontWeight.w900,
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                            const SizedBox(height: 12),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
                              decoration: BoxDecoration(
                                color: Colors.white.withValues(alpha: 0.06),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        const Text('OPENING', style: TextStyle(color: Colors.white54, fontSize: 9.5, fontWeight: FontWeight.w700)),
                                        const SizedBox(height: 2),
                                        Text(Fmt.money(openBal, symbol: sym),
                                            style: const TextStyle(color: Colors.white, fontSize: 12.5, fontWeight: FontWeight.w800)),
                                      ],
                                    ),
                                  ),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.center,
                                      children: [
                                        const Text('BILLED (+)', style: TextStyle(color: Colors.white54, fontSize: 9.5, fontWeight: FontWeight.w700)),
                                        const SizedBox(height: 2),
                                        Text(Fmt.money(debits, symbol: sym),
                                            style: const TextStyle(color: AppColors.rose, fontSize: 12.5, fontWeight: FontWeight.w800)),
                                      ],
                                    ),
                                  ),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.end,
                                      children: [
                                        const Text('PAID / REC (-)', style: TextStyle(color: Colors.white54, fontSize: 9.5, fontWeight: FontWeight.w700)),
                                        const SizedBox(height: 2),
                                        Text(Fmt.money(credits, symbol: sym),
                                            style: const TextStyle(color: AppColors.emerald, fontSize: 12.5, fontWeight: FontWeight.w800)),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('LEDGER TRANSACTIONS (${entries.length})',
                              style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, letterSpacing: 0.5)),
                          Text('Opening: ${Fmt.money(openBal, symbol: sym)}',
                              style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: AppColors.indigo)),
                        ],
                      ),
                      const SizedBox(height: 8),
                      if (entries.isEmpty)
                        const EmptyState(icon: Icons.list_alt, title: 'No ledger entries in this period')
                      else ...[
                        ...entries.map((e) {
                          final deb = Fmt.numVal(e['debit']);
                          final cred = Fmt.numVal(e['credit']);
                          final type = (e['type'] ?? e['entryType'] ?? 'Entry').toString();
                          final isDebit = deb > 0;
                          final accent = isDebit ? AppColors.rose : AppColors.emerald;
                          return Card(
                            margin: const EdgeInsets.only(bottom: 10),
                            child: Container(
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(16),
                                border: Border(left: BorderSide(color: accent, width: 4)),
                              ),
                              padding: const EdgeInsets.all(12),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  // Line 1: Type badge + Amount
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      StatusBadge(text: type, color: accent),
                                      Text(
                                        isDebit ? '+${Fmt.money(deb, symbol: sym)}' : '-${Fmt.money(cred, symbol: sym)}',
                                        style: TextStyle(color: accent, fontSize: 15, fontWeight: FontWeight.w900),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 8),
                                  // Line 2: Full Voucher / Invoice #
                                  Text(
                                    (e['voucherNo'] ?? '-').toString(),
                                    style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5),
                                  ),
                                  const SizedBox(height: 3),
                                  // Line 3: Description
                                  Text(
                                    (e['description'] ?? '').toString(),
                                    style: TextStyle(
                                      fontSize: 12,
                                      color: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.75),
                                    ),
                                  ),
                                  const Divider(height: 16),
                                  // Line 4: Timestamp + Running Balance Pill
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(
                                        Fmt.dateTime(e['date']),
                                        style: TextStyle(
                                          fontSize: 11,
                                          color: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.55),
                                        ),
                                      ),
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                        decoration: BoxDecoration(
                                          color: AppColors.primary.withValues(alpha: 0.12),
                                          borderRadius: BorderRadius.circular(8),
                                        ),
                                        child: Text(
                                          'Bal: ${Fmt.money(e['runningBalance'], symbol: sym)}',
                                          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 11.5, color: AppColors.primaryLight),
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          );
                        }),
                        // Closing Statement Totals Footer
                        Container(
                          margin: const EdgeInsets.only(top: 4),
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: AppColors.primary.withValues(alpha: 0.1),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: AppColors.primary.withValues(alpha: 0.3)),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              const Text('CLOSING STATEMENT BALANCE', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800)),
                              Text(
                                Fmt.money(closing, symbol: sym),
                                style: TextStyle(
                                  fontSize: 15,
                                  fontWeight: FontWeight.w900,
                                  color: closing > 0 ? AppColors.amber : AppColors.emerald,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
          ),
        ],
      ),
    );
  }
}

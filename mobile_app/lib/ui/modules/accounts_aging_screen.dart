import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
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

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(length: 3, vsync: this);
    _loadData();
  }

  @override
  void dispose() {
    _tabCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final res = await Future.wait([
        app.api.get('/accounts/summary'),
        app.api.get('/accounts/customer-aging'),
        app.api.get('/accounts/supplier-aging'),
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
      setState(() {
        _summary = res[0] is Map<String, dynamic> ? res[0] : {};
        _customerAging = dedupCustAging;
        _supplierAging = res[2] is List ? List<Map<String, dynamic>>.from(res[2]) : [];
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
                  await context.read<AppProvider>().api.post('/accounts/voucher', body: {
                    'transactionType': txType,
                    'partyType': partyType ?? (txType == 'SupplierPayment' ? 'Vendor' : txType == 'CustomerReceipt' ? 'Customer' : 'Expense'),
                    'partyId': ?partyId,
                    'partyName': ?partyName,
                    'amount': amt,
                    'paymentMethod': payMethod,
                    'referenceNo': refCtrl.text.trim(),
                    'description': descCtrl.text.trim(),
                  });
                  if (ctx.mounted) Navigator.pop(ctx);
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
    final app = context.read<AppProvider>();
    final sym = app.currencySymbol;
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => FutureBuilder<dynamic>(
        future: app.api.get('/accounts/statement/$partyType/$partyId'),
        builder: (_, snap) {
          if (snap.connectionState == ConnectionState.waiting) {
            return const SizedBox(height: 300, child: Center(child: CircularProgressIndicator()));
          }
          if (snap.hasError) {
            return SizedBox(height: 220, child: Center(child: Text('Error: ${snap.error}')));
          }
          final st = snap.data is Map<String, dynamic> ? snap.data as Map<String, dynamic> : <String, dynamic>{};
          final entries = st['entries'] as List? ?? [];
          return DraggableScrollableSheet(
            expand: false,
            initialChildSize: 0.85,
            builder: (_, scrollCtrl) => Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text('$partyType Statement: $partyName', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: StatCard(
                          label: 'Billed / Debit',
                          value: Fmt.money(st['totalDebit'] ?? st['totalBilled'], symbol: sym),
                          color: AppColors.amber,
                          icon: Icons.receipt,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: StatCard(
                          label: 'Net Closing',
                          value: Fmt.money(st['closingBalance'] ?? st['netBalance'], symbol: sym),
                          color: AppColors.primaryLight,
                          icon: Icons.account_balance_wallet,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Expanded(
                    child: entries.isEmpty
                        ? const EmptyState(icon: Icons.list_alt, title: 'No ledger entries')
                        : ListView.builder(
                            controller: scrollCtrl,
                            itemCount: entries.length,
                            itemBuilder: (_, i) {
                              final e = entries[i];
                              return Card(
                                margin: const EdgeInsets.only(bottom: 6),
                                child: ListTile(
                                  dense: true,
                                  title: Text('${e['voucherNo'] ?? ''} • ${e['entryType'] ?? ''}', style: const TextStyle(fontWeight: FontWeight.w700)),
                                  subtitle: Text('${e['description'] ?? ''}\n${Fmt.dateTime(e['date'])}'),
                                  trailing: Column(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    crossAxisAlignment: CrossAxisAlignment.end,
                                    children: [
                                      if (Fmt.numVal(e['debit']) > 0)
                                        Text('+${Fmt.money(e['debit'], symbol: sym)}', style: const TextStyle(color: AppColors.rose, fontSize: 11, fontWeight: FontWeight.w700)),
                                      if (Fmt.numVal(e['credit']) > 0)
                                        Text('-${Fmt.money(e['credit'], symbol: sym)}', style: const TextStyle(color: AppColors.emerald, fontSize: 11, fontWeight: FontWeight.w700)),
                                      Text('Bal: ${Fmt.money(e['runningBalance'], symbol: sym)}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 11)),
                                    ],
                                  ),
                                ),
                              );
                            },
                          ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final sym = app.currencySymbol;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Accounts & Ledgers'),
        actions: [
          IconButton(tooltip: 'Re-Audit Ledgers', icon: const Icon(Icons.fact_check_outlined), onPressed: _recheckLedgers),
          IconButton(icon: const Icon(Icons.refresh), onPressed: _loadData),
        ],
        bottom: TabBar(
          controller: _tabCtrl,
          tabs: const [
            Tab(text: 'Summary & Cash'),
            Tab(text: 'Customers'),
            Tab(text: 'Suppliers'),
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
                // Tab 1: Financial Summary & Recent Vouchers
                ListView(
                  padding: const EdgeInsets.fromLTRB(12, 12, 12, 80),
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
                          label: 'Bank Balance',
                          value: Fmt.money(_summary['bankBalance'], symbol: sym),
                          color: AppColors.cyan,
                          icon: Icons.account_balance,
                        ),
                        StatCard(
                          label: 'Receivables',
                          value: Fmt.money(_summary['totalReceivables'], symbol: sym),
                          color: AppColors.amber,
                          icon: Icons.arrow_downward,
                        ),
                        StatCard(
                          label: 'Payables',
                          value: Fmt.money(_summary['totalPayables'], symbol: sym),
                          color: AppColors.rose,
                          icon: Icons.arrow_upward,
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    const Text('Recent Vouchers & Transactions', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 8),
                    ..._transactions.take(40).map((t) {
                      final type = (t['transactionType'] ?? '').toString();
                      final isIn = type == 'CustomerReceipt' || type == 'OwnerInvestment';
                      return Card(
                        margin: const EdgeInsets.only(bottom: 8),
                        child: ListTile(
                          title: Text('${t['voucherNo'] ?? ''} • ${t['partyName'] ?? type}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                          subtitle: Text('$type via ${t['paymentMethod'] ?? 'Cash'} • ${Fmt.dateTime(t['createdAt'])}', style: const TextStyle(fontSize: 12)),
                          trailing: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                '${isIn ? '+' : '-'}${Fmt.money(t['amount'], symbol: sym)}',
                                style: TextStyle(fontWeight: FontWeight.w800, color: isIn ? AppColors.emerald : AppColors.rose),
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
                      );
                    }),
                  ],
                ),

                // Tab 2: Customer Aging
                _customerAging.isEmpty
                    ? const EmptyState(icon: Icons.people_outline, title: 'No customer ledger records')
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(12, 12, 12, 80),
                        itemCount: _customerAging.length,
                        itemBuilder: (_, i) {
                          final c = _customerAging[i];
                          final bal = Fmt.numVal(c['currentBalance'] ?? c['netOutstanding'] ?? c['balance'] ?? c['netBalance']);
                          final billed = Fmt.numVal(c['totalInvoiced'] ?? c['totalBilled']);
                          final paid = Fmt.numVal(c['totalReceipts'] ?? c['totalPaid']);
                          final isDue = bal > 0.01;
                          return Card(
                            margin: const EdgeInsets.only(bottom: 10),
                            child: Padding(
                              padding: const EdgeInsets.all(12),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Expanded(
                                        child: Text(
                                          '#${c['accountNo'] ?? ''} ${c['name'] ?? ''}',
                                          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                                        ),
                                      ),
                                      StatusBadge(
                                        text: isDue ? 'UNPAID / DUE' : 'FULLY PAID',
                                        color: isDue ? AppColors.rose : AppColors.emerald,
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text('Billed: ${Fmt.money(billed, symbol: sym)} • Received: ${Fmt.money(paid, symbol: sym)}',
                                          style: const TextStyle(fontSize: 12)),
                                      Text(
                                        Fmt.money(bal, symbol: sym),
                                        style: TextStyle(
                                          fontWeight: FontWeight.w900,
                                          fontSize: 15,
                                          color: isDue ? AppColors.rose : AppColors.emerald,
                                        ),
                                      ),
                                    ],
                                  ),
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

                // Tab 3: Supplier Aging
                _supplierAging.isEmpty
                    ? const EmptyState(icon: Icons.store_outlined, title: 'No supplier ledger records')
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(12, 12, 12, 80),
                        itemCount: _supplierAging.length,
                        itemBuilder: (_, i) {
                          final v = _supplierAging[i];
                          final bal = Fmt.numVal(v['netPayable'] ?? v['balance'] ?? v['netBalance']);
                          final purchased = Fmt.numVal(v['totalPurchased'] ?? v['totalBilled']);
                          final paid = Fmt.numVal(v['totalPayments'] ?? v['totalPaid']);
                          final isDue = bal > 0.01;
                          return Card(
                            margin: const EdgeInsets.only(bottom: 10),
                            child: Padding(
                              padding: const EdgeInsets.all(12),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Expanded(
                                        child: Text(
                                          '#${v['vendorNo'] ?? ''} ${v['name'] ?? ''}',
                                          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                                        ),
                                      ),
                                      StatusBadge(
                                        text: isDue ? 'PAYABLE' : 'SETTLED',
                                        color: isDue ? AppColors.amber : AppColors.emerald,
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text('Purchased: ${Fmt.money(purchased, symbol: sym)} • Paid: ${Fmt.money(paid, symbol: sym)}',
                                          style: const TextStyle(fontSize: 12)),
                                      Text(
                                        Fmt.money(bal, symbol: sym),
                                        style: TextStyle(
                                          fontWeight: FontWeight.w900,
                                          fontSize: 15,
                                          color: isDue ? AppColors.rose : AppColors.emerald,
                                        ),
                                      ),
                                    ],
                                  ),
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
              ],
            ),
    );
  }
}

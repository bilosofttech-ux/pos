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
    final items = inv['items'] as List? ?? [];
    final isReturned = inv['isReturned'] == true || inv['status'] == 'Returned';
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('Invoice #${inv['invoiceNo']}', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                StatusBadge(text: isReturned ? 'Returned' : 'Completed', color: isReturned ? AppColors.rose : AppColors.emerald),
              ],
            ),
            const SizedBox(height: 6),
            Text('Customer: ${inv['customerName'] ?? inv['customer']?['name'] ?? 'Counter Sale'}'),
            Text('Date: ${Fmt.dateTime(inv['invoiceDate'] ?? inv['createdAt'])} • Salesman: ${inv['salesman'] ?? '-'}'),
            const Divider(height: 20),
            ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 260),
              child: ListView.builder(
                shrinkWrap: true,
                itemCount: items.length,
                itemBuilder: (_, i) {
                  final it = items[i];
                  return ListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    title: Text(it['product']?['name'] ?? it['productName'] ?? 'Item'),
                    subtitle: Text('Qty: ${it['quantity']} • Rate: ${Fmt.money(it['stp'], symbol: app.currencySymbol)}'),
                    trailing: Text(Fmt.money(it['netAmount'], symbol: app.currencySymbol), style: const TextStyle(fontWeight: FontWeight.w700)),
                  );
                },
              ),
            ),
            const Divider(),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Net Total', style: TextStyle(fontWeight: FontWeight.w800)),
                Text(Fmt.money(inv['totalAmount'], symbol: app.currencySymbol),
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppColors.emerald)),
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

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final q = _searchCtrl.text.trim().toLowerCase();
    final filtered = q.isEmpty
        ? _invoices
        : _invoices.where((inv) {
            return (inv['invoiceNo'] ?? '').toString().toLowerCase().contains(q) ||
                (inv['customerName'] ?? '').toString().toLowerCase().contains(q) ||
                (inv['salesman'] ?? '').toString().toLowerCase().contains(q);
          }).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Sales Invoices Register'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _loadInvoices)],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: AppSearchField(
              controller: _searchCtrl,
              hint: 'Search invoice #, customer, salesman...',
              onChanged: (_) => setState(() {}),
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : filtered.isEmpty
                    ? const EmptyState(icon: Icons.receipt_long, title: 'No invoices found')
                    : ListView.builder(
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        itemCount: filtered.length,
                        itemBuilder: (_, i) {
                          final inv = filtered[i];
                          final isReturned = inv['isReturned'] == true || inv['status'] == 'Returned';
                          return Card(
                            margin: const EdgeInsets.only(bottom: 8),
                            child: ListTile(
                              onTap: () => _showInvoiceDetail(inv),
                              title: Row(
                                children: [
                                  Text('#${inv['invoiceNo']}', style: const TextStyle(fontWeight: FontWeight.w800)),
                                  const SizedBox(width: 8),
                                  StatusBadge(
                                    text: isReturned ? 'Returned' : 'Paid/Billed',
                                    color: isReturned ? AppColors.rose : AppColors.emerald,
                                  ),
                                ],
                              ),
                              subtitle: Text(
                                '${inv['customerName'] ?? 'Counter Sale'} • ${Fmt.date(inv['invoiceDate'] ?? inv['createdAt'])}',
                                style: const TextStyle(fontSize: 12),
                              ),
                              trailing: Text(
                                Fmt.money(inv['totalAmount'], symbol: app.currencySymbol),
                                style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.primaryLight),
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

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../providers/app_provider.dart';

class SaleInvoiceScreen extends StatefulWidget {
  final Map<String, dynamic>? preloadedOrder;
  final Map<String, dynamic>? editingInvoice;

  const SaleInvoiceScreen({super.key, this.preloadedOrder, this.editingInvoice});

  @override
  State<SaleInvoiceScreen> createState() => _SaleInvoiceScreenState();
}

class _SaleInvoiceScreenState extends State<SaleInvoiceScreen> {
  bool _loading = true;
  bool _saving = false;

  List<Map<String, dynamic>> _products = [];
  List<Map<String, dynamic>> _customers = [];
  Map<String, dynamic>? _selectedCustomer;
  final List<Map<String, dynamic>> _items = [];

  final _salesmanCtrl = TextEditingController(text: 'Admin');
  final _paidCtrl = TextEditingController();
  String _paymentMethod = 'Cash';

  @override
  void initState() {
    super.initState();
    _initData();
  }

  @override
  void dispose() {
    _salesmanCtrl.dispose();
    _paidCtrl.dispose();
    super.dispose();
  }

  Future<void> _initData() async {
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final res = await Future.wait([
        app.api.get('/products'),
        app.api.get('/customers'),
      ]);
      _products = res[0] is List ? List<Map<String, dynamic>>.from(res[0]) : [];
      _customers = res[1] is List ? List<Map<String, dynamic>>.from(res[1]) : [];

      if (widget.editingInvoice != null) {
        final inv = widget.editingInvoice!;
        _salesmanCtrl.text = (inv['salesman'] ?? 'Admin').toString();
        final custId = inv['customerId']?.toString();
        _selectedCustomer = _customers.firstWhere(
          (c) => c['id'].toString() == custId,
          orElse: () => _customers.isNotEmpty ? _customers.first : <String, dynamic>{},
        );
        final rawItems = inv['items'] as List? ?? [];
        for (final it in rawItems) {
          _items.add({
            'productId': it['productId'],
            'code': it['product']?['productCode'] ?? it['productCode'] ?? '',
            'name': it['product']?['name'] ?? it['productName'] ?? 'Item',
            'batchNo': it['batchNo'] ?? 'B-101',
            'stp': Fmt.numVal(it['stp']),
            'costPrice': Fmt.numVal(it['costPrice']),
            'quantity': Fmt.intVal(it['quantity'], 1),
            'bonus': Fmt.intVal(it['bonus']),
            'discount': Fmt.numVal(it['discount']),
            'salesTax': Fmt.numVal(it['salesTax']),
            'netAmount': Fmt.numVal(it['netAmount']),
          });
        }
      } else if (widget.preloadedOrder != null) {
        final ord = widget.preloadedOrder!;
        _salesmanCtrl.text = (ord['bookerName'] ?? 'Booker').toString();
        _selectedCustomer = _customers.firstWhere(
          (c) => (c['name'] ?? '').toString().toLowerCase() == (ord['customerName'] ?? '').toString().toLowerCase(),
          orElse: () => _customers.firstWhere(
            (c) => Fmt.intVal(c['accountNo']) == 2,
            orElse: () => _customers.isNotEmpty ? _customers.first : <String, dynamic>{},
          ),
        );
        final rawItems = ord['items'] as List? ?? [];
        for (final it in rawItems) {
          final qty = Fmt.intVal(it['quantity'], 1);
          final stp = Fmt.numVal(it['stp']);
          _items.add({
            'productId': it['productId'],
            'code': it['productCode'] ?? '',
            'name': it['productName'] ?? 'Item',
            'batchNo': 'B-101',
            'stp': stp,
            'costPrice': stp * 0.85,
            'quantity': qty,
            'bonus': 0,
            'discount': 0.0,
            'salesTax': 0.0,
            'netAmount': Fmt.numVal(it['netAmount'], qty * stp),
          });
        }
      } else if (_customers.isNotEmpty) {
        _selectedCustomer = _customers.firstWhere(
          (c) => Fmt.intVal(c['accountNo']) == 2,
          orElse: () => _customers.first,
        );
      }
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load invoice data: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  double get _totalAmount => _items.fold(0.0, (sum, i) => sum + Fmt.numVal(i['netAmount']));

  bool get _isWholesaler =>
      (_selectedCustomer?['customerType'] ?? 'Retailer').toString().toLowerCase().contains('wholesale');

  void _openAddItemDialog() {
    final searchCtrl = TextEditingController();
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) {
          final q = searchCtrl.text.trim().toLowerCase();
          final matches = q.isEmpty
              ? _products
              : _products.where((p) {
                  return (p['name'] ?? '').toString().toLowerCase().contains(q) ||
                      (p['productCode'] ?? '').toString().toLowerCase().contains(q);
                }).toList();
          return SizedBox(
            height: MediaQuery.of(ctx).size.height * 0.75,
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.all(12),
                  child: AppSearchField(
                    controller: searchCtrl,
                    hint: 'Select product to add...',
                    onChanged: (_) => setSheet(() {}),
                  ),
                ),
                Expanded(
                  child: ListView.builder(
                    itemCount: matches.length,
                    itemBuilder: (_, i) {
                      final p = matches[i];
                      final price = _isWholesaler
                          ? Fmt.numVal(p['tradePrice'] ?? p['retailPrice'])
                          : Fmt.numVal(p['retailPrice'] ?? p['tradePrice']);
                      return ListTile(
                        title: Text(p['name'] ?? ''),
                        subtitle: Text('Stock: ${Fmt.intVal(p['stockQuantity'])} • Price: ${Fmt.money(price)}'),
                        onTap: () {
                          setState(() {
                            _items.add({
                              'productId': p['id'],
                              'code': p['productCode'] ?? '',
                              'name': p['name'] ?? '',
                              'batchNo': p['batchNo'] ?? 'B-101',
                              'stp': price,
                              'costPrice': Fmt.numVal(p['costPrice'] ?? price * 0.85),
                              'quantity': 1,
                              'bonus': 0,
                              'discount': 0.0,
                              'salesTax': 0.0,
                              'netAmount': price,
                            });
                          });
                          Navigator.pop(ctx);
                        },
                      );
                    },
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  void _editLineItem(int index) {
    final item = _items[index];
    final qtyCtrl = TextEditingController(text: '${item['quantity']}');
    final bonCtrl = TextEditingController(text: '${item['bonus']}');
    final rateCtrl = TextEditingController(text: '${item['stp']}');
    final discCtrl = TextEditingController(text: '${item['discount']}');
    final taxCtrl = TextEditingController(text: '${item['salesTax']}');

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(item['name'].toString()),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  Expanded(child: TextField(controller: qtyCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Qty'))),
                  const SizedBox(width: 8),
                  Expanded(child: TextField(controller: bonCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Bonus'))),
                ],
              ),
              const SizedBox(height: 10),
              TextField(controller: rateCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Unit Rate')),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: TextField(controller: discCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Disc %'))),
                  const SizedBox(width: 8),
                  Expanded(child: TextField(controller: taxCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Tax %'))),
                ],
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () {
              setState(() => _items.removeAt(index));
              Navigator.pop(ctx);
            },
            child: const Text('Remove', style: TextStyle(color: AppColors.rose)),
          ),
          ElevatedButton(
            onPressed: () {
              final q = Fmt.intVal(qtyCtrl.text, 1);
              final b = Fmt.intVal(bonCtrl.text);
              final r = Fmt.numVal(rateCtrl.text);
              final d = Fmt.numVal(discCtrl.text);
              final t = Fmt.numVal(taxCtrl.text);
              final afterDisc = (r * q) * (1 - d / 100);
              final net = afterDisc + (afterDisc * t / 100);
              setState(() {
                item['quantity'] = q;
                item['bonus'] = b;
                item['stp'] = r;
                item['discount'] = d;
                item['salesTax'] = t;
                item['netAmount'] = net;
              });
              Navigator.pop(ctx);
            },
            child: const Text('Update'),
          ),
        ],
      ),
    );
  }

  Future<void> _saveInvoice() async {
    if (_items.isEmpty) {
      showAppSnack(context, 'Add at least one line item.', isError: true);
      return;
    }
    setState(() => _saving = true);
    try {
      final app = context.read<AppProvider>();
      final total = _totalAmount;
      final paid = _paidCtrl.text.trim().isEmpty ? total : Fmt.numVal(_paidCtrl.text);

      if (widget.editingInvoice != null) {
        await app.api.put('/invoices/${widget.editingInvoice!['id']}', body: {
          'totalAmount': total,
          'salesman': _salesmanCtrl.text.trim(),
          'paymentMethod': _paymentMethod,
          'paidAmount': paid,
          'items': _items,
        });
        if (mounted) {
          showAppSnack(context, 'Invoice updated!');
          Navigator.pop(context, true);
        }
      } else {
        final res = await app.api.post('/invoices', body: {
          'customerId': _selectedCustomer?['id'],
          'customerCode': _selectedCustomer?['accountNo'] ?? 1,
          'customerName': _selectedCustomer?['name'] ?? 'Counter Sale',
          'customerAddress': _selectedCustomer?['address'] ?? 'Local Wholesale Market',
          'salesman': _salesmanCtrl.text.trim(),
          'totalAmount': total,
          'paymentMethod': _paymentMethod,
          'paidAmount': paid,
          'items': _items,
        });
        if (widget.preloadedOrder != null) {
          await app.api.patch('/orders/${widget.preloadedOrder!['id']}/status', body: {'status': 'BILLED'}).catchError((_) {});
        }
        if (mounted) {
          showAppSnack(context, 'Invoice #${res['invoiceNo'] ?? ''} created!');
          Navigator.pop(context, true);
        }
      }
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to save invoice: $e', isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.editingInvoice != null
            ? 'Edit Invoice #${widget.editingInvoice!['invoiceNo']}'
            : 'Wholesale / Sale Invoice'),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openAddItemDialog,
        icon: const Icon(Icons.add),
        label: const Text('Add Item'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : Column(
              children: [
                Padding(
                  padding: const EdgeInsets.all(12),
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        children: [
                          DropdownButtonFormField<String>(
                            isExpanded: true,
                            initialValue: _selectedCustomer?['id']?.toString(),
                            decoration: const InputDecoration(labelText: 'Customer', isDense: true),
                            items: _customers.map((c) {
                              return DropdownMenuItem(
                                value: c['id'].toString(),
                                child: Text('#${c['accountNo']} ${c['name']} (${c['customerType'] ?? 'Retailer'})'),
                              );
                            }).toList(),
                            onChanged: widget.editingInvoice != null
                                ? null
                                : (id) => setState(() {
                                      _selectedCustomer = _customers.firstWhere((c) => c['id'].toString() == id);
                                    }),
                          ),
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              Expanded(
                                child: TextField(
                                  controller: _salesmanCtrl,
                                  decoration: const InputDecoration(labelText: 'Salesman', isDense: true),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: DropdownButtonFormField<String>(
                                  initialValue: _paymentMethod,
                                  decoration: const InputDecoration(labelText: 'Payment', isDense: true),
                                  items: const [
                                    DropdownMenuItem(value: 'Cash', child: Text('Cash')),
                                    DropdownMenuItem(value: 'BankTransfer', child: Text('Bank')),
                                  ],
                                  onChanged: (v) => setState(() => _paymentMethod = v ?? 'Cash'),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          TextField(
                            controller: _paidCtrl,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(
                              labelText: 'Paid Amount (blank = full, 0 = credit/unpaid)',
                              isDense: true,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                Expanded(
                  child: _items.isEmpty
                      ? const EmptyState(
                          icon: Icons.receipt_long_outlined,
                          title: 'No items in invoice',
                          subtitle: 'Tap "Add Item" below to add products.',
                        )
                      : ListView.builder(
                          padding: const EdgeInsets.fromLTRB(12, 0, 12, 80),
                          itemCount: _items.length,
                          itemBuilder: (_, i) {
                            final it = _items[i];
                            return Card(
                              margin: const EdgeInsets.only(bottom: 8),
                              child: ListTile(
                                title: Text(it['name'].toString(), style: const TextStyle(fontWeight: FontWeight.w700)),
                                subtitle: Text(
                                  'Qty: ${it['quantity']} + Bon: ${it['bonus']} • Rate: ${Fmt.money(it['stp'], symbol: app.currencySymbol)} • Disc: ${it['discount']}%',
                                  style: const TextStyle(fontSize: 12),
                                ),
                                trailing: Text(
                                  Fmt.money(it['netAmount'], symbol: app.currencySymbol),
                                  style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.emerald),
                                ),
                                onTap: () => _editLineItem(i),
                              ),
                            );
                          },
                        ),
                ),
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Theme.of(context).colorScheme.surface,
                    border: Border(top: BorderSide(color: Theme.of(context).dividerColor)),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Invoice Total', style: TextStyle(fontSize: 12)),
                          Text(
                            Fmt.money(_totalAmount, symbol: app.currencySymbol),
                            style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w900, color: AppColors.emerald),
                          ),
                        ],
                      ),
                      ElevatedButton.icon(
                        icon: const Icon(Icons.save),
                        label: Text(_saving ? 'Saving...' : 'Save Invoice'),
                        onPressed: _saving ? null : _saveInvoice,
                      ),
                    ],
                  ),
                ),
              ],
            ),
    );
  }
}

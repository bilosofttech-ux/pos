import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../providers/app_provider.dart';

class PurchasesScreen extends StatefulWidget {
  final int initialTab;
  const PurchasesScreen({super.key, this.initialTab = 0});

  @override
  State<PurchasesScreen> createState() => _PurchasesScreenState();
}

class _PurchasesScreenState extends State<PurchasesScreen> with SingleTickerProviderStateMixin {
  late TabController _tabCtrl;
  bool _loading = true;
  bool _saving = false;

  List<Map<String, dynamic>> _purchases = [];
  List<Map<String, dynamic>> _vendors = [];
  List<Map<String, dynamic>> _products = [];
  final _searchCtrl = TextEditingController();

  // Add Purchase Bill state
  Map<String, dynamic>? _selectedVendor;
  final List<Map<String, dynamic>> _billItems = [];
  bool _isPaid = true;
  String _paymentMethod = 'Cash';
  final _paidAmtCtrl = TextEditingController();
  final _purchaseNoCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(length: 2, vsync: this, initialIndex: widget.initialTab);
    _loadData();
  }

  @override
  void dispose() {
    _tabCtrl.dispose();
    _searchCtrl.dispose();
    _paidAmtCtrl.dispose();
    _purchaseNoCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final res = await Future.wait([
        app.api.get('/purchases'),
        app.api.get('/vendors'),
        app.api.get('/products'),
      ]);
      setState(() {
        _purchases = res[0] is List ? List<Map<String, dynamic>>.from(res[0]) : [];
        _vendors = res[1] is List ? List<Map<String, dynamic>>.from(res[1]) : [];
        _products = res[2] is List ? List<Map<String, dynamic>>.from(res[2]) : [];
        if (_vendors.isNotEmpty && _selectedVendor == null) {
          _selectedVendor = _vendors.firstWhere(
            (v) => Fmt.intVal(v['vendorNo']) == 1,
            orElse: () => _vendors.first,
          );
        }
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load purchases: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  double get _billTotal => _billItems.fold(0.0, (sum, i) => sum + Fmt.numVal(i['net']));

  void _openAddProductToBill() {
    final qCtrl = TextEditingController();
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) {
          final q = qCtrl.text.trim().toLowerCase();
          final list = q.isEmpty
              ? _products
              : _products.where((p) {
                  return (p['name'] ?? '').toString().toLowerCase().contains(q) ||
                      (p['productCode'] ?? '').toString().toLowerCase().contains(q);
                }).toList();
          return SizedBox(
            height: MediaQuery.of(ctx).size.height * 0.78,
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.all(12),
                  child: Row(
                    children: [
                      Expanded(
                        child: AppSearchField(
                          controller: qCtrl,
                          hint: 'Search product name or code...',
                          onChanged: (_) => setSheet(() {}),
                        ),
                      ),
                      const SizedBox(width: 8),
                      ElevatedButton.icon(
                        onPressed: () {
                          Navigator.pop(ctx);
                          _quickCreateProductDialog();
                        },
                        icon: const Icon(Icons.add, size: 18),
                        label: const Text('New'),
                      ),
                    ],
                  ),
                ),
                Expanded(
                  child: ListView.builder(
                    itemCount: list.length,
                    itemBuilder: (_, i) {
                      final p = list[i];
                      final stp = Fmt.numVal(p['tradePrice'] ?? p['purchasePrice'] ?? p['costPrice']);
                      return ListTile(
                        title: Text(p['name'] ?? '', style: const TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: Text(
                          'Code: ${p['productCode'] ?? '-'} • Stock: ${Fmt.intVal(p['stockQuantity'])} • Retail: ${Fmt.money(p['retailPrice'])} • STP: ${Fmt.money(stp)}',
                        ),
                        onTap: () {
                          Navigator.pop(ctx);
                          _editBillLineDialog(product: p);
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

  Future<void> _quickCreateProductDialog() async {
    final nameCtrl = TextEditingController();
    final retailCtrl = TextEditingController();
    final discCtrl = TextEditingController(text: '15');
    final tpCtrl = TextEditingController();
    final batchCtrl = TextEditingController(text: 'B-101');

    void recalcTp() {
      final ret = Fmt.numVal(retailCtrl.text);
      final disc = Fmt.numVal(discCtrl.text);
      if (ret > 0) {
        tpCtrl.text = (ret * (1 - disc / 100)).toStringAsFixed(2);
      }
    }

    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add New Product to Catalog'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Product Name *')),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: retailCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Retail Price'),
                      onChanged: (_) => recalcTp(),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: TextField(
                      controller: discCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Disc %'),
                      onChanged: (_) => recalcTp(),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: TextField(controller: tpCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'S.T.P Price'))),
                  const SizedBox(width: 8),
                  Expanded(child: TextField(controller: batchCtrl, decoration: const InputDecoration(labelText: 'Batch No'))),
                ],
              ),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () async {
              if (nameCtrl.text.trim().isEmpty) return;
              try {
                final created = await context.read<AppProvider>().api.post('/products', body: {
                  'name': nameCtrl.text.trim(),
                  'retailPrice': Fmt.numVal(retailCtrl.text),
                  'mrp': Fmt.numVal(retailCtrl.text),
                  'tradePrice': Fmt.numVal(tpCtrl.text),
                  'costPrice': Fmt.numVal(tpCtrl.text),
                  'batchNo': batchCtrl.text.trim().isEmpty ? 'B-101' : batchCtrl.text.trim(),
                  'stockQuantity': 0,
                });
                await _loadData();
                if (ctx.mounted) {
                  Navigator.pop(ctx);
                  if (created is Map<String, dynamic>) {
                    _editBillLineDialog(product: created);
                  }
                }
              } catch (e) {
                if (ctx.mounted) showAppSnack(ctx, 'Failed: $e', isError: true);
              }
            },
            child: const Text('Create & Add'),
          ),
        ],
      ),
    );
  }

  void _editBillLineDialog({required Map<String, dynamic> product, int? editIndex}) {
    final existing = editIndex != null ? _billItems[editIndex] : null;
    final retailInit = Fmt.numVal(existing?['retail'] ?? product['retailPrice'] ?? product['mrp']);
    final stpInit = Fmt.numVal(existing?['stp'] ?? product['tradePrice'] ?? product['purchasePrice'] ?? product['costPrice']);
    final discInit = existing != null
        ? Fmt.numVal(existing['disc'])
        : (retailInit > 0 && stpInit > 0 && stpInit <= retailInit)
            ? double.parse((((retailInit - stpInit) / retailInit) * 100).toStringAsFixed(2))
            : 15.0;
    final effectiveStpInit = stpInit > 0
        ? stpInit
        : (retailInit > 0 ? double.parse((retailInit * (1 - discInit / 100)).toStringAsFixed(2)) : 0.0);

    final batchCtrl = TextEditingController(text: '${existing?['batch'] ?? product['batchNo'] ?? 'B-101'}');
    final expiryCtrl = TextEditingController(text: '${existing?['expiry'] ?? '12/28'}');
    final retailCtrl = TextEditingController(text: retailInit > 0 ? retailInit.toStringAsFixed(2) : '');
    final discCtrl = TextEditingController(text: discInit.toStringAsFixed(discInit % 1 == 0 ? 0 : 2));
    final stpCtrl = TextEditingController(text: effectiveStpInit > 0 ? effectiveStpInit.toStringAsFixed(2) : '');
    final qtyCtrl = TextEditingController(text: '${existing?['qty1'] ?? 1}');
    final bonCtrl = TextEditingController(text: '${existing?['bon'] ?? 0}');
    final staxCtrl = TextEditingController(text: '${existing?['stax'] ?? 0}');
    final exDiscCtrl = TextEditingController(text: '${existing?['exDisc'] ?? 0}');
    final sellPriceCtrl = TextEditingController(
      text: '${existing?['sellPrice'] ?? (effectiveStpInit > 0 ? effectiveStpInit.toStringAsFixed(2) : '')}',
    );

    void calcFromRetailDisc(StateSetter setS) {
      final ret = Fmt.numVal(retailCtrl.text);
      final disc = Fmt.numVal(discCtrl.text);
      if (ret > 0) {
        final newStp = ret * (1 - disc / 100);
        stpCtrl.text = newStp.toStringAsFixed(2);
        sellPriceCtrl.text = newStp.toStringAsFixed(2);
      }
      setS(() {});
    }

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) {
          final qty = Fmt.intVal(qtyCtrl.text, 1);
          final bon = Fmt.intVal(bonCtrl.text);
          final stp = Fmt.numVal(stpCtrl.text);
          final stax = Fmt.numVal(staxCtrl.text);
          final exDisc = Fmt.numVal(exDiscCtrl.text);
          final afterExDisc = (stp * qty) * (1 - exDisc / 100);
          final netAmt = afterExDisc * (1 + stax / 100);
          final totalUnits = qty + bon;
          final effUnitCost = totalUnits > 0 ? netAmt / totalUnits : stp;

          return Padding(
            padding: EdgeInsets.only(left: 16, right: 16, top: 16, bottom: MediaQuery.of(ctx).viewInsets.bottom + 16),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(
                          '${existing?['name'] ?? product['name'] ?? 'Item'} (Code: ${existing?['code'] ?? product['productCode'] ?? '-'})',
                          style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                        ),
                      ),
                      if (editIndex != null)
                        TextButton(
                          onPressed: () {
                            setState(() => _billItems.removeAt(editIndex));
                            Navigator.pop(ctx);
                          },
                          child: const Text('Remove', style: TextStyle(color: AppColors.rose)),
                        ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(child: TextField(controller: batchCtrl, decoration: const InputDecoration(labelText: 'Batch'))),
                      const SizedBox(width: 8),
                      Expanded(child: TextField(controller: expiryCtrl, decoration: const InputDecoration(labelText: 'Expiry (MM/YY)'))),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: retailCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Retail'),
                          onChanged: (_) => calcFromRetailDisc(setS),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: discCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Disc %'),
                          onChanged: (_) => calcFromRetailDisc(setS),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: stpCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'S.T.P Price'),
                          onChanged: (_) => setS(() {}),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: qtyCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Quantity'),
                          onChanged: (_) => setS(() {}),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: bonCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Bonus'),
                          onChanged: (_) => setS(() {}),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: staxCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'S.Tax %'),
                          onChanged: (_) => setS(() {}),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: exDiscCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Ex.Disc %'),
                          onChanged: (_) => setS(() {}),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: sellPriceCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Sell Price'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: AppColors.primary.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: AppColors.primary.withValues(alpha: 0.3)),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text('Units: $totalUnits • Eff. Cost: ${Fmt.money(effUnitCost)}',
                            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                        Text('Net: ${Fmt.money(netAmt)}',
                            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: AppColors.emerald)),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton(
                    onPressed: () {
                      final row = {
                        'productId': existing?['productId'] ?? product['id'],
                        'code': existing?['code'] ?? product['productCode'] ?? '',
                        'name': existing?['name'] ?? product['name'] ?? '',
                        'batch': batchCtrl.text.trim().isEmpty ? 'B-101' : batchCtrl.text.trim(),
                        'batchNo': batchCtrl.text.trim().isEmpty ? 'B-101' : batchCtrl.text.trim(),
                        'expiry': expiryCtrl.text.trim(),
                        'retail': Fmt.numVal(retailCtrl.text),
                        'disc': Fmt.numVal(discCtrl.text),
                        'stp': stp,
                        'purchasePrice': stp,
                        'qty1': qty,
                        'quantity': qty,
                        'bon': bon,
                        'bonus': bon,
                        'stax': stax,
                        'exDisc': exDisc,
                        'sellPrice': Fmt.numVal(sellPriceCtrl.text, stp),
                        'net': double.parse(netAmt.toStringAsFixed(2)),
                      };
                      setState(() {
                        if (editIndex != null) {
                          _billItems[editIndex] = row;
                        } else {
                          _billItems.add(row);
                        }
                      });
                      Navigator.pop(ctx);
                    },
                    child: const Text('Save Item to Bill'),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Future<void> _savePurchaseBill() async {
    if (_billItems.isEmpty) {
      showAppSnack(context, 'Add at least 1 product to the purchase bill.', isError: true);
      return;
    }
    setState(() => _saving = true);
    try {
      final app = context.read<AppProvider>();
      final total = _billTotal;
      final paid = _isPaid
          ? (_paidAmtCtrl.text.trim().isEmpty ? total : Fmt.numVal(_paidAmtCtrl.text))
          : 0.0;

      final res = await app.api.post('/purchases', body: {
        if (_purchaseNoCtrl.text.trim().isNotEmpty) 'purchaseNo': _purchaseNoCtrl.text.trim(),
        'vendorId': _selectedVendor?['id'],
        'vendorCode': _selectedVendor?['vendorNo'] ?? 1,
        'vendorName': _selectedVendor?['name'] ?? 'General Vendor',
        'vendorArea': _selectedVendor?['area'] ?? 'Main Wholesale Market',
        'totalAmount': double.parse(total.toStringAsFixed(2)),
        'paidAmount': double.parse(paid.toStringAsFixed(2)),
        'paymentMethod': _isPaid ? _paymentMethod : 'Credit',
        'items': _billItems,
      });

      if (mounted) {
        showAppSnack(context, 'Purchase Bill #${res['purchaseNo'] ?? ''} saved & stock updated!');
      }
      setState(() {
        _billItems.clear();
        _purchaseNoCtrl.clear();
        _paidAmtCtrl.clear();
        _tabCtrl.animateTo(0);
      });
      _loadData();
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to save purchase: $e', isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _deletePurchase(Map<String, dynamic> pur) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Delete Purchase #${pur['purchaseNo']}?'),
        content: const Text('This will reverse stock and accounting entries for this bill.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.rose),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;

    try {
      final app = context.read<AppProvider>();
      await app.api.delete('/purchases/${pur['id']}');
      if (mounted) showAppSnack(context, 'Purchase deleted.');
      _loadData();
    } catch (e) {
      if (mounted) showAppSnack(context, 'Delete failed: $e', isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final sym = app.currencySymbol;
    final q = _searchCtrl.text.trim().toLowerCase();
    final filtered = q.isEmpty
        ? _purchases
        : _purchases.where((p) {
            return (p['purchaseNo'] ?? '').toString().toLowerCase().contains(q) ||
                (p['vendorName'] ?? '').toString().toLowerCase().contains(q);
          }).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Purchases & Stock In'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _loadData)],
        bottom: TabBar(
          controller: _tabCtrl,
          tabs: const [
            Tab(text: 'Purchase Bills'),
            Tab(text: 'New Purchase Bill'),
          ],
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabCtrl,
              children: [
                Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.all(12),
                      child: AppSearchField(
                        controller: _searchCtrl,
                        hint: 'Search bill # or vendor...',
                        onChanged: (_) => setState(() {}),
                      ),
                    ),
                    Expanded(
                      child: filtered.isEmpty
                          ? const EmptyState(icon: Icons.shopping_cart_outlined, title: 'No purchase bills found')
                          : ListView.builder(
                              padding: const EdgeInsets.symmetric(horizontal: 12),
                              itemCount: filtered.length,
                              itemBuilder: (_, i) {
                                final p = filtered[i];
                                final items = p['items'] as List? ?? [];
                                return Card(
                                  margin: const EdgeInsets.only(bottom: 8),
                                  child: ExpansionTile(
                                    title: Text('Bill #${p['purchaseNo']} • ${p['vendorName'] ?? 'General Vendor'}',
                                        style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                                    subtitle: Text(
                                      '${Fmt.date(p['purchaseDate'] ?? p['createdAt'])} • ${items.length} item(s)',
                                      style: const TextStyle(fontSize: 12),
                                    ),
                                    trailing: Text(
                                      Fmt.money(p['totalAmount'], symbol: sym),
                                      style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.rose),
                                    ),
                                    children: [
                                      ...items.map((it) => ListTile(
                                            dense: true,
                                            title: Text(it['product']?['name'] ?? 'Item'),
                                            subtitle: Text('Qty: ${it['quantity']} + Bon: ${it['bonus'] ?? 0} • Batch: ${it['batchNo'] ?? '-'}'),
                                            trailing: Text(Fmt.money(it['netAmount'], symbol: sym)),
                                          )),
                                      Padding(
                                        padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                                        child: Align(
                                          alignment: Alignment.centerRight,
                                          child: TextButton.icon(
                                            icon: const Icon(Icons.delete_outline, color: AppColors.rose, size: 18),
                                            label: const Text('Delete Bill', style: TextStyle(color: AppColors.rose)),
                                            onPressed: () => _deletePurchase(p),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                );
                              },
                            ),
                    ),
                  ],
                ),
                Column(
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
                                initialValue: _selectedVendor?['id']?.toString(),
                                decoration: const InputDecoration(labelText: 'Supplier / Vendor', isDense: true),
                                items: _vendors.map((v) {
                                  return DropdownMenuItem(
                                    value: v['id'].toString(),
                                    child: Text('#${v['vendorNo']} ${v['name']}'),
                                  );
                                }).toList(),
                                onChanged: (id) => setState(() {
                                  _selectedVendor = _vendors.firstWhere((v) => v['id'].toString() == id);
                                }),
                              ),
                              const SizedBox(height: 10),
                              Row(
                                children: [
                                  Expanded(
                                    child: TextField(
                                      controller: _purchaseNoCtrl,
                                      decoration: const InputDecoration(labelText: 'Bill # (optional)', isDense: true),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: SwitchListTile(
                                      contentPadding: EdgeInsets.zero,
                                      title: Text(_isPaid ? 'Paid' : 'Unpaid', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                                      value: _isPaid,
                                      onChanged: (v) => setState(() => _isPaid = v),
                                    ),
                                  ),
                                ],
                              ),
                              if (_isPaid) ...[
                                const SizedBox(height: 8),
                                Row(
                                  children: [
                                    Expanded(
                                      child: DropdownButtonFormField<String>(
                                        initialValue: _paymentMethod,
                                        decoration: const InputDecoration(labelText: 'Method', isDense: true),
                                        items: const [
                                          DropdownMenuItem(value: 'Cash', child: Text('Cash')),
                                          DropdownMenuItem(value: 'BankTransfer', child: Text('Bank')),
                                        ],
                                        onChanged: (v) => setState(() => _paymentMethod = v ?? 'Cash'),
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: TextField(
                                        controller: _paidAmtCtrl,
                                        keyboardType: TextInputType.number,
                                        decoration: const InputDecoration(labelText: 'Paid (blank = full)', isDense: true),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Bill Items (${_billItems.length})', style: const TextStyle(fontWeight: FontWeight.w800)),
                          ElevatedButton.icon(
                            onPressed: _openAddProductToBill,
                            icon: const Icon(Icons.add, size: 18),
                            label: const Text('Add Product'),
                          ),
                        ],
                      ),
                    ),
                    Expanded(
                      child: _billItems.isEmpty
                          ? const EmptyState(icon: Icons.add_box_outlined, title: 'No items added yet')
                          : ListView.builder(
                              padding: const EdgeInsets.all(12),
                              itemCount: _billItems.length,
                              itemBuilder: (_, i) {
                                final it = _billItems[i];
                                return Card(
                                  margin: const EdgeInsets.only(bottom: 8),
                                  child: ListTile(
                                    title: Text(it['name'].toString(), style: const TextStyle(fontWeight: FontWeight.w700)),
                                    subtitle: Text(
                                      'Batch: ${it['batch']} • Exp: ${it['expiry']} • Retail: ${Fmt.money(it['retail'], symbol: sym)} • STP: ${Fmt.money(it['stp'], symbol: sym)}\nQty: ${it['qty1']} + Bon: ${it['bon']} • ExDisc: ${it['exDisc']}% • Tax: ${it['stax']}%',
                                      style: const TextStyle(fontSize: 11.5),
                                    ),
                                    trailing: Text(Fmt.money(it['net'], symbol: sym), style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.emerald)),
                                    onTap: () => _editBillLineDialog(product: it, editIndex: i),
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
                              const Text('Purchase Total', style: TextStyle(fontSize: 12)),
                              Text(Fmt.money(_billTotal, symbol: sym),
                                  style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w900, color: AppColors.amber)),
                            ],
                          ),
                          ElevatedButton.icon(
                            icon: const Icon(Icons.save),
                            label: Text(_saving ? 'Saving...' : 'Save Purchase'),
                            onPressed: _saving ? null : _savePurchaseBill,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            ),
    );
  }
}

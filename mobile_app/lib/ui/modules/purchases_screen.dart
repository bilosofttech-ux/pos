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
  Map<String, double> _vendorBalances = {};

  final _searchCtrl = TextEditingController();
  String _dateFilter = 'all'; // 'all' | 'today' | 'yesterday' | 'month' | 'custom'
  DateTime? _customDate;

  // Add Purchase Bill state
  Map<String, dynamic>? _selectedVendor;
  final List<Map<String, dynamic>> _billItems = [];
  String _paymentMethod = 'Cash';
  final _paidAmtCtrl = TextEditingController(text: '0.00');
  final _purchaseNoCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(length: 2, vsync: this, initialIndex: widget.initialTab);
    _tabCtrl.addListener(() => setState(() {}));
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
        app.api.get('/accounts/supplier-aging').catchError((_) => []),
      ]);
      final aging = res[3] is List ? List<Map<String, dynamic>>.from(res[3]) : <Map<String, dynamic>>[];
      final balMap = <String, double>{};
      for (final a in aging) {
        final id = a['id']?.toString();
        if (id != null) {
          balMap[id] = Fmt.numVal(a['netPayable'] ?? a['balance'] ?? a['netBalance']);
        }
      }

      setState(() {
        _purchases = res[0] is List ? List<Map<String, dynamic>>.from(res[0]) : [];
        _vendors = res[1] is List ? List<Map<String, dynamic>>.from(res[1]) : [];
        _products = res[2] is List ? List<Map<String, dynamic>>.from(res[2]) : [];
        _vendorBalances = balMap;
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

  double get _prevVendorBalance {
    final id = _selectedVendor?['id']?.toString();
    return id != null ? (_vendorBalances[id] ?? 0.0) : 0.0;
  }

  bool get _isGeneralVendor1 => Fmt.intVal(_selectedVendor?['vendorNo']) == 1;

  void _recalcBillLine(Map<String, dynamic> it) {
    final qty = Fmt.intVal(it['qty1'], 1);
    final stp = Fmt.numVal(it['stp']);
    final exDisc = Fmt.numVal(it['exDisc']);
    final stax = Fmt.numVal(it['stax']);
    final afterEx = (stp * qty) * (1 - exDisc / 100);
    it['net'] = double.parse((afterEx * (1 + stax / 100)).toStringAsFixed(2));
  }

  DateTime _parsePurDate(Map<String, dynamic> p) {
    final raw = p['purchaseDate'] ?? p['createdAt'];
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

  void _openAddProductToBill() {
    final qCtrl = TextEditingController();
    final sym = context.read<AppProvider>().currencySymbol;
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) {
          final q = qCtrl.text.trim().toLowerCase();
          final list = q.isEmpty
              ? _products
              : _products.where((p) {
                  return (p['name'] ?? '').toString().toLowerCase().contains(q) ||
                      (p['productCode'] ?? '').toString().toLowerCase().contains(q) ||
                      (p['genericName'] ?? '').toString().toLowerCase().contains(q);
                }).toList();
          return SizedBox(
            height: MediaQuery.of(ctx).size.height * 0.84,
            child: Column(
              children: [
                const SizedBox(height: 10),
                Container(
                  width: 42,
                  height: 4,
                  decoration: BoxDecoration(
                    color: Colors.grey.withValues(alpha: 0.4),
                    borderRadius: BorderRadius.circular(4),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 6),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Select Product to Purchase', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                          Text(
                            '${list.length} item(s) in catalog',
                            style: TextStyle(fontSize: 11.5, color: Theme.of(ctx).colorScheme.onSurface.withValues(alpha: 0.6)),
                          ),
                        ],
                      ),
                      ElevatedButton.icon(
                        onPressed: () {
                          Navigator.pop(ctx);
                          _quickCreateProductDialog();
                        },
                        icon: const Icon(Icons.add, size: 18),
                        label: const Text('New Product'),
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(14, 4, 14, 10),
                  child: AppSearchField(
                    controller: qCtrl,
                    hint: 'Search product name, code, formula...',
                    onChanged: (_) => setSheet(() {}),
                  ),
                ),
                Expanded(
                  child: list.isEmpty
                      ? const EmptyState(icon: Icons.search_off, title: 'No matching products')
                      : ListView.builder(
                          padding: const EdgeInsets.fromLTRB(14, 0, 14, 16),
                          itemCount: list.length,
                          itemBuilder: (_, i) {
                            final p = list[i];
                            final stp = Fmt.numVal(p['tradePrice'] ?? p['purchasePrice'] ?? p['costPrice']);
                            final stock = Fmt.intVal(p['stockQuantity']);
                            final minStock = Fmt.intVal(p['minStock'], 10);
                            final qtyColor = stock <= 0
                                ? AppColors.rose
                                : stock <= minStock
                                    ? AppColors.amber
                                    : AppColors.emerald;
                            return Card(
                              margin: const EdgeInsets.only(bottom: 10),
                              child: InkWell(
                                borderRadius: BorderRadius.circular(16),
                                onTap: () {
                                  Navigator.pop(ctx);
                                  _editBillLineDialog(product: p);
                                },
                                child: Padding(
                                  padding: const EdgeInsets.all(12),
                                  child: Row(
                                    children: [
                                      Container(
                                        width: 64,
                                        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
                                        decoration: BoxDecoration(
                                          color: qtyColor.withValues(alpha: 0.14),
                                          borderRadius: BorderRadius.circular(12),
                                          border: Border.all(color: qtyColor.withValues(alpha: 0.45), width: 1.2),
                                        ),
                                        child: Column(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            Text('QTY', style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w800, color: qtyColor)),
                                            const SizedBox(height: 2),
                                            Text('$stock', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: qtyColor)),
                                          ],
                                        ),
                                      ),
                                      const SizedBox(width: 12),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(p['name'] ?? '', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14.5)),
                                            const SizedBox(height: 4),
                                            Wrap(
                                              spacing: 6,
                                              children: [
                                                StatusBadge(text: '#${p['productCode'] ?? '-'}', color: AppColors.indigo),
                                                StatusBadge(text: 'Batch: ${p['batchNo'] ?? 'B-101'}', color: AppColors.cyan),
                                              ],
                                            ),
                                          ],
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      Column(
                                        crossAxisAlignment: CrossAxisAlignment.end,
                                        children: [
                                          Text('STP: ${Fmt.money(stp, symbol: sym)}',
                                              style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 13.5, color: AppColors.primaryLight)),
                                          const SizedBox(height: 2),
                                          Text('Ret: ${Fmt.money(p['retailPrice'], symbol: sym)}',
                                              style: TextStyle(fontSize: 11, color: Theme.of(ctx).colorScheme.onSurface.withValues(alpha: 0.65))),
                                        ],
                                      ),
                                    ],
                                  ),
                                ),
                              ),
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
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) {
          final sym = context.read<AppProvider>().currencySymbol;
          final stock = Fmt.intVal(existing?['stockQuantity'] ?? product['stockQuantity']);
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
            padding: EdgeInsets.only(left: 16, right: 16, top: 10, bottom: MediaQuery.of(ctx).viewInsets.bottom + 16),
            child: SingleChildScrollView(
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
                  // Product Header Card
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: Theme.of(ctx).colorScheme.surfaceContainerHighest.withValues(alpha: 0.35),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: Theme.of(ctx).dividerColor),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  StatusBadge(text: '#${existing?['code'] ?? product['productCode'] ?? '-'}', color: AppColors.indigo),
                                  const SizedBox(width: 6),
                                  const StatusBadge(text: 'PURCHASE ENTRY', color: AppColors.amber),
                                ],
                              ),
                              const SizedBox(height: 6),
                              Text(
                                '${existing?['name'] ?? product['name'] ?? 'Item'}',
                                style: const TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 10),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          decoration: BoxDecoration(
                            color: AppColors.primary.withValues(alpha: 0.14),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: AppColors.primary.withValues(alpha: 0.45)),
                          ),
                          child: Column(
                            children: [
                              const Text('STOCK', style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w800, color: AppColors.primaryLight)),
                              Text('$stock', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppColors.primaryLight)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(child: TextField(controller: batchCtrl, decoration: const InputDecoration(labelText: 'Batch', prefixIcon: Icon(Icons.layers_outlined, size: 18)))),
                      const SizedBox(width: 8),
                      Expanded(child: TextField(controller: expiryCtrl, decoration: const InputDecoration(labelText: 'Expiry (MM/YY)', prefixIcon: Icon(Icons.event_outlined, size: 18)))),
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
                        flex: 3,
                        child: TextField(
                          controller: qtyCtrl,
                          keyboardType: TextInputType.number,
                          textAlign: TextAlign.center,
                          style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16),
                          decoration: InputDecoration(
                            labelText: 'QTY',
                            prefixIcon: IconButton(
                              icon: const Icon(Icons.remove_circle_outline, color: AppColors.rose),
                              onPressed: () {
                                final cur = Fmt.intVal(qtyCtrl.text, 1);
                                if (cur > 1) {
                                  qtyCtrl.text = '${cur - 1}';
                                  setS(() {});
                                }
                              },
                            ),
                            suffixIcon: IconButton(
                              icon: const Icon(Icons.add_circle_outline, color: AppColors.emerald),
                              onPressed: () {
                                final cur = Fmt.intVal(qtyCtrl.text, 1);
                                qtyCtrl.text = '${cur + 1}';
                                setS(() {});
                              },
                            ),
                          ),
                          onChanged: (_) => setS(() {}),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        flex: 2,
                        child: TextField(
                          controller: bonCtrl,
                          keyboardType: TextInputType.number,
                          textAlign: TextAlign.center,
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
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppColors.emerald.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AppColors.emerald.withValues(alpha: 0.35)),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('Total Units: $totalUnits (${qty}Q + ${bon}B)',
                                style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                            Text('Eff. Unit Cost: ${Fmt.money(effUnitCost, symbol: sym)}',
                                style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: AppColors.primaryLight)),
                          ],
                        ),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            const Text('NET AMOUNT', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800)),
                            Text(Fmt.money(netAmt, symbol: sym),
                                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppColors.emerald)),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      if (editIndex != null) ...[
                        OutlinedButton.icon(
                          style: OutlinedButton.styleFrom(
                            foregroundColor: AppColors.rose,
                            side: const BorderSide(color: AppColors.rose),
                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                          ),
                          icon: const Icon(Icons.delete_outline, size: 18),
                          label: const Text('Remove'),
                          onPressed: () {
                            setState(() => _billItems.removeAt(editIndex));
                            Navigator.pop(ctx);
                          },
                        ),
                        const SizedBox(width: 10),
                      ],
                      Expanded(
                        child: ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 14)),
                          icon: const Icon(Icons.add_shopping_cart),
                          label: Text(editIndex == null ? 'Add to Purchase Bill' : 'Update Bill Item'),
                          onPressed: () {
                            final row = {
                              'productId': existing?['productId'] ?? product['id'],
                              'code': existing?['code'] ?? product['productCode'] ?? '',
                              'name': existing?['name'] ?? product['name'] ?? '',
                              'stockQuantity': stock,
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
    );
  }

  void _openSaveAndPaySheet() {
    if (_billItems.isEmpty) {
      showAppSnack(context, 'Add at least 1 product to the purchase bill.', isError: true);
      return;
    }
    final total = _billTotal;
    if (_isGeneralVendor1) {
      _paidAmtCtrl.text = total.toStringAsFixed(2);
    } else if (_paidAmtCtrl.text.trim().isEmpty) {
      _paidAmtCtrl.text = '0.00';
    }

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) {
          final sym = context.read<AppProvider>().currencySymbol;
          final paidVal = _isGeneralVendor1 ? total : Fmt.numVal(_paidAmtCtrl.text);
          final newBal = _prevVendorBalance + total - paidVal;

          return Padding(
            padding: EdgeInsets.only(left: 16, right: 16, top: 16, bottom: MediaQuery.of(ctx).viewInsets.bottom + 16),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text('Save Purchase — ${_selectedVendor?['name'] ?? 'General Vendor'}',
                      style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(child: StatCard(label: 'Prev Bal', value: Fmt.money(_prevVendorBalance, symbol: sym), color: AppColors.amber, icon: Icons.history)),
                      const SizedBox(width: 8),
                      Expanded(child: StatCard(label: 'Live Bill', value: Fmt.money(total, symbol: sym), color: AppColors.primaryLight, icon: Icons.receipt)),
                    ],
                  ),
                  const SizedBox(height: 10),
                  if (!_isGeneralVendor1) ...[
                    SegmentedButton<String>(
                      segments: const [
                        ButtonSegment(value: 'Cash', label: Text('Cash')),
                        ButtonSegment(value: 'BankTransfer', label: Text('Bank')),
                      ],
                      selected: {_paymentMethod},
                      onSelectionChanged: (s) => setS(() => _paymentMethod = s.first),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _paidAmtCtrl,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(labelText: 'PAID (0 = Unpaid / Credit)'),
                            onChanged: (_) => setS(() {}),
                          ),
                        ),
                        const SizedBox(width: 8),
                        OutlinedButton(
                          onPressed: () => setS(() => _paidAmtCtrl.text = '0.00'),
                          child: const Text('Unpaid'),
                        ),
                        const SizedBox(width: 4),
                        OutlinedButton(
                          onPressed: () => setS(() => _paidAmtCtrl.text = total.toStringAsFixed(2)),
                          child: const Text('Full'),
                        ),
                      ],
                    ),
                  ] else
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(color: AppColors.emerald.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(10)),
                      child: const Text('General Vendor #1 is settled 100% as Cash Purchase.'),
                    ),
                  const SizedBox(height: 10),
                  Text('NEW PAYABLE BAL: ${Fmt.money(newBal, symbol: sym)}',
                      textAlign: TextAlign.right,
                      style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: AppColors.rose)),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    icon: const Icon(Icons.save),
                    label: Text(_saving ? 'Saving...' : 'Save Purchase Bill'),
                    onPressed: _saving ? null : _savePurchaseBill,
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
    setState(() => _saving = true);
    try {
      final app = context.read<AppProvider>();
      final total = _billTotal;
      final paid = _isGeneralVendor1 ? total : Fmt.numVal(_paidAmtCtrl.text);

      final res = await app.api.post('/purchases', body: {
        if (_purchaseNoCtrl.text.trim().isNotEmpty) 'purchaseNo': _purchaseNoCtrl.text.trim(),
        'vendorId': _selectedVendor?['id'],
        'vendorCode': _selectedVendor?['vendorNo'] ?? 1,
        'vendorName': _selectedVendor?['name'] ?? 'General Vendor',
        'vendorArea': _selectedVendor?['area'] ?? 'Main Wholesale Market',
        'totalAmount': double.parse(total.toStringAsFixed(2)),
        'paidAmount': double.parse(paid.toStringAsFixed(2)),
        'paymentMethod': paid > 0 ? _paymentMethod : 'Credit',
        'items': _billItems,
      });

      if (mounted) {
        Navigator.pop(context); // close Save & Pay sheet
        showAppSnack(context, 'Purchase Bill #${res['purchaseNo'] ?? ''} saved & stock updated!');
      }
      setState(() {
        _billItems.clear();
        _purchaseNoCtrl.clear();
        _paidAmtCtrl.text = '0.00';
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
      await context.read<AppProvider>().api.delete('/purchases/${pur['id']}');
      if (mounted) showAppSnack(context, 'Purchase deleted.');
      _loadData();
    } catch (e) {
      if (mounted) showAppSnack(context, 'Delete failed: $e', isError: true);
    }
  }

  String _dateHeaderLabel(String dateKey) {
    final now = DateTime.now();
    if (dateKey == Fmt.date(now)) return '$dateKey • Today';
    if (dateKey == Fmt.date(now.subtract(const Duration(days: 1)))) return '$dateKey • Yesterday';
    return dateKey;
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final sym = app.currencySymbol;
    final q = _searchCtrl.text.trim().toLowerCase();

    final filtered = _purchases.where((p) {
      if (!_matchesDate(_parsePurDate(p))) return false;
      if (q.isEmpty) return true;
      return (p['purchaseNo'] ?? '').toString().toLowerCase().contains(q) ||
          (p['vendorName'] ?? '').toString().toLowerCase().contains(q);
    }).toList();

    filtered.sort((a, b) => _parsePurDate(b).compareTo(_parsePurDate(a)));

    final periodTotal = filtered.fold<double>(0.0, (s, p) => s + Fmt.numVal(p['totalAmount']));
    final Map<String, List<Map<String, dynamic>>> grouped = {};
    for (final p in filtered) {
      final k = Fmt.date(_parsePurDate(p));
      grouped.putIfAbsent(k, () => []).add(p);
    }
    final dateKeys = grouped.keys.toList();

    final liveBill = _billTotal;
    final paidInput = _isGeneralVendor1 ? liveBill : Fmt.numVal(_paidAmtCtrl.text);
    final newVendorBal = _prevVendorBalance + liveBill - paidInput;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Purchases & Stock In'),
        actions: [
          if (_tabCtrl.index == 0)
            IconButton(tooltip: 'Pick Date', icon: const Icon(Icons.calendar_month_outlined), onPressed: _pickCustomDate),
          if (_tabCtrl.index == 1 && _billItems.isNotEmpty)
            IconButton(
              tooltip: 'Clear Bill',
              icon: const Icon(Icons.delete_sweep_outlined, color: AppColors.rose),
              onPressed: () => setState(() {
                _billItems.clear();
                _paidAmtCtrl.text = '0.00';
              }),
            ),
          IconButton(icon: const Icon(Icons.refresh), onPressed: _loadData),
        ],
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
                // Tab 1: Date-Wise Purchase Bills Register
                Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(12, 8, 12, 6),
                      child: AppSearchField(
                        controller: _searchCtrl,
                        hint: 'Search bill # or vendor...',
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
                            InputChip(
                              label: Text(Fmt.date(_customDate), style: const TextStyle(fontSize: 12)),
                              selected: true,
                              onDeleted: () => setState(() => _dateFilter = 'all'),
                            ),
                        ],
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(12, 6, 12, 4),
                      child: Row(
                        children: [
                          Expanded(
                            child: StatCard(
                              label: 'Period Purchases',
                              value: Fmt.money(periodTotal, symbol: sym),
                              color: AppColors.rose,
                              icon: Icons.shopping_cart_outlined,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: StatCard(
                              label: 'Bills Count',
                              value: '${filtered.length} Bill(s)',
                              color: AppColors.indigo,
                              icon: Icons.receipt_long,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Expanded(
                      child: dateKeys.isEmpty
                          ? const EmptyState(icon: Icons.shopping_cart_outlined, title: 'No purchase bills found')
                          : ListView.builder(
                              padding: const EdgeInsets.fromLTRB(12, 4, 12, 20),
                              itemCount: dateKeys.length,
                              itemBuilder: (_, dIdx) {
                                final dateKey = dateKeys[dIdx];
                                final dayBills = grouped[dateKey]!;
                                final dayTotal = dayBills.fold<double>(0.0, (s, p) => s + Fmt.numVal(p['totalAmount']));
                                return Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Container(
                                      margin: const EdgeInsets.only(top: 10, bottom: 6),
                                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                                      decoration: BoxDecoration(
                                        color: AppColors.indigo.withValues(alpha: 0.12),
                                        borderRadius: BorderRadius.circular(10),
                                        border: Border.all(color: AppColors.indigo.withValues(alpha: 0.3)),
                                      ),
                                      child: Row(
                                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                        children: [
                                          Row(
                                            children: [
                                              const Icon(Icons.calendar_today, size: 14, color: AppColors.indigo),
                                              const SizedBox(width: 6),
                                              Text(_dateHeaderLabel(dateKey),
                                                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12.5, color: AppColors.indigo)),
                                            ],
                                          ),
                                          Text('${dayBills.length} Bill • ${Fmt.money(dayTotal, symbol: sym)}',
                                              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12, color: AppColors.rose)),
                                        ],
                                      ),
                                    ),
                                    ...dayBills.map((p) {
                                      final items = p['items'] as List? ?? [];
                                      return Card(
                                        margin: const EdgeInsets.only(bottom: 8),
                                        child: ExpansionTile(
                                          title: Text('Bill #${p['purchaseNo']} • ${p['vendorName'] ?? 'General Vendor'}',
                                              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                                          subtitle: Text('${Fmt.dateTime(p['purchaseDate'] ?? p['createdAt'])} • ${items.length} item(s)',
                                              style: const TextStyle(fontSize: 11.5)),
                                          trailing: Text(Fmt.money(p['totalAmount'], symbol: sym),
                                              style: const TextStyle(fontWeight: FontWeight.w900, color: AppColors.rose)),
                                          children: [
                                            ...items.map((it) => ListTile(
                                                  dense: true,
                                                  title: Text(it['product']?['name'] ?? 'Item', style: const TextStyle(fontWeight: FontWeight.w700)),
                                                  subtitle: Text('Qty: ${it['quantity']} + Bon: ${it['bonus'] ?? 0} • Batch: ${it['batchNo'] ?? '-'}'),
                                                  trailing: Text(Fmt.money(it['netAmount'], symbol: sym), style: const TextStyle(fontWeight: FontWeight.w700)),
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
                                    }),
                                  ],
                                );
                              },
                            ),
                    ),
                  ],
                ),

                // Tab 2: New Purchase Bill (POS Checkout Style)
                Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(10, 8, 10, 6),
                      child: Card(
                        child: Padding(
                          padding: const EdgeInsets.all(10),
                          child: Column(
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: DropdownButtonFormField<String>(
                                      isExpanded: true,
                                      initialValue: _selectedVendor?['id']?.toString(),
                                      decoration: const InputDecoration(labelText: 'VENDOR / SUPPLIER', isDense: true),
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
                                  ),
                                  const SizedBox(width: 8),
                                  StatusBadge(
                                    text: _isGeneralVendor1 ? 'CASH PUR' : 'LEDGER',
                                    color: _isGeneralVendor1 ? AppColors.emerald : AppColors.amber,
                                  ),
                                ],
                              ),
                              const SizedBox(height: 8),
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      'Area: ${_selectedVendor?['area'] ?? 'Main Wholesale Market'}',
                                      style: const TextStyle(fontSize: 11.5),
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  SizedBox(
                                    width: 145,
                                    child: TextField(
                                      controller: _purchaseNoCtrl,
                                      style: const TextStyle(fontSize: 12),
                                      decoration: const InputDecoration(labelText: 'Bill # (optional)', isDense: true),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      child: Row(
                        children: [
                          Expanded(
                            child: ElevatedButton.icon(
                              style: ElevatedButton.styleFrom(backgroundColor: AppColors.primary),
                              icon: const Icon(Icons.search),
                              label: const Text('Add Product / New Stock (F3)'),
                              onPressed: _openAddProductToBill,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 6),
                    if (_billItems.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(12, 2, 12, 4),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'BILL ITEMS (${_billItems.length})',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 0.5,
                                color: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.65),
                              ),
                            ),
                            Text(
                              'Total Units: ${_billItems.fold<int>(0, (s, e) => s + Fmt.intVal(e['qty1'], 1) + Fmt.intVal(e['bon']))}',
                              style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.primaryLight),
                            ),
                          ],
                        ),
                      ),
                    Expanded(
                      child: _billItems.isEmpty
                          ? const EmptyState(
                              icon: Icons.add_box_outlined,
                              title: 'No items added to purchase bill yet',
                              subtitle: 'Tap "Add Product / New Stock" above to populate items.',
                            )
                          : ListView.builder(
                              padding: const EdgeInsets.symmetric(horizontal: 10),
                              itemCount: _billItems.length,
                              itemBuilder: (_, i) {
                                final it = _billItems[i];
                                final q = Fmt.intVal(it['qty1'], 1);
                                final bon = Fmt.intVal(it['bon']);
                                final discPct = Fmt.numVal(it['disc']);
                                final exDiscPct = Fmt.numVal(it['exDisc']);
                                final staxPct = Fmt.numVal(it['stax']);
                                final net = Fmt.numVal(it['net']);

                                return Card(
                                  margin: const EdgeInsets.only(bottom: 8),
                                  child: InkWell(
                                    borderRadius: BorderRadius.circular(16),
                                    onTap: () => _editBillLineDialog(product: it, editIndex: i),
                                    child: Padding(
                                      padding: const EdgeInsets.all(12),
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Row(
                                            children: [
                                              Container(
                                                width: 24,
                                                height: 24,
                                                alignment: Alignment.center,
                                                decoration: BoxDecoration(
                                                  color: AppColors.indigo.withValues(alpha: 0.15),
                                                  borderRadius: BorderRadius.circular(7),
                                                ),
                                                child: Text('${i + 1}',
                                                    style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: AppColors.indigo)),
                                              ),
                                              const SizedBox(width: 8),
                                              Expanded(
                                                child: Text(
                                                  it['name'].toString(),
                                                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14.5),
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                ),
                                              ),
                                              Text(
                                                Fmt.money(net, symbol: sym),
                                                style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 15.5, color: AppColors.emerald),
                                              ),
                                            ],
                                          ),
                                          const SizedBox(height: 8),
                                          Wrap(
                                            spacing: 6,
                                            runSpacing: 4,
                                            children: [
                                              StatusBadge(text: '#${it['code']}', color: AppColors.indigo),
                                              StatusBadge(text: 'Batch: ${it['batch']}', color: AppColors.cyan),
                                              StatusBadge(text: 'Exp: ${it['expiry']}', color: AppColors.amber),
                                              StatusBadge(text: 'STP: ${Fmt.money(it['stp'], symbol: sym)}', color: AppColors.primaryLight),
                                              if (discPct > 0) StatusBadge(text: 'Disc: $discPct%', color: AppColors.purple),
                                              if (exDiscPct > 0) StatusBadge(text: 'ExDisc: $exDiscPct%', color: AppColors.purple),
                                              if (staxPct > 0) StatusBadge(text: 'Tax: $staxPct%', color: AppColors.amber),
                                              if (bon > 0) StatusBadge(text: 'Bon: $bon', color: AppColors.emerald),
                                            ],
                                          ),
                                          const Divider(height: 16),
                                          Row(
                                            children: [
                                              Container(
                                                decoration: BoxDecoration(
                                                  color: Theme.of(context).colorScheme.surfaceContainerHighest.withValues(alpha: 0.4),
                                                  borderRadius: BorderRadius.circular(10),
                                                  border: Border.all(color: Theme.of(context).dividerColor),
                                                ),
                                                child: Row(
                                                  mainAxisSize: MainAxisSize.min,
                                                  children: [
                                                    InkWell(
                                                      borderRadius: BorderRadius.circular(10),
                                                      onTap: () {
                                                        setState(() {
                                                          if (q > 1) {
                                                            it['qty1'] = q - 1;
                                                            it['quantity'] = q - 1;
                                                            _recalcBillLine(it);
                                                          } else {
                                                            _billItems.removeAt(i);
                                                          }
                                                        });
                                                      },
                                                      child: const Padding(
                                                        padding: EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                                        child: Icon(Icons.remove, size: 16, color: AppColors.rose),
                                                      ),
                                                    ),
                                                    Padding(
                                                      padding: const EdgeInsets.symmetric(horizontal: 8),
                                                      child: Text('QTY: $q', style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 13)),
                                                    ),
                                                    InkWell(
                                                      borderRadius: BorderRadius.circular(10),
                                                      onTap: () {
                                                        setState(() {
                                                          it['qty1'] = q + 1;
                                                          it['quantity'] = q + 1;
                                                          _recalcBillLine(it);
                                                        });
                                                      },
                                                      child: const Padding(
                                                        padding: EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                                        child: Icon(Icons.add, size: 16, color: AppColors.emerald),
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                              const Spacer(),
                                              TextButton.icon(
                                                style: TextButton.styleFrom(visualDensity: VisualDensity.compact, foregroundColor: AppColors.primaryLight),
                                                icon: const Icon(Icons.edit_outlined, size: 16),
                                                label: const Text('Edit', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                                                onPressed: () => _editBillLineDialog(product: it, editIndex: i),
                                              ),
                                              IconButton(
                                                visualDensity: VisualDensity.compact,
                                                icon: const Icon(Icons.delete_outline, size: 18, color: AppColors.rose),
                                                onPressed: () => setState(() => _billItems.removeAt(i)),
                                              ),
                                            ],
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                );
                              },
                            ),
                    ),
                    // Bottom Live Balance & Save & Pay Footer
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: Theme.of(context).colorScheme.surface,
                        border: Border(top: BorderSide(color: Theme.of(context).dividerColor)),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('PREV BAL: ${Fmt.money(_prevVendorBalance, symbol: sym)}', style: const TextStyle(fontSize: 11)),
                                Text('NEW BAL: ${Fmt.money(newVendorBal, symbol: sym)}',
                                    style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
                              ],
                            ),
                          ),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              const Text('G. TOTAL', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700)),
                              Text(Fmt.money(liveBill, symbol: sym),
                                  style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppColors.amber)),
                            ],
                          ),
                          const SizedBox(width: 10),
                          ElevatedButton.icon(
                            style: ElevatedButton.styleFrom(backgroundColor: AppColors.emerald),
                            icon: const Icon(Icons.payments_outlined),
                            label: const Text('Save & Pay'),
                            onPressed: _openSaveAndPaySheet,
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

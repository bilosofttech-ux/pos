import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../providers/app_provider.dart';

class ProductMasterScreen extends StatefulWidget {
  const ProductMasterScreen({super.key});

  @override
  State<ProductMasterScreen> createState() => _ProductMasterScreenState();
}

class _ProductMasterScreenState extends State<ProductMasterScreen> {
  final _searchCtrl = TextEditingController();
  bool _loading = true;
  List<Map<String, dynamic>> _products = [];
  List<Map<String, dynamic>> _categories = [];
  String _selectedCat = 'ALL';

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final res = await Future.wait([
        app.api.get('/products'),
        app.api.get('/categories'),
      ]);
      setState(() {
        _products = res[0] is List ? List<Map<String, dynamic>>.from(res[0]) : [];
        _categories = res[1] is List ? List<Map<String, dynamic>>.from(res[1]) : [];
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load catalog: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openProductForm({Map<String, dynamic>? existing}) async {
    final nameCtrl = TextEditingController(text: existing?['name']?.toString() ?? '');
    final codeCtrl = TextEditingController(text: existing?['productCode']?.toString() ?? '');
    final genericCtrl = TextEditingController(text: existing?['genericName']?.toString() ?? '');
    final companyCtrl = TextEditingController(text: existing?['companyName']?.toString() ?? '');
    final catCtrl = TextEditingController(text: existing?['category']?.toString() ?? 'General');
    final barcodeCtrl = TextEditingController(text: existing?['barcode']?.toString() ?? '');
    final tpCtrl = TextEditingController(text: '${existing?['tradePrice'] ?? ''}');
    final retailCtrl = TextEditingController(text: '${existing?['retailPrice'] ?? ''}');
    final costCtrl = TextEditingController(text: '${existing?['costPrice'] ?? ''}');
    final stockCtrl = TextEditingController(text: '${existing?['stockQuantity'] ?? 0}');
    final minStockCtrl = TextEditingController(text: '${existing?['minStock'] ?? 10}');
    final batchCtrl = TextEditingController(text: existing?['batchNo']?.toString() ?? 'B-101');

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(left: 16, right: 16, top: 16, bottom: MediaQuery.of(ctx).viewInsets.bottom + 16),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(existing == null ? 'Add New Product' : 'Edit Product',
                  style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 12),
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Product Name *')),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: TextField(controller: codeCtrl, decoration: const InputDecoration(labelText: 'Product Code'))),
                  const SizedBox(width: 8),
                  Expanded(child: TextField(controller: barcodeCtrl, decoration: const InputDecoration(labelText: 'Barcode'))),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: TextField(controller: genericCtrl, decoration: const InputDecoration(labelText: 'Generic / Formula'))),
                  const SizedBox(width: 8),
                  Expanded(child: TextField(controller: companyCtrl, decoration: const InputDecoration(labelText: 'Company / Brand'))),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: TextField(controller: catCtrl, decoration: const InputDecoration(labelText: 'Category'))),
                  const SizedBox(width: 8),
                  Expanded(child: TextField(controller: batchCtrl, decoration: const InputDecoration(labelText: 'Batch No'))),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: TextField(controller: costCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Cost Price'))),
                  const SizedBox(width: 8),
                  Expanded(child: TextField(controller: tpCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Trade / TP'))),
                  const SizedBox(width: 8),
                  Expanded(child: TextField(controller: retailCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Retail / MRP'))),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: TextField(controller: stockCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Stock Qty'))),
                  const SizedBox(width: 8),
                  Expanded(child: TextField(controller: minStockCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Min Alert Qty'))),
                ],
              ),
              const SizedBox(height: 14),
              ElevatedButton(
                onPressed: () async {
                  if (nameCtrl.text.trim().isEmpty) {
                    showAppSnack(ctx, 'Product name is required.', isError: true);
                    return;
                  }
                  final app = context.read<AppProvider>();
                  final body = {
                    'name': nameCtrl.text.trim(),
                    if (codeCtrl.text.trim().isNotEmpty) 'productCode': codeCtrl.text.trim(),
                    'barcode': barcodeCtrl.text.trim(),
                    'genericName': genericCtrl.text.trim(),
                    'companyName': companyCtrl.text.trim(),
                    'category': catCtrl.text.trim().isEmpty ? 'General' : catCtrl.text.trim(),
                    'batchNo': batchCtrl.text.trim(),
                    'costPrice': Fmt.numVal(costCtrl.text),
                    'tradePrice': Fmt.numVal(tpCtrl.text),
                    'retailPrice': Fmt.numVal(retailCtrl.text),
                    'mrp': Fmt.numVal(retailCtrl.text),
                    'stockQuantity': Fmt.intVal(stockCtrl.text),
                    'minStock': Fmt.intVal(minStockCtrl.text, 10),
                  };
                  try {
                    if (existing == null) {
                      await app.api.post('/products', body: body);
                    } else {
                      await app.api.put('/products/${existing['id']}', body: body);
                    }
                    if (ctx.mounted) Navigator.pop(ctx);
                    _loadData();
                  } catch (e) {
                    if (ctx.mounted) showAppSnack(ctx, 'Failed: $e', isError: true);
                  }
                },
                child: Text(existing == null ? 'Create Product' : 'Update Product'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _deleteProduct(Map<String, dynamic> p) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Delete ${p['name']}?'),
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
      await context.read<AppProvider>().api.delete('/products/${p['id']}');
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
    final filtered = _products.where((p) {
      final matchesCat = _selectedCat == 'ALL' || (p['category'] ?? '').toString() == _selectedCat;
      final matchesQ = q.isEmpty ||
          (p['name'] ?? '').toString().toLowerCase().contains(q) ||
          (p['productCode'] ?? '').toString().toLowerCase().contains(q) ||
          (p['genericName'] ?? '').toString().toLowerCase().contains(q);
      return matchesCat && matchesQ;
    }).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Product Master Catalog'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _loadData)],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _openProductForm(),
        icon: const Icon(Icons.add),
        label: const Text('Add Product'),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 4),
            child: AppSearchField(controller: _searchCtrl, hint: 'Search name, code, generic...', onChanged: (_) => setState(() {})),
          ),
          if (_categories.isNotEmpty)
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
              child: Row(
                children: [
                  ChoiceChip(label: const Text('ALL'), selected: _selectedCat == 'ALL', onSelected: (_) => setState(() => _selectedCat = 'ALL')),
                  const SizedBox(width: 6),
                  ..._categories.map((c) {
                    final n = (c['name'] ?? '').toString();
                    return Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: ChoiceChip(
                        label: Text(n),
                        selected: _selectedCat == n,
                        onSelected: (_) => setState(() => _selectedCat = n),
                      ),
                    );
                  }),
                ],
              ),
            ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : filtered.isEmpty
                    ? const EmptyState(icon: Icons.medication_outlined, title: 'No products found')
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(12, 4, 12, 80),
                        itemCount: filtered.length,
                        itemBuilder: (_, i) {
                          final p = filtered[i];
                          final stock = Fmt.intVal(p['stockQuantity']);
                          final minS = Fmt.intVal(p['minStock'], 10);
                          final qtyColor = stock <= 0
                              ? AppColors.rose
                              : stock <= minS
                                  ? AppColors.amber
                                  : AppColors.emerald;
                          return Card(
                            margin: const EdgeInsets.only(bottom: 10),
                            child: InkWell(
                              borderRadius: BorderRadius.circular(16),
                              onTap: () => _openProductForm(existing: p),
                              child: Padding(
                                padding: const EdgeInsets.all(12),
                                child: Row(
                                  children: [
                                    Container(
                                      width: 60,
                                      padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
                                      decoration: BoxDecoration(
                                        color: qtyColor.withValues(alpha: 0.14),
                                        borderRadius: BorderRadius.circular(12),
                                        border: Border.all(color: qtyColor.withValues(alpha: 0.45)),
                                      ),
                                      child: Column(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Text('QTY', style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w800, color: qtyColor)),
                                          Text('$stock', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: qtyColor)),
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
                                            runSpacing: 4,
                                            children: [
                                              StatusBadge(text: '#${p['productCode'] ?? '-'}', color: AppColors.indigo),
                                              StatusBadge(text: (p['category'] ?? 'General').toString(), color: AppColors.cyan),
                                              StatusBadge(text: 'Batch: ${p['batchNo'] ?? 'B-101'}', color: AppColors.purple),
                                            ],
                                          ),
                                          const SizedBox(height: 4),
                                          Text(
                                            'TP: ${Fmt.money(p['tradePrice'], symbol: sym)} • Retail: ${Fmt.money(p['retailPrice'], symbol: sym)}',
                                            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppColors.primaryLight),
                                          ),
                                        ],
                                      ),
                                    ),
                                    IconButton(
                                      icon: const Icon(Icons.delete_outline, color: AppColors.rose, size: 20),
                                      onPressed: () => _deleteProduct(p),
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
  }
}

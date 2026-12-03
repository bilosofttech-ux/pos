import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../providers/app_provider.dart';

class InventoryMasterScreen extends StatefulWidget {
  const InventoryMasterScreen({super.key});

  @override
  State<InventoryMasterScreen> createState() => _InventoryMasterScreenState();
}

class _InventoryMasterScreenState extends State<InventoryMasterScreen> with SingleTickerProviderStateMixin {
  late TabController _tabCtrl;
  bool _loading = true;

  Map<String, dynamic> _alerts = {};
  Map<String, dynamic> _valuation = {};
  List<Map<String, dynamic>> _adjustments = [];
  List<Map<String, dynamic>> _requisitions = [];
  List<Map<String, dynamic>> _products = [];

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
        app.api.get('/inventory/alerts'),
        app.api.get('/inventory/valuation'),
        app.api.get('/inventory/adjustments'),
        app.api.get('/inventory/market-requisitions'),
        app.api.get('/products'),
      ]);
      setState(() {
        _alerts = res[0] is Map<String, dynamic> ? res[0] : {};
        _valuation = res[1] is Map<String, dynamic> ? res[1] : {};
        _adjustments = res[2] is List ? List<Map<String, dynamic>>.from(res[2]) : [];
        _requisitions = res[3] is List ? List<Map<String, dynamic>>.from(res[3]) : [];
        _products = res[4] is List ? List<Map<String, dynamic>>.from(res[4]) : [];
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load inventory: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openAdjustDialog() async {
    if (_products.isEmpty) return;
    Map<String, dynamic> selProd = _products.first;
    String adjType = 'Add';
    final qtyCtrl = TextEditingController(text: '1');
    final reasonCtrl = TextEditingController(text: 'Physical Stock Count');

    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          title: const Text('Stock Adjustment'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                DropdownButtonFormField<String>(
                  isExpanded: true,
                  initialValue: selProd['id'].toString(),
                  decoration: const InputDecoration(labelText: 'Product'),
                  items: _products.map((p) => DropdownMenuItem(value: p['id'].toString(), child: Text('${p['name']} (${p['stockQuantity']})'))).toList(),
                  onChanged: (id) => setD(() => selProd = _products.firstWhere((p) => p['id'].toString() == id)),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: adjType,
                  decoration: const InputDecoration(labelText: 'Adjustment Type'),
                  items: const [
                    DropdownMenuItem(value: 'Add', child: Text('Add Stock (+)')),
                    DropdownMenuItem(value: 'Remove', child: Text('Remove / Damage (-)')),
                  ],
                  onChanged: (v) => setD(() => adjType = v ?? 'Add'),
                ),
                const SizedBox(height: 10),
                TextField(controller: qtyCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Quantity')),
                const SizedBox(height: 10),
                TextField(controller: reasonCtrl, decoration: const InputDecoration(labelText: 'Reason')),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            ElevatedButton(
              onPressed: () async {
                try {
                  final app = context.read<AppProvider>();
                  await app.api.post('/inventory/adjust', body: {
                    'productId': selProd['id'],
                    'adjustmentType': adjType,
                    'quantity': Fmt.intVal(qtyCtrl.text, 1),
                    'reason': reasonCtrl.text.trim(),
                    'adjustedBy': app.currentUser?['fullName'] ?? 'Admin',
                  });
                  if (ctx.mounted) Navigator.pop(ctx);
                  _loadData();
                } catch (e) {
                  if (ctx.mounted) showAppSnack(ctx, 'Failed: $e', isError: true);
                }
              },
              child: const Text('Apply'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openAddRequisition() async {
    final nameCtrl = TextEditingController();
    final qtyCtrl = TextEditingController(text: '10');
    final notesCtrl = TextEditingController();
    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('New Market Requisition'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Item Name *')),
            const SizedBox(height: 10),
            TextField(controller: qtyCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Needed Qty')),
            const SizedBox(height: 10),
            TextField(controller: notesCtrl, decoration: const InputDecoration(labelText: 'Notes')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () async {
              if (nameCtrl.text.trim().isEmpty) return;
              try {
                await context.read<AppProvider>().api.post('/inventory/market-requisitions', body: {
                  'productName': nameCtrl.text.trim(),
                  'requestedQty': Fmt.intVal(qtyCtrl.text, 1),
                  'notes': notesCtrl.text.trim(),
                });
                if (ctx.mounted) Navigator.pop(ctx);
                _loadData();
              } catch (e) {
                if (ctx.mounted) showAppSnack(ctx, 'Failed: $e', isError: true);
              }
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final sym = app.currencySymbol;
    final lowStock = _alerts['lowStock'] as List? ?? [];
    final outOfStock = _alerts['outOfStock'] as List? ?? [];
    final expiringSoon = _alerts['expiringSoon'] as List? ?? [];
    final expired = _alerts['expired'] as List? ?? [];

    return Scaffold(
      appBar: AppBar(
        title: const Text('Inventory Control'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _loadData)],
        bottom: TabBar(
          controller: _tabCtrl,
          tabs: const [
            Tab(text: 'Alerts & Value'),
            Tab(text: 'Adjustments'),
            Tab(text: 'Requisitions'),
          ],
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabCtrl,
              children: [
                ListView(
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
                          label: 'Stock Cost Value',
                          value: Fmt.money(_valuation['totalCostValue'] ?? _valuation['totalCost'], symbol: sym),
                          color: AppColors.primaryLight,
                          icon: Icons.inventory_2,
                        ),
                        StatCard(
                          label: 'Retail Valuation',
                          value: Fmt.money(_valuation['totalRetailValue'] ?? _valuation['totalRetail'], symbol: sym),
                          color: AppColors.emerald,
                          icon: Icons.attach_money,
                        ),
                        StatCard(
                          label: 'Low / Out Stock',
                          value: '${lowStock.length} / ${outOfStock.length}',
                          color: AppColors.amber,
                          icon: Icons.warning_amber,
                        ),
                        StatCard(
                          label: 'Expired / Soon',
                          value: '${expired.length} / ${expiringSoon.length}',
                          color: AppColors.rose,
                          icon: Icons.event_busy,
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    const Text('Low & Out of Stock Alerts', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 8),
                    ...[...outOfStock, ...lowStock].map((p) => Card(
                          margin: const EdgeInsets.only(bottom: 8),
                          child: ListTile(
                            title: Text(p['name']?.toString() ?? ''),
                            subtitle: Text('Min Stock: ${p['minStock'] ?? 10}'),
                            trailing: StatusBadge(
                              text: 'Stock: ${p['stockQuantity'] ?? 0}',
                              color: Fmt.intVal(p['stockQuantity']) <= 0 ? AppColors.rose : AppColors.amber,
                            ),
                          ),
                        )),
                    const SizedBox(height: 12),
                    const Text('Expiry Alerts', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 8),
                    ...[...expired, ...expiringSoon].map((p) => Card(
                          margin: const EdgeInsets.only(bottom: 8),
                          child: ListTile(
                            title: Text(p['name']?.toString() ?? ''),
                            subtitle: Text('Batch: ${p['batchNo'] ?? '-'} • Expiry: ${Fmt.date(p['expiryDate'])}'),
                            trailing: const StatusBadge(text: 'Expiry Alert', color: AppColors.rose),
                          ),
                        )),
                  ],
                ),
                // Adjustments Tab
                Scaffold(
                  floatingActionButton: FloatingActionButton.extended(
                    onPressed: _openAdjustDialog,
                    icon: const Icon(Icons.tune),
                    label: const Text('Adjust Stock'),
                  ),
                  body: _adjustments.isEmpty
                      ? const EmptyState(icon: Icons.tune, title: 'No stock adjustments yet')
                      : ListView.builder(
                          padding: const EdgeInsets.fromLTRB(12, 12, 12, 80),
                          itemCount: _adjustments.length,
                          itemBuilder: (_, i) {
                            final a = _adjustments[i];
                            return Card(
                              margin: const EdgeInsets.only(bottom: 8),
                              child: ListTile(
                                title: Text(a['product']?['name'] ?? 'Product', style: const TextStyle(fontWeight: FontWeight.w700)),
                                subtitle: Text('${a['adjustmentType']} • ${a['reason'] ?? ''} • ${Fmt.date(a['createdAt'])}'),
                                trailing: Text('${a['previousStock']} -> ${a['newStock']}', style: const TextStyle(fontWeight: FontWeight.w800)),
                              ),
                            );
                          },
                        ),
                ),
                // Market Requisitions Tab
                Scaffold(
                  floatingActionButton: FloatingActionButton.extended(
                    onPressed: _openAddRequisition,
                    icon: const Icon(Icons.add),
                    label: const Text('Add Requisition'),
                  ),
                  body: _requisitions.isEmpty
                      ? const EmptyState(icon: Icons.playlist_add, title: 'No market requisitions')
                      : ListView.builder(
                          padding: const EdgeInsets.fromLTRB(12, 12, 12, 80),
                          itemCount: _requisitions.length,
                          itemBuilder: (_, i) {
                            final r = _requisitions[i];
                            return Card(
                              margin: const EdgeInsets.only(bottom: 8),
                              child: ListTile(
                                title: Text(r['productName']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w700)),
                                subtitle: Text('Qty: ${r['requestedQty'] ?? 1} • ${r['notes'] ?? ''}'),
                                trailing: StatusBadge(text: (r['status'] ?? 'PENDING').toString(), color: AppColors.amber),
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

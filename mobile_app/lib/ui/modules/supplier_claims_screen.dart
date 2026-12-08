import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../core/widgets/date_filter_bar.dart';
import '../../providers/app_provider.dart';

class SupplierClaimsScreen extends StatefulWidget {
  const SupplierClaimsScreen({super.key});

  @override
  State<SupplierClaimsScreen> createState() => _SupplierClaimsScreenState();
}

class _SupplierClaimsScreenState extends State<SupplierClaimsScreen> {
  bool _loading = true;
  List<Map<String, dynamic>> _claims = [];
  List<Map<String, dynamic>> _vendors = [];
  List<Map<String, dynamic>> _products = [];
  String _dateFilter = 'all';
  DateTime? _customDate;

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final res = await Future.wait([
        app.api.get('/claims'),
        app.api.get('/vendors'),
        app.api.get('/products'),
      ]);
      setState(() {
        _claims = res[0] is List ? List<Map<String, dynamic>>.from(res[0]) : [];
        _vendors = res[1] is List ? List<Map<String, dynamic>>.from(res[1]) : [];
        _products = res[2] is List ? List<Map<String, dynamic>>.from(res[2]) : [];
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load claims: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _newClaimDialog() async {
    if (_vendors.isEmpty || _products.isEmpty) return;
    Map<String, dynamic> selVendor = _vendors.first;
    Map<String, dynamic> selProd = _products.first;
    final qtyCtrl = TextEditingController(text: '1');
    final reasonCtrl = TextEditingController(text: 'Expired / Damaged Stock');

    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          title: const Text('Create Supplier Claim'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                DropdownButtonFormField<String>(
                  isExpanded: true,
                  initialValue: selVendor['id'].toString(),
                  decoration: const InputDecoration(labelText: 'Vendor'),
                  items: _vendors.map((v) => DropdownMenuItem(value: v['id'].toString(), child: Text(v['name'].toString()))).toList(),
                  onChanged: (id) => setD(() => selVendor = _vendors.firstWhere((v) => v['id'].toString() == id)),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  isExpanded: true,
                  initialValue: selProd['id'].toString(),
                  decoration: const InputDecoration(labelText: 'Product'),
                  items: _products.map((p) => DropdownMenuItem(value: p['id'].toString(), child: Text(p['name'].toString()))).toList(),
                  onChanged: (id) => setD(() => selProd = _products.firstWhere((p) => p['id'].toString() == id)),
                ),
                const SizedBox(height: 10),
                TextField(controller: qtyCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Return Qty')),
                const SizedBox(height: 10),
                TextField(controller: reasonCtrl, decoration: const InputDecoration(labelText: 'Reason')),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            ElevatedButton(
              onPressed: () async {
                final qty = Fmt.intVal(qtyCtrl.text, 1);
                final rate = Fmt.numVal(selProd['costPrice'] ?? selProd['tradePrice']);
                try {
                  await context.read<AppProvider>().api.post('/claims', body: {
                    'vendorId': selVendor['id'],
                    'reason': reasonCtrl.text.trim(),
                    'totalAmount': qty * rate,
                    'items': [
                      {
                        'productId': selProd['id'],
                        'quantity': qty,
                        'unitPrice': rate,
                        'batchNo': selProd['batchNo'] ?? 'B-101',
                      }
                    ],
                  });
                  if (ctx.mounted) Navigator.pop(ctx);
                  _loadData();
                } catch (e) {
                  if (ctx.mounted) showAppSnack(ctx, 'Failed: $e', isError: true);
                }
              },
              child: const Text('Submit Claim'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _updateStatus(String id, String status) async {
    try {
      await context.read<AppProvider>().api.patch('/claims/$id/status', body: {'status': status});
      _loadData();
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed: $e', isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final filtered = _claims.where((c) {
      return DateFilterBar.matches(c['createdAt'] ?? c['claimDate'], _dateFilter, _customDate);
    }).toList();
    return Scaffold(
      appBar: AppBar(
        title: const Text('Supplier Claims & Returns'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _loadData)],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _newClaimDialog,
        icon: const Icon(Icons.assignment_return),
        label: const Text('New Claim'),
      ),
      body: Column(
        children: [
          DateFilterBar(
            selected: _dateFilter,
            customDate: _customDate,
            onSelect: (v) => setState(() => _dateFilter = v),
            onPickCustomDate: (d) => setState(() {
              _customDate = d;
              _dateFilter = 'custom';
            }),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : filtered.isEmpty
                    ? const EmptyState(icon: Icons.assignment_return_outlined, title: 'No supplier claims found')
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(12, 8, 12, 80),
                        itemCount: filtered.length,
                        itemBuilder: (_, i) {
                          final c = filtered[i];
                          final st = (c['status'] ?? 'Pending').toString();
                          return Card(
                            margin: const EdgeInsets.only(bottom: 8),
                            child: ListTile(
                              title: Text('${c['claimNo'] ?? 'Claim'} • ${c['vendor']?['name'] ?? ''}', style: const TextStyle(fontWeight: FontWeight.w800)),
                              subtitle: Text('${c['reason'] ?? ''} • ${Fmt.date(c['createdAt'])}'),
                              trailing: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                crossAxisAlignment: CrossAxisAlignment.end,
                                children: [
                                  Text(Fmt.money(c['totalAmount'], symbol: app.currencySymbol), style: const TextStyle(fontWeight: FontWeight.w800)),
                                  const SizedBox(height: 4),
                                  StatusBadge(text: st, color: st == 'Settled' ? AppColors.emerald : AppColors.amber),
                                ],
                              ),
                              onTap: st == 'Pending' ? () => _updateStatus(c['id'].toString(), 'Settled') : null,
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

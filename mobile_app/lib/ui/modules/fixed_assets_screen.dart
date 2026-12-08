import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../core/widgets/date_filter_bar.dart';
import '../../providers/app_provider.dart';

class FixedAssetsScreen extends StatefulWidget {
  const FixedAssetsScreen({super.key});

  @override
  State<FixedAssetsScreen> createState() => _FixedAssetsScreenState();
}

class _FixedAssetsScreenState extends State<FixedAssetsScreen> {
  bool _loading = true;
  List<Map<String, dynamic>> _assets = [];
  Map<String, dynamic> _netWorth = {};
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
        app.api.get('/assets'),
        app.api.get('/assets/business-net-worth'),
      ]);
      setState(() {
        _assets = res[0] is List ? List<Map<String, dynamic>>.from(res[0]) : [];
        _netWorth = res[1] is Map<String, dynamic> ? res[1] : {};
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load assets: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _addAssetDialog() async {
    final nameCtrl = TextEditingController();
    final catCtrl = TextEditingController(text: 'Equipment');
    final valCtrl = TextEditingController();

    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Register Fixed Asset'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Asset Name *')),
            const SizedBox(height: 10),
            TextField(controller: catCtrl, decoration: const InputDecoration(labelText: 'Category (e.g. Equipment, Furniture)')),
            const SizedBox(height: 10),
            TextField(controller: valCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Purchase Value *')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () async {
              if (nameCtrl.text.trim().isEmpty) return;
              try {
                await context.read<AppProvider>().api.post('/assets', body: {
                  'name': nameCtrl.text.trim(),
                  'category': catCtrl.text.trim(),
                  'purchaseValue': Fmt.numVal(valCtrl.text),
                  'currentValue': Fmt.numVal(valCtrl.text),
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
    return Scaffold(
      appBar: AppBar(
        title: const Text('Fixed Assets & Net Worth'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _loadData)],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _addAssetDialog,
        icon: const Icon(Icons.add),
        label: const Text('Add Asset'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.fromLTRB(12, 12, 12, 80),
              children: [
                StatCard(
                  label: 'Total Business Net Worth',
                  value: Fmt.money(_netWorth['totalNetWorth'] ?? _netWorth['netWorth'], symbol: sym),
                  subtitle: 'Assets + Stock + Cash + Bank + Receivables - Payables',
                  color: AppColors.emerald,
                  icon: Icons.account_balance,
                ),
                const SizedBox(height: 12),
                const Text('Registered Fixed Assets', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                const SizedBox(height: 4),
                DateFilterBar(
                  selected: _dateFilter,
                  customDate: _customDate,
                  onSelect: (v) => setState(() => _dateFilter = v),
                  onPickCustomDate: (d) => setState(() {
                    _customDate = d;
                    _dateFilter = 'custom';
                  }),
                ),
                const SizedBox(height: 6),
                if (_assets.where((a) => DateFilterBar.matches(a['purchaseDate'] ?? a['createdAt'], _dateFilter, _customDate)).isEmpty)
                  const EmptyState(icon: Icons.business_center_outlined, title: 'No fixed assets found')
                else
                  ..._assets
                      .where((a) => DateFilterBar.matches(a['purchaseDate'] ?? a['createdAt'], _dateFilter, _customDate))
                      .map((a) => Card(
                        margin: const EdgeInsets.only(bottom: 8),
                        child: ListTile(
                          title: Text(a['name']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w800)),
                          subtitle: Text('${a['category'] ?? 'Asset'} • Acquired: ${Fmt.date(a['purchaseDate'] ?? a['createdAt'])}'),
                          trailing: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(Fmt.money(a['currentValue'] ?? a['purchaseValue'], symbol: sym),
                                  style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.primaryLight)),
                              IconButton(
                                icon: const Icon(Icons.delete_outline, color: AppColors.rose, size: 20),
                                onPressed: () async {
                                  await app.api.delete('/assets/${a['id']}');
                                  _loadData();
                                },
                              ),
                            ],
                          ),
                        ),
                      )),
              ],
            ),
    );
  }
}

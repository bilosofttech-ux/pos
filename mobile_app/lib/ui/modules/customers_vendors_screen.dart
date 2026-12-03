import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../providers/app_provider.dart';

class CustomersVendorsScreen extends StatefulWidget {
  const CustomersVendorsScreen({super.key});

  @override
  State<CustomersVendorsScreen> createState() => _CustomersVendorsScreenState();
}

class _CustomersVendorsScreenState extends State<CustomersVendorsScreen> with SingleTickerProviderStateMixin {
  late TabController _tabCtrl;
  bool _loading = true;
  List<Map<String, dynamic>> _customers = [];
  List<Map<String, dynamic>> _vendors = [];

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(length: 2, vsync: this);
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
        app.api.get('/customers'),
        app.api.get('/vendors'),
      ]);
      setState(() {
        _customers = res[0] is List ? List<Map<String, dynamic>>.from(res[0]) : [];
        _vendors = res[1] is List ? List<Map<String, dynamic>>.from(res[1]) : [];
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load accounts: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openCustomerDialog({Map<String, dynamic>? existing}) async {
    final nameCtrl = TextEditingController(text: existing?['name']?.toString() ?? '');
    final addrCtrl = TextEditingController(text: existing?['address']?.toString() ?? '');
    final phoneCtrl = TextEditingController(text: existing?['contactNo']?.toString() ?? '');
    String cType = (existing?['customerType'] ?? 'Retailer').toString();

    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          title: Text(existing == null ? 'New Customer Account' : 'Edit Customer #${existing['accountNo']}'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Customer Name *')),
                const SizedBox(height: 10),
                TextField(controller: addrCtrl, decoration: const InputDecoration(labelText: 'Address / Location')),
                const SizedBox(height: 10),
                TextField(controller: phoneCtrl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Contact Number')),
                const SizedBox(height: 12),
                SegmentedButton<String>(
                  segments: const [
                    ButtonSegment(value: 'Retailer', label: Text('Retailer')),
                    ButtonSegment(value: 'Wholesaler', label: Text('Wholesaler')),
                  ],
                  selected: {cType == 'Wholesaler' ? 'Wholesaler' : 'Retailer'},
                  onSelectionChanged: (s) => setD(() => cType = s.first),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            ElevatedButton(
              onPressed: () async {
                if (nameCtrl.text.trim().isEmpty) {
                  showAppSnack(ctx, 'Name is required.', isError: true);
                  return;
                }
                final app = context.read<AppProvider>();
                final body = {
                  'name': nameCtrl.text.trim(),
                  'address': addrCtrl.text.trim().isEmpty ? 'Local Wholesale Market' : addrCtrl.text.trim(),
                  'contactNo': phoneCtrl.text.trim().isEmpty ? 'N/A' : phoneCtrl.text.trim(),
                  'customerType': cType,
                };
                try {
                  if (existing == null) {
                    await app.api.post('/customers', body: body);
                  } else {
                    await app.api.put('/customers/${existing['id']}', body: body);
                  }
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
      ),
    );
  }

  Future<void> _openVendorDialog() async {
    final nameCtrl = TextEditingController();
    final areaCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();

    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('New Vendor Registration'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Vendor Name *')),
              const SizedBox(height: 10),
              TextField(controller: areaCtrl, decoration: const InputDecoration(labelText: 'Area / Market')),
              const SizedBox(height: 10),
              TextField(controller: phoneCtrl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Contact Number')),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () async {
              if (nameCtrl.text.trim().isEmpty) return;
              try {
                await context.read<AppProvider>().api.post('/vendors', body: {
                  'name': nameCtrl.text.trim(),
                  'area': areaCtrl.text.trim().isEmpty ? 'Main Wholesale Market' : areaCtrl.text.trim(),
                  'contactNo': phoneCtrl.text.trim().isEmpty ? 'N/A' : phoneCtrl.text.trim(),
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

  Future<void> _deleteCustomer(Map<String, dynamic> c) async {
    if (Fmt.intVal(c['accountNo']) == 1) {
      showAppSnack(context, 'Default Counter Sale Account #1 cannot be deleted.', isError: true);
      return;
    }
    try {
      await context.read<AppProvider>().api.delete('/customers/${c['id']}');
      _loadData();
    } catch (e) {
      if (mounted) showAppSnack(context, 'Delete failed: $e', isError: true);
    }
  }

  Future<void> _deleteVendor(Map<String, dynamic> v) async {
    if (Fmt.intVal(v['vendorNo']) == 1) {
      showAppSnack(context, 'Default General Vendor #1 cannot be deleted.', isError: true);
      return;
    }
    try {
      await context.read<AppProvider>().api.delete('/vendors/${v['id']}');
      _loadData();
    } catch (e) {
      if (mounted) showAppSnack(context, 'Delete failed: $e', isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Customers & Vendors'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _loadData)],
        bottom: TabBar(
          controller: _tabCtrl,
          tabs: [
            Tab(text: 'Customers (${_customers.length})'),
            Tab(text: 'Vendors (${_vendors.length})'),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _tabCtrl.index == 0 ? _openCustomerDialog() : _openVendorDialog(),
        icon: const Icon(Icons.person_add),
        label: Text(_tabCtrl.index == 0 ? 'Add Customer' : 'Add Vendor'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabCtrl,
              children: [
                _customers.isEmpty
                    ? const EmptyState(icon: Icons.people_outline, title: 'No customers found')
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(12, 12, 12, 80),
                        itemCount: _customers.length,
                        itemBuilder: (_, i) {
                          final c = _customers[i];
                          final accNo = Fmt.intVal(c['accountNo']);
                          final isWhole = (c['customerType'] ?? 'Retailer').toString().toLowerCase().contains('wholesale');
                          return Card(
                            margin: const EdgeInsets.only(bottom: 8),
                            child: ListTile(
                              onTap: () => _openCustomerDialog(existing: c),
                              leading: CircleAvatar(
                                backgroundColor: AppColors.primary.withValues(alpha: 0.15),
                                child: Text('#$accNo', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
                              ),
                              title: Text(c['name'] ?? '', style: const TextStyle(fontWeight: FontWeight.w800)),
                              subtitle: Text('${c['address'] ?? '-'} • ${c['contactNo'] ?? 'N/A'}', style: const TextStyle(fontSize: 12)),
                              trailing: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  StatusBadge(text: isWhole ? 'Wholesaler' : 'Retailer', color: isWhole ? AppColors.amber : AppColors.purple),
                                  if (accNo != 1)
                                    IconButton(
                                      icon: const Icon(Icons.delete_outline, color: AppColors.rose, size: 20),
                                      onPressed: () => _deleteCustomer(c),
                                    ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                _vendors.isEmpty
                    ? const EmptyState(icon: Icons.store_outlined, title: 'No vendors found')
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(12, 12, 12, 80),
                        itemCount: _vendors.length,
                        itemBuilder: (_, i) {
                          final v = _vendors[i];
                          final vNo = Fmt.intVal(v['vendorNo']);
                          return Card(
                            margin: const EdgeInsets.only(bottom: 8),
                            child: ListTile(
                              leading: CircleAvatar(
                                backgroundColor: AppColors.indigo.withValues(alpha: 0.15),
                                child: Text('#$vNo', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
                              ),
                              title: Text(v['name'] ?? '', style: const TextStyle(fontWeight: FontWeight.w800)),
                              subtitle: Text('${v['area'] ?? '-'} • ${v['contactNo'] ?? 'N/A'}', style: const TextStyle(fontSize: 12)),
                              trailing: vNo == 1
                                  ? const StatusBadge(text: 'Default General', color: AppColors.primaryLight)
                                  : IconButton(
                                      icon: const Icon(Icons.delete_outline, color: AppColors.rose, size: 20),
                                      onPressed: () => _deleteVendor(v),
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

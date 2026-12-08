import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../core/widgets/date_filter_bar.dart';
import '../../providers/app_provider.dart';
import 'sale_invoice_screen.dart';

class OrdersPortalScreen extends StatefulWidget {
  const OrdersPortalScreen({super.key});

  @override
  State<OrdersPortalScreen> createState() => _OrdersPortalScreenState();
}

class _OrdersPortalScreenState extends State<OrdersPortalScreen> {
  bool _loading = true;
  List<Map<String, dynamic>> _orders = [];
  String _filter = 'ALL';
  String _dateFilter = 'all';
  DateTime? _customDate;

  @override
  void initState() {
    super.initState();
    _loadOrders();
  }

  Future<void> _loadOrders() async {
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final res = await app.api.get('/orders');
      setState(() {
        _orders = res is List ? List<Map<String, dynamic>>.from(res) : [];
      });
      app.refreshSessionData();
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load orders: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _createOrderDialog() async {
    final app = context.read<AppProvider>();
    final custCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final bookerCtrl = TextEditingController(text: app.currentUser?['fullName']?.toString() ?? 'Booker');
    final notesCtrl = TextEditingController();
    List<Map<String, dynamic>> prods = [];
    final List<Map<String, dynamic>> selectedItems = [];

    try {
      final res = await app.api.get('/products');
      if (res is List) prods = List<Map<String, dynamic>>.from(res);
    } catch (_) {}

    if (!mounted) return;
    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => Padding(
          padding: EdgeInsets.only(left: 16, right: 16, top: 16, bottom: MediaQuery.of(ctx).viewInsets.bottom + 16),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('New Booking Order', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                const SizedBox(height: 12),
                TextField(controller: custCtrl, decoration: const InputDecoration(labelText: 'Customer Name *')),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(child: TextField(controller: phoneCtrl, decoration: const InputDecoration(labelText: 'Phone'))),
                    const SizedBox(width: 8),
                    Expanded(child: TextField(controller: bookerCtrl, decoration: const InputDecoration(labelText: 'Booker Name'))),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(controller: notesCtrl, decoration: const InputDecoration(labelText: 'Order Notes')),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: '+ Add Product to Order'),
                  items: prods.map((p) {
                    return DropdownMenuItem(
                      value: p['id'].toString(),
                      child: Text('${p['name']} (${Fmt.money(p['tradePrice'])})'),
                    );
                  }).toList(),
                  onChanged: (id) {
                    if (id == null) return;
                    final p = prods.firstWhere((e) => e['id'].toString() == id);
                    setSheet(() {
                      selectedItems.add({
                        'productId': p['id'],
                        'productCode': p['productCode'] ?? '',
                        'productName': p['name'] ?? '',
                        'quantity': 1,
                        'stp': Fmt.numVal(p['tradePrice'] ?? p['retailPrice']),
                      });
                    });
                  },
                ),
                const SizedBox(height: 8),
                ...selectedItems.asMap().entries.map((entry) {
                  final i = entry.key;
                  final it = entry.value;
                  return ListTile(
                    dense: true,
                    title: Text(it['productName'].toString()),
                    subtitle: Text('Rate: ${Fmt.money(it['stp'])}'),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton(
                          icon: const Icon(Icons.remove_circle_outline, size: 18),
                          onPressed: () => setSheet(() {
                            if (it['quantity'] > 1) {
                              it['quantity']--;
                            } else {
                              selectedItems.removeAt(i);
                            }
                          }),
                        ),
                        Text('${it['quantity']}'),
                        IconButton(
                          icon: const Icon(Icons.add_circle_outline, size: 18),
                          onPressed: () => setSheet(() => it['quantity']++),
                        ),
                      ],
                    ),
                  );
                }),
                const SizedBox(height: 12),
                ElevatedButton(
                  onPressed: () async {
                    if (selectedItems.isEmpty) {
                      showAppSnack(ctx, 'Add at least 1 item.', isError: true);
                      return;
                    }
                    try {
                      final cust = custCtrl.text.trim().isEmpty ? 'Market Booker Customer' : custCtrl.text.trim();
                      final res = await app.api.postWithOfflineQueue(
                        '/orders',
                        offlineLabel: 'Booking Order ($cust)',
                        body: {
                          'customerName': cust,
                          'customerPhone': phoneCtrl.text.trim(),
                          'bookerName': bookerCtrl.text.trim(),
                          'notes': notesCtrl.text.trim(),
                          'items': selectedItems,
                        },
                      );
                      if (ctx.mounted) {
                        Navigator.pop(ctx);
                        if (res is Map && res['queuedOffline'] == true) {
                          showAppSnack(ctx, 'Saved offline — tap Sync Now when WiFi reconnects.');
                        }
                      }
                      _loadOrders();
                    } catch (e) {
                      if (ctx.mounted) showAppSnack(ctx, 'Failed: $e', isError: true);
                    }
                  },
                  child: const Text('Submit Booking Order'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _updateStatus(String id, String status) async {
    try {
      final app = context.read<AppProvider>();
      await app.api.patch('/orders/$id/status', body: {'status': status});
      _loadOrders();
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed: $e', isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final filtered = _orders.where((o) {
      final stMatch = _filter == 'ALL' || (o['status'] ?? 'PENDING').toString().toUpperCase() == _filter;
      if (!stMatch) return false;
      return DateFilterBar.matches(o['createdAt'] ?? o['orderDate'], _dateFilter, _customDate);
    }).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Digital Booking Orders'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _loadOrders)],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _createOrderDialog,
        icon: const Icon(Icons.add_shopping_cart),
        label: const Text('New Order'),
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
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
            child: Row(
              children: ['ALL', 'PENDING', 'BILLED', 'CANCELLED'].map((s) {
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(s),
                    selected: _filter == s,
                    onSelected: (_) => setState(() => _filter = s),
                  ),
                );
              }).toList(),
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : filtered.isEmpty
                    ? const EmptyState(icon: Icons.shopping_bag_outlined, title: 'No orders found for selected filter')
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(12, 4, 12, 80),
                        itemCount: filtered.length,
                        itemBuilder: (_, i) {
                          final o = filtered[i];
                          final st = (o['status'] ?? 'PENDING').toString().toUpperCase();
                          final color = st == 'BILLED'
                              ? AppColors.emerald
                              : st == 'CANCELLED'
                                  ? AppColors.rose
                                  : AppColors.amber;
                          return Card(
                            margin: const EdgeInsets.only(bottom: 10),
                            child: Container(
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(16),
                                border: Border(left: BorderSide(color: color, width: 4)),
                              ),
                              padding: const EdgeInsets.all(14),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(o['orderNo'] ?? '', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                                      StatusBadge(text: st, color: color),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text('${o['customerName'] ?? ''} • Booker: ${o['bookerName'] ?? '-'}'),
                                  Text(
                                    Fmt.dateTime(o['createdAt'] ?? o['orderDate']),
                                    style: TextStyle(fontSize: 11.5, color: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.6)),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    '${o['totalItems'] ?? (o['items'] as List?)?.length ?? 0} items • ${Fmt.money(o['totalAmount'], symbol: app.currencySymbol)}',
                                    style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.primaryLight),
                                  ),
                                  if (st == 'PENDING') ...[
                                    const SizedBox(height: 10),
                                    Row(
                                      children: [
                                        Expanded(
                                          child: ElevatedButton.icon(
                                            icon: const Icon(Icons.receipt, size: 16),
                                            label: const Text('Convert to Invoice'),
                                            onPressed: () async {
                                              final res = await Navigator.push<bool>(
                                                context,
                                                MaterialPageRoute(builder: (_) => SaleInvoiceScreen(preloadedOrder: o)),
                                              );
                                              if (res == true) _loadOrders();
                                            },
                                          ),
                                        ),
                                        const SizedBox(width: 8),
                                        OutlinedButton(
                                          onPressed: () => _updateStatus(o['id'].toString(), 'CANCELLED'),
                                          child: const Text('Cancel', style: TextStyle(color: AppColors.rose)),
                                        ),
                                      ],
                                    ),
                                  ],
                                ],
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

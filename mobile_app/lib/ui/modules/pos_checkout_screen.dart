import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../providers/app_provider.dart';

class PosCheckoutScreen extends StatefulWidget {
  const PosCheckoutScreen({super.key});

  @override
  State<PosCheckoutScreen> createState() => _PosCheckoutScreenState();
}

class _PosCheckoutScreenState extends State<PosCheckoutScreen> {
  final _searchCtrl = TextEditingController();
  bool _loading = true;
  bool _submitting = false;

  List<Map<String, dynamic>> _products = [];
  List<Map<String, dynamic>> _customers = [];
  Map<String, double> _customerBalances = {};
  Map<String, dynamic>? _selectedCustomer;
  Map<String, dynamic>? _activeProduct;
  final List<Map<String, dynamic>> _cart = [];

  int _nextInvoiceNo = 1;
  double _dayProfit = 0.0;
  bool _showProfit = false;

  String _paymentMethod = 'Cash';
  final _recCtrl = TextEditingController(text: '0.00');
  final _cashSplitCtrl = TextEditingController();
  final _bankSplitCtrl = TextEditingController();
  final _bankRefCtrl = TextEditingController();
  final _salesmanCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    _recCtrl.dispose();
    _cashSplitCtrl.dispose();
    _bankSplitCtrl.dispose();
    _bankRefCtrl.dispose();
    _salesmanCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      if (_salesmanCtrl.text.isEmpty) {
        _salesmanCtrl.text = (app.currentUser?['fullName'] ?? 'Counter Cashier').toString();
      }
      final results = await Future.wait([
        app.api.get('/products'),
        app.api.get('/customers'),
        app.api.get('/accounts/customer-aging').catchError((_) => []),
        app.api.get('/invoices').catchError((_) => []),
        app.api.get('/invoices/profit-summary', query: {
          'startDate': Fmt.isoDate(DateTime.now()),
          'endDate': Fmt.isoDate(DateTime.now()),
        }).catchError((_) => {}),
      ]);

      final prods = results[0] is List ? List<Map<String, dynamic>>.from(results[0]) : <Map<String, dynamic>>[];
      final custs = results[1] is List ? List<Map<String, dynamic>>.from(results[1]) : <Map<String, dynamic>>[];
      final aging = results[2] is List ? List<Map<String, dynamic>>.from(results[2]) : <Map<String, dynamic>>[];
      final invs = results[3] is List ? List<Map<String, dynamic>>.from(results[3]) : <Map<String, dynamic>>[];
      final profitSum = results[4] is Map<String, dynamic> ? results[4] as Map<String, dynamic> : <String, dynamic>{};

      final balMap = <String, double>{};
      for (final a in aging) {
        final id = a['id']?.toString();
        if (id != null) {
          balMap[id] = Fmt.numVal(a['currentBalance'] ?? a['netOutstanding'] ?? a['balance'] ?? a['netBalance']);
        }
      }

      int maxInv = 0;
      for (final inv in invs) {
        final n = int.tryParse((inv['invoiceNo'] ?? '').toString()) ?? 0;
        if (n > maxInv && n < 1000000) maxInv = n;
      }

      setState(() {
        _products = prods;
        _customers = custs;
        _customerBalances = balMap;
        _nextInvoiceNo = maxInv + 1;
        _dayProfit = Fmt.numVal(profitSum['grossProfit'] ?? profitSum['totalProfit']);
        if (custs.isNotEmpty && _selectedCustomer == null) {
          _selectedCustomer = custs.firstWhere(
            (c) => Fmt.intVal(c['accountNo']) == 1,
            orElse: () => custs.first,
          );
        }
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load POS data: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  bool get _isWholesaler {
    final t = (_selectedCustomer?['customerType'] ?? 'Retailer').toString().toLowerCase().trim();
    return t == 'wholesaler' || t == 'wholesale';
  }

  bool get _isCounter1 => Fmt.intVal(_selectedCustomer?['accountNo']) == 1;

  double get _prevBalance {
    final id = _selectedCustomer?['id']?.toString();
    return id != null ? (_customerBalances[id] ?? 0.0) : 0.0;
  }

  double _unitPriceFor(Map<String, dynamic> p) {
    if (_isWholesaler) {
      final tp = Fmt.numVal(p['tradePrice'] ?? p['wholesalePrice'] ?? p['purchasePrice'] ?? p['costPrice']);
      return tp > 0 ? tp : Fmt.numVal(p['retailPrice']);
    }
    return Fmt.numVal(p['retailPrice'] ?? p['mrp'] ?? p['tradePrice']);
  }

  void _repriceCartForCustomer() {
    for (final item in _cart) {
      final prod = _products.firstWhere((p) => p['id'] == item['productId'], orElse: () => item);
      item['stp'] = _unitPriceFor(prod);
      _recalcLine(item);
    }
    if (_isCounter1) {
      _recCtrl.text = _cartTotal.toStringAsFixed(2);
    } else {
      _recCtrl.text = '0.00';
    }
    setState(() {});
  }

  void _recalcLine(Map<String, dynamic> item) {
    final qty = Fmt.intVal(item['quantity'], 1);
    final stp = Fmt.numVal(item['stp']);
    final disc = Fmt.numVal(item['discount']);
    final tax = Fmt.numVal(item['salesTax']);
    final afterDisc = (stp * qty) * (1 - disc / 100);
    item['netAmount'] = double.parse((afterDisc + (afterDisc * tax / 100)).toStringAsFixed(2));
  }

  double get _cartTotal => _cart.fold(0.0, (sum, i) => sum + Fmt.numVal(i['netAmount']));

  double get _invoiceProfit {
    double profit = 0.0;
    for (final i in _cart) {
      final qty = Fmt.intVal(i['quantity'], 1) + Fmt.intVal(i['bonus']);
      final net = Fmt.numVal(i['netAmount']);
      final cost = Fmt.numVal(i['costPrice']) * qty;
      profit += (net - cost);
    }
    return profit;
  }

  double get _lastItemProfit {
    if (_cart.isEmpty) return 0.0;
    final i = _cart.last;
    final qty = Fmt.intVal(i['quantity'], 1) + Fmt.intVal(i['bonus']);
    return Fmt.numVal(i['netAmount']) - (Fmt.numVal(i['costPrice']) * qty);
  }

  bool get _hasLossItem {
    for (final i in _cart) {
      final qty = Fmt.intVal(i['quantity'], 1) + Fmt.intVal(i['bonus']);
      final net = Fmt.numVal(i['netAmount']);
      final cost = Fmt.numVal(i['costPrice']) * qty;
      if (net < cost) return true;
    }
    return _invoiceProfit < 0;
  }

  Future<void> _toggleProfitVisibility() async {
    if (_showProfit) {
      setState(() => _showProfit = false);
      showAppSnack(context, 'Profit display turned OFF.');
      return;
    }

    final passCtrl = TextEditingController();
    bool verifying = false;
    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          title: const Row(
            children: [
              Icon(Icons.lock_outline, color: AppColors.amber),
              SizedBox(width: 8),
              Text('Unlock Profit View'),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('Enter your account password to show profit & cost prices.', style: TextStyle(fontSize: 13)),
              const SizedBox(height: 12),
              TextField(
                controller: passCtrl,
                obscureText: true,
                autofocus: true,
                decoration: const InputDecoration(
                  labelText: 'Account Password',
                  prefixIcon: Icon(Icons.password),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            ElevatedButton(
              onPressed: verifying
                  ? null
                  : () async {
                      final pwd = passCtrl.text.trim();
                      if (pwd.isEmpty) {
                        showAppSnack(ctx, 'Password is required.', isError: true);
                        return;
                      }
                      setD(() => verifying = true);
                      try {
                        final app = context.read<AppProvider>();
                        final identifier = (app.currentUser?['username'] ?? app.currentUser?['email'] ?? '').toString();
                        await app.api.post('/users/login', body: {
                          'username': identifier,
                          'email': identifier,
                          'password': pwd,
                        });
                        if (mounted) {
                          setState(() => _showProfit = true);
                        }
                        if (ctx.mounted) Navigator.pop(ctx);
                        if (mounted) showAppSnack(context, 'Profit display unlocked.');
                      } catch (_) {
                        if (ctx.mounted) showAppSnack(ctx, 'Incorrect password.', isError: true);
                      } finally {
                        if (ctx.mounted) setD(() => verifying = false);
                      }
                    },
              child: Text(verifying ? 'Checking...' : 'Unlock'),
            ),
          ],
        ),
      ),
    );
  }

  Future<bool> _confirmLossWarning(String message) async {
    final res = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Row(
          children: [
            Icon(Icons.warning_amber_rounded, color: AppColors.rose),
            SizedBox(width: 8),
            Text('Loss Warning!', style: TextStyle(color: AppColors.rose)),
          ],
        ),
        content: Text(message),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Fix Price')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.rose),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Proceed Anyway'),
          ),
        ],
      ),
    );
    return res == true;
  }

  void _openLineEntryModal(Map<String, dynamic> prod, {int? editIndex}) async {
    final existing = editIndex != null ? _cart[editIndex] : null;
    final defaultPrice = existing != null ? Fmt.numVal(existing['stp']) : _unitPriceFor(prod);
    final costPrice = existing != null
        ? Fmt.numVal(existing['costPrice'])
        : Fmt.numVal(prod['costPrice'] ?? prod['purchasePrice'] ?? defaultPrice * 0.85);

    List<Map<String, dynamic>> batches = [];
    try {
      final bRes = await context.read<AppProvider>().api.get('/products/${prod['id']}/batches');
      if (bRes is List) batches = List<Map<String, dynamic>>.from(bRes);
    } catch (_) {}

    if (!mounted) return;
    final batchCtrl = TextEditingController(text: '${existing?['batchNo'] ?? prod['batchNo'] ?? 'B-101'}');
    final stpCtrl = TextEditingController(text: defaultPrice.toStringAsFixed(2));
    final qtyCtrl = TextEditingController(text: '${existing?['quantity'] ?? 1}');
    final bonCtrl = TextEditingController(text: '${existing?['bonus'] ?? 0}');
    final staxCtrl = TextEditingController(text: '${existing?['salesTax'] ?? 0}');
    final discCtrl = TextEditingController(text: '${existing?['discount'] ?? 0}');

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) {
          final app = context.read<AppProvider>();
          final sym = app.currencySymbol;
          final stock = Fmt.intVal(prod['stockQuantity']);
          final q = Fmt.intVal(qtyCtrl.text, 1);
          final b = Fmt.intVal(bonCtrl.text);
          final stp = Fmt.numVal(stpCtrl.text);
          final d = Fmt.numVal(discCtrl.text);
          final t = Fmt.numVal(staxCtrl.text);
          final gross = stp * q;
          final afterDisc = gross * (1 - d / 100);
          final net = afterDisc + (afterDisc * t / 100);
          final lineProfit = net - (costPrice * (q + b));
          final stockColor = stock <= 0 ? AppColors.rose : (q + b > stock ? AppColors.amber : AppColors.emerald);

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
                                  StatusBadge(text: '#${prod['productCode'] ?? '-'}', color: AppColors.indigo),
                                  const SizedBox(width: 6),
                                  StatusBadge(
                                    text: _isWholesaler ? 'WHOLESALE TP' : 'RETAIL',
                                    color: _isWholesaler ? AppColors.amber : AppColors.purple,
                                  ),
                                ],
                              ),
                              const SizedBox(height: 6),
                              Text(
                                prod['name']?.toString() ?? 'Product',
                                style: const TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                _showProfit
                                    ? 'Retail: ${Fmt.money(prod['retailPrice'], symbol: sym)} • Cost: ${Fmt.money(costPrice, symbol: sym)}'
                                    : 'Retail: ${Fmt.money(prod['retailPrice'], symbol: sym)}',
                                style: TextStyle(fontSize: 12, color: Theme.of(ctx).colorScheme.onSurface.withValues(alpha: 0.7)),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 10),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          decoration: BoxDecoration(
                            color: stockColor.withValues(alpha: 0.14),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: stockColor.withValues(alpha: 0.45)),
                          ),
                          child: Column(
                            children: [
                              Text('STOCK', style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w800, color: stockColor)),
                              Text('$stock', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: stockColor)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (q + b > stock) ...[
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: AppColors.amber.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: AppColors.amber.withValues(alpha: 0.5)),
                      ),
                      child: Text(
                        'Note: Requested ${q + b} units exceeds available stock ($stock).',
                        style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: AppColors.amber),
                      ),
                    ),
                  ],
                  const SizedBox(height: 12),
                  if (batches.isNotEmpty) ...[
                    DropdownButtonFormField<String>(
                      isExpanded: true,
                      initialValue: batches.any((bt) => bt['batchNo'] == batchCtrl.text) ? batchCtrl.text : null,
                      decoration: const InputDecoration(
                        labelText: 'Select Available Batch',
                        prefixIcon: Icon(Icons.qr_code, size: 18),
                      ),
                      items: batches.map((bt) {
                        return DropdownMenuItem(
                          value: bt['batchNo'].toString(),
                          child: Text('${bt['batchNo']} (Qty: ${bt['quantity']} • Exp: ${Fmt.date(bt['expiryDate'])})'),
                        );
                      }).toList(),
                      onChanged: (v) {
                        if (v != null) setS(() => batchCtrl.text = v);
                      },
                    ),
                    const SizedBox(height: 10),
                  ],
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: batchCtrl,
                          decoration: const InputDecoration(
                            labelText: 'BATCH NO',
                            prefixIcon: Icon(Icons.layers_outlined, size: 18),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: stpCtrl,
                          keyboardType: TextInputType.number,
                          decoration: InputDecoration(
                            labelText: _isWholesaler ? 'SALE T.P [Wholesale]' : 'SALE T.P [Retail]',
                            prefixIcon: const Icon(Icons.sell_outlined, size: 18),
                          ),
                          onChanged: (_) => setS(() {}),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  // QTY with +/- Steppers & BON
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
                      const SizedBox(width: 10),
                      Expanded(
                        flex: 2,
                        child: TextField(
                          controller: bonCtrl,
                          keyboardType: TextInputType.number,
                          textAlign: TextAlign.center,
                          decoration: const InputDecoration(labelText: 'BONUS'),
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
                          decoration: const InputDecoration(
                            labelText: 'S.TAX %',
                            prefixIcon: Icon(Icons.account_balance_outlined, size: 18),
                          ),
                          onChanged: (_) => setS(() {}),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: discCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(
                            labelText: 'DISC %',
                            prefixIcon: Icon(Icons.percent, size: 18),
                          ),
                          onChanged: (_) => setS(() {}),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  if (lineProfit < 0)
                    Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: AppColors.rose.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: AppColors.rose),
                      ),
                      child: const Row(
                        children: [
                          Icon(Icons.warning_amber_rounded, color: AppColors.rose, size: 18),
                          SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'LOSS ALERT: Selling price is below cost price!',
                              style: TextStyle(color: AppColors.rose, fontWeight: FontWeight.w800, fontSize: 12),
                            ),
                          ),
                        ],
                      ),
                    ),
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
                            Text(
                              'Total Units: ${q + b} (${q}Q + ${b}B)',
                              style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700),
                            ),
                            Text(
                              _showProfit ? 'Item Profit: ${Fmt.money(lineProfit, symbol: sym)}' : 'Item Profit: Locked',
                              style: TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                                color: _showProfit ? (lineProfit < 0 ? AppColors.rose : AppColors.emerald) : Colors.grey,
                              ),
                            ),
                          ],
                        ),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            const Text('NET AMOUNT', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800)),
                            Text(
                              Fmt.money(net, symbol: sym),
                              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppColors.emerald),
                            ),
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
                            setState(() => _cart.removeAt(editIndex));
                            if (_isCounter1) _recCtrl.text = _cartTotal.toStringAsFixed(2);
                            Navigator.pop(ctx);
                          },
                        ),
                        const SizedBox(width: 10),
                      ],
                      Expanded(
                        child: ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 14)),
                          icon: const Icon(Icons.add_shopping_cart),
                          label: Text(editIndex == null ? 'Add to Invoice' : 'Update Line Item'),
                          onPressed: () async {
                            if (lineProfit < 0) {
                              final ok = await _confirmLossWarning(
                                'This item (${prod['name']}) is being sold at a LOSS (below cost price). Do you still want to add it?',
                              );
                              if (!ok) return;
                            }
                            final row = <String, dynamic>{
                              'productId': prod['id'],
                              'code': prod['productCode'] ?? '',
                              'name': prod['name'] ?? '',
                              'batchNo': batchCtrl.text.trim().isEmpty ? 'B-101' : batchCtrl.text.trim(),
                              'stp': stp,
                              'costPrice': costPrice,
                              'retailPrice': Fmt.numVal(prod['retailPrice']),
                              'stockQuantity': Fmt.intVal(prod['stockQuantity']),
                              'quantity': q,
                              'bonus': b,
                              'salesTax': t,
                              'discount': d,
                              'netAmount': double.parse(net.toStringAsFixed(2)),
                            };
                            setState(() {
                              _activeProduct = prod;
                              if (editIndex != null) {
                                _cart[editIndex] = row;
                              } else {
                                _cart.add(row);
                              }
                              if (_isCounter1) {
                                _recCtrl.text = _cartTotal.toStringAsFixed(2);
                              }
                            });
                            if (ctx.mounted) Navigator.pop(ctx);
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

  void _openProductPicker() {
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
        builder: (ctx, setS) {
          final q = qCtrl.text.trim().toLowerCase();
          final matches = q.isEmpty
              ? _products
              : _products.where((p) {
                  return (p['name'] ?? '').toString().toLowerCase().contains(q) ||
                      (p['productCode'] ?? '').toString().toLowerCase().contains(q) ||
                      (p['genericName'] ?? '').toString().toLowerCase().contains(q) ||
                      (p['barcode'] ?? '').toString().toLowerCase().contains(q);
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
                          const Text('Select Product', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                          Text(
                            '${matches.length} item(s) available',
                            style: TextStyle(fontSize: 11.5, color: Theme.of(ctx).colorScheme.onSurface.withValues(alpha: 0.6)),
                          ),
                        ],
                      ),
                      StatusBadge(
                        text: _isWholesaler ? 'WHOLESALE TP' : 'RETAIL PRICE',
                        color: _isWholesaler ? AppColors.amber : AppColors.purple,
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(14, 4, 14, 10),
                  child: AppSearchField(
                    controller: qCtrl,
                    hint: 'Search name, code, formula/salt, barcode...',
                    onChanged: (_) => setS(() {}),
                  ),
                ),
                Expanded(
                  child: matches.isEmpty
                      ? const EmptyState(icon: Icons.search_off, title: 'No matching products')
                      : ListView.builder(
                          padding: const EdgeInsets.fromLTRB(14, 0, 14, 16),
                          itemCount: matches.length,
                          itemBuilder: (_, i) {
                            final p = matches[i];
                            final price = _unitPriceFor(p);
                            final stock = Fmt.intVal(p['stockQuantity']);
                            final minStock = Fmt.intVal(p['minStock'], 10);
                            final qtyColor = stock <= 0
                                ? AppColors.rose
                                : stock <= minStock
                                    ? AppColors.amber
                                    : AppColors.emerald;
                            final salt = (p['genericName'] ?? '').toString().trim();

                            return Card(
                              margin: const EdgeInsets.only(bottom: 10),
                              child: InkWell(
                                borderRadius: BorderRadius.circular(16),
                                onTap: () {
                                  Navigator.pop(ctx);
                                  _openLineEntryModal(p);
                                },
                                child: Padding(
                                  padding: const EdgeInsets.all(12),
                                  child: Row(
                                    crossAxisAlignment: CrossAxisAlignment.center,
                                    children: [
                                      // Prominent Stock / QTY Badge on the left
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
                                            Text(
                                              'QTY',
                                              style: TextStyle(
                                                fontSize: 9.5,
                                                fontWeight: FontWeight.w800,
                                                color: qtyColor,
                                                letterSpacing: 0.5,
                                              ),
                                            ),
                                            const SizedBox(height: 2),
                                            Text(
                                              '$stock',
                                              style: TextStyle(
                                                fontSize: 18,
                                                fontWeight: FontWeight.w900,
                                                color: qtyColor,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                      const SizedBox(width: 12),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              p['name'] ?? '',
                                              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14.5),
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                            const SizedBox(height: 4),
                                            Wrap(
                                              spacing: 6,
                                              runSpacing: 4,
                                              children: [
                                                StatusBadge(text: '#${p['productCode'] ?? '-'}', color: AppColors.indigo),
                                                StatusBadge(text: 'Batch: ${p['batchNo'] ?? 'B-101'}', color: AppColors.cyan),
                                              ],
                                            ),
                                            if (salt.isNotEmpty) ...[
                                              const SizedBox(height: 4),
                                              Text(
                                                'Formula: $salt',
                                                style: TextStyle(
                                                  fontSize: 11.5,
                                                  color: Theme.of(ctx).colorScheme.onSurface.withValues(alpha: 0.65),
                                                ),
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                              ),
                                            ],
                                          ],
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      Column(
                                        crossAxisAlignment: CrossAxisAlignment.end,
                                        children: [
                                          Text(
                                            Fmt.money(price, symbol: sym),
                                            style: const TextStyle(
                                              fontWeight: FontWeight.w900,
                                              fontSize: 15,
                                              color: AppColors.primaryLight,
                                            ),
                                          ),
                                          const SizedBox(height: 4),
                                          Text(
                                            _isWholesaler ? 'Wholesale TP' : 'Retail Price',
                                            style: TextStyle(
                                              fontSize: 10,
                                              fontWeight: FontWeight.w700,
                                              color: _isWholesaler ? AppColors.amber : AppColors.purple,
                                            ),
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
              ],
            ),
          );
        },
      ),
    );
  }

  Future<void> _submitCheckout() async {
    if (_cart.isEmpty) {
      showAppSnack(context, 'Add at least one line item first.', isError: true);
      return;
    }

    final total = _cartTotal;
    double paidAmt = total;
    double cashPaid = 0;
    double bankPaid = 0;

    if (!_isCounter1 && _paymentMethod != 'Split') {
      paidAmt = _recCtrl.text.trim().isEmpty ? total : Fmt.numVal(_recCtrl.text);
      if (_paymentMethod == 'Cash') cashPaid = paidAmt;
      if (_paymentMethod == 'BankTransfer') bankPaid = paidAmt;
    } else if (_paymentMethod == 'Split') {
      cashPaid = Fmt.numVal(_cashSplitCtrl.text);
      bankPaid = Fmt.numVal(_bankSplitCtrl.text);
      paidAmt = cashPaid + bankPaid;
    } else {
      cashPaid = total;
    }

    setState(() => _submitting = true);
    try {
      final app = context.read<AppProvider>();
      final custName = _selectedCustomer?['name'] ?? 'Counter Sale';
      final res = await app.api.postWithOfflineQueue(
        '/invoices',
        offlineLabel: 'POS Sale ($custName • ${Fmt.money(total, symbol: app.currencySymbol)})',
        body: {
          'customerId': _selectedCustomer?['id'],
          'customerCode': _selectedCustomer?['accountNo'] ?? 1,
          'customerName': custName,
          'customerAddress': _selectedCustomer?['address'] ?? 'Local Wholesale Market',
          'salesman': _salesmanCtrl.text.trim().isEmpty ? 'Counter Cashier' : _salesmanCtrl.text.trim(),
          'totalAmount': double.parse(total.toStringAsFixed(2)),
          'paymentMethod': _isCounter1 ? 'Cash' : _paymentMethod,
          'paidAmount': double.parse(paidAmt.toStringAsFixed(2)),
          'cashPaid': double.parse(cashPaid.toStringAsFixed(2)),
          'bankPaid': double.parse(bankPaid.toStringAsFixed(2)),
          'bankRef': _bankRefCtrl.text.trim(),
          'items': _cart,
        },
      );

      final isOfflineQueued = res is Map && res['queuedOffline'] == true;
      final invNo = isOfflineQueued
          ? 'OFFLINE-$_nextInvoiceNo'
          : (res['invoiceNo']?.toString() ?? '$_nextInvoiceNo');
      if (mounted) {
        Navigator.pop(context);
        showDialog(
          context: context,
          builder: (ctx) => AlertDialog(
            title: Row(
              children: [
                Icon(
                  isOfflineQueued ? Icons.cloud_upload_outlined : Icons.check_circle,
                  color: isOfflineQueued ? AppColors.amber : AppColors.emerald,
                ),
                const SizedBox(width: 8),
                Text(isOfflineQueued ? 'Saved Offline' : 'Invoice Saved'),
              ],
            ),
            content: Text(
              isOfflineQueued
                  ? 'No WiFi detected. Invoice queued offline ($invNo).\nCustomer: $custName\nG. Total: ${Fmt.money(total, symbol: app.currencySymbol)}\n\nTap "Sync Now" on the Dashboard or More menu once WiFi reconnects.'
                  : 'Invoice #$invNo saved!\nCustomer: $custName\nG. Total: ${Fmt.money(total, symbol: app.currencySymbol)}\nReceived: ${Fmt.money(paidAmt, symbol: app.currencySymbol)}',
            ),
            actions: [
              ElevatedButton(onPressed: () => Navigator.pop(ctx), child: const Text('OK')),
            ],
          ),
        );
      }
      setState(() {
        _cart.clear();
        _activeProduct = null;
        _recCtrl.text = '0.00';
        _cashSplitCtrl.clear();
        _bankSplitCtrl.clear();
        _bankRefCtrl.clear();
      });
      _loadData();
    } catch (e) {
      if (mounted) showAppSnack(context, 'Save failed: $e', isError: true);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  void _openSaveAndPaySheet() async {
    if (_cart.isEmpty) {
      showAppSnack(context, 'Add at least one line item first.', isError: true);
      return;
    }
    if (_hasLossItem) {
      final ok = await _confirmLossWarning(
        'WARNING: This invoice has item(s) being sold at a LOSS (below cost price). Are you sure you want to continue?',
      );
      if (!ok || !mounted) return;
    }
    final total = _cartTotal;
    if (_isCounter1) {
      _recCtrl.text = total.toStringAsFixed(2);
    } else if (_recCtrl.text.trim().isEmpty) {
      _recCtrl.text = '0.00';
    }
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) {
          final app = context.read<AppProvider>();
          final sym = app.currencySymbol;
          final recVal = _isCounter1 ? total : Fmt.numVal(_recCtrl.text);
          final newBal = _prevBalance + total - recVal;

          return Padding(
            padding: EdgeInsets.only(left: 16, right: 16, top: 16, bottom: MediaQuery.of(ctx).viewInsets.bottom + 16),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text('Save & Pay — Inv #$_nextInvoiceNo', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(child: StatCard(label: 'Prev Bal', value: Fmt.money(_prevBalance, symbol: sym), color: AppColors.amber, icon: Icons.history)),
                      const SizedBox(width: 8),
                      Expanded(child: StatCard(label: 'Live Bill', value: Fmt.money(total, symbol: sym), color: AppColors.primaryLight, icon: Icons.receipt)),
                    ],
                  ),
                  const SizedBox(height: 10),
                  if (!_isCounter1) ...[
                    SegmentedButton<String>(
                      segments: const [
                        ButtonSegment(value: 'Cash', label: Text('Cash')),
                        ButtonSegment(value: 'BankTransfer', label: Text('Bank')),
                        ButtonSegment(value: 'Split', label: Text('Split')),
                      ],
                      selected: {_paymentMethod},
                      onSelectionChanged: (s) => setS(() => _paymentMethod = s.first),
                    ),
                    const SizedBox(height: 10),
                    if (_paymentMethod == 'Split') ...[
                      Row(
                        children: [
                          Expanded(child: TextField(controller: _cashSplitCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Cash Paid'))),
                          const SizedBox(width: 8),
                          Expanded(child: TextField(controller: _bankSplitCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Bank Paid'))),
                        ],
                      ),
                      const SizedBox(height: 8),
                      TextField(controller: _bankRefCtrl, decoration: const InputDecoration(labelText: 'Bank Ref / TID')),
                    ] else ...[
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _recCtrl,
                              keyboardType: TextInputType.number,
                              decoration: const InputDecoration(labelText: 'REC (0 = Unpaid / Credit)'),
                              onChanged: (_) => setS(() {}),
                            ),
                          ),
                          const SizedBox(width: 8),
                          OutlinedButton(
                            onPressed: () => setS(() => _recCtrl.text = '0.00'),
                            child: const Text('Unpaid'),
                          ),
                          const SizedBox(width: 4),
                          OutlinedButton(
                            onPressed: () => setS(() => _recCtrl.text = total.toStringAsFixed(2)),
                            child: const Text('Full'),
                          ),
                        ],
                      ),
                      if (_paymentMethod == 'BankTransfer') ...[
                        const SizedBox(height: 8),
                        TextField(controller: _bankRefCtrl, decoration: const InputDecoration(labelText: 'Bank Ref / TID')),
                      ],
                    ],
                  ] else
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(color: AppColors.emerald.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(10)),
                      child: const Text('Counter Sale #1 is settled 100% in Cash.'),
                    ),
                  const SizedBox(height: 10),
                  Text('NEW BAL: ${Fmt.money(newBal, symbol: sym)}',
                      textAlign: TextAlign.right,
                      style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: AppColors.emerald)),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    icon: const Icon(Icons.save),
                    label: Text(_submitting ? 'Saving...' : 'Save & Pay'),
                    onPressed: _submitting ? null : _submitCheckout,
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final sym = app.currencySymbol;
    final liveBill = _cartTotal;
    final rec = _isCounter1 ? liveBill : Fmt.numVal(_recCtrl.text);
    final newBal = _prevBalance + liveBill - rec;

    return Scaffold(
      appBar: AppBar(
        title: Text('POS Checkout • Inv #$_nextInvoiceNo'),
        actions: [
          TextButton.icon(
            onPressed: _toggleProfitVisibility,
            icon: Icon(
              _showProfit ? Icons.visibility : Icons.visibility_off,
              size: 18,
              color: _showProfit ? AppColors.emerald : AppColors.amber,
            ),
            label: Text(
              _showProfit ? 'Profit ON' : 'Profit OFF',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w800,
                color: _showProfit ? AppColors.emerald : AppColors.amber,
              ),
            ),
          ),
          if (_cart.isNotEmpty)
            IconButton(
              tooltip: 'Clear Invoice',
              icon: const Icon(Icons.delete_sweep_outlined, color: AppColors.rose),
              onPressed: () => setState(() {
                _cart.clear();
                _activeProduct = null;
                _recCtrl.text = '0.00';
              }),
            ),
          IconButton(icon: const Icon(Icons.refresh), onPressed: _loadData),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : Column(
              children: [
                // 1. Header Card: ACC NO, Customer, Address, Type, Salesman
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
                                  initialValue: _selectedCustomer?['id']?.toString(),
                                  decoration: const InputDecoration(labelText: 'ACC NO / Customer', isDense: true),
                                  items: _customers.map((c) {
                                    return DropdownMenuItem(
                                      value: c['id'].toString(),
                                      child: Text('#${c['accountNo']} ${c['name']}'),
                                    );
                                  }).toList(),
                                  onChanged: (id) {
                                    setState(() {
                                      _selectedCustomer = _customers.firstWhere((c) => c['id'].toString() == id);
                                    });
                                    _repriceCartForCustomer();
                                  },
                                ),
                              ),
                              const SizedBox(width: 8),
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.end,
                                children: [
                                  StatusBadge(
                                    text: _isWholesaler ? 'WHOLESALER' : 'RETAILER',
                                    color: _isWholesaler ? AppColors.amber : AppColors.purple,
                                  ),
                                  const SizedBox(height: 4),
                                  StatusBadge(
                                    text: _isCounter1 ? 'CASH SALE' : 'ACCOUNT',
                                    color: AppColors.emerald,
                                  ),
                                ],
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  'Area: ${_selectedCustomer?['address'] ?? 'Local Wholesale Market'}',
                                  style: const TextStyle(fontSize: 11.5),
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                              const SizedBox(width: 8),
                              SizedBox(
                                width: 150,
                                child: TextField(
                                  controller: _salesmanCtrl,
                                  style: const TextStyle(fontSize: 12),
                                  decoration: const InputDecoration(labelText: 'Salesman', isDense: true),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                ),

                // 2. Quick Product Entry Bar
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  child: Row(
                    children: [
                      Expanded(
                        child: ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(backgroundColor: AppColors.primary),
                          icon: const Icon(Icons.search),
                          label: const Text('Add Product / Formula (F3)'),
                          onPressed: _openProductPicker,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 6),

                // 3. Cart Line Items List (with Code, Batch, Sale T.P, Qty, Bon, S.Tax, Disc, Net)
                if (_cart.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(12, 2, 12, 4),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'INVOICE ITEMS (${_cart.length})',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 0.5,
                            color: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.65),
                          ),
                        ),
                        Text(
                          'Total Units: ${_cart.fold<int>(0, (s, e) => s + Fmt.intVal(e['quantity'], 1) + Fmt.intVal(e['bonus']))}',
                          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.primaryLight),
                        ),
                      ],
                    ),
                  ),
                Expanded(
                  child: _cart.isEmpty
                      ? const EmptyState(
                          icon: Icons.shopping_cart_outlined,
                          title: 'No line items added to invoice yet',
                          subtitle: 'Tap "Add Product / Formula" above to populate items.',
                        )
                      : ListView.builder(
                          padding: const EdgeInsets.symmetric(horizontal: 10),
                          itemCount: _cart.length,
                          itemBuilder: (_, i) {
                            final it = _cart[i];
                            final q = Fmt.intVal(it['quantity'], 1);
                            final bon = Fmt.intVal(it['bonus']);
                            final stp = Fmt.numVal(it['stp']);
                            final retailP = Fmt.numVal(it['retailPrice']);
                            final discPct = Fmt.numVal(it['discount']);
                            final taxPct = Fmt.numVal(it['salesTax']);
                            final gross = stp * q;
                            final discCutAmt = gross * (discPct / 100);
                            final net = Fmt.numVal(it['netAmount']);
                            final isLoss = net < (Fmt.numVal(it['costPrice']) * (q + bon));
                            final retailOffPct = (retailP > 0 && stp < retailP)
                                ? ((retailP - stp) / retailP) * 100
                                : 0.0;

                            return Card(
                              margin: const EdgeInsets.only(bottom: 8),
                              child: InkWell(
                                borderRadius: BorderRadius.circular(16),
                                onTap: () {
                                  final p = _products.firstWhere((e) => e['id'] == it['productId'], orElse: () => it);
                                  _openLineEntryModal(p, editIndex: i);
                                },
                                child: Padding(
                                  padding: const EdgeInsets.all(12),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      // Row 1: SR# + Name + Net Amount
                                      Row(
                                        children: [
                                          Container(
                                            width: 24,
                                            height: 24,
                                            alignment: Alignment.center,
                                            decoration: BoxDecoration(
                                              color: AppColors.primary.withValues(alpha: 0.15),
                                              borderRadius: BorderRadius.circular(7),
                                            ),
                                            child: Text(
                                              '${i + 1}',
                                              style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: AppColors.primaryLight),
                                            ),
                                          ),
                                          const SizedBox(width: 8),
                                          Expanded(
                                            child: Text(
                                              '${it['name']}',
                                              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14.5),
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                          ),
                                          if (isLoss)
                                            const Padding(
                                              padding: EdgeInsets.only(right: 6),
                                              child: StatusBadge(text: 'LOSS', color: AppColors.rose),
                                            ),
                                          Column(
                                            crossAxisAlignment: CrossAxisAlignment.end,
                                            children: [
                                              if (discPct > 0)
                                                Text(
                                                  Fmt.money(gross, symbol: sym),
                                                  style: const TextStyle(
                                                    fontSize: 11,
                                                    decoration: TextDecoration.lineThrough,
                                                    color: Colors.grey,
                                                  ),
                                                ),
                                              Text(
                                                Fmt.money(net, symbol: sym),
                                                style: TextStyle(
                                                  fontWeight: FontWeight.w900,
                                                  fontSize: 15.5,
                                                  color: isLoss ? AppColors.rose : AppColors.emerald,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ],
                                      ),
                                      const SizedBox(height: 8),
                                      // Row 2: Detail badges
                                      Wrap(
                                        spacing: 6,
                                        runSpacing: 4,
                                        children: [
                                          StatusBadge(text: '#${it['code']}', color: AppColors.indigo),
                                          StatusBadge(text: 'Batch: ${it['batchNo']}', color: AppColors.cyan),
                                          StatusBadge(text: 'T.P: ${Fmt.money(stp, symbol: sym)}', color: AppColors.primaryLight),
                                          if (retailOffPct >= 0.5)
                                            StatusBadge(
                                              text: '${retailOffPct.toStringAsFixed(1)}% off MRP',
                                              color: AppColors.amber,
                                            ),
                                          StatusBadge(
                                            text: discPct > 0
                                                ? 'Disc: ${discPct.toStringAsFixed(discPct % 1 == 0 ? 0 : 1)}% (-${Fmt.money(discCutAmt, symbol: sym)})'
                                                : 'Disc: 0%',
                                            color: discPct > 0 ? AppColors.purple : Colors.grey,
                                          ),
                                          if (bon > 0) StatusBadge(text: 'Bon: $bon', color: AppColors.amber),
                                          if (taxPct > 0) StatusBadge(text: 'Tax: $taxPct%', color: AppColors.amber),
                                        ],
                                      ),
                                      const Divider(height: 16),
                                      // Row 3: Inline Qty Stepper + Edit + Remove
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
                                                        it['quantity'] = q - 1;
                                                        _recalcLine(it);
                                                      } else {
                                                        _cart.removeAt(i);
                                                      }
                                                      if (_isCounter1) _recCtrl.text = _cartTotal.toStringAsFixed(2);
                                                    });
                                                  },
                                                  child: const Padding(
                                                    padding: EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                                    child: Icon(Icons.remove, size: 16, color: AppColors.rose),
                                                  ),
                                                ),
                                                Padding(
                                                  padding: const EdgeInsets.symmetric(horizontal: 8),
                                                  child: Text(
                                                    'QTY: $q',
                                                    style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 13),
                                                  ),
                                                ),
                                                InkWell(
                                                  borderRadius: BorderRadius.circular(10),
                                                  onTap: () {
                                                    setState(() {
                                                      it['quantity'] = q + 1;
                                                      _recalcLine(it);
                                                      if (_isCounter1) _recCtrl.text = _cartTotal.toStringAsFixed(2);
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
                                            style: TextButton.styleFrom(
                                              visualDensity: VisualDensity.compact,
                                              foregroundColor: AppColors.primaryLight,
                                            ),
                                            icon: const Icon(Icons.edit_outlined, size: 16),
                                            label: const Text('Edit', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                                            onPressed: () {
                                              final p = _products.firstWhere((e) => e['id'] == it['productId'], orElse: () => it);
                                              _openLineEntryModal(p, editIndex: i);
                                            },
                                          ),
                                          IconButton(
                                            visualDensity: VisualDensity.compact,
                                            tooltip: 'Remove item',
                                            icon: const Icon(Icons.delete_outline, size: 18, color: AppColors.rose),
                                            onPressed: () {
                                              setState(() {
                                                _cart.removeAt(i);
                                                if (_isCounter1) _recCtrl.text = _cartTotal.toStringAsFixed(2);
                                              });
                                            },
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

                // 4. Bottom Profit + Stock + Live Balance + Save & Pay Footer
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: Theme.of(context).colorScheme.surface,
                    border: Border(top: BorderSide(color: Theme.of(context).dividerColor)),
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      // Stock & Profit strip
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Text(
                              _activeProduct != null
                                  ? (_showProfit
                                      ? 'Stock: ${Fmt.intVal(_activeProduct!['stockQuantity'])} • CST: ${Fmt.numVal(_activeProduct!['costPrice'])} • RTL: ${Fmt.numVal(_activeProduct!['retailPrice'])}'
                                      : 'Stock: ${Fmt.intVal(_activeProduct!['stockQuantity'])} • RTL: ${Fmt.numVal(_activeProduct!['retailPrice'])}')
                                  : (_showProfit ? 'Stock: -- • CST: -- • RTL: --' : 'Stock: -- • RTL: --'),
                              style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          if (_hasLossItem)
                            const Padding(
                              padding: EdgeInsets.only(right: 6),
                              child: StatusBadge(text: 'LOSS!', color: AppColors.rose),
                            ),
                          Text(
                            _showProfit
                                ? 'Item: ${Fmt.money(_lastItemProfit, symbol: sym)} | Inv: ${Fmt.money(_invoiceProfit, symbol: sym)} | Day: ${Fmt.money(_dayProfit, symbol: sym)}'
                                : 'Profit: Locked',
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w700,
                              color: _showProfit ? (_invoiceProfit < 0 ? AppColors.rose : AppColors.emerald) : Colors.grey,
                            ),
                          ),
                        ],
                      ),
                      const Divider(height: 12),
                      Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('PREV BAL: ${Fmt.money(_prevBalance, symbol: sym)}', style: const TextStyle(fontSize: 11)),
                                Text('NEW BAL: ${Fmt.money(newBal, symbol: sym)}', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
                              ],
                            ),
                          ),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              const Text('G. TOTAL', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700)),
                              Text(
                                Fmt.money(liveBill, symbol: sym),
                                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppColors.emerald),
                              ),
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
                    ],
                  ),
                ),
              ],
            ),
    );
  }
}

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/utils/pdf_exporter.dart';
import '../../core/widgets/common_widgets.dart';
import '../../core/widgets/date_filter_bar.dart';
import '../../providers/app_provider.dart';
import 'product_master_screen.dart';
import 'purchases_screen.dart';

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
  Map<String, dynamic> _expiryAnalysis = {};
  List<Map<String, dynamic>> _adjustments = [];
  List<Map<String, dynamic>> _requisitions = [];
  List<Map<String, dynamic>> _products = [];

  // Expiry Action Center filters
  String _selectedCompany = 'ALL';
  String _timelineFilter = 'all'; // 'all' | 'expired' | '1m' | '2m' | '3m' | '4m' | '6m' | '8m' | '12m' | 'no_expiry' | 'low_stock'
  String _adjDateFilter = 'all';
  DateTime? _adjCustomDate;
  final _expSearchCtrl = TextEditingController();
  final _manualMonthsCtrl = TextEditingController();
  final _summarySearchCtrl = TextEditingController();
  final _demandSearchCtrl = TextEditingController();
  final _detailedSearchCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(length: 5, vsync: this);
    _loadData();
  }

  @override
  void dispose() {
    _tabCtrl.dispose();
    _expSearchCtrl.dispose();
    _manualMonthsCtrl.dispose();
    _summarySearchCtrl.dispose();
    _demandSearchCtrl.dispose();
    _detailedSearchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final res = await Future.wait([
        app.api.get('/inventory/alerts'),
        app.api.get('/inventory/valuation'),
        app.api.get('/inventory/expiry-analysis'),
        app.api.get('/inventory/adjustments'),
        app.api.get('/inventory/market-requisitions'),
        app.api.get('/products'),
      ]);
      setState(() {
        _alerts = res[0] is Map<String, dynamic> ? res[0] : {};
        _valuation = res[1] is Map<String, dynamic> ? res[1] : {};
        _expiryAnalysis = res[2] is Map<String, dynamic> ? res[2] : {};
        _adjustments = res[3] is List ? List<Map<String, dynamic>>.from(res[3]) : [];
        _requisitions = res[4] is List ? List<Map<String, dynamic>>.from(res[4]) : [];
        _products = res[5] is List ? List<Map<String, dynamic>>.from(res[5]) : [];
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load inventory: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _quarantineItem(Map<String, dynamic> item) async {
    try {
      await context.read<AppProvider>().api.post('/inventory/quarantine', body: {
        'productId': item['id'],
        'reason': 'Expiry Risk Quarantine',
      });
      if (mounted) showAppSnack(context, '${item['name']} moved to Quarantine.');
      _loadData();
    } catch (e) {
      if (mounted) showAppSnack(context, 'Quarantine failed: $e', isError: true);
    }
  }

  Future<void> _openAdjustDialog() async {
    if (_products.isEmpty) return;
    Map<String, dynamic> selProd = _products.first;
    String adjType = 'AdjustmentIn';
    final qtyCtrl = TextEditingController(text: '1');
    final reasonCtrl = TextEditingController(text: 'Physical Stock Count');

    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          title: const Text('Stock Adjust / Write-Off'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                DropdownButtonFormField<String>(
                  isExpanded: true,
                  initialValue: selProd['id'].toString(),
                  decoration: const InputDecoration(labelText: 'Product'),
                  items: _products
                      .map((p) => DropdownMenuItem(value: p['id'].toString(), child: Text('${p['name']} (${p['stockQuantity']})')))
                      .toList(),
                  onChanged: (id) => setD(() => selProd = _products.firstWhere((p) => p['id'].toString() == id)),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: adjType,
                  decoration: const InputDecoration(labelText: 'Adjustment Type'),
                  items: const [
                    DropdownMenuItem(value: 'AdjustmentIn', child: Text('Add Stock (+)')),
                    DropdownMenuItem(value: 'AdjustmentOut', child: Text('Remove / Write-Off (-)')),
                    DropdownMenuItem(value: 'Damaged', child: Text('Damaged (-)')),
                    DropdownMenuItem(value: 'Expired', child: Text('Expired (-)')),
                    DropdownMenuItem(value: 'PhysicalCount', child: Text('Physical Count (Set Exact Qty)')),
                  ],
                  onChanged: (v) => setD(() => adjType = v ?? 'AdjustmentIn'),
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

  List<String> get _companyNames {
    final set = <String>{};
    for (final p in _products) {
      final c = (p['companyName'] ?? '').toString().trim();
      if (c.isNotEmpty) set.add(c);
    }
    final list = set.toList()..sort();
    return list;
  }

  List<Map<String, dynamic>> _filteredExpiryItems() {
    List<Map<String, dynamic>> base = [];
    final exp = List<Map<String, dynamic>>.from(_expiryAnalysis['expiredList'] as List? ?? []);
    final m12 = List<Map<String, dynamic>>.from(_expiryAnalysis['months12List'] as List? ?? []);
    final noExp = List<Map<String, dynamic>>.from(_expiryAnalysis['noExpiryList'] as List? ?? []);
    final lowStock = List<Map<String, dynamic>>.from(_alerts['lowStock'] as List? ?? []);
    final outStock = List<Map<String, dynamic>>.from(_alerts['outOfStock'] as List? ?? []);

    final manualMo = int.tryParse(_manualMonthsCtrl.text.trim());
    if (manualMo != null && manualMo > 0) {
      final maxDays = manualMo * 30;
      base = [...exp, ...m12].where((p) {
        final d = p['daysLeft'];
        return d == null || (d is num && d <= maxDays);
      }).toList();
    } else {
      switch (_timelineFilter) {
        case 'expired':
          base = exp;
          break;
        case '1m':
          base = List<Map<String, dynamic>>.from(_expiryAnalysis['critical30List'] as List? ?? []);
          break;
        case '2m':
          base = List<Map<String, dynamic>>.from(_expiryAnalysis['warning60List'] as List? ?? []);
          break;
        case '3m':
          base = List<Map<String, dynamic>>.from(_expiryAnalysis['watch90List'] as List? ?? []);
          break;
        case '4m':
          base = List<Map<String, dynamic>>.from(_expiryAnalysis['months4List'] as List? ?? []);
          break;
        case '6m':
          base = List<Map<String, dynamic>>.from(_expiryAnalysis['months6List'] as List? ?? []);
          break;
        case '8m':
          base = List<Map<String, dynamic>>.from(_expiryAnalysis['months8List'] as List? ?? []);
          break;
        case '12m':
          base = m12;
          break;
        case 'no_expiry':
          base = noExp;
          break;
        case 'low_stock':
          base = [...outStock, ...lowStock];
          break;
        default:
          // All Risks: expired + <= 90d + no expiry
          final watch90 = List<Map<String, dynamic>>.from(_expiryAnalysis['watch90List'] as List? ?? []);
          base = [...exp, ...watch90, ...noExp];
      }
    }

    final q = _expSearchCtrl.text.trim().toLowerCase();
    return base.where((p) {
      if (_selectedCompany != 'ALL') {
        final comp = (p['companyName'] ?? '').toString().toLowerCase();
        if (!comp.contains(_selectedCompany.toLowerCase())) return false;
      }
      if (q.isEmpty) return true;
      return (p['name'] ?? '').toString().toLowerCase().contains(q) ||
          (p['genericName'] ?? '').toString().toLowerCase().contains(q) ||
          (p['batchNo'] ?? '').toString().toLowerCase().contains(q) ||
          (p['companyName'] ?? '').toString().toLowerCase().contains(q);
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final sym = app.currencySymbol;
    final expSummary = _expiryAnalysis['summary'] is Map<String, dynamic>
        ? _expiryAnalysis['summary'] as Map<String, dynamic>
        : <String, dynamic>{};

    final demandItems = _products.where((p) => Fmt.intVal(p['stockQuantity']) <= 0).toList();
    final inStockItems = _products.where((p) => Fmt.intVal(p['stockQuantity']) > 0).toList();

    return Scaffold(
      appBar: AppBar(
        title: Text(app.isPharmacy ? 'Pharmacy Inventory & Expiry Hub' : 'Inventory & Expiry Master Hub'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _loadData)],
        bottom: TabBar(
          controller: _tabCtrl,
          isScrollable: true,
          tabs: [
            const Tab(text: '1. Expiry Action Center'),
            const Tab(text: '2. Stock Summary'),
            Tab(text: '3. Demand List (${demandItems.length})'),
            Tab(text: '4. Stock Detailed (${inStockItems.length})'),
            const Tab(text: '5. Adjustment Logs'),
          ],
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabCtrl,
              children: [
                // TAB 1: EXPIRY ACTION CENTER
                _buildExpiryActionCenter(sym, expSummary, demandItems.length),

                // TAB 2: STOCK SUMMARY REPORT
                _buildStockSummaryTab(sym),

                // TAB 3: DEMAND LIST (Qty <= 0) & MARKET REQUISITIONS
                _buildDemandListTab(sym, demandItems),

                // TAB 4: STOCK DETAILED (Qty > 0)
                _buildStockDetailedTab(sym, inStockItems),

                // TAB 5: ADJUSTMENT LOGS
                _buildAdjustmentsTab(),
              ],
            ),
    );
  }

  Widget _buildExpiryActionCenter(String sym, Map<String, dynamic> sum, int demandCount) {
    final companies = _companyNames;
    final filteredItems = _filteredExpiryItems();
    final riskVal = filteredItems.fold<double>(0.0, (s, p) {
      final qty = Fmt.intVal(p['stockQuantity']);
      final cost = Fmt.numVal(p['costPrice'] ?? p['tradePrice']);
      return s + (qty * cost);
    });

    return ListView(
      padding: const EdgeInsets.fromLTRB(12, 10, 12, 24),
      children: [
        // Quick Action Hub Buttons (matching website header)
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(backgroundColor: AppColors.purple),
              icon: const Icon(Icons.add_shopping_cart, size: 16),
              label: const Text('Add Purchase Bill'),
              onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PurchasesScreen(initialTab: 1))),
            ),
            OutlinedButton.icon(
              icon: const Icon(Icons.medication_outlined, size: 16),
              label: Text('Catalogue (${_products.length})'),
              onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ProductMasterScreen())),
            ),
            OutlinedButton.icon(
              icon: const Icon(Icons.playlist_add_check, size: 16),
              label: Text('Demand ($demandCount)'),
              onPressed: () => _tabCtrl.animateTo(2),
            ),
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(backgroundColor: AppColors.rose),
              icon: const Icon(Icons.tune, size: 16),
              label: const Text('Stock Adjust / Write-Off'),
              onPressed: _openAdjustDialog,
            ),
          ],
        ),
        const SizedBox(height: 12),

        // 4 Expiry & Risk Cards + Market Demand Card
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          crossAxisSpacing: 8,
          mainAxisSpacing: 8,
          childAspectRatio: 1.5,
          children: [
            StatCard(
              label: 'Expired Loss Risk',
              value: Fmt.money(sum['expiredValue'], symbol: sym),
              subtitle: '${sum['expiredCount'] ?? 0} batches expired',
              color: AppColors.rose,
              icon: Icons.error_outline,
            ),
            StatCard(
              label: 'Critical (< 30 Days)',
              value: Fmt.money(sum['critical30Value'], symbol: sym),
              subtitle: '${sum['critical30Count'] ?? 0} expiring soon',
              color: AppColors.amber,
              icon: Icons.access_time,
            ),
            StatCard(
              label: 'Warning (< 60 Days)',
              value: Fmt.money(sum['warning60Value'], symbol: sym),
              subtitle: '${sum['warning60Count'] ?? 0} in watchbox',
              color: AppColors.indigo,
              icon: Icons.warning_amber_outlined,
            ),
            StatCard(
              label: '3 Months Left (< 90d)',
              value: Fmt.money(sum['watch90Value'], symbol: sym),
              subtitle: '${sum['watch90Count'] ?? 0} batches < 90d',
              color: AppColors.cyan,
              icon: Icons.event_note,
            ),
          ],
        ),
        const SizedBox(height: 8),
        Card(
          child: ListTile(
            leading: const Icon(Icons.shopping_cart_checkout, color: AppColors.rose),
            title: Text('$demandCount Demand Items (Qty <= 0)', style: const TextStyle(fontWeight: FontWeight.w800)),
            subtitle: Text('Active Stock Catalogue: ${_products.length} items'),
            trailing: TextButton(onPressed: () => _tabCtrl.animateTo(2), child: const Text('View')),
          ),
        ),
        const SizedBox(height: 10),

        // Company / Manufacturer Filter Card
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('COMPANY / MANUFACTURER FILTER', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  isExpanded: true,
                  initialValue: _selectedCompany == 'ALL' || companies.contains(_selectedCompany) ? _selectedCompany : 'ALL',
                  decoration: const InputDecoration(isDense: true),
                  items: [
                    DropdownMenuItem(value: 'ALL', child: Text('All Companies (${companies.length})')),
                    ...companies.map((c) => DropdownMenuItem(value: c, child: Text(c))),
                  ],
                  onChanged: (v) => setState(() => _selectedCompany = v ?? 'ALL'),
                ),
                if (companies.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        ChoiceChip(
                          label: const Text('All Companies', style: TextStyle(fontSize: 11)),
                          selected: _selectedCompany == 'ALL',
                          onSelected: (_) => setState(() => _selectedCompany = 'ALL'),
                        ),
                        const SizedBox(width: 6),
                        ...companies.take(10).map((c) => Padding(
                              padding: const EdgeInsets.only(right: 6),
                              child: ChoiceChip(
                                label: Text(c, style: const TextStyle(fontSize: 11)),
                                selected: _selectedCompany == c,
                                onSelected: (_) => setState(() => _selectedCompany = c),
                              ),
                            )),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: 8),

        // Search + Manual Month Filter
        Row(
          children: [
            Expanded(
              flex: 3,
              child: AppSearchField(
                controller: _expSearchCtrl,
                hint: 'Search medicine, formula, batch...',
                onChanged: (_) => setState(() {}),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              flex: 1,
              child: TextField(
                controller: _manualMonthsCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Months', hintText: 'e.g. 6'),
                onChanged: (_) => setState(() {}),
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),

        // Quick Timeline Chips
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final chip in [
                ('all', 'All Risks'),
                ('expired', 'Expired (${sum['expiredCount'] ?? 0})'),
                ('1m', '1 Mo (<30d)'),
                ('2m', '2 Mo (<60d)'),
                ('3m', '3 Mo (<90d)'),
                ('4m', '4 Mo (<120d)'),
                ('6m', '6 Mo (<180d)'),
                ('12m', '12 Mo (<365d)'),
                ('no_expiry', 'No Expiry (${sum['noExpiryCount'] ?? 0})'),
                ('low_stock', 'Low Stock'),
              ])
                Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: ChoiceChip(
                    label: Text(chip.$2, style: const TextStyle(fontSize: 11)),
                    selected: _timelineFilter == chip.$1 && _manualMonthsCtrl.text.trim().isEmpty,
                    onSelected: (_) => setState(() {
                      _manualMonthsCtrl.clear();
                      _timelineFilter = chip.$1;
                    }),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 8),

        // Expiry Risk Banner
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          decoration: BoxDecoration(
            color: AppColors.rose.withValues(alpha: 0.12),
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.rose.withValues(alpha: 0.35)),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('Expiry Risk: ${Fmt.money(riskVal, symbol: sym)}',
                  style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.rose)),
              StatusBadge(text: '${filteredItems.length} batches', color: AppColors.rose),
            ],
          ),
        ),
        const SizedBox(height: 8),

        // Filtered Batches List
        if (filteredItems.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: Text(
                'No batches match the selected company or timeline filter.',
                textAlign: TextAlign.center,
              ),
            ),
          )
        else
          ...filteredItems.map((p) {
            final days = p['daysLeft'];
            final isExpired = days is num && days <= 0;
            final color = isExpired
                ? AppColors.rose
                : (days is num && days <= 30)
                    ? AppColors.amber
                    : AppColors.indigo;
            final qty = Fmt.intVal(p['stockQuantity']);
            final cost = Fmt.numVal(p['costPrice'] ?? p['tradePrice']);
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Text(p['name']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14.5)),
                        ),
                        StatusBadge(
                          text: days == null ? 'NO EXPIRY' : (isExpired ? 'EXPIRED' : '${days}d left'),
                          color: color,
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Company: ${p['companyName'] ?? '-'} • Batch: ${p['batchNo'] ?? 'B-101'} • Exp: ${p['formattedExpiry'] ?? Fmt.date(p['expiryDate'])}',
                      style: const TextStyle(fontSize: 12),
                    ),
                    const SizedBox(height: 6),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text('Stock: $qty • Cost Risk: ${Fmt.money(qty * cost, symbol: sym)}',
                            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: AppColors.primaryLight)),
                        if (p['isQuarantined'] != true)
                          TextButton.icon(
                            style: TextButton.styleFrom(visualDensity: VisualDensity.compact, foregroundColor: AppColors.rose),
                            icon: const Icon(Icons.block, size: 16),
                            label: const Text('Quarantine', style: TextStyle(fontSize: 12)),
                            onPressed: () => _quarantineItem(p),
                          )
                        else
                          const StatusBadge(text: 'Quarantined', color: AppColors.rose),
                      ],
                    ),
                  ],
                ),
              ),
            );
          }),
      ],
    );
  }

  Future<void> _downloadStockPdf(List<Map<String, dynamic>> list, double costVal, double retVal) async {
    try {
      final app = context.read<AppProvider>();
      final storeName = (app.company?['name'] ?? 'CloudPOS & ERP').toString();
      final path = await PdfExporter.exportStockSummaryPdf(
        storeName: storeName,
        currencySymbol: app.currencySymbol,
        products: list,
        totalCost: costVal,
        totalRetail: retVal,
      );
      final preview = StringBuffer()
        ..writeln('$storeName - STOCK SUMMARY (${list.length} items)')
        ..writeln('Cost: ${Fmt.money(costVal, symbol: app.currencySymbol)} | Retail: ${Fmt.money(retVal, symbol: app.currencySymbol)}')
        ..writeln('----------------------------------------');
      for (final p in list.take(50)) {
        preview.writeln('#${p['productCode'] ?? '-'} ${p['name']} | Qty: ${Fmt.intVal(p['stockQuantity'])} | Cost: ${Fmt.money(p['costPrice'], symbol: app.currencySymbol)}');
      }
      if (mounted) {
        await PdfExporter.showPdfSavedDialog(context, path, previewText: preview.toString());
      }
    } catch (e) {
      if (mounted) showAppSnack(context, 'PDF export failed: $e', isError: true);
    }
  }

  Future<void> _downloadSingleProductPdf(Map<String, dynamic> p) async {
    try {
      final app = context.read<AppProvider>();
      final storeName = (app.company?['name'] ?? 'CloudPOS & ERP').toString();
      final path = await PdfExporter.exportSingleProductPdf(
        storeName: storeName,
        currencySymbol: app.currencySymbol,
        product: p,
      );
      final preview =
          '$storeName - PRODUCT SHEET\nName: ${p['name']}\nCode: #${p['productCode'] ?? '-'}\nBatch: ${p['batchNo'] ?? 'B-101'}\nQty: ${Fmt.intVal(p['stockQuantity'])}\nCost: ${Fmt.money(p['costPrice'], symbol: app.currencySymbol)}\nTP: ${Fmt.money(p['tradePrice'], symbol: app.currencySymbol)}\nRetail: ${Fmt.money(p['retailPrice'], symbol: app.currencySymbol)}';
      if (mounted) {
        await PdfExporter.showPdfSavedDialog(context, path, previewText: preview);
      }
    } catch (e) {
      if (mounted) showAppSnack(context, 'PDF export failed: $e', isError: true);
    }
  }

  List<Map<String, dynamic>> _filterProductsByQuery(List<Map<String, dynamic>> source, String query) {
    final q = query.trim().toLowerCase();
    if (q.isEmpty) return source;
    return source.where((p) {
      return (p['name'] ?? '').toString().toLowerCase().contains(q) ||
          (p['productCode'] ?? '').toString().toLowerCase().contains(q) ||
          (p['genericName'] ?? '').toString().toLowerCase().contains(q) ||
          (p['companyName'] ?? '').toString().toLowerCase().contains(q) ||
          (p['batchNo'] ?? '').toString().toLowerCase().contains(q) ||
          (p['category'] ?? '').toString().toLowerCase().contains(q);
    }).toList();
  }

  Widget _buildStockSummaryTab(String sym) {
    final filtered = _filterProductsByQuery(_products, _summarySearchCtrl.text);
    final isFiltered = _summarySearchCtrl.text.trim().isNotEmpty;

    double computedCost = 0;
    double computedRetail = 0;
    int computedUnits = 0;
    for (final p in filtered) {
      final qty = Fmt.intVal(p['stockQuantity']);
      computedUnits += qty;
      computedCost += qty * Fmt.numVal(p['costPrice'] ?? p['purchasePrice']);
      computedRetail += qty * Fmt.numVal(p['retailPrice']);
    }

    final costVal = isFiltered
        ? computedCost
        : Fmt.numVal(_valuation['totalCostValuation'] ?? _valuation['totalCostValue'] ?? computedCost, computedCost);
    final retVal = isFiltered
        ? computedRetail
        : Fmt.numVal(_valuation['totalRetailValuation'] ?? _valuation['totalRetailValue'] ?? computedRetail, computedRetail);
    final potProfit = retVal - costVal;
    final totalUnits = isFiltered
        ? computedUnits
        : Fmt.intVal(_valuation['totalStockUnits'], computedUnits);

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 6),
          child: Row(
            children: [
              Expanded(
                child: AppSearchField(
                  controller: _summarySearchCtrl,
                  hint: 'Search 700+ items (name, code, formula, batch)...',
                  onChanged: (_) => setState(() {}),
                ),
              ),
              const SizedBox(width: 8),
              ElevatedButton.icon(
                style: ElevatedButton.styleFrom(backgroundColor: AppColors.indigo),
                icon: const Icon(Icons.picture_as_pdf, size: 18),
                label: const Text('PDF'),
                onPressed: filtered.isEmpty ? null : () => _downloadStockPdf(filtered, costVal, retVal),
              ),
            ],
          ),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(12, 4, 12, 24),
            children: [
              GridView.count(
                crossAxisCount: 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                crossAxisSpacing: 8,
                mainAxisSpacing: 8,
                childAspectRatio: 1.5,
                children: [
                  StatCard(label: 'Cost Valuation', value: Fmt.money(costVal, symbol: sym), color: AppColors.primaryLight, icon: Icons.inventory_2),
                  StatCard(label: 'Retail Valuation', value: Fmt.money(retVal, symbol: sym), color: AppColors.emerald, icon: Icons.attach_money),
                  StatCard(label: 'Potential Profit', value: Fmt.money(potProfit, symbol: sym), color: AppColors.indigo, icon: Icons.trending_up),
                  StatCard(
                    label: 'Total Items',
                    value: '${filtered.length}',
                    subtitle: '$totalUnits units in stock',
                    color: AppColors.amber,
                    icon: Icons.medication,
                  ),
                ],
              ),
              const SizedBox(height: 12),
              if (filtered.isEmpty)
                const EmptyState(icon: Icons.search_off, title: 'No matching products')
              else
                ...filtered.map((p) {
                  final qty = Fmt.intVal(p['stockQuantity']);
                  final cost = Fmt.numVal(p['costPrice'] ?? p['purchasePrice']);
                  final tp = Fmt.numVal(p['tradePrice']);
                  final ret = Fmt.numVal(p['retailPrice']);
                  final qtyColor = qty <= 0 ? AppColors.rose : AppColors.emerald;
                  return Card(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Row(
                        children: [
                          Container(
                            width: 58,
                            padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
                            decoration: BoxDecoration(
                              color: qtyColor.withValues(alpha: 0.14),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: qtyColor.withValues(alpha: 0.45)),
                            ),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text('QTY', style: TextStyle(fontSize: 9, fontWeight: FontWeight.w800, color: qtyColor)),
                                Text('$qty', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: qtyColor)),
                              ],
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(p['name']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                                const SizedBox(height: 3),
                                Text(
                                  '#${p['productCode'] ?? '-'} • Batch: ${p['batchNo'] ?? 'B-101'} • Cost: ${Fmt.money(cost, symbol: sym)}',
                                  style: const TextStyle(fontSize: 11.5),
                                ),
                                Text(
                                  'TP: ${Fmt.money(tp, symbol: sym)} • Retail: ${Fmt.money(ret, symbol: sym)}',
                                  style: TextStyle(fontSize: 11.5, color: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.65)),
                                ),
                              ],
                            ),
                          ),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Text(Fmt.money(qty * cost, symbol: sym),
                                  style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 13.5, color: AppColors.primaryLight)),
                              IconButton(
                                visualDensity: VisualDensity.compact,
                                tooltip: 'Download Product PDF',
                                icon: const Icon(Icons.picture_as_pdf_outlined, size: 20, color: AppColors.indigo),
                                onPressed: () => _downloadSingleProductPdf(p),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                }),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildDemandListTab(String sym, List<Map<String, dynamic>> demandItems) {
    final filteredDemand = _filterProductsByQuery(demandItems, _demandSearchCtrl.text);
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openAddRequisition,
        icon: const Icon(Icons.add),
        label: const Text('Add Requisition'),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 4),
            child: AppSearchField(
              controller: _demandSearchCtrl,
              hint: 'Search demand items...',
              onChanged: (_) => setState(() {}),
            ),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(12, 6, 12, 80),
              children: [
                const Text('Out-of-Stock Demand Items (Qty <= 0)', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                if (filteredDemand.isEmpty)
                  const Card(child: Padding(padding: EdgeInsets.all(16), child: Text('No out-of-stock demand items.')))
                else
                  ...filteredDemand.map((p) => Card(
                        margin: const EdgeInsets.only(bottom: 8),
                        child: ListTile(
                          title: Text(p['name']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w800)),
                          subtitle: Text('Min Alert: ${p['minStock'] ?? 10} • Last STP: ${Fmt.money(p['tradePrice'], symbol: sym)}'),
                          trailing: StatusBadge(text: 'Qty: ${p['stockQuantity'] ?? 0}', color: AppColors.rose),
                        ),
                      )),
                const SizedBox(height: 14),
                const Text('Market Requisitions', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                if (_requisitions.isEmpty)
                  const Card(child: Padding(padding: EdgeInsets.all(16), child: Text('No market requisitions yet.')))
                else
                  ..._requisitions.map((r) => Card(
                        margin: const EdgeInsets.only(bottom: 8),
                        child: ListTile(
                          title: Text(r['productName']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w700)),
                          subtitle: Text('Qty: ${r['requestedQty'] ?? 1} • ${r['notes'] ?? ''}'),
                          trailing: StatusBadge(text: (r['status'] ?? 'PENDING').toString(), color: AppColors.amber),
                        ),
                      )),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStockDetailedTab(String sym, List<Map<String, dynamic>> inStockItems) {
    final filtered = _filterProductsByQuery(inStockItems, _detailedSearchCtrl.text);
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 6),
          child: AppSearchField(
            controller: _detailedSearchCtrl,
            hint: 'Search 700+ in-stock items...',
            onChanged: (_) => setState(() {}),
          ),
        ),
        Expanded(
          child: filtered.isEmpty
              ? const EmptyState(icon: Icons.inventory_2_outlined, title: 'No in-stock items (Qty > 0)')
              : ListView.builder(
                  padding: const EdgeInsets.fromLTRB(12, 4, 12, 20),
                  itemCount: filtered.length,
                  itemBuilder: (_, i) {
                    final p = filtered[i];
                    final stock = Fmt.intVal(p['stockQuantity']);
                    return Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        leading: Container(
                          width: 54,
                          padding: const EdgeInsets.symmetric(vertical: 6),
                          decoration: BoxDecoration(
                            color: AppColors.emerald.withValues(alpha: 0.14),
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: AppColors.emerald.withValues(alpha: 0.4)),
                          ),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Text('QTY', style: TextStyle(fontSize: 9, fontWeight: FontWeight.w800, color: AppColors.emerald)),
                              Text('$stock', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: AppColors.emerald)),
                            ],
                          ),
                        ),
                        title: Text(p['name']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w800)),
                        subtitle: Text(
                            'Batch: ${p['batchNo'] ?? 'B-101'} • Exp: ${Fmt.date(p['expiryDate'])}\nTP: ${Fmt.money(p['tradePrice'], symbol: sym)} • Retail: ${Fmt.money(p['retailPrice'], symbol: sym)}'),
                        trailing: IconButton(
                          tooltip: 'Download Product PDF',
                          icon: const Icon(Icons.picture_as_pdf_outlined, color: AppColors.indigo),
                          onPressed: () => _downloadSingleProductPdf(p),
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }

  Widget _buildAdjustmentsTab() {
    final filteredAdj = _adjustments
        .where((a) => DateFilterBar.matches(a['createdAt'], _adjDateFilter, _adjCustomDate))
        .toList();
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openAdjustDialog,
        icon: const Icon(Icons.tune),
        label: const Text('Adjust Stock'),
      ),
      body: Column(
        children: [
          DateFilterBar(
            selected: _adjDateFilter,
            customDate: _adjCustomDate,
            onSelect: (v) => setState(() => _adjDateFilter = v),
            onPickCustomDate: (d) => setState(() {
              _adjCustomDate = d;
              _adjDateFilter = 'custom';
            }),
          ),
          Expanded(
            child: filteredAdj.isEmpty
                ? const EmptyState(icon: Icons.tune, title: 'No stock adjustments found')
                : ListView.builder(
                    padding: const EdgeInsets.fromLTRB(12, 6, 12, 80),
                    itemCount: filteredAdj.length,
                    itemBuilder: (_, i) {
                      final a = filteredAdj[i];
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
        ],
      ),
    );
  }
}

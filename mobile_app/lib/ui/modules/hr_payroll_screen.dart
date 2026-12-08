import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../core/widgets/date_filter_bar.dart';
import '../../providers/app_provider.dart';

class HrPayrollScreen extends StatefulWidget {
  const HrPayrollScreen({super.key});

  @override
  State<HrPayrollScreen> createState() => _HrPayrollScreenState();
}

class _HrPayrollScreenState extends State<HrPayrollScreen> with SingleTickerProviderStateMixin {
  late TabController _tabCtrl;
  bool _loading = true;

  List<Map<String, dynamic>> _employees = [];
  List<Map<String, dynamic>> _payrolls = [];
  Map<String, dynamic> _ownerSummary = {};
  String _dateFilter = 'all';
  DateTime? _customDate;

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
        app.api.get('/hr/employees'),
        app.api.get('/hr/payrolls'),
        app.api.get('/hr/owner-profit-summary'),
      ]);
      setState(() {
        _employees = res[0] is List ? List<Map<String, dynamic>>.from(res[0]) : [];
        _payrolls = res[1] is List ? List<Map<String, dynamic>>.from(res[1]) : [];
        _ownerSummary = res[2] is Map<String, dynamic> ? res[2] : {};
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load HR data: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _addEmployeeDialog() async {
    final nameCtrl = TextEditingController();
    final roleCtrl = TextEditingController(text: 'Salesman');
    final phoneCtrl = TextEditingController();
    final salaryCtrl = TextEditingController(text: '25000');

    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Employee'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Full Name *')),
              const SizedBox(height: 10),
              TextField(controller: roleCtrl, decoration: const InputDecoration(labelText: 'Designation / Role')),
              const SizedBox(height: 10),
              TextField(controller: phoneCtrl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Phone')),
              const SizedBox(height: 10),
              TextField(controller: salaryCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Monthly Basic Salary')),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () async {
              if (nameCtrl.text.trim().isEmpty) return;
              try {
                await context.read<AppProvider>().api.post('/hr/employees', body: {
                  'fullName': nameCtrl.text.trim(),
                  'designation': roleCtrl.text.trim(),
                  'phone': phoneCtrl.text.trim(),
                  'basicSalary': Fmt.numVal(salaryCtrl.text),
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

  Future<void> _generatePayroll() async {
    final now = DateTime.now();
    final monthStr = '${now.year}-${now.month.toString().padLeft(2, '0')}';
    try {
      await context.read<AppProvider>().api.post('/hr/payrolls/generate', body: {'month': monthStr});
      if (mounted) showAppSnack(context, 'Payroll generated for $monthStr');
      _loadData();
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed: $e', isError: true);
    }
  }

  Future<void> _payPayroll(String id) async {
    try {
      await context.read<AppProvider>().api.post('/hr/payrolls/$id/pay', body: {'paymentMethod': 'Cash'});
      if (mounted) showAppSnack(context, 'Salary paid & recorded.');
      _loadData();
    } catch (e) {
      if (mounted) showAppSnack(context, 'Payment failed: $e', isError: true);
    }
  }

  Future<void> _recordOwnerDrawing() async {
    final amtCtrl = TextEditingController();
    final noteCtrl = TextEditingController(text: 'Owner Profit Withdrawal');
    String method = 'Cash';
    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          title: const Text('Owner Profit Drawing'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: amtCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Amount *')),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: method,
                decoration: const InputDecoration(labelText: 'Method'),
                items: const [
                  DropdownMenuItem(value: 'Cash', child: Text('Cash')),
                  DropdownMenuItem(value: 'BankTransfer', child: Text('Bank')),
                ],
                onChanged: (v) => setD(() => method = v ?? 'Cash'),
              ),
              const SizedBox(height: 10),
              TextField(controller: noteCtrl, decoration: const InputDecoration(labelText: 'Notes')),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            ElevatedButton(
              onPressed: () async {
                final amt = Fmt.numVal(amtCtrl.text);
                if (amt <= 0) return;
                try {
                  await context.read<AppProvider>().api.post('/hr/owner-drawings', body: {
                    'amount': amt,
                    'paymentMethod': method,
                    'description': noteCtrl.text.trim(),
                  });
                  if (ctx.mounted) Navigator.pop(ctx);
                  _loadData();
                } catch (e) {
                  if (ctx.mounted) showAppSnack(ctx, 'Failed: $e', isError: true);
                }
              },
              child: const Text('Withdraw'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final sym = app.currencySymbol;
    final drawings = _ownerSummary['drawings'] as List? ?? [];

    return Scaffold(
      appBar: AppBar(
        title: const Text('HR, Payroll & Owner Profit'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _loadData)],
        bottom: TabBar(
          controller: _tabCtrl,
          tabs: const [
            Tab(text: 'Employees'),
            Tab(text: 'Payroll'),
            Tab(text: 'Owner Profit'),
          ],
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabCtrl,
              children: [
                Scaffold(
                  floatingActionButton: FloatingActionButton.extended(
                    onPressed: _addEmployeeDialog,
                    icon: const Icon(Icons.person_add),
                    label: const Text('Add Staff'),
                  ),
                  body: _employees.isEmpty
                      ? const EmptyState(icon: Icons.badge_outlined, title: 'No employees registered')
                      : ListView.builder(
                          padding: const EdgeInsets.fromLTRB(12, 12, 12, 80),
                          itemCount: _employees.length,
                          itemBuilder: (_, i) {
                            final e = _employees[i];
                            return Card(
                              margin: const EdgeInsets.only(bottom: 8),
                              child: ListTile(
                                title: Text(e['fullName']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w800)),
                                subtitle: Text('${e['designation'] ?? e['role'] ?? 'Staff'} • ${e['phone'] ?? '-'}'),
                                trailing: Text(Fmt.money(e['basicSalary'] ?? e['salary'], symbol: sym),
                                    style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.primaryLight)),
                              ),
                            );
                          },
                        ),
                ),
                Scaffold(
                  floatingActionButton: FloatingActionButton.extended(
                    onPressed: _generatePayroll,
                    icon: const Icon(Icons.calculate),
                    label: const Text('Generate Payroll'),
                  ),
                  body: _payrolls.isEmpty
                      ? const EmptyState(icon: Icons.payments_outlined, title: 'No payroll records')
                      : ListView.builder(
                          padding: const EdgeInsets.fromLTRB(12, 12, 12, 80),
                          itemCount: _payrolls.length,
                          itemBuilder: (_, i) {
                            final p = _payrolls[i];
                            final paid = (p['status'] ?? '').toString().toLowerCase() == 'paid';
                            return Card(
                              margin: const EdgeInsets.only(bottom: 8),
                              child: ListTile(
                                title: Text('${p['employee']?['fullName'] ?? 'Employee'} (${p['month'] ?? ''})',
                                    style: const TextStyle(fontWeight: FontWeight.w800)),
                                subtitle: Text('Net Salary: ${Fmt.money(p['netSalary'], symbol: sym)}'),
                                trailing: paid
                                    ? const StatusBadge(text: 'Paid', color: AppColors.emerald)
                                    : ElevatedButton(
                                        onPressed: () => _payPayroll(p['id'].toString()),
                                        child: const Text('Pay'),
                                      ),
                              ),
                            );
                          },
                        ),
                ),
                Scaffold(
                  floatingActionButton: FloatingActionButton.extended(
                    onPressed: _recordOwnerDrawing,
                    icon: const Icon(Icons.account_balance_wallet),
                    label: const Text('Draw Profit'),
                  ),
                  body: ListView(
                    padding: const EdgeInsets.fromLTRB(12, 12, 12, 80),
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
                            label: 'Net Business Profit',
                            value: Fmt.money(_ownerSummary['netProfit'] ?? _ownerSummary['grossProfit'], symbol: sym),
                            color: AppColors.emerald,
                            icon: Icons.trending_up,
                          ),
                          StatCard(
                            label: 'Owner Drawings',
                            value: Fmt.money(_ownerSummary['totalDrawings'], symbol: sym),
                            color: AppColors.amber,
                            icon: Icons.outbox,
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      const Text('Owner Drawings History', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                      const SizedBox(height: 6),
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
                      ...drawings
                          .where((d) => DateFilterBar.matches(d['createdAt'] ?? d['drawingDate'], _dateFilter, _customDate))
                          .map((d) => Card(
                                margin: const EdgeInsets.only(bottom: 8),
                                child: ListTile(
                                  title: Text(d['description']?.toString() ?? 'Owner Drawing', style: const TextStyle(fontWeight: FontWeight.w700)),
                                  subtitle: Text('${d['paymentMethod'] ?? 'Cash'} • ${Fmt.dateTime(d['createdAt'])}'),
                                  trailing: Text(Fmt.money(d['amount'], symbol: sym), style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.rose)),
                                ),
                              )),
                    ],
                  ),
                ),
              ],
            ),
    );
  }
}

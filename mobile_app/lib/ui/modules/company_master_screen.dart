import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/widgets/common_widgets.dart';
import '../../providers/app_provider.dart';

class CompanyMasterScreen extends StatefulWidget {
  const CompanyMasterScreen({super.key});

  @override
  State<CompanyMasterScreen> createState() => _CompanyMasterScreenState();
}

class _CompanyMasterScreenState extends State<CompanyMasterScreen> {
  bool _loading = true;
  bool _saving = false;

  final _nameCtrl = TextEditingController();
  final _taglineCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _addrCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _drugCtrl = TextEditingController();
  final _ntnCtrl = TextEditingController();
  final _currencyCtrl = TextEditingController(text: 'Rs.');
  List<Map<String, dynamic>> _branches = [];

  @override
  void initState() {
    super.initState();
    _loadCompany();
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _taglineCtrl.dispose();
    _phoneCtrl.dispose();
    _emailCtrl.dispose();
    _addrCtrl.dispose();
    _cityCtrl.dispose();
    _drugCtrl.dispose();
    _ntnCtrl.dispose();
    _currencyCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadCompany() async {
    setState(() => _loading = true);
    try {
      final res = await context.read<AppProvider>().api.get('/company');
      if (res is Map<String, dynamic>) {
        _nameCtrl.text = (res['name'] ?? '').toString();
        _taglineCtrl.text = (res['tagline'] ?? '').toString();
        _phoneCtrl.text = (res['phone'] ?? '').toString();
        _emailCtrl.text = (res['email'] ?? '').toString();
        _addrCtrl.text = (res['address'] ?? '').toString();
        _cityCtrl.text = (res['city'] ?? '').toString();
        _drugCtrl.text = (res['drugLicenseNo'] ?? '').toString();
        _ntnCtrl.text = (res['ntnTaxNo'] ?? '').toString();
        _currencyCtrl.text = (res['currencySymbol'] ?? 'Rs.').toString();
        setState(() {
          _branches = res['branches'] is List ? List<Map<String, dynamic>>.from(res['branches']) : [];
        });
      }
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load company: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _saveCompany() async {
    setState(() => _saving = true);
    try {
      final app = context.read<AppProvider>();
      final res = await app.api.put('/company', body: {
        'name': _nameCtrl.text.trim(),
        'tagline': _taglineCtrl.text.trim(),
        'phone': _phoneCtrl.text.trim(),
        'email': _emailCtrl.text.trim(),
        'address': _addrCtrl.text.trim(),
        'city': _cityCtrl.text.trim(),
        'drugLicenseNo': _drugCtrl.text.trim(),
        'ntnTaxNo': _ntnCtrl.text.trim(),
        'currencySymbol': _currencyCtrl.text.trim().isEmpty ? 'Rs.' : _currencyCtrl.text.trim(),
      });
      if (res is Map<String, dynamic>) {
        await app.updateCompany(res);
      }
      if (mounted) showAppSnack(context, 'Company profile updated!');
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed: $e', isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _addBranchDialog() async {
    final bName = TextEditingController();
    final bAddr = TextEditingController();
    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Branch'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: bName, decoration: const InputDecoration(labelText: 'Branch Name *')),
            const SizedBox(height: 10),
            TextField(controller: bAddr, decoration: const InputDecoration(labelText: 'Address')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () async {
              if (bName.text.trim().isEmpty) return;
              try {
                await context.read<AppProvider>().api.post('/company/branches', body: {
                  'name': bName.text.trim(),
                  'address': bAddr.text.trim(),
                });
                if (ctx.mounted) Navigator.pop(ctx);
                _loadCompany();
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
    return Scaffold(
      appBar: AppBar(title: const Text('Company Profile & Branches')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(14),
              children: [
                TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Business / Store Name')),
                const SizedBox(height: 10),
                TextField(controller: _taglineCtrl, decoration: const InputDecoration(labelText: 'Tagline')),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(child: TextField(controller: _phoneCtrl, decoration: const InputDecoration(labelText: 'Phone'))),
                    const SizedBox(width: 8),
                    Expanded(child: TextField(controller: _cityCtrl, decoration: const InputDecoration(labelText: 'City'))),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(controller: _emailCtrl, decoration: const InputDecoration(labelText: 'Email')),
                const SizedBox(height: 10),
                TextField(controller: _addrCtrl, decoration: const InputDecoration(labelText: 'Address')),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(child: TextField(controller: _drugCtrl, decoration: const InputDecoration(labelText: 'Drug License #'))),
                    const SizedBox(width: 8),
                    Expanded(child: TextField(controller: _ntnCtrl, decoration: const InputDecoration(labelText: 'NTN / Tax #'))),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(controller: _currencyCtrl, decoration: const InputDecoration(labelText: 'Currency Symbol (e.g. Rs.)')),
                const SizedBox(height: 14),
                ElevatedButton.icon(
                  icon: const Icon(Icons.save),
                  label: Text(_saving ? 'Saving...' : 'Save Company Profile'),
                  onPressed: _saving ? null : _saveCompany,
                ),
                const SizedBox(height: 20),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('Branches', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                    TextButton.icon(onPressed: _addBranchDialog, icon: const Icon(Icons.add), label: const Text('Add Branch')),
                  ],
                ),
                ..._branches.map((b) => Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        title: Text(b['name']?.toString() ?? ''),
                        subtitle: Text(b['address']?.toString() ?? ''),
                        trailing: IconButton(
                          icon: const Icon(Icons.delete_outline, color: Colors.red),
                          onPressed: () async {
                            await context.read<AppProvider>().api.delete('/company/branches/${b['id']}');
                            _loadCompany();
                          },
                        ),
                      ),
                    )),
              ],
            ),
    );
  }
}

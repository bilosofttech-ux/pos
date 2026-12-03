import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/common_widgets.dart';
import '../../providers/app_provider.dart';

class UsersRolesScreen extends StatefulWidget {
  const UsersRolesScreen({super.key});

  @override
  State<UsersRolesScreen> createState() => _UsersRolesScreenState();
}

class _UsersRolesScreenState extends State<UsersRolesScreen> {
  bool _loading = true;
  List<Map<String, dynamic>> _users = [];

  @override
  void initState() {
    super.initState();
    _loadUsers();
  }

  Future<void> _loadUsers() async {
    setState(() => _loading = true);
    try {
      final res = await context.read<AppProvider>().api.get('/users');
      setState(() {
        _users = res is List ? List<Map<String, dynamic>>.from(res) : [];
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load users: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _createUserDialog() async {
    final fullCtrl = TextEditingController();
    final userCtrl = TextEditingController();
    final passCtrl = TextEditingController(text: '123456');
    String role = 'Cashier';

    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          title: const Text('Add Staff User'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(controller: fullCtrl, decoration: const InputDecoration(labelText: 'Full Name *')),
                const SizedBox(height: 10),
                TextField(controller: userCtrl, decoration: const InputDecoration(labelText: 'Username *')),
                const SizedBox(height: 10),
                TextField(controller: passCtrl, decoration: const InputDecoration(labelText: 'Password')),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: role,
                  decoration: const InputDecoration(labelText: 'Role'),
                  items: const [
                    DropdownMenuItem(value: 'Admin', child: Text('Admin')),
                    DropdownMenuItem(value: 'Manager', child: Text('Manager')),
                    DropdownMenuItem(value: 'Accountant', child: Text('Accountant')),
                    DropdownMenuItem(value: 'Cashier', child: Text('Cashier')),
                    DropdownMenuItem(value: 'Salesman', child: Text('Salesman')),
                    DropdownMenuItem(value: 'Purchase Officer', child: Text('Purchase Officer')),
                    DropdownMenuItem(value: 'Warehouse Manager', child: Text('Warehouse Manager')),
                  ],
                  onChanged: (v) => setD(() => role = v ?? 'Cashier'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            ElevatedButton(
              onPressed: () async {
                if (fullCtrl.text.trim().isEmpty || userCtrl.text.trim().isEmpty) return;
                try {
                  await context.read<AppProvider>().api.post('/users', body: {
                    'fullName': fullCtrl.text.trim(),
                    'username': userCtrl.text.trim(),
                    'password': passCtrl.text.trim(),
                    'role': role,
                  });
                  if (ctx.mounted) Navigator.pop(ctx);
                  _loadUsers();
                } catch (e) {
                  if (ctx.mounted) showAppSnack(ctx, 'Failed: $e', isError: true);
                }
              },
              child: const Text('Create User'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Users & Role Permissions'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _loadUsers)],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _createUserDialog,
        icon: const Icon(Icons.person_add),
        label: const Text('Add User'),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _users.isEmpty
              ? const EmptyState(icon: Icons.manage_accounts_outlined, title: 'No users found')
              : ListView.builder(
                  padding: const EdgeInsets.fromLTRB(12, 12, 12, 80),
                  itemCount: _users.length,
                  itemBuilder: (_, i) {
                    final u = _users[i];
                    return Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        title: Text(u['fullName']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w800)),
                        subtitle: Text('@${u['username'] ?? ''} • ${u['email'] ?? ''}'),
                        trailing: StatusBadge(
                          text: (u['role'] ?? 'Staff').toString(),
                          color: u['role'] == 'Admin' ? AppColors.primaryLight : AppColors.indigo,
                        ),
                      ),
                    );
                  },
                ),
    );
  }
}

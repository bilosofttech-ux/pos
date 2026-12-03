import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/common_widgets.dart';
import '../../providers/app_provider.dart';
import '../auth/trial_lock_dialog.dart';
import '../modules/accounts_aging_screen.dart';
import '../modules/barcode_generator_screen.dart';
import '../modules/company_master_screen.dart';
import '../modules/customers_vendors_screen.dart';
import '../modules/daily_sale_screen.dart';
import '../modules/fixed_assets_screen.dart';
import '../modules/hr_payroll_screen.dart';
import '../modules/inventory_master_screen.dart';
import '../modules/item_search_screen.dart';
import '../modules/orders_portal_screen.dart';
import '../modules/pos_checkout_screen.dart';
import '../modules/product_master_screen.dart';
import '../modules/purchases_screen.dart';
import '../modules/supplier_claims_screen.dart';
import '../modules/users_roles_screen.dart';
import '../modules/view_invoices_screen.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _tabIndex = 0;

  void _openModule(Widget screen) {
    Navigator.push(context, MaterialPageRoute(builder: (_) => screen));
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();

    return Scaffold(
      body: IndexedStack(
        index: _tabIndex,
        children: [
          _DashboardHome(onOpenModule: _openModule),
          const PosCheckoutScreen(),
          const InventoryMasterScreen(),
          const AccountsAgingScreen(),
          _SettingsTab(onOpenModule: _openModule),
        ],
      ),
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _tabIndex,
        onTap: (i) => setState(() => _tabIndex = i),
        items: const [
          BottomNavigationBarItem(icon: Icon(Icons.dashboard_rounded), label: 'Dashboard'),
          BottomNavigationBarItem(icon: Icon(Icons.point_of_sale), label: 'POS'),
          BottomNavigationBarItem(icon: Icon(Icons.inventory_2), label: 'Inventory'),
          BottomNavigationBarItem(icon: Icon(Icons.account_balance_wallet), label: 'Accounts'),
          BottomNavigationBarItem(icon: Icon(Icons.settings), label: 'More'),
        ],
      ),
      floatingActionButton: app.isTrialExpired
          ? FloatingActionButton.extended(
              backgroundColor: AppColors.amber,
              onPressed: () => showDialog(context: context, builder: (_) => const TrialLockDialog()),
              icon: const Icon(Icons.lock_open, color: Colors.black),
              label: const Text('Activate License', style: TextStyle(color: Colors.black, fontWeight: FontWeight.w800)),
            )
          : null,
    );
  }
}

class _DashboardHome extends StatelessWidget {
  final void Function(Widget screen) onOpenModule;
  const _DashboardHome({required this.onOpenModule});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final storeName = (app.company?['name'] ?? 'CloudPOS & ERP').toString();
    final userName = (app.currentUser?['fullName'] ?? 'User').toString();
    final userRole = (app.currentUser?['role'] ?? 'Admin').toString();
    final trialDays = app.trialInfo?['daysRemaining'];
    final isLicensed = app.trialInfo?['isLicensed'] == true || app.currentUser?['isLicensed'] == true;

    final modules = <_ModuleTileData>[
      _ModuleTileData('POS Checkout', 'Retail, wholesale & credit', Icons.point_of_sale, AppColors.emerald, () => onOpenModule(const PosCheckoutScreen()), 'Sales'),
      _ModuleTileData('Sales Register', 'View & return invoices', Icons.list_alt, AppColors.cyan, () => onOpenModule(const ViewInvoicesScreen()), 'Sales'),
      _ModuleTileData('Booking Orders', 'Digital order portal', Icons.shopping_bag, AppColors.amber, () => onOpenModule(const OrdersPortalScreen()), 'Sales'),
      _ModuleTileData('Purchase Bill', 'Add stock from vendor', Icons.add_shopping_cart, AppColors.rose, () => onOpenModule(const PurchasesScreen(initialTab: 1)), 'Purchases'),
      _ModuleTileData('Purchase View', 'Bills & stock card', Icons.inventory, AppColors.indigo, () => onOpenModule(const PurchasesScreen(initialTab: 0)), 'Purchases'),
      _ModuleTileData('Product Master', 'Catalog & categories', Icons.medication, AppColors.purple, () => onOpenModule(const ProductMasterScreen()), 'Inventory'),
      _ModuleTileData('Inventory Control', 'Alerts, expiry, adjust', Icons.warehouse, AppColors.amber, () => onOpenModule(const InventoryMasterScreen()), 'Inventory'),
      _ModuleTileData('Customers & Vendors', 'Accounts #1, #2 & more', Icons.people, AppColors.primaryLight, () => onOpenModule(const CustomersVendorsScreen()), 'Customers'),
      _ModuleTileData('Accounts & Aging', 'Cash, bank, ledgers', Icons.account_balance_wallet, AppColors.emerald, () => onOpenModule(const AccountsAgingScreen()), 'Accounting'),
      _ModuleTileData('Sales Analytics', 'Profit & top items', Icons.trending_up, AppColors.indigo, () => onOpenModule(const DailySaleScreen()), 'Reports'),
      _ModuleTileData('Item Sales Search', 'History by customer', Icons.manage_search, AppColors.cyan, () => onOpenModule(const ItemSearchScreen()), 'Reports'),
      _ModuleTileData('Supplier Claims', app.isPharmacy ? 'Expired & returns' : 'Vendor returns', Icons.assignment_return, AppColors.rose, () => onOpenModule(const SupplierClaimsScreen()), 'Suppliers'),
      _ModuleTileData('HR & Payroll', 'Staff & owner profit', Icons.badge, AppColors.purple, () => onOpenModule(const HrPayrollScreen()), 'Accounting'),
      _ModuleTileData('Fixed Assets', 'Assets & net worth', Icons.business_center, AppColors.amber, () => onOpenModule(const FixedAssetsScreen()), 'Accounting'),
      _ModuleTileData('Barcode Stickers', 'Print label preview', Icons.qr_code_2, AppColors.primary, () => onOpenModule(const BarcodeGeneratorScreen()), 'Inventory'),
      _ModuleTileData('Company Master', 'Store & branches', Icons.storefront, AppColors.cyan, () => onOpenModule(const CompanyMasterScreen()), 'Settings'),
      _ModuleTileData('Users & Roles', 'Staff permissions', Icons.admin_panel_settings, AppColors.indigo, () => onOpenModule(const UsersRolesScreen()), 'Settings'),
    ];

    final visibleModules = modules.where((m) => app.hasPermission(m.permModule)).toList();

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(storeName, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            Text('$userName ($userRole)', style: const TextStyle(fontSize: 11, color: AppColors.primaryLight)),
          ],
        ),
        actions: [
          Stack(
            children: [
              IconButton(
                tooltip: 'Booking Orders',
                icon: const Icon(Icons.notifications_outlined),
                onPressed: () => onOpenModule(const OrdersPortalScreen()),
              ),
              if (app.pendingOrdersCount > 0)
                Positioned(
                  right: 6,
                  top: 6,
                  child: Container(
                    padding: const EdgeInsets.all(4),
                    decoration: const BoxDecoration(color: AppColors.rose, shape: BoxShape.circle),
                    child: Text(
                      '${app.pendingOrdersCount}',
                      style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w900),
                    ),
                  ),
                ),
            ],
          ),
          IconButton(
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh),
            onPressed: app.refreshSessionData,
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          if (!isLicensed && trialDays != null)
            Container(
              margin: const EdgeInsets.only(bottom: 14),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [AppColors.amber.withValues(alpha: 0.22), AppColors.rose.withValues(alpha: 0.16)],
                ),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.amber.withValues(alpha: 0.45)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.timer_outlined, color: AppColors.amber),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      app.isTrialExpired
                          ? '30-Day Free Trial Expired — Activate License'
                          : 'Free Trial: $trialDays day(s) remaining',
                      style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5),
                    ),
                  ),
                  TextButton(
                    onPressed: () => showDialog(context: context, builder: (_) => const TrialLockDialog()),
                    child: const Text('Upgrade', style: TextStyle(fontWeight: FontWeight.w900)),
                  ),
                ],
              ),
            ),

          // Quick Launch Banner
          Row(
            children: [
              Expanded(
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(backgroundColor: AppColors.emerald, padding: const EdgeInsets.symmetric(vertical: 14)),
                  icon: const Icon(Icons.point_of_sale),
                  label: const Text('New POS Sale'),
                  onPressed: () => onOpenModule(const PosCheckoutScreen()),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(backgroundColor: AppColors.indigo, padding: const EdgeInsets.symmetric(vertical: 14)),
                  icon: const Icon(Icons.add_shopping_cart),
                  label: const Text('Add Purchase'),
                  onPressed: () => onOpenModule(const PurchasesScreen(initialTab: 1)),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text('All ERP & POS Modules', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              StatusBadge(
                text: app.isPharmacy ? 'Pharmacy Mode' : 'General Store',
                color: AppColors.primaryLight,
              ),
            ],
          ),
          const SizedBox(height: 10),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              crossAxisSpacing: 10,
              mainAxisSpacing: 10,
              childAspectRatio: 1.55,
            ),
            itemCount: visibleModules.length,
            itemBuilder: (_, i) {
              final m = visibleModules[i];
              return Card(
                child: InkWell(
                  borderRadius: BorderRadius.circular(16),
                  onTap: m.onTap,
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: m.color.withValues(alpha: 0.14),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Icon(m.icon, color: m.color, size: 20),
                        ),
                        const Spacer(),
                        Text(m.title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5), maxLines: 1, overflow: TextOverflow.ellipsis),
                        Text(
                          m.subtitle,
                          style: TextStyle(fontSize: 11, color: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.6)),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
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

class _ModuleTileData {
  final String title;
  final String subtitle;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;
  final String permModule;

  _ModuleTileData(this.title, this.subtitle, this.icon, this.color, this.onTap, this.permModule);
}

class _SettingsTab extends StatelessWidget {
  final void Function(Widget screen) onOpenModule;
  const _SettingsTab({required this.onOpenModule});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    return Scaffold(
      appBar: AppBar(title: const Text('Settings & Admin')),
      body: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          Card(
            child: Column(
              children: [
                SwitchListTile(
                  secondary: Icon(app.isDarkMode ? Icons.dark_mode : Icons.light_mode),
                  title: const Text('Dark Mode'),
                  value: app.isDarkMode,
                  onChanged: (_) => app.toggleTheme(),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.business),
                  title: const Text('Business Mode'),
                  subtitle: Text(app.isPharmacy ? 'Pharmacy / Medical Store' : 'General / Retail Store'),
                  trailing: DropdownButton<String>(
                    value: app.businessType,
                    underline: const SizedBox(),
                    items: const [
                      DropdownMenuItem(value: 'pharmacy', child: Text('Pharmacy')),
                      DropdownMenuItem(value: 'general', child: Text('General')),
                    ],
                    onChanged: (v) {
                      if (v != null) app.setBusinessType(v);
                    },
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.storefront),
                  title: const Text('Company Profile & Branches'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onOpenModule(const CompanyMasterScreen()),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.admin_panel_settings),
                  title: const Text('Users & Role Permissions'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onOpenModule(const UsersRolesScreen()),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.workspace_premium, color: AppColors.amber),
                  title: const Text('License & Trial Status'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => showDialog(context: context, builder: (_) => const TrialLockDialog()),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.dns_outlined),
                  title: const Text('Backend Server URL'),
                  subtitle: Text(app.baseUrl, style: const TextStyle(fontSize: 12)),
                  onTap: () {
                    final ctrl = TextEditingController(text: app.baseUrl);
                    showDialog(
                      context: context,
                      builder: (ctx) => AlertDialog(
                        title: const Text('Update Server URL'),
                        content: TextField(controller: ctrl),
                        actions: [
                          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
                          ElevatedButton(
                            onPressed: () async {
                              await app.setBaseUrl(ctrl.text);
                              if (ctx.mounted) Navigator.pop(ctx);
                            },
                            child: const Text('Save'),
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          ElevatedButton.icon(
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.rose),
            icon: const Icon(Icons.logout),
            label: const Text('Log Out'),
            onPressed: () => app.logout(),
          ),
        ],
      ),
    );
  }
}

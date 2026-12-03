import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'core/theme/app_theme.dart';
import 'providers/app_provider.dart';
import 'ui/auth/login_screen.dart';
import 'ui/dashboard/home_shell.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(
    ChangeNotifierProvider(
      create: (_) => AppProvider()..init(),
      child: const CloudPosMobileApp(),
    ),
  );
}

class CloudPosMobileApp extends StatelessWidget {
  const CloudPosMobileApp({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    return MaterialApp(
      title: 'CloudPOS & ERP',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme(),
      darkTheme: AppTheme.darkTheme(),
      themeMode: app.isDarkMode ? ThemeMode.dark : ThemeMode.light,
      home: !app.isInitialized
          ? const Scaffold(
              body: Center(child: CircularProgressIndicator()),
            )
          : app.isLoggedIn
              ? const HomeShell()
              : const LoginScreen(),
    );
  }
}

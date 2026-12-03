import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:cloudpos_erp/main.dart';
import 'package:cloudpos_erp/providers/app_provider.dart';

void main() {
  testWidgets('CloudPosMobileApp renders login or loading shell', (WidgetTester tester) async {
    await tester.pumpWidget(
      ChangeNotifierProvider(
        create: (_) => AppProvider(),
        child: const CloudPosMobileApp(),
      ),
    );
    expect(find.byType(CloudPosMobileApp), findsOneWidget);
  });
}

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../providers/app_provider.dart';

class BarcodeGeneratorScreen extends StatefulWidget {
  const BarcodeGeneratorScreen({super.key});

  @override
  State<BarcodeGeneratorScreen> createState() => _BarcodeGeneratorScreenState();
}

class _BarcodeGeneratorScreenState extends State<BarcodeGeneratorScreen> {
  bool _loading = true;
  List<Map<String, dynamic>> _products = [];
  Map<String, dynamic>? _selected;
  int _copies = 1;

  @override
  void initState() {
    super.initState();
    _loadProducts();
  }

  Future<void> _loadProducts() async {
    setState(() => _loading = true);
    try {
      final res = await context.read<AppProvider>().api.get('/products');
      final list = res is List ? List<Map<String, dynamic>>.from(res) : <Map<String, dynamic>>[];
      setState(() {
        _products = list;
        if (list.isNotEmpty) _selected = list.first;
      });
    } catch (e) {
      if (mounted) showAppSnack(context, 'Failed to load products: $e', isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    final sym = app.currencySymbol;
    final storeName = app.company?['name']?.toString() ?? 'CloudPOS & ERP';
    final code = (_selected?['barcode']?.toString().isNotEmpty == true ? _selected!['barcode'] : _selected?['productCode'] ?? '100001').toString();

    return Scaffold(
      appBar: AppBar(title: const Text('Barcode Sticker Generator')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(14),
              children: [
                if (_products.isNotEmpty)
                  DropdownButtonFormField<String>(
                    isExpanded: true,
                    initialValue: _selected?['id']?.toString(),
                    decoration: const InputDecoration(labelText: 'Select Product'),
                    items: _products
                        .map((p) => DropdownMenuItem(
                              value: p['id'].toString(),
                              child: Text('${p['name']} (${p['productCode'] ?? ''})'),
                            ))
                        .toList(),
                    onChanged: (id) => setState(() => _selected = _products.firstWhere((p) => p['id'].toString() == id)),
                  ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    const Text('Sticker Copies:', style: TextStyle(fontWeight: FontWeight.w700)),
                    const SizedBox(width: 12),
                    IconButton(
                      icon: const Icon(Icons.remove_circle_outline),
                      onPressed: () => setState(() => _copies = _copies > 1 ? _copies - 1 : 1),
                    ),
                    Text('$_copies', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                    IconButton(
                      icon: const Icon(Icons.add_circle_outline),
                      onPressed: () => setState(() => _copies++),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                if (_selected != null)
                  Wrap(
                    spacing: 10,
                    runSpacing: 10,
                    children: List.generate(_copies, (_) {
                      return Container(
                        width: 220,
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: Colors.black26),
                        ),
                        child: Column(
                          children: [
                            Text(storeName, style: const TextStyle(color: Colors.black87, fontSize: 10, fontWeight: FontWeight.w800)),
                            Text(
                              _selected!['name']?.toString() ?? '',
                              style: const TextStyle(color: Colors.black, fontSize: 13, fontWeight: FontWeight.w900),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                            const SizedBox(height: 6),
                            SizedBox(
                              height: 46,
                              width: 180,
                              child: CustomPaint(painter: _BarcodePainter(code)),
                            ),
                            const SizedBox(height: 4),
                            Text(code, style: const TextStyle(color: Colors.black87, fontSize: 11, letterSpacing: 2, fontWeight: FontWeight.w700)),
                            const SizedBox(height: 4),
                            Text(
                              'MRP: ${Fmt.money(_selected!['retailPrice'] ?? _selected!['mrp'], symbol: sym)}',
                              style: const TextStyle(color: Colors.black, fontSize: 13, fontWeight: FontWeight.w900),
                            ),
                          ],
                        ),
                      );
                    }),
                  ),
              ],
            ),
    );
  }
}

class _BarcodePainter extends CustomPainter {
  final String data;
  _BarcodePainter(this.data);

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = Colors.black;
    final bytes = data.codeUnits;
    final totalBars = bytes.length * 6 + 6;
    final barW = size.width / totalBars;
    double x = 0;

    // Start guard
    canvas.drawRect(Rect.fromLTWH(x, 0, barW * 1.5, size.height), paint);
    x += barW * 3;

    for (final b in bytes) {
      for (int bit = 0; bit < 6; bit++) {
        final on = ((b >> bit) & 1) == 1 || bit == 0;
        if (on) {
          canvas.drawRect(Rect.fromLTWH(x, 0, barW * 0.85, size.height), paint);
        }
        x += barW;
      }
    }

    // End guard
    canvas.drawRect(Rect.fromLTWH(size.width - barW * 2, 0, barW * 1.5, size.height), paint);
  }

  @override
  bool shouldRepaint(covariant _BarcodePainter oldDelegate) => oldDelegate.data != data;
}

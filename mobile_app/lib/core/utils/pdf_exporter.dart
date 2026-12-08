import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';
import '../theme/app_theme.dart';
import '../widgets/common_widgets.dart';
import 'formatters.dart';

class PdfExporter {
  static const MethodChannel _channel = MethodChannel('com.bilosoftech.cloudpos_erp/files');

  static Future<void> openPdf(BuildContext context, String path, {String? previewText}) async {
    try {
      final opened = await _channel.invokeMethod<bool>('openPdf', {'path': path});
      if (opened != true && context.mounted) {
        _showInAppPreview(context, path, previewText);
      }
    } catch (_) {
      if (context.mounted) {
        _showInAppPreview(context, path, previewText);
      }
    }
  }

  static Future<void> sharePdf(BuildContext context, String path) async {
    try {
      final shared = await _channel.invokeMethod<bool>('sharePdf', {'path': path});
      if (shared != true && context.mounted) {
        showAppSnack(context, 'No share app (WhatsApp/Email) installed on this emulator. PDF is saved at: $path');
      }
    } catch (e) {
      if (context.mounted) {
        showAppSnack(context, 'Could not share PDF: $e', isError: true);
      }
    }
  }

  static void _showInAppPreview(BuildContext context, String path, String? previewText) {
    final fileName = path.split(Platform.pathSeparator).last;
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(fileName, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
        content: SizedBox(
          width: double.maxFinite,
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'No external PDF viewer app found on this emulator — showing in-app preview:',
                  style: TextStyle(fontSize: 11.5, color: Theme.of(ctx).colorScheme.onSurface.withValues(alpha: 0.65)),
                ),
                const SizedBox(height: 10),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: Colors.black26),
                  ),
                  child: SelectableText(
                    previewText ?? 'Saved PDF file:\n$path',
                    style: const TextStyle(fontFamily: 'monospace', fontSize: 11, color: Colors.black87),
                  ),
                ),
              ],
            ),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
          ElevatedButton.icon(
            icon: const Icon(Icons.share, size: 16),
            label: const Text('Send'),
            onPressed: () {
              Navigator.pop(ctx);
              sharePdf(context, path);
            },
          ),
        ],
      ),
    );
  }

  static Future<void> showPdfSavedDialog(BuildContext context, String path, {String? previewText}) async {
    final fileName = path.split(Platform.pathSeparator).last;
    if (!context.mounted) return;
    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Row(
          children: [
            Icon(Icons.check_circle, color: AppColors.emerald),
            SizedBox(width: 8),
            Text('PDF Saved'),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(fileName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5)),
            const SizedBox(height: 6),
            Text(
              'Saved to: $path',
              style: TextStyle(fontSize: 11.5, color: Theme.of(ctx).colorScheme.onSurface.withValues(alpha: 0.65)),
            ),
            const SizedBox(height: 12),
            const Text('Do you want to open it or send it to someone?', style: TextStyle(fontSize: 13.5)),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
          OutlinedButton.icon(
            icon: const Icon(Icons.share, size: 17),
            label: const Text('Send'),
            onPressed: () {
              Navigator.pop(ctx);
              sharePdf(context, path);
            },
          ),
          ElevatedButton.icon(
            icon: const Icon(Icons.open_in_new, size: 17),
            label: const Text('Open'),
            onPressed: () {
              Navigator.pop(ctx);
              openPdf(context, path, previewText: previewText);
            },
          ),
        ],
      ),
    );
  }
  static String _esc(String s) {
    return s
        .replaceAll('\\', '\\\\')
        .replaceAll('(', '\\(')
        .replaceAll(')', '\\)')
        .replaceAll(RegExp(r'[^\x20-\x7E]'), ' ');
  }

  /// Builds a clean multi-page PDF 1.4 document with Helvetica text lines.
  static List<int> _buildPdfBytes(List<List<String>> pagesLines) {
    final objects = <String>[];

    // 1: Catalog, 2: Pages, 3: Helvetica Font, 4: Helvetica-Bold Font
    final pageIds = <int>[];
    var nextId = 5;
    final pageContentIds = <int>[];

    for (var p = 0; p < pagesLines.length; p++) {
      pageIds.add(nextId++);
      pageContentIds.add(nextId++);
    }

    objects.add('<< /Type /Catalog /Pages 2 0 R >>');
    objects.add('<< /Type /Pages /Kids [${pageIds.map((id) => '$id 0 R').join(' ')}] /Count ${pageIds.length} >>');
    objects.add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    objects.add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

    for (var p = 0; p < pagesLines.length; p++) {
      final pId = pageIds[p];
      final cId = pageContentIds[p];
      final lines = pagesLines[p];

      final sb = StringBuffer();
      sb.writeln('BT');
      var y = 805;
      for (var i = 0; i < lines.length; i++) {
        final line = lines[i];
        final isHeader = p == 0 && i < 3;
        final font = isHeader ? '/F2' : '/F1';
        final size = (p == 0 && i == 0) ? 14 : (isHeader ? 10 : 9);
        sb.writeln('$font $size Tf');
        sb.writeln('1 0 0 1 36 $y Tm');
        sb.writeln('(${_esc(line)}) Tj');
        y -= (i == 0 && p == 0) ? 18 : 13;
      }
      sb.writeln('ET');
      final streamStr = sb.toString();

      // Ensure objects list index matches IDs (1-based)
      while (objects.length < pId) {
        objects.add('');
      }
      objects[pId - 1] =
          '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents $cId 0 R >>';

      while (objects.length < cId) {
        objects.add('');
      }
      objects[cId - 1] = '<< /Length ${utf8.encode(streamStr).length} >>\nstream\n${streamStr}endstream';
    }

    final pdf = StringBuffer();
    pdf.writeln('%PDF-1.4');
    final offsets = <int>[0];
    for (var i = 0; i < objects.length; i++) {
      offsets.add(pdf.length);
      pdf.writeln('${i + 1} 0 obj');
      pdf.writeln(objects[i]);
      pdf.writeln('endobj');
    }
    final xrefOffset = pdf.length;
    pdf.writeln('xref');
    pdf.writeln('0 ${objects.length + 1}');
    pdf.writeln('0000000000 65535 f ');
    for (var i = 1; i < offsets.length; i++) {
      pdf.writeln('${offsets[i].toString().padLeft(10, '0')} 00000 n ');
    }
    pdf.writeln('trailer');
    pdf.writeln('<< /Size ${objects.length + 1} /Root 1 0 R >>');
    pdf.writeln('startxref');
    pdf.writeln('$xrefOffset');
    pdf.writeln('%%EOF');
    return utf8.encode(pdf.toString());
  }

  static Future<String> _savePdfFile(String fileName, List<int> bytes) async {
    Directory? targetDir;
    if (Platform.isAndroid) {
      final dl = Directory('/storage/emulated/0/Download');
      if (await dl.exists()) {
        try {
          final testFile = File('${dl.path}/.$fileName.tmp');
          await testFile.writeAsBytes([0]);
          await testFile.delete();
          targetDir = dl;
        } catch (_) {}
      }
    }
    targetDir ??= await getApplicationDocumentsDirectory();
    final file = File('${targetDir.path}/$fileName');
    await file.writeAsBytes(bytes, flush: true);
    return file.path;
  }

  static Future<String> exportStockSummaryPdf({
    required String storeName,
    required String currencySymbol,
    required List<Map<String, dynamic>> products,
    required double totalCost,
    required double totalRetail,
  }) async {
    final allLines = <String>[
      '$storeName - STOCK SUMMARY REPORT',
      'Generated: ${Fmt.dateTime(DateTime.now())} | Items: ${products.length}',
      'Cost Value: ${Fmt.money(totalCost, symbol: currencySymbol)} | Retail Value: ${Fmt.money(totalRetail, symbol: currencySymbol)} | Est Profit: ${Fmt.money(totalRetail - totalCost, symbol: currencySymbol)}',
      '----------------------------------------------------------------------------------------------------',
      'CODE   | PRODUCT NAME                       | QTY   | COST       | TP         | RETAIL     | VALUE',
      '----------------------------------------------------------------------------------------------------',
    ];

    for (final p in products) {
      final code = (p['productCode'] ?? '-').toString().padRight(6).substring(0, 6);
      final rawName = (p['name'] ?? '').toString();
      final name = rawName.length > 34 ? rawName.substring(0, 34) : rawName.padRight(34);
      final qty = Fmt.intVal(p['stockQuantity']);
      final cost = Fmt.numVal(p['costPrice'] ?? p['purchasePrice']);
      final tp = Fmt.numVal(p['tradePrice']);
      final ret = Fmt.numVal(p['retailPrice']);
      final val = qty * cost;
      allLines.add(
        '$code | $name | ${qty.toString().padLeft(5)} | ${cost.toStringAsFixed(2).padLeft(10)} | ${tp.toStringAsFixed(2).padLeft(10)} | ${ret.toStringAsFixed(2).padLeft(10)} | ${val.toStringAsFixed(2)}',
      );
    }

    const linesPerPage = 54;
    final pages = <List<String>>[];
    for (var i = 0; i < allLines.length; i += linesPerPage) {
      pages.add(allLines.sublist(i, (i + linesPerPage).clamp(0, allLines.length)));
    }
    if (pages.isEmpty) pages.add(['No products']);

    final bytes = _buildPdfBytes(pages);
    final stamp = DateTime.now().millisecondsSinceEpoch;
    return _savePdfFile('Stock_Summary_$stamp.pdf', bytes);
  }

  static Future<String> exportSingleProductPdf({
    required String storeName,
    required String currencySymbol,
    required Map<String, dynamic> product,
  }) async {
    final qty = Fmt.intVal(product['stockQuantity']);
    final cost = Fmt.numVal(product['costPrice'] ?? product['purchasePrice']);
    final tp = Fmt.numVal(product['tradePrice']);
    final ret = Fmt.numVal(product['retailPrice']);
    final lines = <String>[
      '$storeName - PRODUCT DETAIL SHEET',
      'Generated: ${Fmt.dateTime(DateTime.now())}',
      '--------------------------------------------------------------------------------',
      'Product Name   : ${product['name'] ?? ''}',
      'Product Code   : #${product['productCode'] ?? '-'}',
      'Generic / Salt : ${product['genericName'] ?? 'N/A'}',
      'Company / Brand: ${product['companyName'] ?? 'N/A'}',
      'Category       : ${product['category'] ?? 'General'}',
      'Batch No       : ${product['batchNo'] ?? 'B-101'}',
      'Expiry Date    : ${Fmt.date(product['expiryDate'])}',
      '--------------------------------------------------------------------------------',
      'Stock Quantity : $qty units',
      'Cost Price     : ${Fmt.money(cost, symbol: currencySymbol)}',
      'Trade Price    : ${Fmt.money(tp, symbol: currencySymbol)}',
      'Retail / MRP   : ${Fmt.money(ret, symbol: currencySymbol)}',
      'Total Cost Val : ${Fmt.money(qty * cost, symbol: currencySymbol)}',
      'Total Retail   : ${Fmt.money(qty * ret, symbol: currencySymbol)}',
    ];
    final bytes = _buildPdfBytes([lines]);
    final safeCode = (product['productCode'] ?? 'item').toString().replaceAll(RegExp(r'[^A-Za-z0-9_-]'), '_');
    return _savePdfFile('Product_${safeCode}_${DateTime.now().millisecondsSinceEpoch}.pdf', bytes);
  }

  static Future<String> exportPartyStatementPdf({
    required String storeName,
    required String currencySymbol,
    required String partyType,
    required String partyName,
    required double openingBalance,
    required double periodDebits,
    required double periodCredits,
    required double closingBalance,
    required List<dynamic> entries,
  }) async {
    final allLines = <String>[
      '$storeName - $partyType STATEMENT ($partyName)',
      'Generated: ${Fmt.dateTime(DateTime.now())}',
      'Open: ${Fmt.money(openingBalance, symbol: currencySymbol)} | Billed(+): ${Fmt.money(periodDebits, symbol: currencySymbol)} | Paid(-): ${Fmt.money(periodCredits, symbol: currencySymbol)} | Net: ${Fmt.money(closingBalance, symbol: currencySymbol)}',
      '----------------------------------------------------------------------------------------------------',
      'DATE        | VOUCHER / INV #     | TYPE              | DEBIT (+)  | CREDIT (-) | BALANCE',
      '----------------------------------------------------------------------------------------------------',
    ];
    for (final e in entries) {
      final dt = Fmt.date(e['date']).padRight(11).substring(0, 11);
      final vNo = (e['voucherNo'] ?? '-').toString().padRight(19).substring(0, 19);
      final type = (e['type'] ?? e['entryType'] ?? '-').toString().padRight(17).substring(0, 17);
      final deb = Fmt.numVal(e['debit']).toStringAsFixed(2).padLeft(10);
      final cred = Fmt.numVal(e['credit']).toStringAsFixed(2).padLeft(10);
      final bal = Fmt.numVal(e['runningBalance']).toStringAsFixed(2);
      allLines.add('$dt | $vNo | $type | $deb | $cred | $bal');
    }

    const linesPerPage = 54;
    final pages = <List<String>>[];
    for (var i = 0; i < allLines.length; i += linesPerPage) {
      pages.add(allLines.sublist(i, (i + linesPerPage).clamp(0, allLines.length)));
    }
    if (pages.isEmpty) pages.add(['No statement entries']);
    final bytes = _buildPdfBytes(pages);
    final safeName = partyName.replaceAll(RegExp(r'[^A-Za-z0-9_-]'), '_');
    return _savePdfFile('Statement_${safeName}_${DateTime.now().millisecondsSinceEpoch}.pdf', bytes);
  }
}

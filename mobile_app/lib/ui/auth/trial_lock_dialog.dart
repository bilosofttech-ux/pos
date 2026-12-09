import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/common_widgets.dart';
import '../../providers/app_provider.dart';

class TrialLockDialog extends StatefulWidget {
  const TrialLockDialog({super.key});

  @override
  State<TrialLockDialog> createState() => _TrialLockDialogState();
}

class _TrialLockDialogState extends State<TrialLockDialog> {
  final _keyCtrl = TextEditingController();
  bool _activating = false;

  @override
  void dispose() {
    _keyCtrl.dispose();
    super.dispose();
  }

  Future<void> _activate() async {
    final key = _keyCtrl.text.trim();
    if (key.isEmpty) {
      showAppSnack(context, 'Enter your commercial license key.', isError: true);
      return;
    }
    setState(() => _activating = true);
    try {
      final app = context.read<AppProvider>();
      await app.api.post('/users/license/activate', body: {
        'userId': app.currentUser?['id'],
        'licenseKey': key,
      });
      app.clearTrialExpired();
      await app.refreshSessionData();
      if (mounted) {
        Navigator.pop(context);
        showAppSnack(context, 'Lifetime Commercial License activated!');
      }
    } catch (e) {
      if (mounted) showAppSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _activating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Row(
        children: [
          Icon(Icons.workspace_premium, color: AppColors.amber),
          SizedBox(width: 8),
          Text('Activate License'),
        ],
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Enter your CloudPOS & ERP lifetime license key to unlock all modules.',
            style: TextStyle(fontSize: 13),
          ),
          const SizedBox(height: 14),
          TextField(
            controller: _keyCtrl,
            decoration: const InputDecoration(
              labelText: 'License Key',
              hintText: 'BILOPOS-XXXX-XXXX-XXXX',
            ),
          ),
        ],
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Close')),
        ElevatedButton(
          onPressed: _activating ? null : _activate,
          child: _activating
              ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
              : const Text('Activate'),
        ),
      ],
    );
  }
}

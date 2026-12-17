import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/common_widgets.dart';
import '../../providers/app_provider.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  String _mode = 'login'; // 'login' | 'register' | 'forgot'
  bool _loading = false;
  bool _obscurePass = true;

  // Login
  final _loginIdCtrl = TextEditingController();
  final _loginPassCtrl = TextEditingController();
  final _loginOtpCtrl = TextEditingController();
  bool _loginRequiresOtp = false;
  String _loginOtpEmail = '';

  // Register
  final _fullNameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _usernameCtrl = TextEditingController();
  final _regOtpCtrl = TextEditingController();
  final _businessCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _cityCtrl = TextEditingController(text: 'Karachi');
  final _regPassCtrl = TextEditingController();
  final _regConfirmCtrl = TextEditingController();
  String _businessType = 'Pharmacy';
  bool _regOtpSent = false;

  // Forgot Password
  final _forgotEmailCtrl = TextEditingController();
  final _resetCodeCtrl = TextEditingController();
  final _newPassCtrl = TextEditingController();
  bool _codeSent = false;

  @override
  void dispose() {
    _loginIdCtrl.dispose();
    _loginPassCtrl.dispose();
    _loginOtpCtrl.dispose();
    _fullNameCtrl.dispose();
    _emailCtrl.dispose();
    _usernameCtrl.dispose();
    _regOtpCtrl.dispose();
    _businessCtrl.dispose();
    _phoneCtrl.dispose();
    _cityCtrl.dispose();
    _regPassCtrl.dispose();
    _regConfirmCtrl.dispose();
    _forgotEmailCtrl.dispose();
    _resetCodeCtrl.dispose();
    _newPassCtrl.dispose();
    super.dispose();
  }

  String? _validateStrongPassword(String pwd) {
    if (pwd.length < 6) return 'Password must be at least 6 characters long.';
    if (!RegExp(r'[A-Z]').hasMatch(pwd)) return 'Password must include an uppercase letter (A-Z).';
    if (!RegExp(r'[0-9]').hasMatch(pwd)) return 'Password must include a number (0-9).';
    if (!RegExp(r'[^A-Za-z0-9]').hasMatch(pwd)) return 'Password must include a special symbol (!@#\$%^&*).';
    return null;
  }

  Future<void> _handleLogin() async {
    final id = _loginIdCtrl.text.trim();
    final pass = _loginPassCtrl.text.trim();
    if (id.isEmpty || pass.isEmpty) {
      showAppSnack(context, 'Please enter Email/Username and Password.', isError: true);
      return;
    }
    if (_loginRequiresOtp && _loginOtpCtrl.text.trim().length < 4) {
      showAppSnack(context, 'Please enter the 6-digit Gmail OTP code.', isError: true);
      return;
    }

    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final res = await app.api.post('/users/login', body: {
        'username': id,
        'email': id,
        'password': pass,
        if (_loginRequiresOtp && _loginOtpCtrl.text.trim().isNotEmpty)
          'otpCode': _loginOtpCtrl.text.trim(),
      });
      if (res is Map<String, dynamic> && res['requiresVerification'] == true) {
        setState(() {
          _loginRequiresOtp = true;
          _loginOtpEmail = (res['email'] ?? id).toString();
        });
        if (mounted) {
          showAppSnack(
            context,
            (res['message'] ?? 'Verification OTP sent to $_loginOtpEmail.').toString(),
          );
        }
      } else if (res is Map<String, dynamic> && res['id'] != null) {
        setState(() {
          _loginRequiresOtp = false;
          _loginOtpCtrl.clear();
        });
        await app.setUserSession(res);
      } else {
        if (mounted) showAppSnack(context, 'Invalid response from server.', isError: true);
      }
    } catch (e) {
      if (mounted) showAppSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _handleResendLoginOtp() async {
    final target = _loginOtpEmail.isNotEmpty ? _loginOtpEmail : _loginIdCtrl.text.trim();
    if (target.isEmpty) return;
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final res = await app.api.post('/users/resend-otp', body: {
        'email': target,
        'purpose': 'login_verify',
      });
      if (mounted) {
        showAppSnack(
          context,
          (res is Map ? res['message'] : null)?.toString() ?? 'Verification OTP resent.',
        );
      }
    } catch (e) {
      if (mounted) showAppSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _handleSendSignupOtp({bool isResend = false}) async {
    final email = _emailCtrl.text.trim();
    if (email.isEmpty || !email.contains('@') || !email.contains('.')) {
      showAppSnack(context, 'Please enter a valid Gmail / email address first.', isError: true);
      return;
    }
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final endpoint = isResend ? '/users/resend-otp' : '/users/send-signup-otp';
      final res = await app.api.post(endpoint, body: {
        'email': email,
        'fullName': _fullNameCtrl.text.trim(),
        'purpose': 'register',
        if (isResend) 'isResend': true,
      });
      setState(() => _regOtpSent = true);
      if (mounted) {
        showAppSnack(
          context,
          (res is Map ? res['message'] : null)?.toString() ?? 'Verification OTP sent to $email.',
        );
      }
    } catch (e) {
      if (mounted) showAppSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _handleRegister() async {
    final fullName = _fullNameCtrl.text.trim();
    final email = _emailCtrl.text.trim();
    final otpCode = _regOtpCtrl.text.trim();
    final pass = _regPassCtrl.text.trim();
    final confirm = _regConfirmCtrl.text.trim();

    if (fullName.isEmpty || email.isEmpty || pass.isEmpty) {
      showAppSnack(context, 'Full Name, Email, and Password are required.', isError: true);
      return;
    }
    if (!email.contains('@') || !email.contains('.')) {
      showAppSnack(context, 'Please enter a valid email address.', isError: true);
      return;
    }
    if (otpCode.length < 4) {
      showAppSnack(context, 'Please request and enter the 6-digit Gmail OTP code.', isError: true);
      return;
    }
    final pwdErr = _validateStrongPassword(pass);
    if (pwdErr != null) {
      showAppSnack(context, pwdErr, isError: true);
      return;
    }
    if (pass != confirm) {
      showAppSnack(context, 'Passwords do not match.', isError: true);
      return;
    }

    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final res = await app.api.post('/users/register', body: {
        'fullName': fullName,
        'email': email,
        'username': _usernameCtrl.text.trim().isEmpty ? null : _usernameCtrl.text.trim(),
        'otpCode': otpCode,
        'password': pass,
        'businessName': _businessCtrl.text.trim(),
        'businessType': _businessType,
        'phone': _phoneCtrl.text.trim(),
        'city': _cityCtrl.text.trim(),
      });
      if (res is Map<String, dynamic> && res['id'] != null) {
        await app.setBusinessType(_businessType.toLowerCase().contains('pharm') ? 'pharmacy' : 'general');
        await app.setUserSession(res);
        if (mounted) showAppSnack(context, 'Account created successfully!');
      }
    } catch (e) {
      if (mounted) showAppSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _handleSendOtp({bool isResend = false}) async {
    final email = _forgotEmailCtrl.text.trim();
    if (email.isEmpty) {
      showAppSnack(context, 'Please enter your email or username.', isError: true);
      return;
    }
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final endpoint = isResend ? '/users/resend-otp' : '/users/forgot-password';
      final res = await app.api.post(endpoint, body: {
        'email': email,
        if (isResend) 'purpose': 'forgot_password',
      });
      setState(() => _codeSent = true);
      if (mounted) {
        showAppSnack(
          context,
          (res is Map ? res['message'] : null)?.toString() ?? 'Verification code sent to your Gmail inbox.',
        );
      }
    } catch (e) {
      if (mounted) showAppSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _handleResetPassword() async {
    final email = _forgotEmailCtrl.text.trim();
    final code = _resetCodeCtrl.text.trim();
    final newPass = _newPassCtrl.text.trim();
    if (email.isEmpty || code.isEmpty || newPass.isEmpty) {
      showAppSnack(context, 'All fields are required.', isError: true);
      return;
    }
    final pwdErr = _validateStrongPassword(newPass);
    if (pwdErr != null) {
      showAppSnack(context, pwdErr, isError: true);
      return;
    }
    setState(() => _loading = true);
    try {
      final app = context.read<AppProvider>();
      final res = await app.api.post('/users/reset-password', body: {
        'email': email,
        'code': code,
        'newPassword': newPass,
      });
      if (res is Map<String, dynamic> && res['user'] is Map<String, dynamic>) {
        await app.setUserSession(Map<String, dynamic>.from(res['user']));
        if (mounted) showAppSnack(context, 'Password reset successfully!');
      } else if (mounted) {
        showAppSnack(context, 'Password reset! Please log in.');
        setState(() {
          _mode = 'login';
          _codeSent = false;
        });
      }
    } catch (e) {
      if (mounted) showAppSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _showServerUrlDialog() {
    final app = context.read<AppProvider>();
    final ctrl = TextEditingController(text: app.baseUrl);
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Server API URL'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: ctrl,
              decoration: const InputDecoration(
                labelText: 'API Base URL',
                hintText: 'https://bilosoftech.com/api',
              ),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              children: [
                ActionChip(
                  label: const Text('Production'),
                  onPressed: () => ctrl.text = 'https://bilosoftech.com/api',
                ),
                ActionChip(
                  label: const Text('Emulator Local'),
                  onPressed: () => ctrl.text = 'http://10.0.2.2:5000/api',
                ),
                ActionChip(
                  label: const Text('Localhost'),
                  onPressed: () => ctrl.text = 'http://localhost:5000/api',
                ),
              ],
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () async {
              await app.setBaseUrl(ctrl.text);
              if (ctx.mounted) Navigator.pop(ctx);
              if (mounted) showAppSnack(context, 'Server URL updated to ${app.baseUrl}');
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppProvider>();
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 44,
                            height: 44,
                            decoration: BoxDecoration(
                              gradient: const LinearGradient(
                                colors: [AppColors.primary, AppColors.indigo],
                              ),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: const Icon(Icons.storefront_rounded, color: Colors.white, size: 26),
                          ),
                          const SizedBox(width: 12),
                          const Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('CloudPOS & ERP', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
                              Text('Next-Gen Mobile Suite', style: TextStyle(fontSize: 12, color: AppColors.primaryLight)),
                            ],
                          ),
                        ],
                      ),
                      Row(
                        children: [
                          IconButton(
                            tooltip: 'Server Settings',
                            icon: const Icon(Icons.dns_outlined),
                            onPressed: _showServerUrlDialog,
                          ),
                          IconButton(
                            tooltip: 'Toggle Theme',
                            icon: Icon(app.isDarkMode ? Icons.light_mode_outlined : Icons.dark_mode_outlined),
                            onPressed: app.toggleTheme,
                          ),
                        ],
                      ),
                    ],
                  ),
                  const SizedBox(height: 24),
                  SegmentedButton<String>(
                    segments: const [
                      ButtonSegment(value: 'login', label: Text('Login'), icon: Icon(Icons.login, size: 16)),
                      ButtonSegment(value: 'register', label: Text('Create Store'), icon: Icon(Icons.person_add, size: 16)),
                    ],
                    selected: {_mode == 'forgot' ? 'login' : _mode},
                    onSelectionChanged: (s) => setState(() => _mode = s.first),
                  ),
                  const SizedBox(height: 20),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(20),
                      child: _mode == 'login'
                          ? _buildLoginForm()
                          : _mode == 'register'
                              ? _buildRegisterForm()
                              : _buildForgotForm(),
                    ),
                  ),
                  const SizedBox(height: 14),
                  Text(
                    'Server: ${app.baseUrl}',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 11,
                      color: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.5),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildLoginForm() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text('Sign In to Workspace', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
        const SizedBox(height: 16),
        TextField(
          controller: _loginIdCtrl,
          decoration: const InputDecoration(
            labelText: 'Email or Username',
            prefixIcon: Icon(Icons.person_outline),
          ),
          textInputAction: TextInputAction.next,
        ),
        const SizedBox(height: 14),
        TextField(
          controller: _loginPassCtrl,
          obscureText: _obscurePass,
          decoration: InputDecoration(
            labelText: 'Password',
            prefixIcon: const Icon(Icons.lock_outline),
            suffixIcon: IconButton(
              icon: Icon(_obscurePass ? Icons.visibility_off : Icons.visibility),
              onPressed: () => setState(() => _obscurePass = !_obscurePass),
            ),
          ),
          onSubmitted: (_) => _handleLogin(),
        ),
        if (_loginRequiresOtp) ...[
          const SizedBox(height: 12),
          TextField(
            controller: _loginOtpCtrl,
            keyboardType: TextInputType.number,
            decoration: InputDecoration(
              labelText: '6-Digit Gmail OTP',
              helperText: 'Code sent to $_loginOtpEmail',
              prefixIcon: const Icon(Icons.verified_user_outlined),
            ),
          ),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: _loading ? null : _handleResendLoginOtp,
              child: const Text('Resend OTP'),
            ),
          ),
        ],
        const SizedBox(height: 8),
        Align(
          alignment: Alignment.centerRight,
          child: TextButton(
            onPressed: () => setState(() => _mode = 'forgot'),
            child: const Text('Forgot Password?'),
          ),
        ),
        const SizedBox(height: 8),
        ElevatedButton(
          onPressed: _loading ? null : _handleLogin,
          child: _loading
              ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
              : Text(_loginRequiresOtp ? 'Verify & Sign In' : 'Sign In'),
        ),
      ],
    );
  }

  Widget _buildRegisterForm() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text('Create New Store Workspace', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
        const SizedBox(height: 4),
        const Text('Includes 30-day free trial', style: TextStyle(fontSize: 12, color: AppColors.amber)),
        const SizedBox(height: 14),
        TextField(
          controller: _fullNameCtrl,
          decoration: const InputDecoration(labelText: 'Full Name *', prefixIcon: Icon(Icons.badge_outlined)),
        ),
        const SizedBox(height: 12),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: TextField(
                controller: _emailCtrl,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(labelText: 'Gmail / Email *', prefixIcon: Icon(Icons.email_outlined)),
              ),
            ),
            const SizedBox(width: 8),
            SizedBox(
              height: 52,
              child: OutlinedButton(
                onPressed: _loading ? null : () => _handleSendSignupOtp(isResend: _regOtpSent),
                child: Text(_regOtpSent ? 'Resend' : 'Send OTP'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _regOtpCtrl,
          keyboardType: TextInputType.number,
          decoration: InputDecoration(
            labelText: '6-Digit Gmail Verification OTP *',
            helperText: _regOtpSent ? 'Enter the code sent to your email' : 'Tap Send OTP to verify your Gmail',
            prefixIcon: const Icon(Icons.mark_email_read_outlined),
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _businessCtrl,
          decoration: const InputDecoration(labelText: 'Store / Business Name', prefixIcon: Icon(Icons.store_outlined)),
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          initialValue: _businessType,
          decoration: const InputDecoration(labelText: 'Business Type', prefixIcon: Icon(Icons.category_outlined)),
          items: const [
            DropdownMenuItem(value: 'Pharmacy', child: Text('Pharmacy / Medical Store')),
            DropdownMenuItem(value: 'General Store', child: Text('General / Grocery / Retail')),
            DropdownMenuItem(value: 'Wholesale', child: Text('Wholesale Distribution')),
          ],
          onChanged: (v) => setState(() => _businessType = v ?? 'Pharmacy'),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _phoneCtrl,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(labelText: 'Phone'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: TextField(
                controller: _cityCtrl,
                decoration: const InputDecoration(labelText: 'City'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _regPassCtrl,
          obscureText: _obscurePass,
          decoration: const InputDecoration(
            labelText: 'Password * (A-Z, 0-9, symbol, 6+ chars)',
            prefixIcon: Icon(Icons.lock_outline),
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _regConfirmCtrl,
          obscureText: _obscurePass,
          decoration: const InputDecoration(
            labelText: 'Confirm Password *',
            prefixIcon: Icon(Icons.lock_reset),
          ),
        ),
        const SizedBox(height: 16),
        ElevatedButton(
          onPressed: _loading ? null : _handleRegister,
          child: _loading
              ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
              : const Text('Create Store Account'),
        ),
      ],
    );
  }

  Widget _buildForgotForm() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            IconButton(
              icon: const Icon(Icons.arrow_back),
              onPressed: () => setState(() => _mode = 'login'),
            ),
            const Text('Reset Password', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
          ],
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _forgotEmailCtrl,
          decoration: const InputDecoration(labelText: 'Registered Email or Username'),
        ),
        const SizedBox(height: 12),
        if (_codeSent) ...[
          TextField(
            controller: _resetCodeCtrl,
            decoration: const InputDecoration(labelText: '6-Digit Verification Code'),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _newPassCtrl,
            obscureText: true,
            decoration: const InputDecoration(labelText: 'New Password (A-Z, 0-9, symbol, 6+ chars)'),
          ),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: _loading ? null : () => _handleSendOtp(isResend: true),
              child: const Text('Resend Code'),
            ),
          ),
          const SizedBox(height: 8),
          ElevatedButton(
            onPressed: _loading ? null : _handleResetPassword,
            child: const Text('Reset Password'),
          ),
        ] else
          ElevatedButton(
            onPressed: _loading ? null : () => _handleSendOtp(),
            child: const Text('Send Verification Code'),
          ),
      ],
    );
  }
}

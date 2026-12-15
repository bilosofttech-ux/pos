'use client';

const safeStorage = {
  getItem: (key) => {
    if (typeof window === 'undefined') return null;
    try {
      if (key === 'pos_current_user') {
        return sessionStorage.getItem(key);
      }
      return localStorage.getItem(key);
    } catch (e) { return null; }
  },
  setItem: (key, val) => {
    if (typeof window === 'undefined') return;
    try {
      if (key === 'pos_current_user') {
        sessionStorage.setItem(key, val);
        try { localStorage.removeItem(key); } catch (err) {}
        return;
      }
      localStorage.setItem(key, val);
    } catch (e) {}
  },
  removeItem: (key) => {
    if (typeof window === 'undefined') return;
    try {
      if (key === 'pos_current_user') {
        sessionStorage.removeItem(key);
        try { localStorage.removeItem(key); } catch (err) {}
        return;
      }
      localStorage.removeItem(key);
    } catch (e) {}
  }
};

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Shield,
  Lock,
  User,
  Users,
  Key,
  CheckCircle2,
  ArrowRight,
  Eye,
  EyeOff,
  AlertCircle,
  Building2,
  Store,
  Landmark,
  ShieldCheck,
  ShoppingBag,
  Package,
  UserCheck,
  Zap,
  Mail,
  UserPlus,
  LogIn,
  KeyRound,
  RefreshCw,
  ChevronRight,
  X,
  Layers,
} from 'lucide-react';
import apiClient from '../services/apiClient';

// Official Multicolor Google SVG Icon
function GoogleIcon({ className = 'w-5 h-5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

export default function LoginScreen({ onLoginSuccess, initialMode = 'login' }) {
  // Mode: 'login' | 'register' | 'forgot'
  const [authMode, setAuthMode] = useState(initialMode);

  // Common Form States
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Login States - Always empty by default; user must enter their own credentials
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginRequiresOtp, setLoginRequiresOtp] = useState(false);
  const [loginOtpEmail, setLoginOtpEmail] = useState('');
  const [loginOtpCode, setLoginOtpCode] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);

  // Persistent per-browser device identifier
  const getDeviceId = () => {
    if (typeof window === 'undefined') return 'web-ssr';
    try {
      let devId = window.localStorage.getItem('pos_device_id');
      if (!devId) {
        devId = 'dev_' + Math.random().toString(36).slice(2) + '_' + Date.now().toString(36);
        window.localStorage.setItem('pos_device_id', devId);
      }
      return devId;
    } catch (e) {
      return 'web-browser';
    }
  };

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = setTimeout(() => setOtpCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(t);
  }, [otpCooldown]);

  // Register States
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regBusinessName, setRegBusinessName] = useState('');
  const [regBusinessType, setRegBusinessType] = useState('Pharmacy');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regOtpSent, setRegOtpSent] = useState(false);
  const [regOtpCode, setRegOtpCode] = useState('');

  // Forgot Password States
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStep, setForgotStep] = useState(1); // 1: Enter email, 2: Enter code & new password
  const [inputResetCode, setInputResetCode] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');

  // Google Modal
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleEmailInput, setGoogleEmailInput] = useState('');
  const [googleNameInput, setGoogleNameInput] = useState('');
  const [googleRequiresOtp, setGoogleRequiresOtp] = useState(false);
  const [googleOtpCode, setGoogleOtpCode] = useState('');

  // Quick Demo Accounts Toggle
  const [showDemoSection, setShowDemoSection] = useState(false);
  const [liveUsers, setLiveUsers] = useState([]);

  // Auto-fill username when email typed in register
  const handleEmailChange = (val) => {
    setRegEmail(val);
    if (regOtpSent) {
      setRegOtpSent(false);
      setRegOtpCode('');
    }
    if (!regUsername || regUsername === regEmail.split('@')[0]) {
      setRegUsername(val.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, ''));
    }
  };

  // Clean mount: ensure blank form and purge stale persistent user session from localStorage
  useEffect(() => {
    setLoginIdentifier('');
    setLoginPassword('');
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('pos_current_user');
      } catch (e) {}
    }
  }, []);

  // Session state initialized

  // Centralized session bootstrap with multi-tenant company isolation
  const handleAuthSuccess = (data, customDelay = 0) => {
    if (!data || !data.id) return;
    safeStorage.setItem('pos_current_user', JSON.stringify(data));
    if (data.company) {
      safeStorage.setItem('pos_company_info', JSON.stringify(data.company));
      try {
        window.localStorage.setItem('pos_company_info', JSON.stringify(data.company));
      } catch (e) {}
    } else {
      safeStorage.removeItem('pos_company_info');
      try {
        window.localStorage.removeItem('pos_company_info');
      } catch (e) {}
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('company_profile_updated'));
      window.dispatchEvent(new CustomEvent('pos_user_logged_in', { detail: data }));
    }
    if (customDelay > 0) {
      setTimeout(() => {
        onLoginSuccess(data);
      }, customDelay);
    } else {
      onLoginSuccess(data);
    }
  };

  // 1. Handle Login Submit (with strict Gmail OTP verification for unverified accounts / new devices)
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!loginIdentifier || !loginPassword) {
      setErrorMsg('Please enter both Email/Username and Password.');
      return;
    }
    if (loginRequiresOtp && (!loginOtpCode || loginOtpCode.trim().length < 4)) {
      setErrorMsg('Please enter the 6-digit Gmail verification OTP sent to your email.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const data = await apiClient.post('/users/login', {
        username: loginIdentifier,
        email: loginIdentifier,
        password: loginPassword,
        deviceId: getDeviceId(),
        ...(loginRequiresOtp && loginOtpCode.trim() ? { otpCode: loginOtpCode.trim() } : {}),
      });

      if (data && data.requiresVerification) {
        setLoginRequiresOtp(true);
        setLoginOtpEmail(data.email || loginIdentifier);
        setOtpCooldown(25);
        setSuccessMsg(data.message || `Verification OTP sent to ${data.email}. Check your Gmail inbox.`);
      } else if (data && data.id) {
        setLoginRequiresOtp(false);
        setLoginOtpCode('');
        handleAuthSuccess(data);
      } else {
        setErrorMsg('Invalid response from authentication server.');
      }
    } catch (err) {
      console.error('Login error:', err);
      const isNetworkErr = !err.status || err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError');
      if (isNetworkErr) {
        setErrorMsg('Cannot reach backend server. Please verify port 5000 is running.');
      } else if (err.status === 401) {
        setErrorMsg('Invalid credentials. Please verify your Email/Username and Password.');
      } else if (err.status === 403) {
        setErrorMsg('Account disabled. Please contact system administrator.');
      } else {
        setErrorMsg(err.data?.error || err.message || 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Unified Resend OTP Handler
  const handleResendOtp = async (emailTarget, purpose, fullNameTarget = '') => {
    if (otpCooldown > 0) return;
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const res = await apiClient.post('/users/resend-otp', {
        email: emailTarget,
        purpose,
        fullName: fullNameTarget,
      });
      if (res && res.success) {
        setOtpCooldown(25);
        setSuccessMsg(res.message || `New verification OTP sent to ${res.email || emailTarget}.`);
      } else {
        setErrorMsg(res?.error || 'Failed to resend OTP.');
      }
    } catch (err) {
      setErrorMsg(err.data?.error || err.message || 'Failed to resend OTP.');
    } finally {
      setLoading(false);
    }
  };

  // 2. Handle Send Signup Gmail OTP
  const handleSendSignupOtp = async () => {
    setErrorMsg('');
    setSuccessMsg('');

    if (!regFullName || !regEmail || !regPassword) {
      setErrorMsg('Full Name, Email, and Password are required.');
      return;
    }
    if (!regEmail.includes('@') || !regEmail.includes('.')) {
      setErrorMsg('Please provide a valid Gmail / email address.');
      return;
    }
    if (regPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (!/[A-Z]/.test(regPassword)) {
      setErrorMsg('Password must contain at least one uppercase letter (A-Z).');
      return;
    }
    if (!/[0-9]/.test(regPassword)) {
      setErrorMsg('Password must contain at least one number (0-9).');
      return;
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(regPassword)) {
      setErrorMsg('Password must contain at least one special symbol (!@#$%^&* etc.).');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.post('/users/send-signup-otp', {
        email: regEmail,
        fullName: regFullName,
      });
      if (res && res.success) {
        setRegOtpSent(true);
        setOtpCooldown(25);
        setSuccessMsg(res.message || `Verification OTP sent to ${regEmail}. Please check your Gmail inbox.`);
      } else {
        setErrorMsg(res?.error || 'Failed to send verification OTP.');
      }
    } catch (err) {
      setErrorMsg(err.data?.error || err.message || 'Failed to send verification OTP.');
    } finally {
      setLoading(false);
    }
  };

  // 2b. Handle Register Submit
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!regOtpSent) {
      await handleSendSignupOtp();
      return;
    }

    setErrorMsg('');
    setSuccessMsg('');

    if (!regOtpCode || regOtpCode.trim().length < 4) {
      setErrorMsg('Please enter the 6-digit verification OTP sent to your Gmail.');
      return;
    }

    setLoading(true);

    try {
      const data = await apiClient.post('/users/register', {
        fullName: regFullName,
        email: regEmail,
        username: regUsername,
        password: regPassword,
        otpCode: regOtpCode.trim(),
        deviceId: getDeviceId(),
        businessName: regBusinessName,
        businessType: regBusinessType,
      });

      if (data && data.id) {
        setSuccessMsg('Gmail verified & account created! Launching your workspace...');
        handleAuthSuccess(data, 800);
      } else {
        setErrorMsg('Registration failed on server.');
      }
    } catch (err) {
      console.error('Register error:', err);
      setErrorMsg(err.data?.error || err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  // 3. Handle Google Login / One-Tap (with Gmail OTP verification for new accounts)
  const handleGoogleAuth = async (email, name) => {
    const targetEmail = (email || googleEmailInput || '').trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setErrorMsg('Please enter a valid Gmail address.');
      return;
    }
    const targetName = name || googleNameInput || targetEmail.split('@')[0];

    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const data = await apiClient.post('/users/google-login', {
        email: targetEmail,
        fullName: targetName,
        googleId: 'google_' + Math.random().toString(36).substring(2),
        avatarUrl: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(targetName)}`,
        deviceId: getDeviceId(),
        ...(googleRequiresOtp && googleOtpCode.trim() ? { otpCode: googleOtpCode.trim() } : {}),
      });

      if (data && data.requiresVerification) {
        setGoogleRequiresOtp(true);
        setOtpCooldown(25);
        setSuccessMsg(data.message || `Verification OTP sent to ${targetEmail}. Check your Gmail inbox.`);
      } else if (data && data.id) {
        setShowGoogleModal(false);
        setGoogleRequiresOtp(false);
        setGoogleOtpCode('');
        handleAuthSuccess(data);
      } else {
        setErrorMsg('Google login failed.');
      }
    } catch (err) {
      console.error('Google auth error:', err);
      setErrorMsg(err.data?.error || err.message || 'Google authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  // 4. Handle Forgot Password - Request OTP Code via Real-Time Email
  const handleRequestResetCode = async (e) => {
    e.preventDefault();
    if (!forgotEmail) {
      setErrorMsg('Please enter your registered email address.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const data = await apiClient.post('/users/forgot-password', { email: forgotEmail });
      if (data && data.success) {
        setInputResetCode('');
        setForgotStep(2);
        setOtpCooldown(25);
        setSuccessMsg(data.message || `6-digit verification OTP sent to ${forgotEmail}. Please check your Gmail inbox.`);
      } else {
        setErrorMsg(data?.error || 'Account not found.');
      }
    } catch (err) {
      setErrorMsg(err.data?.error || err.message || 'No account found with this email.');
    } finally {
      setLoading(false);
    }
  };

  // 5. Handle Forgot Password - Reset Password & Auto Login
  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!inputResetCode || !newResetPassword) {
      setErrorMsg('Please enter verification code and new password.');
      return;
    }

    if (newResetPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    if (!/[A-Z]/.test(newResetPassword) || !/[0-9]/.test(newResetPassword) || !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(newResetPassword)) {
      setErrorMsg('New password must contain 1 uppercase letter, 1 number, and 1 special symbol.');
      return;
    }

    if (newResetPassword !== confirmResetPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const data = await apiClient.post('/users/reset-password', {
        email: forgotEmail,
        code: inputResetCode,
        newPassword: newResetPassword,
        deviceId: getDeviceId(),
      });

      if (data && data.success) {
        setSuccessMsg('Password reset successfully! Logging you in...');
        if (data.user && data.user.id) {
          handleAuthSuccess(data.user, 800);
        } else {
          const loginData = await apiClient.post('/users/login', {
            username: forgotEmail,
            password: newResetPassword,
            deviceId: getDeviceId(),
          });
          if (loginData && loginData.id) {
            handleAuthSuccess(loginData, 800);
          } else {
            setAuthMode('login');
            setLoginIdentifier(forgotEmail);
            setLoginPassword(newResetPassword);
          }
        }
      } else {
        setErrorMsg(data?.error || 'Password reset failed.');
      }
    } catch (err) {
      setErrorMsg(err.data?.error || err.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070913] text-white flex items-center justify-center p-4 sm:p-6 font-poppins relative overflow-hidden select-none">
      {/* Dynamic Ambient Background Glows */}
      <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-gradient-to-br from-indigo-600/15 via-purple-600/10 to-transparent rounded-full blur-3xl pointer-events-none -translate-y-1/2" />
      <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-gradient-to-tl from-cyan-500/15 via-emerald-500/10 to-transparent rounded-full blur-3xl pointer-events-none translate-y-1/2" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none" />

      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10 my-auto">
        
        {/* Left Hero & Value Showcase */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-cyan-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold tracking-wide shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
              <span>Multi-Tenant Cloud POS & ERP</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Your Personal Store, <br />
              <span className="bg-gradient-to-r from-cyan-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
                Isolated & High-Speed.
              </span>
            </h1>

            <p className="text-slate-400 text-xs sm:text-sm leading-relaxed font-normal">
              Register your dedicated account to manage your own products, barcode inventory, purchase bills, and live financial ledgers in complete privacy.
            </p>
          </div>

          {/* Key Advantages Checklist */}
          <div className="space-y-2.5 text-xs text-slate-300">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Private Database Workspace (Zero Cross-User Data Exposure)</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Real-Time Cloud PostgreSQL Persistence on Supabase</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>One-Click Sign In with Email, Google & OTP Recovery</span>
            </div>
          </div>

          {/* Real-Time Session Security Notice */}
          <div className="pt-2 p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800 text-xs text-slate-300 space-y-1.5 shadow-md">
            <div className="flex items-center gap-2 text-cyan-400 font-bold">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              <span>Real-Time Session Security</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              For client privacy, username and password fields are never prefilled. Closing the browser automatically terminates your session, requiring sign in every time.
            </p>
          </div>
        </div>

        {/* Right Glassmorphic Interactive Auth Card */}
        <div className="lg:col-span-7">
          <div className="p-7 sm:p-9 rounded-3xl bg-slate-900/90 backdrop-blur-2xl border border-slate-700/60 shadow-2xl shadow-black/80 space-y-6 relative">
            
            {/* Header Tabs: Sign In vs Create Account */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    authMode === 'login'
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign In</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    authMode === 'register'
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Create Account</span>
                  </span>
                </button>
              </div>

              {authMode === 'forgot' && (
                <span className="text-xs text-cyan-400 font-bold flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Password Recovery</span>
                </span>
              )}
            </div>

            {/* Error & Success Messages */}
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-600/60 text-rose-300 text-xs flex items-center gap-2.5 animate-fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-600/60 text-emerald-300 text-xs flex items-center gap-2.5 animate-fade-in">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* ================= MODE 1: LOGIN ================= */}
            {authMode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Email or Username</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      name="username"
                      id="username"
                      autoComplete="off"
                      required
                      value={loginIdentifier}
                      onChange={(e) => {
                        setLoginIdentifier(e.target.value);
                        setLoginRequiresOtp(false);
                        setLoginOtpCode('');
                        setErrorMsg('');
                      }}
                      placeholder="Enter your Email or Username"
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950/70 border border-slate-700/80 text-white placeholder-slate-500 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-300">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('forgot');
                        setForgotStep(1);
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                      className="text-[11px] text-cyan-400 hover:text-cyan-300 font-medium transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      name="password"
                      id="password"
                      autoComplete="new-password"
                      required
                      value={loginPassword}
                      onChange={(e) => {
                        setLoginPassword(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-11 py-3 rounded-xl bg-slate-950/70 border border-slate-700/80 text-white placeholder-slate-500 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
                    >
                      {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {loginRequiresOtp && (
                  <div className="p-3.5 rounded-2xl bg-cyan-950/40 border border-cyan-500/40 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-cyan-300">
                        Gmail Verification OTP ({loginOtpEmail})
                      </label>
                      <button
                        type="button"
                        onClick={() => handleResendOtp(loginOtpEmail || loginIdentifier, 'login_verify')}
                        disabled={loading || otpCooldown > 0}
                        className="text-[11px] font-bold text-amber-400 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {otpCooldown > 0 ? `Resend in ${otpCooldown}s` : 'Resend OTP'}
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={loginOtpCode}
                      onChange={(e) => setLoginOtpCode(e.target.value)}
                      placeholder="Enter 6-digit code from Gmail"
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-cyan-500/50 text-center font-mono tracking-widest text-base font-bold text-white focus:ring-2 focus:ring-cyan-500"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setLoginRequiresOtp(false);
                          setLoginOtpCode('');
                          setSuccessMsg('');
                          setErrorMsg('');
                        }}
                        className="text-[10.5px] text-slate-400 hover:text-white cursor-pointer"
                      >
                        Cancel verification
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-bold text-sm shadow-xl shadow-indigo-600/30 hover:shadow-indigo-600/50 transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>{loginRequiresOtp ? 'Verify Gmail OTP & Sign In' : 'Sign In to Your Workspace'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                {/* Divider */}
                <div className="relative flex py-1 items-center">
                  <div className="flex-grow border-t border-slate-800" />
                  <span className="flex-shrink mx-4 text-[11px] uppercase font-bold text-slate-500 tracking-wider">
                    Or Continue With
                  </span>
                  <div className="flex-grow border-t border-slate-800" />
                </div>

                {/* Google Sign-In Button */}
                <button
                  type="button"
                  onClick={() => setShowGoogleModal(true)}
                  className="w-full py-3 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700/80 text-white text-xs font-semibold flex items-center justify-center gap-3 transition-colors cursor-pointer shadow-md shadow-black/40"
                >
                  <GoogleIcon className="w-4 h-4" />
                  <span>Sign In with Google</span>
                </button>
              </form>
            )}

            {/* ================= MODE 2: REGISTER ================= */}
            {authMode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Your Full Name</label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={regFullName}
                        onChange={(e) => setRegFullName(e.target.value)}
                        placeholder="e.g. John Doe"
                        className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white text-xs font-medium focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Email Address</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => handleEmailChange(e.target.value)}
                        placeholder="name@business.com"
                        className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white text-xs font-medium focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Store / Business Name</label>
                    <div className="relative">
                      <Store className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={regBusinessName}
                        onChange={(e) => setRegBusinessName(e.target.value)}
                        placeholder="e.g. Al-Madina Superstore"
                        className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white text-xs font-medium focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Industry / Store Type</label>
                    <div className="relative">
                      <Layers className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <select
                        value={regBusinessType}
                        onChange={(e) => setRegBusinessType(e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white text-xs font-medium focus:ring-2 focus:ring-indigo-500 appearance-none cursor-pointer"
                      >
                        <option value="Pharmacy">💊 Pharmacy & Medical Store</option>
                        <option value="General Store">🛒 FMCG Supermarket & Grocery</option>
                        <option value="Electronics">📱 Electronics & Mobile Plaza</option>
                        <option value="Garments">👕 Fashion Apparel & Boutique</option>
                        <option value="Hardware">🔧 Hardware, Tools & Sanitary</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Create Password</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="At least 4 chars"
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white text-xs font-medium focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword(!showRegPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        {showRegPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-300">Confirm Password</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white text-xs font-medium focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Password Strength Requirement Badges */}
                <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5 text-[11px]">
                  <div className="text-slate-400 font-medium">Password Requirements:</div>
                  <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                    <div className={`flex items-center gap-1.5 transition-colors ${/[A-Z]/.test(regPassword) ? 'text-emerald-400 font-bold' : 'text-slate-500'}`}>
                      <span>{/[A-Z]/.test(regPassword) ? '✓' : '○'}</span>
                      <span>1 Capital Letter (A-Z)</span>
                    </div>
                    <div className={`flex items-center gap-1.5 transition-colors ${/[0-9]/.test(regPassword) ? 'text-emerald-400 font-bold' : 'text-slate-500'}`}>
                      <span>{/[0-9]/.test(regPassword) ? '✓' : '○'}</span>
                      <span>1 Number (0-9)</span>
                    </div>
                    <div className={`flex items-center gap-1.5 transition-colors ${/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(regPassword) ? 'text-emerald-400 font-bold' : 'text-slate-500'}`}>
                      <span>{/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(regPassword) ? '✓' : '○'}</span>
                      <span>1 Special Symbol (!@#$)</span>
                    </div>
                    <div className={`flex items-center gap-1.5 transition-colors ${regPassword.length >= 6 ? 'text-emerald-400 font-bold' : 'text-slate-500'}`}>
                      <span>{regPassword.length >= 6 ? '✓' : '○'}</span>
                      <span>Min. 6 Characters</span>
                    </div>
                  </div>
                </div>

                {regOtpSent && (
                  <div className="p-3.5 rounded-2xl bg-cyan-950/40 border border-cyan-500/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-cyan-300">Enter 6-Digit Gmail Verification OTP</label>
                      <button
                        type="button"
                        onClick={() => handleResendOtp(regEmail, 'register', regFullName)}
                        disabled={loading || otpCooldown > 0}
                        className="text-[11px] font-bold text-amber-400 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {otpCooldown > 0 ? `Resend in ${otpCooldown}s` : 'Resend OTP'}
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={regOtpCode}
                      onChange={(e) => setRegOtpCode(e.target.value)}
                      placeholder="Enter 6-digit code from Gmail"
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-cyan-500/50 text-center font-mono tracking-widest text-base font-bold text-white focus:ring-2 focus:ring-cyan-500"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-500 to-cyan-500 hover:from-emerald-500 hover:to-cyan-400 text-white font-bold text-sm shadow-xl shadow-emerald-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>{regOtpSent ? 'Verify Gmail & Create Account' : 'Send Gmail Verification OTP'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <div className="relative flex py-1 items-center">
                  <div className="flex-grow border-t border-slate-800" />
                  <span className="flex-shrink mx-4 text-[11px] uppercase font-bold text-slate-500 tracking-wider">
                    Or Sign Up With
                  </span>
                  <div className="flex-grow border-t border-slate-800" />
                </div>

                <button
                  type="button"
                  onClick={() => setShowGoogleModal(true)}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700/80 text-white text-xs font-semibold flex items-center justify-center gap-3 transition-colors cursor-pointer"
                >
                  <GoogleIcon className="w-4 h-4" />
                  <span>Instant Register with Google</span>
                </button>
              </form>
            )}

            {/* ================= MODE 3: FORGOT PASSWORD ================= */}
            {authMode === 'forgot' && (
              <div className="space-y-4">
                {forgotStep === 1 ? (
                  <form onSubmit={handleRequestResetCode} className="space-y-4">
                    <p className="text-xs text-slate-300">
                      Enter your account email address. We will generate a secure 6-digit verification code to reset your password.
                    </p>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-300">Registered Email Address</label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          placeholder="e.g. admin@pharmacareerp.com"
                          className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950/70 border border-slate-700 text-white text-sm focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3.5 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {loading ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <span>Send 6-Digit Verification Code</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                    <div className="p-3.5 rounded-2xl bg-cyan-950/40 border border-cyan-500/40 text-cyan-200 text-xs space-y-1">
                      <div className="font-bold flex items-center gap-1.5 text-cyan-300">
                        <KeyRound className="w-4 h-4" />
                        <span>Check Your Gmail Inbox</span>
                      </div>
                      <p>
                        We sent a 6-digit verification code to <span className="font-bold text-white">{forgotEmail}</span>. Enter it below to reset your password.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-300">6-Digit Verification Code</label>
                        <button
                          type="button"
                          onClick={() => handleResendOtp(forgotEmail, 'forgot_password')}
                          disabled={loading || otpCooldown > 0}
                          className="text-[11px] font-bold text-amber-400 hover:underline cursor-pointer disabled:opacity-50"
                        >
                          {otpCooldown > 0 ? `Resend in ${otpCooldown}s` : 'Resend Code'}
                        </button>
                      </div>
                      <input
                        type="text"
                        required
                        value={inputResetCode}
                        onChange={(e) => setInputResetCode(e.target.value)}
                        placeholder="123456"
                        maxLength={6}
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-center font-mono tracking-widest text-lg font-bold text-white focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-300">New Password</label>
                        <input
                          type="password"
                          required
                          value={newResetPassword}
                          onChange={(e) => setNewResetPassword(e.target.value)}
                          placeholder="Min 6 chars + A-Z + 0-9 + !@#"
                          className="w-full px-3 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white text-xs focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-300">Confirm New Password</label>
                        <input
                          type="password"
                          required
                          value={confirmResetPassword}
                          onChange={(e) => setConfirmResetPassword(e.target.value)}
                          placeholder="Repeat new password"
                          className="w-full px-3 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-white text-xs focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 text-[10.5px] p-2 rounded-xl bg-slate-950/70 border border-slate-800">
                      <div className={/[A-Z]/.test(newResetPassword) ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                        {/[A-Z]/.test(newResetPassword) ? '✓' : '○'} 1 Capital (A-Z)
                      </div>
                      <div className={/[0-9]/.test(newResetPassword) ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                        {/[0-9]/.test(newResetPassword) ? '✓' : '○'} 1 Number (0-9)
                      </div>
                      <div className={/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(newResetPassword) ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                        {/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(newResetPassword) ? '✓' : '○'} 1 Symbol (!@#$)
                      </div>
                      <div className={newResetPassword.length >= 6 ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                        {newResetPassword.length >= 6 ? '✓' : '○'} Min. 6 Chars
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-500 hover:from-emerald-500 hover:to-cyan-400 text-white text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {loading ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <span>Reset Password & Sign In</span>
                          <CheckCircle2 className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>
                )}

                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setForgotStep(1);
                      setErrorMsg('');
                    }}
                    className="text-xs text-slate-400 hover:text-white transition-colors"
                  >
                    ‹ Return to Sign In
                  </button>
                </div>
              </div>
            )}

            <div className="pt-2 text-center text-[11px] text-slate-500 font-medium">
              Enterprise Tenant Security • End-to-End Database Isolation • PostgreSQL
            </div>
          </div>
        </div>

      </div>

      {/* Google Sign-In Interactive Popup Modal */}
      {showGoogleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700 p-6 shadow-2xl text-white relative space-y-4">
            <button
              onClick={() => setShowGoogleModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3">
              <GoogleIcon className="w-6 h-6" />
              <div>
                <h3 className="text-sm font-bold text-white">Sign in with Google</h3>
                <p className="text-[11px] text-slate-400">Choose Google account to proceed</p>
              </div>
            </div>



            {/* Custom Google account entry */}
            <div className="border-t border-slate-800 pt-3 space-y-2.5">
              <span className="text-[11px] text-slate-400 block">Enter your Gmail address to continue:</span>
              <input
                type="email"
                value={googleEmailInput}
                onChange={(e) => {
                  setGoogleEmailInput(e.target.value);
                  setGoogleRequiresOtp(false);
                  setGoogleOtpCode('');
                }}
                placeholder="your.google@gmail.com"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs focus:ring-2 focus:ring-indigo-500"
              />
              {googleRequiresOtp && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-cyan-300">Enter 6-Digit Gmail Verification OTP</label>
                    <button
                      type="button"
                      onClick={() => handleResendOtp(googleEmailInput, 'google_verify', googleNameInput)}
                      disabled={loading || otpCooldown > 0}
                      className="text-[10.5px] font-bold text-amber-400 hover:underline cursor-pointer disabled:opacity-50"
                    >
                      {otpCooldown > 0 ? `Resend in ${otpCooldown}s` : 'Resend OTP'}
                    </button>
                  </div>
                  <input
                    type="text"
                    maxLength={6}
                    value={googleOtpCode}
                    onChange={(e) => setGoogleOtpCode(e.target.value)}
                    placeholder="123456"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-cyan-500 text-center font-mono tracking-widest text-sm font-bold text-white"
                  />
                </div>
              )}
              <button
                type="button"
                disabled={loading}
                onClick={() => handleGoogleAuth()}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Processing...' : googleRequiresOtp ? 'Verify Gmail & Sign In' : 'Continue with this Google Account'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

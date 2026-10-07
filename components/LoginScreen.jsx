'use client';

const safeStorage = {
  getItem: (key) => {
    if (typeof window === 'undefined') return null;
    try { return localStorage.getItem(key); } catch (e) { return null; }
  },
  setItem: (key, val) => {
    if (typeof window === 'undefined') return;
    try { localStorage.setItem(key, val); } catch (e) {}
  },
  removeItem: (key) => {
    if (typeof window === 'undefined') return;
    try { localStorage.removeItem(key); } catch (e) {}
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
  Activity,
  Layers,
  Check,
} from 'lucide-react';
import apiClient from '../services/apiClient';

export default function LoginScreen({ onLoginSuccess }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRoleBadge, setSelectedRoleBadge] = useState('Admin');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [branchName, setBranchName] = useState('Main Head Office');
  const [liveUsers, setLiveUsers] = useState([]);

  // Fetch live active users from backend to ensure currently existing accounts are shown
  useEffect(() => {
    const loadUsers = async () => {
      try {
        const data = await apiClient.get('/users');
        if (Array.isArray(data)) {
          setLiveUsers(data);
        }
      } catch (err) {
        console.warn('Could not fetch user list:', err);
      }
    };
    loadUsers();
  }, []);

  const getRoleIcon = (role) => {
    switch (role) {
      case 'Admin': return Shield;
      case 'Manager': return ShieldCheck;
      case 'Accountant': return Landmark;
      case 'Cashier': return Store;
      case 'Salesman': return User;
      case 'Purchase Officer': return ShoppingBag;
      case 'Warehouse Manager': return Package;
      default: return UserCheck;
    }
  };

  const handleSelectQuickAccount = (u) => {
    setUsername(u.username);
    setPassword(u.password || '123456');
    setSelectedRoleBadge(u.role);
    setErrorMsg('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username || !password) {
      setErrorMsg('Please enter both Username and Password.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const data = await apiClient.post('/users/login', { username, password });
      if (data && data.id) {
        safeStorage.setItem('pos_current_user', JSON.stringify(data));
        onLoginSuccess(data);
      } else {
        setErrorMsg('Invalid response from authentication server.');
      }
    } catch (err) {
      console.error('Login error:', err);
      const isNetworkErr = !err.status || err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError');
      if (isNetworkErr) {
        setErrorMsg('Connecting to backend server... Please wait a moment and try signing in again.');
      } else if (err.response?.status === 401 || err.status === 401) {
        setErrorMsg('Access Denied: Invalid username or password.');
      } else if (err.response?.status === 403 || err.status === 403) {
        setErrorMsg('Account Disabled: Please contact System Administrator.');
      } else {
        setErrorMsg(err.response?.data?.error || err.data?.error || err.message || 'Authentication failed. Please check credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070913] text-white flex items-center justify-center p-4 sm:p-6 font-poppins relative overflow-hidden select-none">
      {/* Dynamic Ambient Background Glows */}
      <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-gradient-to-br from-indigo-600/15 via-purple-600/10 to-transparent rounded-full blur-3xl pointer-events-none -translate-y-1/2" />
      <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-gradient-to-tl from-cyan-500/15 via-emerald-500/10 to-transparent rounded-full blur-3xl pointer-events-none translate-y-1/2" />
      
      {/* Decorative Grid Mesh */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none" />

      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10 my-auto">
        
        {/* Left Hero & Quick Role Switcher */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-cyan-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold tracking-wide shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
              <span>Cloud Enterprise POS & ERP v2.0</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight">
              Smarter Commerce, <br />
              <span className="bg-gradient-to-r from-cyan-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
                Infinite Possibilities.
              </span>
            </h1>

            <p className="text-slate-400 text-sm sm:text-base leading-relaxed font-normal">
              High-velocity POS billing, multi-branch inventory, AI-driven demand forecasting, and real-time ledger accounting.
            </p>
          </div>

          {/* Quick Demo Accounts Selection */}
          <div className="p-5 rounded-2xl bg-slate-900/60 backdrop-blur-xl border border-slate-800/80 shadow-2xl space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-400" />
                <span>Quick Role Sign-In</span>
              </span>
              <span className="text-[11px] text-slate-500 font-medium">1-Click Auto Fill</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(liveUsers.length > 0
                ? liveUsers.filter((u) => u.isActive !== false)
                : [
                    { id: '1', username: 'admin', fullName: 'System Admin', role: 'Admin', password: 'admin' },
                    { id: '2', username: 'cashier1', fullName: 'Main Cashier', role: 'Cashier', password: '123456' },
                    { id: '3', username: 'accountant1', fullName: 'Senior Accountant', role: 'Accountant', password: '123456' },
                    { id: '4', username: 'salesman1', fullName: 'Sales Rep', role: 'Salesman', password: '123456' },
                    { id: '5', username: 'purchase1', fullName: 'Procurement Officer', role: 'Purchase Officer', password: '123456' },
                    { id: '6', username: 'warehouse1', fullName: 'Warehouse Stock', role: 'Warehouse Manager', password: '123456' },
                  ]
              ).map((u) => {
                const Icon = getRoleIcon(u.role);
                const isSelected = username.toLowerCase() === u.username.toLowerCase();
                return (
                  <button
                    key={u.id || u.username}
                    type="button"
                    onClick={() => handleSelectQuickAccount(u)}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-all duration-200 cursor-pointer group ${
                      isSelected
                        ? 'bg-gradient-to-r from-indigo-600/30 to-purple-600/30 border-indigo-400/80 shadow-lg shadow-indigo-950/50 scale-[1.02]'
                        : 'bg-slate-950/40 hover:bg-slate-800/60 border-slate-800/60 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-indigo-500 text-white'
                          : 'bg-slate-800 text-slate-400 group-hover:text-white group-hover:bg-slate-700'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="truncate min-w-0">
                      <div className="text-xs font-semibold truncate text-white leading-tight">{u.role}</div>
                      <div className="text-[10px] text-slate-400 truncate">{u.username}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Real-time sync badge */}
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            <span>PostgreSQL & SQLite Real-Time Engine Active</span>
          </div>
        </div>

        {/* Right Glassmorphic Sign In Card */}
        <div className="lg:col-span-6">
          <div className="p-8 sm:p-10 rounded-3xl bg-slate-900/80 backdrop-blur-2xl border border-slate-700/60 shadow-2xl shadow-black/80 space-y-6 relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-5">
              <div>
                <h2 className="text-2xl font-bold text-white tracking-tight">Portal Login</h2>
                <p className="text-xs text-slate-400 mt-1">Authenticate to access your POS terminal</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-cyan-500 p-0.5 shadow-lg shadow-indigo-500/25">
                <div className="w-full h-full bg-[#0d1326] rounded-[14px] flex items-center justify-center">
                  <Zap className="w-5 h-5 text-cyan-400" />
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-600/60 text-rose-300 text-xs flex items-center gap-2.5 animate-fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Username / Operator ID</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="Enter username (e.g. admin)"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950/70 border border-slate-700/80 text-white placeholder-slate-500 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300">Password</label>
                  <span className="text-[11px] text-indigo-400 font-medium">Default: 123456 / admin</span>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="Enter password"
                    className="w-full pl-10 pr-11 py-3 rounded-xl bg-slate-950/70 border border-slate-700/80 text-white placeholder-slate-500 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Assigned Branch</label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <select
                    value={branchName}
                    onChange={(e) => setBranchName(e.target.value)}
                    className="w-full pl-10 pr-8 py-3 rounded-xl bg-slate-950/70 border border-slate-700/80 text-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all appearance-none cursor-pointer"
                  >
                    <option value="Main Head Office">🏢 Main Head Office & Warehouse (Karachi)</option>
                    <option value="City Branch 01">🏬 City Outlet Branch 01 (Lahore)</option>
                    <option value="Wholesale Plaza 02">🏪 Wholesale Plaza Branch 02 (Islamabad)</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3.5 px-6 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-bold text-sm shadow-xl shadow-indigo-600/30 hover:shadow-indigo-600/50 transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Sign In to Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="pt-2 text-center text-[11px] text-slate-500 font-medium">
              Protected by Enterprise End-to-End Encryption & RBAC Security
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

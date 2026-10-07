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


import React, { useState, useEffect, useRef } from 'react';
import {
  Building2,
  Save,
  Plus,
  MapPin,
  Phone,
  Mail,
  FileText,
  Globe,
  DollarSign,
  ShieldCheck,
  CheckCircle2,
  Store,
  Upload,
  Image as ImageIcon,
  Trash2,
  Sun,
  Moon,
  Receipt,
  Tag,
  Award,
  Hash,
  Percent,
  Sparkles,
  RefreshCw,
  AlertCircle,
  Eye,
  Check
} from 'lucide-react';
import apiClient from '../services/apiClient';

export default function CompanyProfileMaster() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState(null);
  const [themeMode, setThemeMode] = useState(() => safeStorage.getItem('pos_theme') || 'light');

  // Hidden File Input Ref
  const fileInputRef = useRef(null);

  // Company Profile Form State
  const [companyId, setCompanyId] = useState('');
  const [name, setName] = useState('Pharmacare Wholesale & ERP');
  const [tagline, setTagline] = useState('Leading Pharmaceutical Distributors');
  const [address, setAddress] = useState('Shaheen Plaza, Main Wholesale Medicine Market');
  const [city, setCity] = useState('Karachi');
  const [country, setCountry] = useState('Pakistan');
  const [phone, setPhone] = useState('+92 21 34567890');
  const [email, setEmail] = useState('info@pharmacareerp.com');
  const [ntnTaxNo, setNtnTaxNo] = useState('NTN-8923411-9');
  const [drugLicenseNo, setDrugLicenseNo] = useState('DL-KHI-2026-99');
  const [logoUrl, setLogoUrl] = useState('https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=200&auto=format&fit=crop&q=80');
  const [currency, setCurrency] = useState('PKR');
  const [currencySymbol, setCurrencySymbol] = useState('Rs.');
  const [defaultTaxRate, setDefaultTaxRate] = useState('0');

  // Multi-Branch List & Form Modal
  const [branches, setBranches] = useState([]);
  const [showAddBranch, setShowAddBranch] = useState(false);
  const [newBranchCode, setNewBranchCode] = useState('');
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchCity, setNewBranchCity] = useState('Karachi');
  const [newBranchAddress, setNewBranchAddress] = useState('');
  const [newBranchPhone, setNewBranchPhone] = useState('');
  const [newBranchIsMain, setNewBranchIsMain] = useState(false);

  const showToast = (msg, type = 'success') => {
    setNotification({ text: msg, type });
    setTimeout(() => setNotification(null), 3800);
  };

  const fetchCompanyProfile = async () => {
    setLoading(true);
    try {
      const data = await apiClient.get('/company');
      if (data) {
        setCompanyId(data.id || '');
        setName(data.name || '');
        setTagline(data.tagline || '');
        setAddress(data.address || '');
        setCity(data.city || 'Karachi');
        setCountry(data.country || 'Pakistan');
        setPhone(data.phone || '');
        setEmail(data.email || '');
        setNtnTaxNo(data.ntnTaxNo || '');
        setDrugLicenseNo(data.drugLicenseNo || '');
        setLogoUrl(data.logoUrl || '');
        setCurrency(data.currency || 'PKR');
        setCurrencySymbol(data.currencySymbol || 'Rs.');
        setDefaultTaxRate(data.defaultTaxRate !== undefined ? String(data.defaultTaxRate) : '0');
        if (Array.isArray(data.branches)) setBranches(data.branches);
      }
    } catch (err) {
      console.warn('Failed to load company profile:', err);
      showToast('Loaded local fallback company profile.', 'info');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanyProfile();
  }, []);

  // Keyboard shortcut for Ctrl+S
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSaveCompany();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [companyId, name, tagline, address, city, country, phone, email, ntnTaxNo, drugLicenseNo, logoUrl, currency, currencySymbol, defaultTaxRate]);

  // Local File Selector Event Handler for Browse Logo
  const handleFileBrowse = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast('⚠️ Logo file must be smaller than 5 MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const base64String = uploadEvent.target?.result;
      if (base64String) {
        setLogoUrl(String(base64String));
        showToast('Logo updated! Click Save Profile to apply changes.', 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCompany = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    const payload = {
      id: companyId,
      name,
      tagline,
      address,
      city,
      country,
      phone,
      email,
      ntnTaxNo,
      drugLicenseNo,
      logoUrl,
      currency,
      currencySymbol,
      defaultTaxRate: parseFloat(defaultTaxRate || '0'),
    };

    try {
      const res = await apiClient.post('/company', payload);
      if (res) {
        setCompanyId(res.id);
        if (Array.isArray(res.branches)) setBranches(res.branches);
        showToast('Company profile saved and synced across system!', 'success');
      }

      // Sync to localStorage and dispatch custom event for real-time header updates
      safeStorage.setItem('pos_company_info', JSON.stringify(payload));
      window.dispatchEvent(new Event('company_profile_updated'));
    } catch (err) {
      console.error('Save company error:', err);
      // Fallback local save
      safeStorage.setItem('pos_company_info', JSON.stringify(payload));
      window.dispatchEvent(new Event('company_profile_updated'));
      showToast('Saved company profile to local storage.', 'info');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateBranch = async (e) => {
    e.preventDefault();
    if (!newBranchName.trim() || !newBranchCode.trim()) {
      showToast('Please enter both Branch Code and Branch Name.', 'error');
      return;
    }

    try {
      const payload = {
        companyId,
        branchCode: newBranchCode.trim(),
        name: newBranchName.trim(),
        city: newBranchCity.trim(),
        address: newBranchAddress.trim(),
        phone: newBranchPhone.trim(),
        isMain: newBranchIsMain,
      };

      const created = await apiClient.post('/company/branches', payload);
      if (created) {
        setBranches((prev) => [...prev, created]);
        setShowAddBranch(false);
        setNewBranchCode('');
        setNewBranchName('');
        setNewBranchAddress('');
        setNewBranchPhone('');
        showToast(`Store branch #${created.branchCode} added successfully!`, 'success');
      }
    } catch (err) {
      console.error('Create branch error:', err);
      showToast('Failed to create branch on server.', 'error');
    }
  };

  const handleDeleteBranch = async (branch) => {
    if (branch.isMain) {
      showToast('Primary Head Office branch cannot be deleted.', 'error');
      return;
    }

    if (!window.confirm(`Are you sure you want to remove branch "${branch.name}" (#${branch.branchCode})?`)) {
      return;
    }

    try {
      const branchIdentifier = branch.id || branch.branchCode;
      await apiClient.delete(`/company/branches/${branchIdentifier}`);

      setBranches((prev) => prev.filter((b) => (b.id ? b.id !== branch.id : b.branchCode !== branch.branchCode)));
      showToast(`Branch "${branch.name}" removed successfully.`, 'success');
    } catch (err) {
      console.error('Delete branch error:', err);
      setBranches((prev) => prev.filter((b) => (b.id ? b.id !== branch.id : b.branchCode !== branch.branchCode)));
      showToast(`Branch "${branch.name}" removed locally.`, 'info');
    }
  };

  const isLight = themeMode === 'light';

  if (loading) {
    return (
      <div className={`min-h-[500px] flex flex-col items-center justify-center gap-4 ${isLight ? 'bg-slate-50 text-slate-700' : 'bg-[#0B0F19] text-slate-300'}`}>
        <div className="relative">
          <div className="w-14 h-14 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center animate-pulse">
            <Building2 className="w-7 h-7 text-indigo-500 animate-spin" />
          </div>
        </div>
        <div className="text-center space-y-1">
          <h3 className="font-display font-bold text-base tracking-tight">Loading Company Profile</h3>
          <p className="text-xs text-slate-400 font-sans">Retrieving business master settings & branch network...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen py-6 px-4 sm:px-6 lg:px-8 transition-colors duration-200 font-sans ${
      isLight ? 'bg-[#F8FAFC] text-slate-800' : 'bg-[#0B0F19] text-slate-100'
    }`}>
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Hidden File Input for Logo Upload */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileBrowse}
          accept="image/png, image/jpeg, image/jpg, image/svg+xml, image/webp"
          className="hidden"
        />

        {/* Floating Toast Notification */}
        {notification && (
          <div className={`fixed top-5 right-6 z-50 px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 text-xs font-semibold backdrop-blur-md border transition-all duration-300 animate-in fade-in slide-in-from-top-4 ${
            notification.type === 'error'
              ? 'bg-rose-900/90 text-rose-100 border-rose-700 shadow-rose-950/40'
              : notification.type === 'info'
              ? 'bg-amber-900/90 text-amber-100 border-amber-700 shadow-amber-950/40'
              : 'bg-emerald-950/90 text-emerald-100 border-emerald-700/80 shadow-emerald-950/40'
          }`}>
            {notification.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : notification.type === 'info' ? (
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{notification.text}</span>
          </div>
        )}

        {/* Top Header Card */}
        <div className={`rounded-3xl p-6 shadow-sm border transition-all relative overflow-hidden ${
          isLight 
            ? 'bg-white border-slate-200/90 shadow-slate-200/40' 
            : 'bg-[#111827] border-slate-800 shadow-black/40'
        }`}>
          {/* Subtle Background Accent Mesh */}
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-1/3 -mb-16 w-64 h-64 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-4">
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border shadow-inner ${
                isLight 
                  ? 'bg-indigo-50 border-indigo-200/80 text-indigo-600' 
                  : 'bg-indigo-950/60 border-indigo-700/50 text-indigo-400'
              }`}>
                <Building2 className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                    isLight 
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200' 
                      : 'bg-indigo-950/80 text-indigo-300 border-indigo-800'
                  }`}>
                    <Sparkles className="w-3 h-3 text-indigo-500" />
                    Master Setup • Phase 1
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-emerald-500 font-medium">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Live Sync Enabled
                  </span>
                </div>
                <h1 className={`text-2xl sm:text-3xl font-bold font-display tracking-tight ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}>
                  Company & Branch Profile
                </h1>
                <p className={`text-xs font-normal max-w-xl ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Configure official organization details, drug licensing, tax identifiers, currency, and multi-location branch network.
                </p>
              </div>
            </div>

            {/* Header Right Action Buttons */}
            <div className="flex items-center gap-3 self-end md:self-center">
              <button
                type="button"
                onClick={() => {
                  const next = themeMode === 'light' ? 'dark' : 'light';
                  setThemeMode(next);
                  safeStorage.setItem('pos_theme', next);
                }}
                className={`p-2.5 rounded-2xl border flex items-center gap-2 text-xs font-medium transition-all cursor-pointer ${
                  isLight 
                    ? 'bg-slate-100 hover:bg-slate-200/80 text-slate-700 border-slate-300/80' 
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                }`}
                title="Toggle Theme Mode"
              >
                {themeMode === 'light' ? (
                  <>
                    <Moon className="w-4 h-4 text-slate-600" />
                    <span className="hidden sm:inline">Dark View</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-4 h-4 text-amber-400" />
                    <span className="hidden sm:inline">Light View</span>
                  </>
                )}
              </button>

              <button
                onClick={handleSaveCompany}
                disabled={saving}
                className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-indigo-800 hover:from-indigo-500 hover:to-indigo-700 text-white font-semibold text-xs shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 flex items-center gap-2 transition-all cursor-pointer border border-indigo-400/30 active:scale-95 disabled:opacity-60"
              >
                {saving ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{saving ? 'Saving...' : 'Save Profile'}</span>
                <span className="hidden lg:inline text-[10px] opacity-75 font-normal px-1.5 py-0.5 bg-black/20 rounded">
                  Ctrl+S
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Main Grid: Left 2 Cols Form + Right Col Preview & Multi-Branch */}
        <form onSubmit={handleSaveCompany} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Column (8 of 12 cols): Identity & Legal */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            
            {/* Card 1: Primary Business Identity */}
            <div className={`rounded-3xl p-6 border shadow-sm transition-all space-y-5 ${
              isLight ? 'bg-white border-slate-200/80' : 'bg-[#111827] border-slate-800'
            }`}>
              <div className="flex items-center justify-between border-b pb-4 border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className={`p-2 rounded-xl ${isLight ? 'bg-blue-50 text-blue-600' : 'bg-blue-950/60 text-blue-400'}`}>
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className={`text-sm font-bold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      General Business Information
                    </h2>
                    <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      Official registered name, branding tagline, and direct contact channels.
                    </p>
                  </div>
                </div>
                <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                  isLight ? 'bg-slate-100 text-slate-600 border-slate-200' : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}>
                  Core Identity
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="sm:col-span-2">
                  <label className={`block font-semibold mb-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Company / Organization Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Building2 className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${isLight ? 'text-slate-400' : 'text-slate-500'}`} />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Pharmacare Wholesale & ERP"
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 ${
                        isLight 
                          ? 'bg-slate-50/70 border-slate-300 text-slate-900 placeholder:text-slate-400' 
                          : 'bg-[#090D16] border-slate-700/80 text-white placeholder:text-slate-600'
                      }`}
                      required
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className={`block font-semibold mb-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Tagline / Subtitle
                  </label>
                  <div className="relative">
                    <Tag className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${isLight ? 'text-slate-400' : 'text-slate-500'}`} />
                    <input
                      type="text"
                      value={tagline}
                      onChange={(e) => setTagline(e.target.value)}
                      placeholder="e.g. Leading Pharmaceutical Distributors"
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs font-medium transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 ${
                        isLight 
                          ? 'bg-slate-50/70 border-slate-300 text-slate-800 placeholder:text-slate-400' 
                          : 'bg-[#090D16] border-slate-700/80 text-slate-200 placeholder:text-slate-600'
                      }`}
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className={`block font-semibold mb-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Head Office Physical Address <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <MapPin className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${isLight ? 'text-slate-400' : 'text-slate-500'}`} />
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="e.g. Shaheen Plaza, Main Wholesale Medicine Market"
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs font-medium transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 ${
                        isLight 
                          ? 'bg-slate-50/70 border-slate-300 text-slate-800 placeholder:text-slate-400' 
                          : 'bg-[#090D16] border-slate-700/80 text-slate-200 placeholder:text-slate-600'
                      }`}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className={`block font-semibold mb-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    City
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Karachi"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 ${
                      isLight 
                        ? 'bg-slate-50/70 border-slate-300 text-slate-800 placeholder:text-slate-400' 
                        : 'bg-[#090D16] border-slate-700/80 text-slate-200 placeholder:text-slate-600'
                    }`}
                  />
                </div>

                <div>
                  <label className={`block font-semibold mb-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Country
                  </label>
                  <div className="relative">
                    <Globe className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${isLight ? 'text-slate-400' : 'text-slate-500'}`} />
                    <input
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder="e.g. Pakistan"
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs font-medium transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 ${
                        isLight 
                          ? 'bg-slate-50/70 border-slate-300 text-slate-800 placeholder:text-slate-400' 
                          : 'bg-[#090D16] border-slate-700/80 text-slate-200 placeholder:text-slate-600'
                      }`}
                    />
                  </div>
                </div>

                <div>
                  <label className={`block font-semibold mb-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Official Phone Number <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${isLight ? 'text-slate-400' : 'text-slate-500'}`} />
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+92 21 34567890"
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs font-medium transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 ${
                        isLight 
                          ? 'bg-slate-50/70 border-slate-300 text-slate-800 placeholder:text-slate-400' 
                          : 'bg-[#090D16] border-slate-700/80 text-slate-200 placeholder:text-slate-600'
                      }`}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className={`block font-semibold mb-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${isLight ? 'text-slate-400' : 'text-slate-500'}`} />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="info@pharmacareerp.com"
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs font-medium transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 ${
                        isLight 
                          ? 'bg-slate-50/70 border-slate-300 text-slate-800 placeholder:text-slate-400' 
                          : 'bg-[#090D16] border-slate-700/80 text-slate-200 placeholder:text-slate-600'
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* Logo Studio / Uploader */}
              <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <label className={`text-xs font-semibold flex items-center gap-2 ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                    <ImageIcon className="w-4 h-4 text-indigo-500" />
                    <span>Company Brand Logo</span>
                  </label>
                  <span className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    PNG, JPG, SVG, WEBP (Max 5MB)
                  </span>
                </div>

                <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-center gap-4 transition-all ${
                  isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#090D16] border-slate-800'
                }`}>
                  <div className={`w-20 h-20 rounded-2xl border flex items-center justify-center overflow-hidden shrink-0 shadow-sm relative group ${
                    isLight ? 'bg-white border-slate-300' : 'bg-[#111827] border-slate-700'
                  }`}>
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt="Company Logo"
                        className="w-full h-full object-contain p-2 transition-transform group-hover:scale-105"
                        onError={(e) => (e.target.style.display = 'none')}
                      />
                    ) : (
                      <div className="text-center p-2">
                        <ImageIcon className="w-6 h-6 mx-auto text-slate-400" />
                        <span className="text-[9px] text-slate-400 block mt-1">No Logo</span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-2 w-full">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current && fileInputRef.current.click()}
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer shadow-sm active:scale-95"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Logo From Device</span>
                      </button>

                      {logoUrl && (
                        <button
                          type="button"
                          onClick={() => setLogoUrl('')}
                          className={`px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all border cursor-pointer ${
                            isLight 
                              ? 'bg-rose-50 text-rose-600 hover:bg-rose-100 border-rose-200' 
                              : 'bg-rose-950/40 text-rose-300 hover:bg-rose-900/60 border-rose-800'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Clear</span>
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      placeholder="Or enter public image URL (https://...)"
                      className={`w-full px-3 py-1.5 rounded-lg border text-[11px] transition-all focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                        isLight 
                          ? 'bg-white border-slate-300 text-slate-800 placeholder:text-slate-400' 
                          : 'bg-[#111827] border-slate-700 text-slate-200 placeholder:text-slate-600'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Card 2: Regulatory & Tax Compliance */}
            <div className={`rounded-3xl p-6 border shadow-sm transition-all space-y-5 ${
              isLight ? 'bg-white border-slate-200/80' : 'bg-[#111827] border-slate-800'
            }`}>
              <div className="flex items-center justify-between border-b pb-4 border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className={`p-2 rounded-xl ${isLight ? 'bg-amber-50 text-amber-600' : 'bg-amber-950/60 text-amber-400'}`}>
                    <Award className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className={`text-sm font-bold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      Legal & Tax Compliance
                    </h2>
                    <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      Pharmaceutical license authentication, NTN registration, and baseline tax rate.
                    </p>
                  </div>
                </div>
                <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                  isLight ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-amber-950/80 text-amber-300 border-amber-800'
                }`}>
                  Pharma Verified
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className={`block font-semibold mb-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Drug License (D.L.) No. <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <ShieldCheck className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${isLight ? 'text-amber-600' : 'text-amber-400'}`} />
                    <input
                      type="text"
                      value={drugLicenseNo}
                      onChange={(e) => setDrugLicenseNo(e.target.value)}
                      placeholder="DL-KHI-2026-99"
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 ${
                        isLight 
                          ? 'bg-slate-50/70 border-slate-300 text-slate-900 placeholder:text-slate-400' 
                          : 'bg-[#090D16] border-slate-700/80 text-amber-200 placeholder:text-slate-600'
                      }`}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className={`block font-semibold mb-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    NTN / Tax Registration No.
                  </label>
                  <div className="relative">
                    <Hash className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${isLight ? 'text-slate-400' : 'text-slate-500'}`} />
                    <input
                      type="text"
                      value={ntnTaxNo}
                      onChange={(e) => setNtnTaxNo(e.target.value)}
                      placeholder="NTN-8923411-9"
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 ${
                        isLight 
                          ? 'bg-slate-50/70 border-slate-300 text-slate-900 placeholder:text-slate-400' 
                          : 'bg-[#090D16] border-slate-700/80 text-white placeholder:text-slate-600'
                      }`}
                    />
                  </div>
                </div>

                <div>
                  <label className={`block font-semibold mb-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Default Sales Tax (%)
                  </label>
                  <div className="relative">
                    <Percent className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${isLight ? 'text-slate-400' : 'text-slate-500'}`} />
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={defaultTaxRate}
                      onChange={(e) => setDefaultTaxRate(e.target.value)}
                      placeholder="0.0"
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 ${
                        isLight 
                          ? 'bg-slate-50/70 border-slate-300 text-slate-900 placeholder:text-slate-400' 
                          : 'bg-[#090D16] border-slate-700/80 text-white placeholder:text-slate-600'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Right Column (4 of 12 cols): Currency, Live Preview & Multi-Branch */}
          <div className="lg:col-span-5 xl:col-span-4 space-y-6">
            
            {/* Live Invoice Header Card Preview */}
            <div className={`rounded-3xl p-5 border shadow-sm transition-all relative overflow-hidden ${
              isLight ? 'bg-gradient-to-br from-indigo-50/70 to-slate-50 border-indigo-100' : 'bg-gradient-to-br from-[#131b2e] to-[#0d1322] border-indigo-950'
            }`}>
              <div className="flex items-center justify-between pb-3 border-b border-indigo-200/50 dark:border-indigo-900/50 mb-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  <Eye className="w-3.5 h-3.5" />
                  <span>Invoice Header Live Preview</span>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-medium">
                  WYSIWYG
                </span>
              </div>

              {/* Realistic Invoice Header Box */}
              <div className={`p-4 rounded-2xl border shadow-xs text-center space-y-1.5 transition-all ${
                isLight ? 'bg-white border-slate-200/90 text-slate-800' : 'bg-[#0B0F19] border-slate-800 text-slate-200'
              }`}>
                {logoUrl && (
                  <img
                    src={logoUrl}
                    alt="Logo preview"
                    className="h-9 mx-auto object-contain mb-1"
                    onError={(e) => (e.target.style.display = 'none')}
                  />
                )}
                <h4 className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-white leading-tight">
                  {name || 'Your Company Name'}
                </h4>
                {tagline && (
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 italic">
                    {tagline}
                  </p>
                )}
                <div className="text-[10px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800/80 space-y-0.5">
                  <p className="truncate">{address || 'Head Office Address'}, {city}</p>
                  <p>Ph: {phone || '+92 00 0000000'} | {email}</p>
                  <div className="flex items-center justify-center gap-2 pt-0.5 font-medium text-[9px] text-indigo-600 dark:text-indigo-400">
                    <span>DL: {drugLicenseNo || 'N/A'}</span>
                    <span>•</span>
                    <span>NTN: {ntnTaxNo || 'N/A'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 3: Currency Settings */}
            <div className={`rounded-3xl p-6 border shadow-sm transition-all space-y-4 ${
              isLight ? 'bg-white border-slate-200/80' : 'bg-[#111827] border-slate-800'
            }`}>
              <div className="flex items-center justify-between border-b pb-4 border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className={`p-2 rounded-xl ${isLight ? 'bg-emerald-50 text-emerald-600' : 'bg-emerald-950/60 text-emerald-400'}`}>
                    <DollarSign className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className={`text-sm font-bold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      Currency Settings
                    </h2>
                    <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      System formatting for bills and ledgers.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className={`block font-semibold mb-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Currency Code
                  </label>
                  <input
                    type="text"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    placeholder="PKR"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 ${
                      isLight 
                        ? 'bg-slate-50/70 border-slate-300 text-slate-900' 
                        : 'bg-[#090D16] border-slate-700/80 text-emerald-300'
                    }`}
                  />
                </div>

                <div>
                  <label className={`block font-semibold mb-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Currency Symbol
                  </label>
                  <input
                    type="text"
                    value={currencySymbol}
                    onChange={(e) => setCurrencySymbol(e.target.value)}
                    placeholder="Rs."
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 ${
                      isLight 
                        ? 'bg-slate-50/70 border-slate-300 text-slate-900' 
                        : 'bg-[#090D16] border-slate-700/80 text-emerald-300'
                    }`}
                  />
                </div>
              </div>

              <div className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-[#090D16] border-slate-800 text-slate-400'
              }`}>
                <span>Display Sample:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {currencySymbol} 12,450.00 ({currency})
                </span>
              </div>
            </div>

            {/* Card 4: Multi-Branch Network */}
            <div className={`rounded-3xl p-6 border shadow-sm transition-all space-y-4 ${
              isLight ? 'bg-white border-slate-200/80' : 'bg-[#111827] border-slate-800'
            }`}>
              <div className="flex items-center justify-between border-b pb-4 border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className={`p-2 rounded-xl ${isLight ? 'bg-cyan-50 text-cyan-600' : 'bg-cyan-950/60 text-cyan-400'}`}>
                    <Store className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className={`text-sm font-bold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      Store Branches ({branches.length})
                    </h2>
                    <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      Warehouse locations & POS retail outlets.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddBranch(true)}
                  className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Branch</span>
                </button>
              </div>

              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {branches.length > 0 ? (
                  branches.map((b) => (
                    <div
                      key={b.id || b.branchCode}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all ${
                        isLight 
                          ? 'bg-slate-50/70 hover:bg-slate-50 border-slate-200 hover:border-slate-300' 
                          : 'bg-[#090D16] hover:bg-[#0c121e] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-bold truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                            {b.name}
                          </span>
                          {b.isMain && (
                            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                              HEAD OFFICE
                            </span>
                          )}
                        </div>
                        <div className={`text-[11px] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                          <span className="font-mono font-medium text-indigo-500 dark:text-indigo-400">#{b.branchCode}</span>
                          <span>•</span>
                          <span>{b.city}</span>
                          {b.phone && (
                            <>
                              <span>•</span>
                              <span>{b.phone}</span>
                            </>
                          )}
                        </div>
                      </div>

                      {!b.isMain && (
                        <button
                          type="button"
                          onClick={() => handleDeleteBranch(b)}
                          className={`p-2 rounded-xl border transition-all cursor-pointer ${
                            isLight
                              ? 'bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border-slate-200 hover:border-rose-200'
                              : 'bg-slate-900 hover:bg-rose-950/40 text-slate-500 hover:text-rose-400 border-slate-800 hover:border-rose-900/60'
                          }`}
                          title={`Delete ${b.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <div className={`p-6 text-center rounded-2xl border border-dashed ${
                    isLight ? 'border-slate-200 text-slate-400' : 'border-slate-800 text-slate-600'
                  }`}>
                    <Store className="w-6 h-6 mx-auto mb-1.5 opacity-50" />
                    <p className="text-xs">No extra store branches registered yet.</p>
                  </div>
                )}
              </div>
            </div>

          </div>
        </form>

        {/* Modal: Add New Store Branch */}
        {showAddBranch && (
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className={`border rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl text-xs transition-all ${
              isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-[#111827] border-slate-700 text-slate-100'
            }`}>
              <div className="flex items-center justify-between border-b pb-4 border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                    <Store className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm font-display tracking-tight">Add New Store Branch</h3>
                    <p className="text-[11px] text-slate-400 font-normal">Create an additional outlet or regional warehouse</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAddBranch(false)}
                  className={`w-7 h-7 rounded-xl flex items-center justify-center font-bold text-sm transition-colors ${
                    isLight ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-slate-800 text-slate-400'
                  }`}
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateBranch} className="space-y-3.5">
                <div>
                  <label className={`block font-semibold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Branch Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newBranchCode}
                    onChange={(e) => setNewBranchCode(e.target.value)}
                    placeholder="e.g. BR-02"
                    className={`w-full px-3.5 py-2.5 rounded-xl border font-mono text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 ${
                      isLight 
                        ? 'bg-slate-50 border-slate-300 text-slate-900' 
                        : 'bg-[#090D16] border-slate-700 text-cyan-300'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label className={`block font-semibold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Branch Outlet Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newBranchName}
                    onChange={(e) => setNewBranchName(e.target.value)}
                    placeholder="e.g. Lahore Wholesale Outlet"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 ${
                      isLight 
                        ? 'bg-slate-50 border-slate-300 text-slate-900' 
                        : 'bg-[#090D16] border-slate-700 text-white'
                    }`}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={`block font-semibold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                      City
                    </label>
                    <input
                      type="text"
                      value={newBranchCity}
                      onChange={(e) => setNewBranchCity(e.target.value)}
                      placeholder="e.g. Lahore"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 ${
                        isLight 
                          ? 'bg-slate-50 border-slate-300 text-slate-900' 
                          : 'bg-[#090D16] border-slate-700 text-slate-200'
                      }`}
                    />
                  </div>

                  <div>
                    <label className={`block font-semibold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                      Phone
                    </label>
                    <input
                      type="text"
                      value={newBranchPhone}
                      onChange={(e) => setNewBranchPhone(e.target.value)}
                      placeholder="+92 42 1234567"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 ${
                        isLight 
                          ? 'bg-slate-50 border-slate-300 text-slate-900' 
                          : 'bg-[#090D16] border-slate-700 text-slate-200'
                      }`}
                    />
                  </div>
                </div>

                <div>
                  <label className={`block font-semibold mb-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Address
                  </label>
                  <input
                    type="text"
                    value={newBranchAddress}
                    onChange={(e) => setNewBranchAddress(e.target.value)}
                    placeholder="e.g. Circular Road, Medicine Market"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 ${
                      isLight 
                        ? 'bg-slate-50 border-slate-300 text-slate-900' 
                        : 'bg-[#090D16] border-slate-700 text-slate-200'
                    }`}
                  />
                </div>

                <div className="flex items-center gap-2.5 pt-2">
                  <input
                    type="checkbox"
                    id="newBranchIsMain"
                    checked={newBranchIsMain}
                    onChange={(e) => setNewBranchIsMain(e.target.checked)}
                    className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500 cursor-pointer"
                  />
                  <label htmlFor="newBranchIsMain" className={`font-semibold cursor-pointer ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
                    Mark as Primary Head Office
                  </label>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowAddBranch(false)}
                    className={`px-4 py-2.5 rounded-xl font-semibold text-xs transition-colors cursor-pointer ${
                      isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs transition-all shadow-md active:scale-95 cursor-pointer"
                  >
                    Save Store Branch
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import apiClient from '../services/apiClient';
import {
  Lock,
  Unlock,
  CheckCircle2,
  AlertCircle,
  X,
  Sparkles,
  ShieldCheck,
  CreditCard,
  MessageCircle,
  Phone,
  ArrowRight,
  LogOut,
  Zap,
  Clock,
  Layers,
} from 'lucide-react';

export default function TrialModal({
  isOpen,
  onClose,
  currentUser,
  trialInfo,
  onActivateLicense,
  onLogout,
  isForcedLock = false,
}) {
  const [licenseKey, setLicenseKey] = useState('');
  const [selectedPlan, setSelectedPlan] = useState('GROWTH');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const plansMap = {
    BASIC: { name: 'Starter POS (Invoices & Purchases - 1 User)', price: 'Rs. 2,500 / annually' },
    GROWTH: { name: 'Business ERP (Invoices, Purchases, Inventory & Profit Report - 1 User)', price: 'Rs. 4,000 / annually' },
    FULL: { name: 'Full Access Package (All Modules & Multi-User)', price: 'Rs. 8,000 / annually' },
  };
  const chosenPlan = plansMap[selectedPlan] || plansMap.GROWTH;

  const handleActivate = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanKey = licenseKey.trim().toUpperCase();
    if (!cleanKey) {
      setErrorMsg('Please enter a valid License Key.');
      return;
    }

    setLoading(true);

    try {
      const res = await apiClient.post('/users/license/activate', {
        licenseKey: cleanKey,
        userId: currentUser?.id,
      });

      if (res && res.success) {
        setSuccessMsg(res.message || 'License verified successfully! Full lifetime access unlocked.');
        if (onActivateLicense) {
          onActivateLicense(cleanKey, res.user);
        }
        setTimeout(() => {
          if (onClose) onClose();
        }, 1200);
      } else {
        setErrorMsg(res.error || 'Invalid or unverified License Key.');
      }
    } catch (err) {
      setErrorMsg(err.data?.error || err.message || 'License verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const salesWhatsAppUrl = `https://wa.me/923000000000?text=${encodeURIComponent(
    `Hello! I want to purchase an official annual license key for CloudPOS & ERP.\nSelected Package: ${chosenPlan.name} (${chosenPlan.price})\nAccount: ${currentUser?.email || currentUser?.username} (${currentUser?.fullName}).`
  )}`;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md animate-fade-in font-poppins ${
        isForcedLock ? 'bg-slate-950/95' : 'bg-slate-950/80'
      }`}
    >
      <div className="w-full max-w-2xl rounded-3xl bg-slate-900 border border-slate-700/80 p-6 sm:p-9 shadow-2xl shadow-black text-white relative space-y-6 max-h-[92vh] overflow-y-auto">
        
        {/* Close / Return to Website Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          title="Return to Website"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-3xl bg-gradient-to-tr from-amber-500 to-rose-600 p-0.5 shadow-xl shadow-rose-600/20 mx-auto">
            <div className="w-full h-full bg-[#0a0f24] rounded-[22px] flex items-center justify-center text-amber-400">
              {isForcedLock ? <Lock className="w-7 h-7 text-rose-400 animate-pulse" /> : <Sparkles className="w-7 h-7" />}
            </div>
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            {isForcedLock ? '30-Day Free Trial Expired' : 'CloudPOS Enterprise Licensing'}
          </h2>

          <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto">
            {isForcedLock ? (
              <span>
                Your 30-day evaluation period for <span className="text-white font-semibold">{currentUser?.fullName}</span> has ended. All your database records remain intact. Activate a license to unlock full access.
              </span>
            ) : (
              <span>
                You currently have <span className="text-cyan-400 font-bold">{trialInfo?.daysRemaining ?? 30} days remaining</span> in your 30-day free trial. Purchase a license to unlock lifetime access and download the 100% offline desktop software.
              </span>
            )}
          </p>
        </div>

        {/* Pricing Plans Grid (Click to select package) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Plan 1: Invoices & Purchases (Single User - Rs. 2,500/year) */}
          <button
            type="button"
            onClick={() => setSelectedPlan('BASIC')}
            className={`text-left p-4 rounded-2xl border space-y-2.5 transition-all cursor-pointer ${
              selectedPlan === 'BASIC'
                ? 'bg-cyan-950/50 border-2 border-cyan-400 shadow-lg shadow-cyan-950/50'
                : 'bg-slate-950/60 border-slate-800 hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">Starter POS</div>
              {selectedPlan === 'BASIC' && <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold">Selected</span>}
            </div>
            <div className="text-lg font-extrabold text-white">Rs. 2,500 <span className="text-[10px] text-slate-400 font-normal">/ annually</span></div>
            <ul className="text-[11px] text-slate-300 space-y-1">
              <li className="flex items-center gap-1.5">✓ Making Invoices &amp; POS</li>
              <li className="flex items-center gap-1.5">✓ Purchases &amp; Suppliers</li>
              <li className="flex items-center gap-1.5">✓ Single User Only (1 User)</li>
            </ul>
          </button>

          {/* Plan 2: Invoices, Purchases, Inventory & Profit Report (Single User - Rs. 4,000/year) */}
          <button
            type="button"
            onClick={() => setSelectedPlan('GROWTH')}
            className={`text-left p-4 rounded-2xl bg-gradient-to-b from-indigo-950/40 to-slate-900 space-y-2.5 relative transition-all cursor-pointer ${
              selectedPlan === 'GROWTH'
                ? 'border-2 border-indigo-400 shadow-lg shadow-indigo-950/60'
                : 'border border-slate-800 hover:border-indigo-500/60'
            }`}
          >
            <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-indigo-600 text-[9px] font-bold uppercase tracking-wider text-white whitespace-nowrap">
              Most Popular
            </span>
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-400">Business ERP</div>
              {selectedPlan === 'GROWTH' && <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-500/30 text-indigo-200 font-bold">Selected</span>}
            </div>
            <div className="text-lg font-extrabold text-white">Rs. 4,000 <span className="text-[10px] text-slate-400 font-normal">/ annually</span></div>
            <ul className="text-[11px] text-slate-200 space-y-1">
              <li className="flex items-center gap-1.5">✓ Invoices &amp; Purchases</li>
              <li className="flex items-center gap-1.5">✓ Inventory &amp; Expiry Control</li>
              <li className="flex items-center gap-1.5">✓ Profit &amp; Sales Reports</li>
              <li className="flex items-center gap-1.5">✓ Single User Only (1 User)</li>
            </ul>
          </button>

          {/* Plan 3: Full Access Package (Rs. 8,000/year) */}
          <button
            type="button"
            onClick={() => setSelectedPlan('FULL')}
            className={`text-left p-4 rounded-2xl border space-y-2.5 transition-all cursor-pointer ${
              selectedPlan === 'FULL'
                ? 'bg-purple-950/40 border-2 border-purple-400 shadow-lg shadow-purple-950/50'
                : 'bg-slate-950/60 border-slate-800 hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-bold uppercase tracking-wider text-purple-400">Full Access</div>
              {selectedPlan === 'FULL' && <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200 font-bold">Selected</span>}
            </div>
            <div className="text-lg font-extrabold text-white">Rs. 8,000 <span className="text-[10px] text-slate-400 font-normal">/ annually</span></div>
            <ul className="text-[11px] text-slate-300 space-y-1">
              <li className="flex items-center gap-1.5">✓ All POS, Inventory &amp; Reports</li>
              <li className="flex items-center gap-1.5">✓ Accounts, Bank, HR &amp; Assets</li>
              <li className="flex items-center gap-1.5">✓ Multi-User &amp; Offline App</li>
            </ul>
          </button>
        </div>

        {/* License Key Activation Form */}
        <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Enter License Activation Key</span>
            </span>
            <span className="text-[10px] text-slate-500 font-mono">Format: BILOPOS-XXXX-XXXX-XXXX</span>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-600/60 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-600/60 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleActivate} className="flex gap-2">
            <input
              type="text"
              required
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value)}
              placeholder="e.g. BILOPOS-LIFETIME-XXXX-XXXXXXXX"
              className="flex-1 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-xs uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Activate License</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Purchase CTA Buttons */}
        <div className="flex flex-col sm:flex-row gap-3">
          <a
            href={salesWhatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Order {selectedPlan === 'BASIC' ? 'Starter (Rs. 2,500/yr)' : selectedPlan === 'GROWTH' ? 'Business (Rs. 4,000/yr)' : 'Full Access (Rs. 8,000/yr)'} via WhatsApp</span>
          </a>

          {isForcedLock && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="py-3 px-5 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Browse Website</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="py-3 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </>
          )}
        </div>

      </div>
    </div>
  );
}

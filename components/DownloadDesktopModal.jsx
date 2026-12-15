'use client';

import React from 'react';
import {
  X,
  Download,
  Laptop,
  WifiOff,
  Database,
  RefreshCw,
  Printer,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
  HardDrive,
  Cpu,
  Lock,
  Sparkles,
} from 'lucide-react';
import { getApiBaseUrl } from '../services/apiClient';

export default function DownloadDesktopModal({
  isOpen,
  onClose,
  isLicensed = false,
  currentUser = null,
  onOpenTrialModal,
}) {
  if (!isOpen) return null;

  const baseUrl = getApiBaseUrl().replace(/\/api\/?$/, '');
  const userQuery = currentUser?.id ? `?userId=${encodeURIComponent(currentUser.id)}` : '';
  const installerUrl = `${baseUrl}/api/download/desktop-app${userQuery}`;
  const portableUrl = `${baseUrl}/api/download/desktop-app-portable${userQuery}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in font-poppins">
      <div className="w-full max-w-xl rounded-3xl bg-slate-900 border border-slate-700/80 p-6 sm:p-8 shadow-2xl shadow-black text-white relative space-y-6">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 to-indigo-600 p-0.5 shadow-lg shadow-indigo-500/25 flex items-center justify-center">
            <div className="w-full h-full bg-[#0a0f24] rounded-[14px] flex items-center justify-center">
              <Laptop className="w-6 h-6 text-cyan-400" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xl font-bold text-white">Download Desktop Edition</h3>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold uppercase tracking-wider">
                100% Offline
              </span>
            </div>
            <p className="text-xs text-slate-400">Windows 10 / 11 Native Desktop App with Local Database</p>
          </div>
        </div>

        {/* Offline Features Matrix */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
          <div className="flex items-start gap-2.5">
            <WifiOff className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-white">Zero Internet Required</div>
              <div className="text-[11px] text-slate-400">Bill customers smoothly even during complete internet outages.</div>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <HardDrive className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-white">Local Offline Database</div>
              <div className="text-[11px] text-slate-400">All products, stock counts, and sales stored directly on your PC disk.</div>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <RefreshCw className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-white">Auto Cloud Sync</div>
              <div className="text-[11px] text-slate-400">Automatically syncs transactions to PostgreSQL when internet resumes.</div>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Printer className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-white">Hardware Integration</div>
              <div className="text-[11px] text-slate-400">Instant USB/Bluetooth thermal receipts & continuous barcode scanner.</div>
            </div>
          </div>
        </div>

        {/* Download Buttons (Only available for Licensed / Paid users) */}
        {isLicensed ? (
          <div className="space-y-3">
            <a
              href={installerUrl}
              download="CloudPOS-Desktop-Offline-Setup.exe"
              className="w-full p-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-bold text-sm shadow-xl shadow-indigo-600/30 transition-all flex items-center justify-between group cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Download className="w-5 h-5 text-cyan-300 group-hover:animate-bounce" />
                <div className="text-left">
                  <div>Download Windows Setup Installer</div>
                  <div className="text-[11px] text-indigo-200 font-normal">Full Installation with Desktop Shortcuts (~134 MB)</div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-white/20 text-white text-xs font-mono font-bold">.EXE</span>
            </a>

            <a
              href={portableUrl}
              download="CloudPOS-Desktop-Portable.exe"
              className="w-full p-3.5 rounded-2xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-white font-semibold text-xs transition-colors flex items-center justify-between group cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Cpu className="w-4 h-4 text-slate-400 group-hover:text-cyan-400" />
                <div className="text-left">
                  <div>Download Portable Standalone Edition</div>
                  <div className="text-[10px] text-slate-400 font-normal">No installation needed — runs directly from USB or hard drive</div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-300 text-[10px] font-mono">PORTABLE</span>
            </a>
          </div>
        ) : (
          <div className="p-5 rounded-2xl bg-amber-950/40 border border-amber-500/40 text-center space-y-3">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-400 mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-white">Commercial License Required</h4>
              <p className="text-xs text-slate-300">
                The 100% Offline Desktop App is only available to users who have purchased and activated a commercial license. Free trial accounts can use the online cloud workspace for 30 days.
              </p>
            </div>
            {onOpenTrialModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTrialModal();
                }}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Buy / Activate License to Unlock Offline Download</span>
              </button>
            )}
          </div>
        )}

        {/* Footer Note */}
        <div className="text-center text-[11px] text-slate-500 font-medium pt-1">
          Compatible with Windows 10, 11 (64-bit) • Multi-Business Hardware Ready
        </div>

      </div>
    </div>
  );
}

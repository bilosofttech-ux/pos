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


import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Captured by ErrorBoundary:', error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (this.props.onReset) {
      this.props.onReset();
    } else {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#070c18] text-white flex items-center justify-center p-6 font-mono select-none">
          <div className="max-w-2xl w-full bg-slate-900 border-2 border-rose-500 rounded-3xl p-8 shadow-2xl space-y-6">
            <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-950/90 border border-rose-600 flex items-center justify-center text-rose-400 text-2xl font-black">
                ⚠️
              </div>
              <div>
                <h1 className="text-xl font-black text-rose-400 uppercase tracking-wide font-sans">
                  Application Runtime Notice
                </h1>
                <p className="text-xs text-slate-400">
                  A recoverable component error was intercepted.
                </p>
              </div>
            </div>

            <div className="bg-black/60 border border-slate-800 rounded-xl p-4 text-xs text-rose-300 overflow-x-auto space-y-2">
              <div className="font-bold text-slate-200">Error Details:</div>
              <pre className="text-[11px] text-rose-400 whitespace-pre-wrap">
                {this.state.error?.toString() || 'Unknown Error'}
              </pre>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => {
                  safeStorage.setItem('pos_active_window', 'menu');
                  window.location.reload();
                }}
                className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700 transition-colors cursor-pointer"
              >
                ‹ Return to Main Menu
              </button>

              <button
                onClick={this.handleReset}
                className="px-6 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-lg shadow-cyan-600/30 transition-all cursor-pointer"
              >
                🔄 Reload & Retry
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

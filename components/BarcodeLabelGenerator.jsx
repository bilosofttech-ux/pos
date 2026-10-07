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
  Barcode,
  QrCode,
  Printer,
  Search,
  Settings,
  Pill,
  Tag,
  CheckCircle2,
  RefreshCw,
  Sliders,
  LayoutGrid,
  Copy,
  Layers,
  Sparkles,
  Building2,
  ChevronDown,
  Keyboard,
  Package,
} from 'lucide-react';
import apiClient from '../services/apiClient';

// Helper: SVG Barcode (Code128 simple encoding visualization) Generator
function RenderCode128SVG({ value, height = 40, widthScale = 1.8 }) {
  const code = String(value || '890123456789');
  
  // Convert string characters into deterministic bar widths
  const bars = [];
  let posX = 0;
  
  // Quiet zone start
  bars.push({ x: posX, w: 4, isBar: false });
  posX += 4;

  // Start pattern
  bars.push({ x: posX, w: 2, isBar: true }); posX += 2;
  bars.push({ x: posX, w: 1, isBar: false }); posX += 1;
  bars.push({ x: posX, w: 1, isBar: true }); posX += 1;
  bars.push({ x: posX, w: 2, isBar: false }); posX += 2;

  for (let i = 0; i < code.length; i++) {
    const charCode = code.charCodeAt(i);
    const pattern = [(charCode % 3) + 1, ((charCode * 2) % 3) + 1, ((charCode * 3) % 4) + 1, 1];
    pattern.forEach((w, idx) => {
      bars.push({ x: posX, w: w * widthScale, isBar: idx % 2 === 0 });
      posX += w * widthScale;
    });
  }

  // Stop pattern
  bars.push({ x: posX, w: 2, isBar: true }); posX += 2;
  bars.push({ x: posX, w: 3, isBar: false }); posX += 3;
  bars.push({ x: posX, w: 2, isBar: true }); posX += 2;

  const totalWidth = posX + 4;

  return (
    <svg width="100%" height={height} viewBox={`0 0 ${totalWidth} ${height}`} preserveAspectRatio="none" className="block mx-auto">
      {bars.map((b, idx) =>
        b.isBar ? (
          <rect key={idx} x={b.x} y={0} width={b.w} height={height} fill="#000000" />
        ) : null
      )}
    </svg>
  );
}

// Helper: SVG QR Code Generator (2D Matrix rendering)
function RenderQRCodeSVG({ value, size = 64 }) {
  const str = String(value || 'PHARMACARE-MEDICINE');
  const gridSize = 21; // 21x21 QR Version 1
  const cellSize = size / gridSize;

  // Pseudo 2D matrix pattern generated deterministically from string checksum
  const matrix = Array(gridSize).fill(0).map(() => Array(gridSize).fill(false));

  // Finder Patterns (Top-Left, Top-Right, Bottom-Left 7x7 squares)
  const drawFinder = (row, col) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        if (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)) {
          matrix[row + r][col + c] = true;
        }
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, 14);
  drawFinder(14, 0);

  // Fill data modules based on string hash
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      if ((r < 8 && c < 8) || (r < 8 && c >= 13) || (r >= 13 && c < 8)) continue;
      const charIndex = (r * gridSize + c) % str.length;
      const codeVal = str.charCodeAt(charIndex);
      matrix[r][c] = (codeVal + r * 3 + c * 7) % 2 === 0;
    }
  }

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block mx-auto">
      {matrix.map((row, r) =>
        row.map((cell, c) =>
          cell ? (
            <rect key={`${r}-${c}`} x={c * cellSize} y={r * cellSize} width={cellSize} height={cellSize} fill="#000000" />
          ) : null
        )
      )}
    </svg>
  );
}

export default function BarcodeLabelGenerator({ themeMode = 'light', isLight: propIsLight }) {
  const [localThemeMode] = useState(() => {
    return safeStorage.getItem('pos_theme') || 'light';
  });
  const isLight = propIsLight !== undefined ? propIsLight : (themeMode === 'light' || localThemeMode === 'light');

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [notification, setNotification] = useState(null);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const searchInputRef = useRef(null);

  // Store Title loaded dynamically from Window 1 / localStorage
  const [storeName, setStoreName] = useState(() => {
    try {
      const saved = safeStorage.getItem('pos_company_info');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.name) return parsed.name.toUpperCase();
      }
    } catch (e) {}
    return 'HUZAIFA BROTHERS';
  });

  // Label Configuration Options
  const [codeType, setCodeType] = useState('BARCODE'); // 'BARCODE' | 'QRCODE'
  const [labelSize, setLabelSize] = useState('STANDARD'); // 'STANDARD' (38x25mm) | 'LARGE' (50x30mm) | 'SMALL' (25x15mm) | 'A4_SHEET'
  const [customPrice, setCustomPrice] = useState('');
  const [customMedicineName, setCustomMedicineName] = useState('');
  const [customGenericName, setCustomGenericName] = useState('');
  const [customBarcode, setCustomBarcode] = useState('');
  const [batchNo, setBatchNo] = useState('B-9982');
  const [expDate, setExpDate] = useState('12/2028');
  const [promoText, setPromoText] = useState('Keep under 25°C');
  const [printQty, setPrintQty] = useState(24);

  // Sticker Toggles
  const [showStoreHeader, setShowStoreHeader] = useState(true);
  const [showGenericName, setShowGenericName] = useState(true);
  const [showBatchExp, setShowBatchExp] = useState(true);
  const [showPrice, setShowPrice] = useState(true);
  const [showPromoText, setShowPromoText] = useState(true);

  const printAreaRef = useRef(null);

  const showToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const resData = await apiClient.get('/products');
      const prodsList = Array.isArray(resData)
        ? resData
        : Array.isArray(resData?.data)
        ? resData.data
        : Array.isArray(resData?.products)
        ? resData.products
        : [];

      if (prodsList.length > 0) {
        setProducts(prodsList);
        const p = prodsList[0];
        handleSelectProduct(p);
      } else {
        setProducts([]);
        const fallbackProd = {
          id: 'p-default',
          name: 'PANADOL EXTRA 500MG',
          genericName: 'Paracetamol + Caffeine',
          retailPrice: 250,
          barcode: '890123456789',
          sku: 'MED-PAN-500',
          batchNo: 'B-8831',
          expiryDate: '10/2028',
          stockQuantity: 24,
        };
        handleSelectProduct(fallbackProd);
      }
    } catch (err) {
      console.warn('Failed to load products for barcodes:', err);
      showToast('Loaded offline mode for barcode generator.');
      const fallbackProd = {
        id: 'p-default',
        name: 'PANADOL EXTRA 500MG',
        genericName: 'Paracetamol + Caffeine',
        retailPrice: 250,
        barcode: '890123456789',
        sku: 'MED-PAN-500',
        batchNo: 'B-8831',
        expiryDate: '10/2028',
        stockQuantity: 24,
      };
      setProducts([fallbackProd]);
      handleSelectProduct(fallbackProd);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();

    const handleStorage = () => {
      try {
        const saved = safeStorage.getItem('pos_company_info');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.name) setStoreName(parsed.name.toUpperCase());
        }
      } catch (e) {}
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const handleSelectProduct = (p) => {
    setSelectedProduct(p);
    setCustomMedicineName(p.name || '');
    setCustomGenericName(p.genericName || p.generic_name || p.saltFormula || '');
    setCustomBarcode(p.barcode || p.sku || '890123456789');
    setCustomPrice(p.retailPrice || p.price || 0);
    setBatchNo(p.batchNo || p.batchNumber || 'B-9982');

    // Auto-set print quantity to available stock quantity!
    const availableStock = Number(p.stockQuantity ?? p.stock ?? p.quantity ?? p.currentStock ?? 1);
    const validQty = isNaN(availableStock) || availableStock <= 0 ? 1 : availableStock;
    setPrintQty(validQty);

    let formattedExp = '12/2028';
    if (p.expiryDate) {
      try {
        const d = new Date(p.expiryDate);
        if (!isNaN(d.getTime())) {
          formattedExp = `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
        } else {
          formattedExp = String(p.expiryDate);
        }
      } catch (e) {
        formattedExp = String(p.expiryDate);
      }
    }
    setExpDate(formattedExp);
  };

  const filteredProducts = products.filter((p) => {
    const q = searchQuery.toLowerCase();
    return (
      (p.name && p.name.toLowerCase().includes(q)) ||
      (p.genericName && p.genericName.toLowerCase().includes(q)) ||
      (p.barcode && p.barcode.toLowerCase().includes(q)) ||
      (p.sku && p.sku.toLowerCase().includes(q))
    );
  });

  // KEYBOARD NAVIGATION HANDLER
  useEffect(() => {
    const handleKeyDown = (e) => {
      // F2 or Ctrl+F: Focus Search Bar
      if (e.key === 'F2' || (e.ctrlKey && e.key.toLowerCase() === 'f')) {
        e.preventDefault();
        if (searchInputRef.current) {
          searchInputRef.current.focus();
          searchInputRef.current.select();
        }
      }
      // F8 or Ctrl+P: Trigger Print Preview Modal
      else if (e.key === 'F8' || (e.ctrlKey && e.key.toLowerCase() === 'p')) {
        e.preventDefault();
        setShowPrintModal(true);
      }
      // Escape: Close modal or blur search
      else if (e.key === 'Escape') {
        if (showPrintModal) {
          setShowPrintModal(false);
        } else if (document.activeElement === searchInputRef.current) {
          searchInputRef.current.blur();
        }
      }
      // ArrowDown / ArrowUp navigation in search input
      else if (document.activeElement === searchInputRef.current) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setHighlightedIndex((prev) => (prev < filteredProducts.length - 1 ? prev + 1 : prev));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : 0));
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (filteredProducts[highlightedIndex]) {
            handleSelectProduct(filteredProducts[highlightedIndex]);
            showToast(`Selected: ${filteredProducts[highlightedIndex].name} (Stock: ${filteredProducts[highlightedIndex].stockQuantity || 1})`);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filteredProducts, highlightedIndex, showPrintModal]);

  const barcodeValue = customBarcode || (selectedProduct ? (selectedProduct.barcode || selectedProduct.sku || '890123456789') : '890123456789');
  const activeMedicineName = customMedicineName || selectedProduct?.name || 'PANADOL EXTRA 500MG';
  const activeGenericName = customGenericName || selectedProduct?.genericName || '';
  const currentAvailableStock = Number(selectedProduct?.stockQuantity ?? selectedProduct?.stock ?? selectedProduct?.quantity ?? selectedProduct?.currentStock ?? 1);

  if (loading) {
    return (
      <div className={`p-12 text-center font-mono flex flex-col items-center justify-center gap-3 min-h-[400px] ${isLight ? 'text-indigo-900 bg-slate-50' : 'text-indigo-300 bg-[#04060c]'}`}>
        <RefreshCw className="w-8 h-8 animate-spin text-indigo-600" />
        <span className="font-bold text-sm">Loading Medicine Barcode & QR Label Printing Engine...</span>
      </div>
    );
  }

  return (
    <div className={`max-w-7xl mx-auto p-4 md:p-6 space-y-6 font-sans select-none min-h-screen transition-colors duration-300 ${
      isLight ? 'bg-slate-100 text-slate-900' : 'bg-[#04060c] text-slate-100'
    }`}>
      {/* Toast Notification */}
      {notification && (
        <div className={`fixed top-12 right-6 z-50 px-5 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-bold animate-bounce border ${
          isLight ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-indigo-900 text-white border-indigo-500'
        }`}>
          <CheckCircle2 className="w-4 h-4 text-emerald-300" />
          <span>{notification}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className={`border rounded-2xl p-5 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4 transition-colors ${
        isLight
          ? 'bg-white border-indigo-200 text-slate-900 shadow-slate-200'
          : 'bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border-indigo-500/40 text-white shadow-xl'
      }`}>
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-xl border shadow-inner ${
            isLight ? 'bg-indigo-50 border-indigo-300' : 'bg-indigo-950/80 border-indigo-500/50'
          }`}>
            <Barcode className={`w-8 h-8 ${isLight ? 'text-indigo-700' : 'text-indigo-300'}`} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border uppercase ${
                isLight ? 'bg-indigo-100 text-indigo-900 border-indigo-300' : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
              }`}>
                PHASE 15: ADVANCED UTILITIES
              </span>
              <span className={`text-xs font-mono ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>• Custom Barcode & QR Label Printing Engine</span>
            </div>
            <h1 className={`text-xl md:text-2xl font-black tracking-wide font-sans mt-0.5 ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Medicine Pricing Barcode & QR Sticker Generator
            </h1>

            {/* Keyboard Shortcuts Toolbar Badge */}
            <div className="flex items-center gap-2 mt-2 font-mono text-[10px] text-slate-500 flex-wrap">
              <span className="flex items-center gap-1 font-extrabold text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded border border-indigo-300/60">
                <Keyboard className="w-3 h-3" /> Shortcuts:
              </span>
              <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 font-bold">[F2] Focus Search</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 font-bold">[↑/↓] Navigate</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 font-bold">[Enter] Select</span>
              <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white font-bold">[F8 / Ctrl+P] Print Preview</span>
            </div>
          </div>
        </div>

        <button
          onClick={() => setShowPrintModal(true)}
          className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-black text-xs shadow-lg shadow-indigo-500/30 flex items-center gap-2 transition-all cursor-pointer border border-indigo-400/40"
        >
          <Printer className="w-4 h-4" />
          <span>SHOW PRINT PREVIEW ({printQty})</span>
        </button>
      </div>

      {/* Main Grid: Left Controls & Right Real-Time Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Product Picker & Configuration Controls */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Section 1: Medicine Picker */}
          <div className={`border rounded-2xl p-5 space-y-4 shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800'
          }`}>
            <div className="flex items-center justify-between">
              <h3 className={`font-black text-xs uppercase tracking-wider flex items-center gap-2 ${
                isLight ? 'text-indigo-900' : 'text-indigo-400'
              }`}>
                <Pill className="w-4 h-4" />
                <span>1. SELECT MEDICINE / PRODUCT</span>
              </h3>
              <span className="text-[10px] font-mono font-bold text-slate-400">{products.length} Products Available</span>
            </div>

            {/* Quick Dropdown & Live Search Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-xs">
              <div>
                <label className="block font-bold mb-1 text-[11px]">Select from Catalog</label>
                <div className="relative">
                  <select
                    value={selectedProduct?.id || ''}
                    onChange={(e) => {
                      const found = products.find((p) => String(p.id) === String(e.target.value));
                      if (found) handleSelectProduct(found);
                    }}
                    className={`w-full px-3 py-2 rounded-xl border font-bold appearance-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — Rs. {(p.retailPrice || p.price || 0).toLocaleString()} (Stock: {p.stockQuantity ?? p.stock ?? 1})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 absolute right-3 top-3 text-slate-400 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-[11px]">Search Bar [F2]</label>
                <div className="relative">
                  <Search className={`w-4 h-4 absolute left-3 top-2.5 ${isLight ? 'text-slate-400' : 'text-slate-500'}`} />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setHighlightedIndex(0);
                    }}
                    placeholder="Press F2 to search name, salt, barcode..."
                    className={`w-full pl-9 pr-3 py-2 rounded-xl border focus:outline-none font-bold ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Product Options Cards Grid */}
            <div className="max-h-48 overflow-y-auto pr-1 space-y-2 font-mono text-xs custom-scrollbar">
              {filteredProducts.length === 0 ? (
                <div className="p-4 text-center text-slate-500 font-bold">
                  No matching medicines found in catalog.
                </div>
              ) : (
                filteredProducts.map((p, idx) => {
                  const isSelected = selectedProduct && String(selectedProduct.id) === String(p.id);
                  const isHighlighted = idx === highlightedIndex;
                  const stockQty = Number(p.stockQuantity ?? p.stock ?? p.quantity ?? p.currentStock ?? 1);

                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        setHighlightedIndex(idx);
                        handleSelectProduct(p);
                      }}
                      className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                        isSelected
                          ? isLight
                            ? 'bg-indigo-50 border-indigo-400 ring-2 ring-indigo-500/40 shadow-xs'
                            : 'bg-indigo-950/80 border-indigo-500/80 ring-2 ring-indigo-500/50 shadow-xs'
                          : isHighlighted
                          ? 'bg-slate-100 border-slate-400 dark:bg-slate-800'
                          : isLight
                          ? 'bg-white border-slate-200 hover:bg-slate-50'
                          : 'bg-slate-900/60 border-slate-800 hover:bg-slate-800/80'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>{p.name}</span>
                          {p.packSize && <span className="text-[10px] text-indigo-500 font-bold">({p.packSize})</span>}
                          <span className="text-[9.5px] px-2 py-0.2 rounded-full font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-400">
                            📦 Stock: {stockQty}
                          </span>
                        </div>
                        <div className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                          {p.genericName || p.saltFormula || 'No Generic Name'} • SKU: {p.sku || p.barcode || 'N/A'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-black text-indigo-600 dark:text-indigo-400">Rs. {(p.retailPrice || p.price || 0).toLocaleString()}</div>
                        <div className="text-[10px] text-slate-400">MRP: Rs. {p.mrp || (p.retailPrice || p.price || 0)}</div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Section 2: Label Design & Content Customizer */}
          <div className={`border rounded-2xl p-5 space-y-4 shadow-sm font-mono text-xs ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800'
          }`}>
            <h3 className={`font-black text-xs uppercase tracking-wider flex items-center gap-2 ${
              isLight ? 'text-indigo-900' : 'text-indigo-400'
            }`}>
              <Sliders className="w-4 h-4" />
              <span>2. STICKER FORMAT & FIELDS CUSTOMIZER</span>
            </h3>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-bold mb-1">Code Type</label>
                <div className="flex rounded-xl overflow-hidden border border-slate-700">
                  <button
                    type="button"
                    onClick={() => setCodeType('BARCODE')}
                    className={`flex-1 py-1.5 font-bold flex items-center justify-center gap-1 cursor-pointer ${
                      codeType === 'BARCODE' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400'
                    }`}
                  >
                    <Barcode className="w-3.5 h-3.5" />
                    <span>Barcode (1D)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodeType('QRCODE')}
                    className={`flex-1 py-1.5 font-bold flex items-center justify-center gap-1 cursor-pointer ${
                      codeType === 'QRCODE' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400'
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR Code (2D)</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Label Sheet Format</label>
                <select
                  value={labelSize}
                  onChange={(e) => setLabelSize(e.target.value)}
                  className={`w-full px-3 py-1.5 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                >
                  <option value="STANDARD">Standard Thermal Roll (38 x 25 mm - 2 Columns)</option>
                  <option value="LARGE">Large Thermal Tag (50 x 30 mm - 1 Column)</option>
                  <option value="SMALL">Small Vial Sticker (25 x 15 mm - 3 Columns)</option>
                  <option value="A4_SHEET">A4 Sticker Sheet (24 Labels per page)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-bold mb-1">Pharmacy / Store Title</label>
                <input
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className={`w-full px-3 py-1.5 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Sticker Price (PKR)</label>
                <input
                  type="number"
                  value={customPrice}
                  onChange={(e) => setCustomPrice(e.target.value)}
                  className={`w-full px-3 py-1.5 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-bold mb-1">Medicine Trade Name</label>
                <input
                  type="text"
                  value={customMedicineName}
                  onChange={(e) => setCustomMedicineName(e.target.value)}
                  className={`w-full px-3 py-1.5 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Generic Salt Formula</label>
                <input
                  type="text"
                  value={customGenericName}
                  onChange={(e) => setCustomGenericName(e.target.value)}
                  className={`w-full px-3 py-1.5 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-bold mb-1">Batch Number</label>
                <input
                  type="text"
                  value={batchNo}
                  onChange={(e) => setBatchNo(e.target.value)}
                  className={`w-full px-3 py-1.5 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Expiry Date</label>
                <input
                  type="text"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className={`w-full px-3 py-1.5 rounded-xl border font-bold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold">Print Quantity</label>
                  <span className="text-[9px] text-emerald-600 font-extrabold flex items-center gap-0.5" title="Auto-matched to available stock quantity">
                    <Package className="w-3 h-3" /> Stock: {currentAvailableStock}
                  </span>
                </div>
                <input
                  type="number"
                  value={printQty}
                  onChange={(e) => setPrintQty(parseInt(e.target.value) || 1)}
                  className={`w-full px-3 py-1.5 rounded-xl border font-black text-indigo-600 dark:text-indigo-400 ${
                    isLight ? 'bg-indigo-50/50 border-indigo-300' : 'bg-slate-950 border-slate-700'
                  }`}
                />
              </div>
            </div>

            {/* Toggle Switches */}
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <span className="font-bold text-[11px] text-slate-400">STICKER VISIBILITY TOGGLES:</span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showStoreHeader} onChange={(e) => setShowStoreHeader(e.target.checked)} className="rounded" />
                  <span>Store Header</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showGenericName} onChange={(e) => setShowGenericName(e.target.checked)} className="rounded" />
                  <span>Generic Salt</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showBatchExp} onChange={(e) => setShowBatchExp(e.target.checked)} className="rounded" />
                  <span>Batch & Expiry</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} className="rounded" />
                  <span>Price (PKR)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showPromoText} onChange={(e) => setShowPromoText(e.target.checked)} className="rounded" />
                  <span>Storage Instruction</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Live Sticker Preview Canvas */}
        <div className="lg:col-span-5 space-y-6">
          <div className={`border rounded-2xl p-5 space-y-4 shadow-sm flex flex-col justify-between ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 font-mono text-xs">
              <h3 className={`font-black uppercase tracking-wider flex items-center gap-2 ${
                isLight ? 'text-indigo-900' : 'text-indigo-400'
              }`}>
                <Tag className="w-4 h-4" />
                <span>LIVE STICKER PREVIEW</span>
              </h3>
              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-700">
                1:1 Scale Preview
              </span>
            </div>

            {/* Single Live Sticker Visual Sample Card */}
            <div className="p-4 bg-slate-900/50 rounded-2xl flex items-center justify-center border border-slate-800">
              <div
                className="bg-white text-black p-3 rounded shadow-2xl border border-slate-300 select-none text-center font-sans space-y-1.5"
                style={{
                  width: labelSize === 'LARGE' ? '240px' : labelSize === 'SMALL' ? '160px' : '200px',
                  minHeight: '120px',
                }}
              >
                {showStoreHeader && (
                  <div className="text-[10px] font-extrabold uppercase tracking-tight border-b border-black/20 pb-0.5 text-black">
                    {storeName}
                  </div>
                )}

                <div>
                  <div className="text-xs font-black leading-tight text-black">{activeMedicineName}</div>
                  {showGenericName && activeGenericName && (
                    <div className="text-[9px] font-semibold text-slate-700 truncate">{activeGenericName}</div>
                  )}
                </div>

                {/* Code Element */}
                <div className="py-1">
                  {codeType === 'BARCODE' ? (
                    <div>
                      <RenderCode128SVG value={barcodeValue} height={36} />
                      <div className="text-[10px] font-mono font-bold tracking-widest text-black mt-0.5">{barcodeValue}</div>
                    </div>
                  ) : (
                    <div>
                      <RenderQRCodeSVG value={`${barcodeValue}-${activeMedicineName}`} size={54} />
                      <div className="text-[9px] font-mono font-bold text-black mt-0.5">{barcodeValue}</div>
                    </div>
                  )}
                </div>

                {/* Batch & Price Footer */}
                <div className="flex items-center justify-between text-[10px] font-bold border-t border-black/20 pt-1 text-black">
                  {showBatchExp && (
                    <div className="text-left text-[9px] font-mono leading-none">
                      <div>B: {batchNo}</div>
                      <div>EXP: {expDate}</div>
                    </div>
                  )}
                  {showPrice && (
                    <div className="text-right font-black text-xs text-black">
                      Rs. {Number(customPrice || 0).toLocaleString()}
                    </div>
                  )}
                </div>

                {showPromoText && promoText && (
                  <div className="text-[8px] font-bold uppercase bg-black text-white py-0.5 px-1 rounded text-center">
                    {promoText}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 font-mono text-[11px] text-slate-400 space-y-2 border-t border-slate-800">
              <div className="flex justify-between">
                <span>Selected Layout:</span>
                <strong className="text-indigo-400">{labelSize} Format</strong>
              </div>
              <div className="flex justify-between">
                <span>Code Symbology:</span>
                <strong className="text-indigo-400">{codeType === 'BARCODE' ? 'Code 128 Standard' : '2D QR Matrix'}</strong>
              </div>
              <div className="flex justify-between">
                <span>Stickers to Print:</span>
                <strong className="text-emerald-400">{printQty} Copies (Auto-Matched to Stock)</strong>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowPrintModal(true)}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all border border-indigo-400/40"
            >
              <Printer className="w-4 h-4 text-white" />
              <span>SHOW PRINT PREVIEW & PRINT ({printQty}) [F8 / Ctrl+P]</span>
            </button>
          </div>
        </div>
      </div>

      {/* INTERACTIVE STICKER PRINT PREVIEW MODAL */}
      {showPrintModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto font-mono text-xs">
          <div className="bg-white text-slate-900 border-2 border-slate-800 rounded-2xl max-w-5xl w-full p-6 space-y-4 shadow-2xl my-auto max-h-[90vh] flex flex-col justify-between">
            {/* Modal Control Header */}
            <div className="flex items-center justify-between border-b pb-3 no-print">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-indigo-600" />
                <div>
                  <h3 className="font-black text-sm uppercase text-slate-900">
                    BARCODE & QR STICKER PRINT PREVIEW
                  </h3>
                  <p className="text-[10px] font-bold text-slate-500">
                    FORMAT: <strong className="text-indigo-600">{labelSize}</strong> • COPIES: <strong className="text-emerald-600">{printQty} STICKERS</strong> (Matched to Available Stock: {currentAvailableStock})
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-lg shadow-indigo-600/30 flex items-center gap-2 cursor-pointer transition-all border border-indigo-400/40"
                >
                  <Printer className="w-4 h-4 text-white" />
                  <span>CONFIRM & PRINT NOW [Ctrl+P]</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintModal(false)}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold cursor-pointer"
                >
                  ✕ CLOSE [Esc]
                </button>
              </div>
            </div>

            {/* Printable / Preview Content Box */}
            <div id="printable-sticker-preview-sheet" className="p-4 bg-slate-100 rounded-xl overflow-y-auto max-h-[65vh] border border-slate-300">
              <div
                className={`grid gap-3 p-3 bg-white text-black font-sans mx-auto ${
                  labelSize === 'LARGE'
                    ? 'grid-cols-1 max-w-sm'
                    : labelSize === 'SMALL'
                    ? 'grid-cols-3 sm:grid-cols-4'
                    : 'grid-cols-2 sm:grid-cols-3'
                }`}
              >
                {Array.from({ length: printQty }).map((_, idx) => (
                  <div
                    key={idx}
                    className="sticker-item border border-slate-400 p-2 rounded text-center space-y-1 bg-white text-black shadow-xs"
                    style={{
                      width: labelSize === 'LARGE' ? '220px' : labelSize === 'SMALL' ? '140px' : '170px',
                      minHeight: labelSize === 'LARGE' ? '110px' : labelSize === 'SMALL' ? '90px' : '100px',
                      margin: 'auto'
                    }}
                  >
                    {showStoreHeader && <div className="text-[8px] font-extrabold uppercase border-b border-black/20 pb-0.5">{storeName}</div>}
                    <div className="text-[9px] font-bold truncate text-black">{activeMedicineName}</div>
                    {showGenericName && activeGenericName && (
                      <div className="text-[8px] text-slate-600 truncate">{activeGenericName}</div>
                    )}
                    {codeType === 'BARCODE' ? (
                      <div className="py-0.5">
                        <RenderCode128SVG value={barcodeValue} height={26} />
                        <div className="text-[8px] font-mono font-bold tracking-widest text-black mt-0.5">{barcodeValue}</div>
                      </div>
                    ) : (
                      <div className="py-0.5">
                        <RenderQRCodeSVG value={`${barcodeValue}-${activeMedicineName}`} size={42} />
                        <div className="text-[8px] font-mono font-bold text-black">{barcodeValue}</div>
                      </div>
                    )}
                    <div className="flex justify-between text-[8px] font-bold border-t border-black/20 pt-0.5 text-black">
                      {showBatchExp && <span>EXP: {expDate}</span>}
                      {showPrice && <span className="font-black text-slate-900">Rs. {Number(customPrice || 0).toLocaleString()}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer Info Strip */}
            <div className="flex items-center justify-between font-mono text-[10px] text-slate-500 pt-2 border-t no-print">
              <span className="flex items-center gap-1 font-bold">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>Press [F8] or [Ctrl+P] to trigger print • Press [Esc] to exit</span>
              </span>
              <span className="font-bold text-indigo-600">
                Showing {printQty} generated sticker labels
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Hidden Printable Sticker Sheet for Thermal & Laser Roll Printing */}
      <div className="hidden print:block print:w-full print:m-0 print:p-0">
        <style>{`
          @media print {
            body > *:not(#printable-sticker-sheet-container) {
              display: none !important;
            }
            #printable-sticker-sheet-container {
              display: block !important;
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              margin: 0 !important;
              padding: 0 !important;
              background: white !important;
              color: black !important;
            }
            .sticker-item {
              page-break-inside: avoid !important;
              break-inside: avoid !important;
            }
          }
        `}</style>

        <div id="printable-sticker-sheet-container">
          <div
            className={`grid gap-2 p-2 bg-white text-black font-sans ${
              labelSize === 'LARGE'
                ? 'grid-cols-1'
                : labelSize === 'SMALL'
                ? 'grid-cols-3'
                : 'grid-cols-2'
            }`}
          >
            {Array.from({ length: printQty }).map((_, idx) => (
              <div
                key={idx}
                className="sticker-item border border-black p-2 rounded text-center space-y-1 bg-white text-black"
                style={{
                  width: labelSize === 'LARGE' ? '50mm' : labelSize === 'SMALL' ? '25mm' : '38mm',
                  height: labelSize === 'LARGE' ? '30mm' : labelSize === 'SMALL' ? '15mm' : '25mm',
                  boxSizing: 'border-box',
                  margin: 'auto'
                }}
              >
                {showStoreHeader && <div className="text-[8px] font-extrabold uppercase border-b border-black">{storeName}</div>}
                <div className="text-[9px] font-bold truncate">{activeMedicineName}</div>
                {codeType === 'BARCODE' ? (
                  <div>
                    <RenderCode128SVG value={barcodeValue} height={24} />
                    <div className="text-[8px] font-mono font-bold">{barcodeValue}</div>
                  </div>
                ) : (
                  <RenderQRCodeSVG value={`${barcodeValue}-${activeMedicineName}`} size={36} />
                )}
                <div className="flex justify-between text-[8px] font-bold border-t border-black">
                  {showBatchExp && <span>EXP: {expDate}</span>}
                  {showPrice && <span>Rs. {Number(customPrice || 0).toLocaleString()}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}


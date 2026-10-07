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


import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertTriangle,
  X,
  Trash2,
  RefreshCw,
  Search,
  Layers,
  Save,
  FileText,
  HelpCircle,
  Pill,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import apiClient from '../services/apiClient';

export default function BulkProductUploadModal({
  isOpen,
  onClose,
  onSuccess,
  bizConfig = {},
  categoriesList = [],
  unitsList = [],
}) {
  if (!isOpen) return null;

  const [themeMode] = useState(() => safeStorage.getItem('pos_theme') || 'light');
  const isLight = themeMode === 'light';

  const [file, setFile] = useState(null);
  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  const [updateExisting, setUpdateExisting] = useState(true);
  const [defaultCategory, setDefaultCategory] = useState(
    categoriesList.find((c) => c !== 'All') || 'Tablets'
  );
  const [defaultUnit, setDefaultUnit] = useState(unitsList[0] || 'Box');
  const [dragActive, setDragActive] = useState(false);

  const fileInputRef = useRef(null);

  // Normalize column headers to internal keys
  const mapRowData = (row, index) => {
    const keys = Object.keys(row);
    const getVal = (possibleNames) => {
      for (const name of possibleNames) {
        const foundKey = keys.find(
          (k) => k.toLowerCase().trim().replace(/[\s_\-\/]/g, '') === name.toLowerCase().replace(/[\s_\-\/]/g, '')
        );
        if (foundKey && row[foundKey] !== undefined && row[foundKey] !== null) {
          return String(row[foundKey]).trim();
        }
      }
      return '';
    };

    const name = getVal(['name', 'itemname', 'productname', 'medicinename', 'title', 'itemdescription', 'description']);
    const code = getVal(['productcode', 'code', 'itemcode', 'sku', 'id', 'itemno']);
    const genericName = getVal(['genericname', 'generic', 'formula', 'salt', 'chemicalname', 'composition']);
    const brandName = getVal(['brandname', 'brand']);
    const companyName = getVal(['companyname', 'company', 'manufacturer', 'mfg', 'pharma', 'vendorname']) || 'GSK Pakistan';
    const category = getVal(['category', 'group', 'itemcategory', 'type']) || defaultCategory;
    const subcategory = getVal(['subcategory', 'subgroup', 'sub_category']);
    const unit = getVal(['unit', 'uom', 'packunit', 'unitofmeasure']) || defaultUnit;
    const packSize = getVal(['packsize', 'pack', 'size', 'packaging']) || '10x10';
    const barcode = getVal(['barcode', 'upc', 'ean', 'bar_code']);

    const tradePrice = parseFloat(getVal(['tradeprice', 'tp', 'tprate', 'cost', 'purchaseprice', 'buyingprice', 'costprice']) || '0') || 0;
    const retailPrice = parseFloat(getVal(['retailprice', 'mrp', 'saleprice', 'sellingprice', 'price']) || '0') || tradePrice;
    const mrp = parseFloat(getVal(['mrp', 'retailprice', 'maxretailprice']) || '0') || retailPrice;
    const wholesalePrice = parseFloat(getVal(['wholesaleprice', 'wsrate', 'wsprice']) || '0') || tradePrice;
    const costPrice = parseFloat(getVal(['costprice', 'cost', 'tp', 'purchaseprice']) || '0') || tradePrice;

    const stockQuantity = parseInt(getVal(['stockquantity', 'stock', 'quantity', 'qty', 'initialstock', 'openingstock']) || '0', 10) || 0;
    const minStock = parseInt(getVal(['minstock', 'reorderlevel', 'minimumstock', 'alertqty']) || '10', 10) || 10;
    const maxStock = parseInt(getVal(['maxstock', 'maximumstock']) || '1000', 10) || 1000;

    const batchNo = getVal(['batchno', 'batch', 'lotno', 'lot']) || (stockQuantity > 0 ? `B-${new Date().getFullYear()}` : '');
    const expiryDate = getVal(['expirydate', 'expiry', 'expdate', 'exp', 'expirationdate']);
    const mfgDate = getVal(['mfgdate', 'mfg', 'manufacturingdate']);
    const drugRegNo = getVal(['drugregno', 'regno', 'dreg', 'registrationno']);
    const storageInstructions = getVal(['storageinstructions', 'storage', 'temperature']) || 'Store below 25°C in a dry place';

    return {
      tempId: index + 1,
      productCode: code,
      name,
      genericName,
      brandName,
      companyName,
      category,
      subcategory,
      unit,
      packSize,
      barcode,
      tradePrice,
      retailPrice,
      mrp,
      wholesalePrice,
      costPrice,
      purchasePrice: costPrice,
      stockQuantity,
      minStock,
      maxStock,
      batchNo,
      expiryDate,
      mfgDate,
      drugRegNo,
      storageInstructions,
      isValid: Boolean(name && name.trim().length > 0),
    };
  };

  const handleFileUpload = (selectedFile) => {
    if (!selectedFile) return;
    setErrorMsg('');
    setLoading(true);
    setFileName(selectedFile.name);
    setFile(selectedFile);

    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];

        // Parse JSON rows with raw false to get strings/formatted values
        const rawJson = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        if (!rawJson || rawJson.length === 0) {
          setErrorMsg('The selected file contains no rows or data.');
          setParsedRows([]);
          setLoading(false);
          return;
        }

        const mapped = rawJson.map((row, idx) => mapRowData(row, idx));
        setParsedRows(mapped);
      } catch (err) {
        console.error('File parsing error:', err);
        setErrorMsg('Failed to parse file. Please ensure it is a valid Excel (.xlsx, .xls) or CSV file.');
      } finally {
        setLoading(false);
      }
    };

    reader.onerror = () => {
      setErrorMsg('Could not read the file.');
      setLoading(false);
    };

    reader.readAsArrayBuffer(selectedFile);
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleRemoveRow = (tempId) => {
    setParsedRows((prev) => prev.filter((r) => r.tempId !== tempId));
  };

  const handleCellChange = (tempId, field, value) => {
    setParsedRows((prev) =>
      prev.map((row) => {
        if (row.tempId === tempId) {
          const updated = { ...row, [field]: value };
          if (field === 'name') {
            updated.isValid = Boolean(value && value.trim().length > 0);
          }
          return updated;
        }
        return row;
      })
    );
  };

  const downloadSampleTemplate = (type = 'xlsx') => {
    const sampleHeaders = [
      {
        'Product Code': '101',
        'Item Name': 'Panadol 500mg Tablets',
        'Generic Formula': 'Paracetamol',
        'Company / Manufacturer': 'GSK Pakistan',
        'Category': 'Tablets',
        'Unit': 'Box',
        'Pack Size': '20x10',
        'Trade Price': 450.0,
        'Retail Price': 520.0,
        'Initial Stock': 50,
        'Barcode': '89640001001',
        'Batch No': 'B-984',
        'Expiry Date': '12/28',
        'Min Stock': 10,
        'Storage Instructions': 'Store below 25°C in a dry place',
      },
      {
        'Product Code': '102',
        'Item Name': 'Augmentin 625mg Tablets',
        'Generic Formula': 'Amoxicillin + Clavulanic Acid',
        'Company / Manufacturer': 'GSK Pakistan',
        'Category': 'Tablets',
        'Unit': 'Box',
        'Pack Size': '2x7',
        'Trade Price': 380.0,
        'Retail Price': 440.0,
        'Initial Stock': 30,
        'Barcode': '89640001002',
        'Batch No': 'B-772',
        'Expiry Date': '06/27',
        'Min Stock': 15,
        'Storage Instructions': 'Store below 25°C in a dry place',
      },
      {
        'Product Code': '103',
        'Item Name': 'Brufen Syrup 120ml',
        'Generic Formula': 'Ibuprofen',
        'Company / Manufacturer': 'Abbott Laboratories',
        'Category': 'Syrup',
        'Unit': 'Bottle',
        'Pack Size': '1x1',
        'Trade Price': 115.0,
        'Retail Price': 135.0,
        'Initial Stock': 40,
        'Barcode': '89640001003',
        'Batch No': 'B-411',
        'Expiry Date': '10/27',
        'Min Stock': 10,
        'Storage Instructions': 'Protect from direct heat and light',
      },
      {
        'Product Code': '104',
        'Item Name': 'Risek 20mg Capsules',
        'Generic Formula': 'Omeprazole',
        'Company / Manufacturer': 'Getz Pharma',
        'Category': 'Capsules',
        'Unit': 'Box',
        'Pack Size': '2x7',
        'Trade Price': 310.0,
        'Retail Price': 360.0,
        'Initial Stock': 60,
        'Barcode': '89640001004',
        'Batch No': 'B-109',
        'Expiry Date': '08/28',
        'Min Stock': 20,
        'Storage Instructions': 'Store below 25°C in a dry place',
      },
      {
        'Product Code': '105',
        'Item Name': 'Hydryllin Syrup 120ml',
        'Generic Formula': 'Aminophylline + Diphenhydramine',
        'Company / Manufacturer': 'Searle Company',
        'Category': 'Syrup',
        'Unit': 'Bottle',
        'Pack Size': '1x1',
        'Trade Price': 95.0,
        'Retail Price': 112.0,
        'Initial Stock': 25,
        'Barcode': '89640001005',
        'Batch No': 'B-550',
        'Expiry Date': '04/27',
        'Min Stock': 10,
        'Storage Instructions': 'Protect from direct heat and light',
      },
    ];

    const ws = XLSX.utils.json_to_sheet(sampleHeaders);

    // Auto fit column widths
    const colWidths = [
      { wch: 14 }, // Product Code
      { wch: 30 }, // Item Name
      { wch: 28 }, // Generic Formula
      { wch: 24 }, // Company
      { wch: 14 }, // Category
      { wch: 10 }, // Unit
      { wch: 12 }, // Pack Size
      { wch: 14 }, // Trade Price
      { wch: 14 }, // Retail Price
      { wch: 14 }, // Initial Stock
      { wch: 16 }, // Barcode
      { wch: 12 }, // Batch No
      { wch: 14 }, // Expiry Date
      { wch: 12 }, // Min Stock
      { wch: 35 }, // Storage
    ];
    ws['!cols'] = colWidths;

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Products Template');

    const extension = type === 'csv' ? 'csv' : 'xlsx';
    const bookType = type === 'csv' ? 'csv' : 'xlsx';
    XLSX.writeFile(wb, `Bulk_Products_Import_Template.${extension}`, { bookType });
  };

  const handleSaveToDatabase = async () => {
    const validRows = parsedRows.filter((r) => r.isValid);
    if (validRows.length === 0) {
      alert('⚠️ No valid products found to save. Please make sure every row has an Item Name.');
      return;
    }

    setSaving(true);
    setErrorMsg('');

    try {
      const response = await apiClient.post('/products/bulk-import', {
        products: validRows,
        updateExisting,
        defaultCategory,
        defaultUnit,
      });

      if (response && response.success) {
        alert(
          `✅ Bulk Import Success!\n\n` +
          `• Total Processed: ${response.totalProcessed}\n` +
          `• Created New: ${response.createdCount}\n` +
          `• Updated Existing: ${response.updatedCount}\n` +
          `• Skipped: ${response.skippedCount}`
        );

        if (onSuccess) {
          onSuccess(response);
        }
        onClose();
      } else {
        throw new Error(response?.error || 'Server did not acknowledge bulk import');
      }
    } catch (err) {
      console.error('Error saving bulk products:', err);
      setErrorMsg(err.message || 'Failed to save imported products to database.');
    } finally {
      setSaving(false);
    }
  };

  const validCount = parsedRows.filter((r) => r.isValid).length;
  const invalidCount = parsedRows.length - validCount;

  const filteredRows = parsedRows.filter((r) => {
    if (!filterQuery) return true;
    const q = filterQuery.toLowerCase();
    return (
      (r.name && r.name.toLowerCase().includes(q)) ||
      (r.productCode && r.productCode.toLowerCase().includes(q)) ||
      (r.genericName && r.genericName.toLowerCase().includes(q)) ||
      (r.companyName && r.companyName.toLowerCase().includes(q)) ||
      (r.barcode && r.barcode.toLowerCase().includes(q))
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className={`w-full max-w-7xl max-h-[92vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden font-sans transition-all ${
          isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#0a0f1d] border-cyan-900/60 text-slate-100'
        }`}
      >
        {/* Header */}
        <div
          className={`px-6 py-4 border-b flex items-center justify-between shrink-0 ${
            isLight
              ? 'bg-gradient-to-r from-cyan-50 via-slate-50 to-amber-50 border-slate-200'
              : 'bg-gradient-to-r from-[#0c1427] via-[#0d172e] to-[#121c38] border-slate-800'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-600 to-teal-400 flex items-center justify-center text-white shadow-lg shadow-cyan-600/30 shrink-0">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className={`text-lg font-black tracking-wide font-mono uppercase ${isLight ? 'text-cyan-950' : 'text-white'}`}>
                  BULK PRODUCT UPLOAD SYSTEM
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-mono font-bold uppercase">
                  Excel & CSV
                </span>
              </div>
              <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                Import hundreds of medicines, salts, companies, and prices in a single batch
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => downloadSampleTemplate('xlsx')}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold font-mono flex items-center gap-1.5 transition-all cursor-pointer ${
                isLight
                  ? 'bg-white hover:bg-emerald-50 text-emerald-700 border-emerald-300'
                  : 'bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-300 border-emerald-700'
              }`}
              title="Download formatted sample Excel spreadsheet"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Sample .XLSX</span>
            </button>

            <button
              onClick={() => downloadSampleTemplate('csv')}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold font-mono flex items-center gap-1.5 transition-all cursor-pointer ${
                isLight
                  ? 'bg-white hover:bg-cyan-50 text-cyan-700 border-cyan-300'
                  : 'bg-cyan-950/60 hover:bg-cyan-900/80 text-cyan-300 border-cyan-700'
              }`}
              title="Download formatted sample CSV file"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Sample .CSV</span>
            </button>

            <button
              onClick={onClose}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                isLight ? 'hover:bg-slate-100 border-slate-300 text-slate-500' : 'hover:bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Upload Dropzone */}
          {parsedRows.length === 0 ? (
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current && fileInputRef.current.click()}
              className={`border-2 border-dashed rounded-3xl p-10 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-4 ${
                dragActive
                  ? 'border-cyan-400 bg-cyan-500/10 scale-[1.01]'
                  : isLight
                  ? 'border-slate-300 hover:border-cyan-500 bg-slate-50 hover:bg-cyan-50/40'
                  : 'border-slate-700 hover:border-cyan-500 bg-slate-900/40 hover:bg-cyan-950/20'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx, .xls, .csv"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleFileUpload(e.target.files[0]);
                  }
                }}
              />

              <div className="w-16 h-16 rounded-3xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400 shadow-xl shadow-cyan-500/20">
                <UploadCloud className="w-8 h-8" />
              </div>

              <div>
                <h3 className={`text-base font-black font-mono ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  {loading ? 'Reading & Parsing File...' : 'Drop your Excel or CSV file here, or browse'}
                </h3>
                <p className={`text-xs mt-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Supports <strong className="text-cyan-400 font-mono">.xlsx</strong>, <strong className="text-cyan-400 font-mono">.xls</strong>, and <strong className="text-cyan-400 font-mono">.csv</strong> formats
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className={`px-4 py-2 rounded-xl text-xs font-bold font-mono shadow-md ${
                  isLight ? 'bg-cyan-600 text-white' : 'bg-cyan-500 text-slate-950'
                }`}>
                  Select File from Computer
                </span>
              </div>
            </div>
          ) : (
            /* File Loaded Controls & KPI Bar */
            <div className="space-y-4">
              <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4 ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/80 border-slate-800'
              }`}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs font-mono text-cyan-400">{fileName}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono font-bold">
                        {parsedRows.length} Rows Found
                      </span>
                    </div>
                    <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      {validCount} ready to import {invalidCount > 0 && `• ⚠️ ${invalidCount} missing name`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  {/* Search within imported file */}
                  <div className="relative w-64">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      value={filterQuery}
                      onChange={(e) => setFilterQuery(e.target.value)}
                      placeholder="Search parsed items..."
                      className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs font-mono focus:outline-none focus:ring-2 ${
                        isLight
                          ? 'bg-white border-slate-300 text-slate-900 focus:ring-cyan-500'
                          : 'bg-[#080d1a] border-slate-700 text-white focus:ring-cyan-500'
                      }`}
                    />
                  </div>

                  {/* Reset File Button */}
                  <button
                    onClick={() => {
                      setParsedRows([]);
                      setFile(null);
                      setFileName('');
                      setErrorMsg('');
                    }}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold font-mono flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isLight ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                    }`}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Change File</span>
                  </button>
                </div>
              </div>

              {/* Import Options Bar */}
              <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4 text-xs font-mono ${
                isLight ? 'bg-cyan-50/50 border-cyan-200' : 'bg-cyan-950/30 border-cyan-900/60'
              }`}>
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={updateExisting}
                    onChange={(e) => setUpdateExisting(e.target.checked)}
                    className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500"
                  />
                  <span className="font-bold">
                    Update existing products if Product Code / Barcode already exists in database
                  </span>
                </label>

                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">Fallback Category:</span>
                    <select
                      value={defaultCategory}
                      onChange={(e) => setDefaultCategory(e.target.value)}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-bold font-mono focus:outline-none ${
                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-slate-200'
                      }`}
                    >
                      {categoriesList.filter((c) => c !== 'All').map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">Fallback Unit:</span>
                    <select
                      value={defaultUnit}
                      onChange={(e) => setDefaultUnit(e.target.value)}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-bold font-mono focus:outline-none ${
                        isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-slate-200'
                      }`}
                    >
                      {unitsList.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Data Table Preview */}
              <div className={`rounded-2xl border overflow-hidden shadow-inner ${
                isLight ? 'border-slate-200 bg-white' : 'border-slate-800 bg-[#080d1a]'
              }`}>
                <div className="overflow-x-auto max-h-[44vh]">
                  <table className="w-full text-left border-collapse text-xs font-mono">
                    <thead className={`sticky top-0 z-10 text-[11px] font-black uppercase tracking-wider ${
                      isLight ? 'bg-slate-100 text-slate-700 border-b border-slate-300' : 'bg-slate-900 text-slate-300 border-b border-slate-800'
                    }`}>
                      <tr>
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Code</th>
                        <th className="py-2.5 px-3 min-w-[200px]">Product / Medicine Name *</th>
                        <th className="py-2.5 px-3 min-w-[160px]">Generic Formula / Salt</th>
                        <th className="py-2.5 px-3 min-w-[140px]">Company</th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3">Unit</th>
                        <th className="py-2.5 px-3">Pack</th>
                        <th className="py-2.5 px-3 text-right">Trade Price (TP)</th>
                        <th className="py-2.5 px-3 text-right">Retail Price (MRP)</th>
                        <th className="py-2.5 px-3 text-right">Opening Stock</th>
                        <th className="py-2.5 px-3">Barcode</th>
                        <th className="py-2.5 px-3">Batch</th>
                        <th className="py-2.5 px-3">Expiry</th>
                        <th className="py-2.5 px-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                      {filteredRows.map((row, idx) => (
                        <tr
                          key={row.tempId}
                          className={`transition-colors ${
                            !row.isValid
                              ? 'bg-rose-500/10 hover:bg-rose-500/20'
                              : isLight
                              ? 'hover:bg-slate-50'
                              : 'hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-2 px-3 text-slate-400 font-bold">{idx + 1}</td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={row.productCode}
                              onChange={(e) => handleCellChange(row.tempId, 'productCode', e.target.value)}
                              placeholder="Auto"
                              className={`w-16 px-1.5 py-0.5 rounded border text-xs font-mono focus:outline-none ${
                                isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700 text-cyan-300'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={row.name}
                              onChange={(e) => handleCellChange(row.tempId, 'name', e.target.value)}
                              placeholder="Item Name (Required)"
                              className={`w-full px-2 py-0.5 rounded border text-xs font-bold focus:outline-none ${
                                !row.name.trim()
                                  ? 'border-rose-500 bg-rose-500/10 text-rose-300 ring-1 ring-rose-500'
                                  : isLight
                                  ? 'bg-white border-slate-300 text-slate-900'
                                  : 'bg-slate-900 border-slate-700 text-white'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={row.genericName || ''}
                              onChange={(e) => handleCellChange(row.tempId, 'genericName', e.target.value)}
                              placeholder="Salt / Formula"
                              className={`w-full px-2 py-0.5 rounded border text-xs focus:outline-none ${
                                isLight ? 'bg-white border-slate-300 text-cyan-800' : 'bg-slate-900 border-slate-700 text-cyan-300'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={row.companyName || ''}
                              onChange={(e) => handleCellChange(row.tempId, 'companyName', e.target.value)}
                              placeholder="Company Name"
                              className={`w-full px-2 py-0.5 rounded border text-xs focus:outline-none ${
                                isLight ? 'bg-white border-slate-300 text-amber-900' : 'bg-slate-900 border-slate-700 text-amber-300'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={row.category || ''}
                              onChange={(e) => handleCellChange(row.tempId, 'category', e.target.value)}
                              className={`w-20 px-1.5 py-0.5 rounded border text-xs focus:outline-none ${
                                isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700 text-slate-200'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={row.unit || ''}
                              onChange={(e) => handleCellChange(row.tempId, 'unit', e.target.value)}
                              className={`w-14 px-1.5 py-0.5 rounded border text-xs focus:outline-none ${
                                isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700 text-slate-200'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={row.packSize || ''}
                              onChange={(e) => handleCellChange(row.tempId, 'packSize', e.target.value)}
                              className={`w-14 px-1.5 py-0.5 rounded border text-xs focus:outline-none ${
                                isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700 text-slate-200'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              step="0.01"
                              value={row.tradePrice}
                              onChange={(e) => handleCellChange(row.tempId, 'tradePrice', parseFloat(e.target.value) || 0)}
                              className={`w-20 px-1.5 py-0.5 rounded border text-xs text-right font-mono focus:outline-none ${
                                isLight ? 'bg-white border-slate-300 text-emerald-700 font-bold' : 'bg-slate-900 border-slate-700 text-emerald-400 font-bold'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              step="0.01"
                              value={row.retailPrice}
                              onChange={(e) => handleCellChange(row.tempId, 'retailPrice', parseFloat(e.target.value) || 0)}
                              className={`w-20 px-1.5 py-0.5 rounded border text-xs text-right font-mono focus:outline-none ${
                                isLight ? 'bg-white border-slate-300 text-cyan-700 font-bold' : 'bg-slate-900 border-slate-700 text-cyan-400 font-bold'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              value={row.stockQuantity}
                              onChange={(e) => handleCellChange(row.tempId, 'stockQuantity', parseInt(e.target.value, 10) || 0)}
                              className={`w-16 px-1.5 py-0.5 rounded border text-xs text-right font-mono focus:outline-none ${
                                isLight ? 'bg-white border-slate-300 text-amber-700 font-bold' : 'bg-slate-900 border-slate-700 text-amber-400 font-bold'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={row.barcode || ''}
                              onChange={(e) => handleCellChange(row.tempId, 'barcode', e.target.value)}
                              placeholder="Barcode"
                              className={`w-24 px-1.5 py-0.5 rounded border text-xs focus:outline-none ${
                                isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700 text-slate-300'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={row.batchNo || ''}
                              onChange={(e) => handleCellChange(row.tempId, 'batchNo', e.target.value)}
                              placeholder="Batch"
                              className={`w-16 px-1.5 py-0.5 rounded border text-xs focus:outline-none ${
                                isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700 text-slate-300'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={row.expiryDate || ''}
                              onChange={(e) => handleCellChange(row.tempId, 'expiryDate', e.target.value)}
                              placeholder="MM/YY"
                              className={`w-16 px-1.5 py-0.5 rounded border text-xs focus:outline-none ${
                                isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700 text-slate-300'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-3 text-center">
                            <button
                              onClick={() => handleRemoveRow(row.tempId)}
                              className="p-1 rounded text-rose-400 hover:text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer"
                              title="Delete Row"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Error Message */}
          {errorMsg && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/40 text-rose-400 text-xs font-mono flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          className={`px-6 py-4 border-t flex flex-wrap items-center justify-between gap-3 shrink-0 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0c1427] border-slate-800'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
            {parsedRows.length > 0 && (
              <span>
                Ready: <strong className="text-emerald-400">{validCount}</strong> of <strong>{parsedRows.length}</strong> items
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className={`px-5 py-2.5 rounded-xl border text-xs font-bold font-mono transition-colors cursor-pointer ${
                isLight ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
              }`}
            >
              Cancel
            </button>

            {parsedRows.length > 0 && (
              <button
                type="button"
                onClick={handleSaveToDatabase}
                disabled={saving || validCount === 0}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:to-teal-400 text-white font-black text-xs font-mono shadow-lg shadow-emerald-600/30 flex items-center gap-2 transition-all cursor-pointer border border-emerald-400/40 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Saving to Database...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>SAVE ALL PRODUCTS ({validCount} ITEMS)</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

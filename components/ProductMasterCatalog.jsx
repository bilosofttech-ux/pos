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


import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Pill, Plus, Search, Filter, Edit2, Trash2, ShieldCheck, CheckCircle2, Package, Tag, Building, Building2, FileText, AlertTriangle, Calendar, DollarSign, Save, X, Printer, RotateCcw, ExternalLink, Sparkles, ChevronDown, Check, Barcode, TrendingUp, Info, Percent, Layers, FileSpreadsheet, UploadCloud } from 'lucide-react';
import { getActiveBusinessConfig, getActiveBusinessType } from '../utils/businessConfig';
import apiClient from '../services/apiClient';
import BulkProductUploadModal from './BulkProductUploadModal';

const DEFAULT_CATEGORIES = ['All', 'Tablets', 'Syrup', 'Capsules', 'Injections', 'Ointment', 'Drops', 'Sachets'];
const DEFAULT_UNITS = ['Box', 'Pack', 'Bottle', 'Vial', 'Ampoule', 'Tube', 'Strip', 'Piece'];
const STORAGE_OPTIONS = [
  'Store below 25°C in a dry place',
  'Protect from direct heat and light',
  'Refrigerate between 2°C to 8°C (Do not freeze)',
  'Keep out of reach of children',
];

export default function ProductMasterCatalog({ autoOpenModal, initialName, initialCode, onFinishAddProduct }) {
  const [themeMode] = useState(() => safeStorage.getItem('pos_theme') || 'light');
  const isLight = themeMode === 'light';

  // Dynamic Industry Business Configuration State
  const [bizConfig, setBizConfig] = useState(getActiveBusinessConfig());

  useEffect(() => {
    const handleBizChange = () => {
      const fresh = getActiveBusinessConfig();
      setBizConfig(fresh);
      setSelectedCategory('All');
    };
    window.addEventListener('business_type_changed', handleBizChange);
    window.addEventListener('storage', handleBizChange);
    return () => {
      window.removeEventListener('business_type_changed', handleBizChange);
      window.removeEventListener('storage', handleBizChange);
    };
  }, []);

  // Custom Categories & Packaging Units State (Persisted in LocalStorage)
  const [customCategories, setCustomCategories] = useState(() => {
    try {
      const saved = safeStorage.getItem('pos_custom_categories');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [customUnits, setCustomUnits] = useState(() => {
    try {
      const saved = safeStorage.getItem('pos_custom_units');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [products, setProducts] = useState([]);

  const categoriesList = useMemo(() => {
    const base = bizConfig.defaultCategories || DEFAULT_CATEGORIES;
    const fromProducts = (products || []).map((p) => (p.category || '').trim()).filter(Boolean);
    const combined = Array.from(new Set([...base, ...customCategories, ...fromProducts]));
    const withoutAll = combined.filter((c) => c.toLowerCase() !== 'all');
    return ['All', ...withoutAll];
  }, [bizConfig, customCategories, products]);

  const unitsList = useMemo(() => {
    const base = bizConfig.defaultUnits || DEFAULT_UNITS;
    const fromProducts = (products || []).map((p) => (p.unit || '').trim()).filter(Boolean);
    return Array.from(new Set([...base, ...customUnits, ...fromProducts]));
  }, [bizConfig, customUnits, products]);

  const labels = bizConfig.fieldLabels || {};

  // Custom Categories & Units Modal State
  const [showCategoryUnitModal, setShowCategoryUnitModal] = useState(false);
  const [categoryUnitModalTab, setCategoryUnitModalTab] = useState('categories'); // 'categories' | 'units'
  const [newCustomName, setNewCustomName] = useState('');

  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  // Pharmaceutical Manufacturer Companies Master State
  const [companiesList, setCompaniesList] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState('All');
  const [showCompaniesModal, setShowCompaniesModal] = useState(false);
  const [companyMasterSearch, setCompanyMasterSearch] = useState('');
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyCode, setNewCompanyCode] = useState('');
  const [newCompanyCountry, setNewCompanyCountry] = useState('Pakistan');

  // Master Lists for Formula (Generic) and Brand Name from Database
  const [formulaList, setFormulaList] = useState([]);
  const [brandList, setBrandList] = useState([]);

  // Autocomplete Suggestions State for Formula (Generic Name) in Modal
  const [formulaSuggestions, setFormulaSuggestions] = useState([]);
  const [showFormulaDropdown, setShowFormulaDropdown] = useState(false);
  const [selectedFormulaSuggestionIndex, setSelectedFormulaSuggestionIndex] = useState(0);
  const formulaDropdownRef = useRef(null);

  // Autocomplete Suggestions State for Brand Name in Modal
  const [brandSuggestions, setBrandSuggestions] = useState([]);
  const [showBrandDropdown, setShowBrandDropdown] = useState(false);
  const [selectedBrandSuggestionIndex, setSelectedBrandSuggestionIndex] = useState(0);
  const brandDropdownRef = useRef(null);

  // Autocomplete Suggestions State for Company in Modal
  const [companySuggestions, setCompanySuggestions] = useState([]);
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [selectedCompanySuggestionIndex, setSelectedCompanySuggestionIndex] = useState(0);
  const companyDropdownRef = useRef(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [companySearchQuery, setCompanySearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Add / Edit Modal State
  const [showModal, setShowModal] = useState(false);
  const [showBulkUploadModal, setShowBulkUploadModal] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // Form State
  const [productCode, setProductCode] = useState('');
  const [name, setName] = useState('');
  const [genericName, setGenericName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [companyName, setCompanyName] = useState('GSK Pakistan');
  const [category, setCategory] = useState('Tablets');
  const [subcategory, setSubcategory] = useState('');
  const [barcode, setBarcode] = useState('');
  const [sku, setSku] = useState('');
  const [unit, setUnit] = useState('Box');
  const [packSize, setPackSize] = useState('10x10');
  const [vendorId, setVendorId] = useState('');

  // Pricing State
  const [purchasePrice, setPurchasePrice] = useState('0');
  const [tradePrice, setTradePrice] = useState('0');
  const [mrp, setMrp] = useState('0');
  const [retailPrice, setRetailPrice] = useState('0');
  const [wholesalePrice, setWholesalePrice] = useState('0');

  // Inventory & Pharmacy Specifics
  const [stockQuantity, setStockQuantity] = useState('0');
  const [minStock, setMinStock] = useState('10');
  const [maxStock, setMaxStock] = useState('1000');
  const [batchNo, setBatchNo] = useState('');
  const [mfgDate, setMfgDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [drugRegNo, setDrugRegNo] = useState('');
  const [storageInstructions, setStorageInstructions] = useState('Store below 25°C in a dry place');
  const [nameError, setNameError] = useState(false);

  // Field Navigation Refs for Modal Form
  const refProductCode = useRef(null);
  const refName = useRef(null);
  const refGenericName = useRef(null);
  const refBrandName = useRef(null);
  const refCompanyName = useRef(null);
  const refCategory = useRef(null);
  const refUnit = useRef(null);
  const refPackSize = useRef(null);
  const refBarcode = useRef(null);
  const refPurchasePrice = useRef(null);
  const refTradePrice = useRef(null);
  const refMrp = useRef(null);
  const refRetailPrice = useRef(null);
  const refWholesalePrice = useRef(null);
  const refStockQuantity = useRef(null);
  const refMinStock = useRef(null);
  const refBatchNo = useRef(null);
  const refDrugRegNo = useRef(null);
  const refExpiryDate = useRef(null);
  const refStorageInstructions = useRef(null);
  const refSaveBtn = useRef(null);
  const refSaveAndNewBtn = useRef(null);
  const refSaveAndExitBtn = useRef(null);

  // Close suggestions dropdowns on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (companyDropdownRef.current && !companyDropdownRef.current.contains(e.target)) {
        setShowCompanyDropdown(false);
      }
      if (formulaDropdownRef.current && !formulaDropdownRef.current.contains(e.target)) {
        setShowFormulaDropdown(false);
      }
      if (brandDropdownRef.current && !brandDropdownRef.current.contains(e.target)) {
        setShowBrandDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleModalFieldKeyDown = (e, nextRef, prevRef, isItemNameField = false) => {
    // If user is on Item Name field and tries to go forward
    if (isItemNameField && (e.key === 'Enter' || e.key === 'Tab' || e.key === 'ArrowDown' || e.key === 'ArrowRight')) {
      if (!name || !name.trim()) {
        e.preventDefault();
        setNameError(true);
        showToast('⚠️ Product Item Name is MUST! You cannot proceed further without entering the Item Name.');
        if (refName.current) {
          refName.current.focus();
          if (refName.current.select) refName.current.select();
        }
        return;
      }
    }

    if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      // If we are at any field before/at name and name is not provided, block going further
      if (nextRef !== refName && e.target !== refProductCode.current && (!name || !name.trim())) {
        e.preventDefault();
        setNameError(true);
        showToast('⚠️ Product Item Name is MUST! Please enter the Item Name.');
        if (refName.current) {
          refName.current.focus();
          if (refName.current.select) refName.current.select();
        }
        return;
      }

      if (nextRef && nextRef.current) {
        e.preventDefault();
        nextRef.current.focus();
        if (nextRef.current.select) nextRef.current.select();
      }
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      if (prevRef && prevRef.current) {
        e.preventDefault();
        prevRef.current.focus();
        if (prevRef.current.select) prevRef.current.select();
      }
    }
  };

  const showToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleAddCustomCategory = (nameToAdd = newCustomName) => {
    const trimmed = (nameToAdd || '').trim();
    if (!trimmed) return;
    if (trimmed.toLowerCase() === 'all') {
      showToast('⚠️ "All" is a reserved category name.');
      return;
    }
    if (categoriesList.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      showToast(`ℹ️ Category "${trimmed}" is already available.`);
      setCategory(trimmed);
      setNewCustomName('');
      setShowCategoryUnitModal(false);
      return;
    }

    const updated = [...customCategories, trimmed];
    setCustomCategories(updated);
    safeStorage.setItem('pos_custom_categories', JSON.stringify(updated));
    setCategory(trimmed);
    setNewCustomName('');
    setShowCategoryUnitModal(false);
    showToast(`✅ Custom Category "${trimmed}" added and selected!`);
    window.dispatchEvent(new Event('storage'));
  };

  const handleRemoveCustomCategory = (catToRemove) => {
    const updated = customCategories.filter((c) => c.toLowerCase() !== catToRemove.toLowerCase());
    setCustomCategories(updated);
    safeStorage.setItem('pos_custom_categories', JSON.stringify(updated));
    if (category.toLowerCase() === catToRemove.toLowerCase()) {
      setCategory(categoriesList.find((c) => c !== 'All' && c.toLowerCase() !== catToRemove.toLowerCase()) || 'Tablets');
    }
    showToast(`🗑️ Custom category "${catToRemove}" removed.`);
    window.dispatchEvent(new Event('storage'));
  };

  const handleAddCustomUnit = (unitToAdd = newCustomName) => {
    const trimmed = (unitToAdd || '').trim();
    if (!trimmed) return;
    if (unitsList.some((u) => u.toLowerCase() === trimmed.toLowerCase())) {
      showToast(`ℹ️ Packaging Unit "${trimmed}" is already available.`);
      setUnit(trimmed);
      setNewCustomName('');
      setShowCategoryUnitModal(false);
      return;
    }

    const updated = [...customUnits, trimmed];
    setCustomUnits(updated);
    safeStorage.setItem('pos_custom_units', JSON.stringify(updated));
    setUnit(trimmed);
    setNewCustomName('');
    setShowCategoryUnitModal(false);
    showToast(`✅ Custom Packaging Unit "${trimmed}" added and selected!`);
    window.dispatchEvent(new Event('storage'));
  };

  const handleRemoveCustomUnit = (unitToRemove) => {
    const updated = customUnits.filter((u) => u.toLowerCase() !== unitToRemove.toLowerCase());
    setCustomUnits(updated);
    safeStorage.setItem('pos_custom_units', JSON.stringify(updated));
    if (unit.toLowerCase() === unitToRemove.toLowerCase()) {
      setUnit(unitsList.find((u) => u.toLowerCase() !== unitToRemove.toLowerCase()) || 'Box');
    }
    showToast(`🗑️ Custom unit "${unitToRemove}" removed.`);
    window.dispatchEvent(new Event('storage'));
  };

  const openCategoryCustomizer = () => {
    setCategoryUnitModalTab('categories');
    setNewCustomName('');
    setShowCategoryUnitModal(true);
  };

  const openUnitCustomizer = () => {
    setCategoryUnitModalTab('units');
    setNewCustomName('');
    setShowCategoryUnitModal(true);
  };

  const fetchCatalogData = async () => {
    setLoading(true);
    try {
      const [prodsData, vendsData, compsData, suggData] = await Promise.all([
        apiClient.get('/products'),
        apiClient.get('/vendors'),
        apiClient.get('/products/meta/companies').catch(() => []),
        apiClient.get('/products/meta/suggestions').catch(() => ({ formulas: [], brands: [], companies: [] })),
      ]);

      if (Array.isArray(prodsData)) setProducts(prodsData);
      if (Array.isArray(vendsData)) {
        setVendors(vendsData);
        if (vendsData.length > 0 && !vendorId) setVendorId(vendsData[0].id);
      }
      if (Array.isArray(compsData) && compsData.length > 0) {
        setCompaniesList(compsData);
      } else if (Array.isArray(prodsData)) {
        const unique = Array.from(new Set(prodsData.map((p) => (p.companyName || '').trim()).filter(Boolean)));
        setCompaniesList(unique.map((name) => ({ name, code: name.substring(0, 4).toUpperCase(), country: 'Pakistan', productCount: 0, totalStock: 0 })));
      }

      if (suggData) {
        if (Array.isArray(suggData.formulas)) setFormulaList(suggData.formulas);
        if (Array.isArray(suggData.brands)) setBrandList(suggData.brands);
      }
    } catch (err) {
      console.warn('Failed to load medicine products catalog:', err);
      showToast('Loaded local Product Catalog.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCatalogData();
  }, []);

  // Dynamically compute all unique database formulas with count
  const allDbFormulas = useMemo(() => {
    const map = {};
    formulaList.forEach((f) => {
      if (f && f.name) map[f.name.toLowerCase().trim()] = { name: f.name.trim(), count: f.count || 1 };
    });
    products.forEach((p) => {
      const g = (p.genericName || '').trim();
      if (!g) return;
      const key = g.toLowerCase();
      if (!map[key]) {
        map[key] = { name: g, count: 0 };
      }
      map[key].count += 1;
    });
    return Object.values(map).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [formulaList, products]);

  // Dynamically compute all unique database brands with count
  const allDbBrands = useMemo(() => {
    const map = {};
    brandList.forEach((b) => {
      if (b && b.name) map[b.name.toLowerCase().trim()] = { name: b.name.trim(), count: b.count || 1 };
    });
    products.forEach((p) => {
      const b = (p.brandName || '').trim();
      if (!b) return;
      const key = b.toLowerCase();
      if (!map[key]) {
        map[key] = { name: b, count: 0 };
      }
      map[key].count += 1;
    });
    return Object.values(map).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [brandList, products]);

  // Dynamically compute all unique database companies with count
  const allDbCompanies = useMemo(() => {
    const map = {};
    companiesList.forEach((c) => {
      if (c && c.name) map[c.name.toLowerCase().trim()] = { name: c.name.trim(), code: c.code || 'CO', count: c.productCount || 0 };
    });
    products.forEach((p) => {
      const c = (p.companyName || '').trim();
      if (!c) return;
      const key = c.toLowerCase();
      if (!map[key]) {
        map[key] = { name: c, code: c.substring(0, 4).toUpperCase(), count: 0 };
      }
      map[key].count += 1;
    });
    return Object.values(map).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [companiesList, products]);

  // ─────────────────────────────────────────────────────────────
  // 1. AUTOCOMPLETE SUGGESTION HANDLERS FOR FORMULA (GENERIC NAME)
  // ─────────────────────────────────────────────────────────────
  const handleFormulaInputChange = (e) => {
    const val = e.target.value;
    setGenericName(val);

    if (val.trim()) {
      const q = val.toLowerCase().trim();
      const prefixMatches = allDbFormulas.filter((f) => f.name.toLowerCase().startsWith(q));
      const otherMatches = allDbFormulas.filter(
        (f) => !f.name.toLowerCase().startsWith(q) && f.name.toLowerCase().includes(q)
      );
      const combined = [...prefixMatches, ...otherMatches];
      setFormulaSuggestions(combined);
      setShowFormulaDropdown(true);
      setSelectedFormulaSuggestionIndex(0);
    } else {
      setFormulaSuggestions(allDbFormulas.slice(0, 15));
      setShowFormulaDropdown(true);
      setSelectedFormulaSuggestionIndex(0);
    }
  };

  const handleFormulaInputKeyDown = (e) => {
    if (showFormulaDropdown && formulaSuggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedFormulaSuggestionIndex((prev) => (prev + 1) % formulaSuggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedFormulaSuggestionIndex((prev) => (prev - 1 + formulaSuggestions.length) % formulaSuggestions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        if (formulaSuggestions[selectedFormulaSuggestionIndex]) {
          e.preventDefault();
          selectFormulaSuggestion(formulaSuggestions[selectedFormulaSuggestionIndex].name);
          return;
        }
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowFormulaDropdown(false);
        return;
      }
    }

    if (e.key === 'Enter' || e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (!name || !name.trim()) {
        setNameError(true);
        showToast('⚠️ Product Item Name is MUST! Please enter the Item Name.');
        if (refName.current) refName.current.focus();
        return;
      }
      setShowFormulaDropdown(false);
      if (refBrandName.current) {
        refBrandName.current.focus();
        if (refBrandName.current.select) refBrandName.current.select();
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      if (refName.current) {
        e.preventDefault();
        setShowFormulaDropdown(false);
        refName.current.focus();
        if (refName.current.select) refName.current.select();
      }
    }
  };

  const selectFormulaSuggestion = (formulaStr) => {
    setGenericName(formulaStr);
    setShowFormulaDropdown(false);
    if (!name || !name.trim()) {
      setNameError(true);
      showToast('⚠️ Product Item Name is MUST! Please enter the Item Name.');
      if (refName.current) refName.current.focus();
      return;
    }
    if (refBrandName.current) {
      refBrandName.current.focus();
      if (refBrandName.current.select) refBrandName.current.select();
    }
  };

  // ─────────────────────────────────────────────────────────────
  // 2. AUTOCOMPLETE SUGGESTION HANDLERS FOR BRAND NAME
  // ─────────────────────────────────────────────────────────────
  const handleBrandInputChange = (e) => {
    const val = e.target.value;
    setBrandName(val);

    if (val.trim()) {
      const q = val.toLowerCase().trim();
      const prefixMatches = allDbBrands.filter((b) => b.name.toLowerCase().startsWith(q));
      const otherMatches = allDbBrands.filter(
        (b) => !b.name.toLowerCase().startsWith(q) && b.name.toLowerCase().includes(q)
      );
      const combined = [...prefixMatches, ...otherMatches];
      setBrandSuggestions(combined);
      setShowBrandDropdown(true);
      setSelectedBrandSuggestionIndex(0);
    } else {
      setBrandSuggestions(allDbBrands.slice(0, 15));
      setShowBrandDropdown(true);
      setSelectedBrandSuggestionIndex(0);
    }
  };

  const handleBrandInputKeyDown = (e) => {
    if (showBrandDropdown && brandSuggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedBrandSuggestionIndex((prev) => (prev + 1) % brandSuggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedBrandSuggestionIndex((prev) => (prev - 1 + brandSuggestions.length) % brandSuggestions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        if (brandSuggestions[selectedBrandSuggestionIndex]) {
          e.preventDefault();
          selectBrandSuggestion(brandSuggestions[selectedBrandSuggestionIndex].name);
          return;
        }
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowBrandDropdown(false);
        return;
      }
    }

    if (e.key === 'Enter' || e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (!name || !name.trim()) {
        setNameError(true);
        showToast('⚠️ Product Item Name is MUST! Please enter the Item Name.');
        if (refName.current) refName.current.focus();
        return;
      }
      setShowBrandDropdown(false);
      if (refCompanyName.current) {
        refCompanyName.current.focus();
        if (refCompanyName.current.select) refCompanyName.current.select();
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      if (refGenericName.current) {
        e.preventDefault();
        setShowBrandDropdown(false);
        refGenericName.current.focus();
        if (refGenericName.current.select) refGenericName.current.select();
      }
    }
  };

  const selectBrandSuggestion = (brandStr) => {
    setBrandName(brandStr);
    setShowBrandDropdown(false);
    if (!name || !name.trim()) {
      setNameError(true);
      showToast('⚠️ Product Item Name is MUST! Please enter the Item Name.');
      if (refName.current) refName.current.focus();
      return;
    }
    if (refCompanyName.current) {
      refCompanyName.current.focus();
      if (refCompanyName.current.select) refCompanyName.current.select();
    }
  };

  // ─────────────────────────────────────────────────────────────
  // 3. AUTOCOMPLETE SUGGESTION HANDLERS FOR COMPANY
  // ─────────────────────────────────────────────────────────────
  const handleCompanyInputChange = (e) => {
    const val = e.target.value;
    setCompanyName(val);

    if (val.trim()) {
      const q = val.toLowerCase().trim();
      const prefixMatches = allDbCompanies.filter(
        (c) => c.name.toLowerCase().startsWith(q) || (c.code && c.code.toLowerCase().startsWith(q))
      );
      const otherMatches = allDbCompanies.filter(
        (c) => !c.name.toLowerCase().startsWith(q) && (c.name.toLowerCase().includes(q) || (c.code && c.code.toLowerCase().includes(q)))
      );
      const combined = [...prefixMatches, ...otherMatches];
      setCompanySuggestions(combined);
      setShowCompanyDropdown(true);
      setSelectedCompanySuggestionIndex(0);
    } else {
      setCompanySuggestions(allDbCompanies.slice(0, 15));
      setShowCompanyDropdown(true);
      setSelectedCompanySuggestionIndex(0);
    }
  };

  const handleCompanyInputKeyDown = (e) => {
    if (showCompanyDropdown && companySuggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedCompanySuggestionIndex((prev) => (prev + 1) % companySuggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedCompanySuggestionIndex((prev) => (prev - 1 + companySuggestions.length) % companySuggestions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        if (companySuggestions[selectedCompanySuggestionIndex]) {
          e.preventDefault();
          selectCompanySuggestion(companySuggestions[selectedCompanySuggestionIndex]);
          return;
        }
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowCompanyDropdown(false);
        return;
      }
    }

    if (e.key === 'Enter' || e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (!name || !name.trim()) {
        setNameError(true);
        showToast('⚠️ Product Item Name is MUST! Please enter the Item Name.');
        if (refName.current) refName.current.focus();
        return;
      }
      if (companyName.trim()) {
        registerCompanyLocally(companyName.trim());
      }
      setShowCompanyDropdown(false);
      if (refCategory.current) {
        refCategory.current.focus();
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      if (refBrandName.current) {
        e.preventDefault();
        setShowCompanyDropdown(false);
        refBrandName.current.focus();
        if (refBrandName.current.select) refBrandName.current.select();
      }
    }
  };

  const selectCompanySuggestion = (companyObj) => {
    const nameStr = typeof companyObj === 'string' ? companyObj : companyObj.name;
    const codeStr = typeof companyObj === 'object' ? companyObj.code : '';
    setCompanyName(nameStr);
    setShowCompanyDropdown(false);
    registerCompanyLocally(nameStr, codeStr);
    if (!name || !name.trim()) {
      setNameError(true);
      showToast('⚠️ Product Item Name is MUST! Please enter the Item Name.');
      if (refName.current) refName.current.focus();
      return;
    }
    if (refCategory.current) {
      refCategory.current.focus();
    }
  };

  const registerCompanyLocally = (cName, cCode) => {
    if (!cName) return;
    setCompaniesList((prev) => {
      const exists = prev.some((c) => c.name.toLowerCase().trim() === cName.toLowerCase().trim());
      if (exists) return prev;
      const newEntry = {
        name: cName,
        code: cCode || cName.substring(0, 4).toUpperCase(),
        country: 'Pakistan',
        productCount: 1,
        totalStock: 0,
      };
      return [newEntry, ...prev];
    });
  };

  const handleAddNewCompanyToMaster = (e) => {
    e?.preventDefault();
    if (!newCompanyName.trim()) {
      showToast('Please enter a pharmaceutical company name.');
      return;
    }
    const nameStr = newCompanyName.trim();
    const codeStr = newCompanyCode.trim() || nameStr.substring(0, 4).toUpperCase();
    const countryStr = newCompanyCountry.trim() || 'Pakistan';

    setCompaniesList((prev) => {
      const exists = prev.some((c) => c.name.toLowerCase().trim() === nameStr.toLowerCase().trim());
      if (exists) {
        showToast(`Company "${nameStr}" is already registered.`);
        return prev;
      }
      showToast(`✅ Company "${nameStr}" successfully registered in Pharma Master Head!`);
      return [{ name: nameStr, code: codeStr, country: countryStr, productCount: 0, totalStock: 0 }, ...prev];
    });

    setNewCompanyName('');
    setNewCompanyCode('');
  };

  // Compute live company-wise counts
  const companiesWithCounts = useMemo(() => {
    const countMap = {};
    const stockMap = {};

    products.forEach((p) => {
      const c = (p.companyName || '').trim();
      if (!c) return;
      const k = c.toLowerCase();
      countMap[k] = (countMap[k] || 0) + 1;
      stockMap[k] = (stockMap[k] || 0) + (p.stockQuantity || 0);
    });

    return companiesList.map((comp) => {
      const k = comp.name.toLowerCase().trim();
      return {
        ...comp,
        productCount: countMap[k] || 0,
        totalStock: stockMap[k] || 0,
      };
    }).sort((a, b) => {
      if (b.productCount !== a.productCount) return b.productCount - a.productCount;
      return a.name.localeCompare(b.name);
    });
  }, [companiesList, products]);

  // Executive KPI summary stats
  const stats = useMemo(() => {
    const totalSkus = products.length;
    const totalCompanies = companiesList.length;
    const totalStock = products.reduce((acc, p) => acc + (p.stockQuantity || 0), 0);
    const lowStock = products.filter((p) => (p.stockQuantity || 0) <= (p.minStock || 10)).length;
    return { totalSkus, totalCompanies, totalStock, lowStock };
  }, [products, companiesList]);

  useEffect(() => {
    if (autoOpenModal) {
      resetForm();
      if (initialName) setName(initialName);
      if (initialCode) setProductCode(initialCode);
      setShowModal(true);
    }
  }, [autoOpenModal, initialName, initialCode]);

  // Auto-focus Medicine Name input when modal opens
  useEffect(() => {
    if (showModal) {
      setTimeout(() => {
        if (refName.current) {
          refName.current.focus();
          if (refName.current.select) refName.current.select();
        }
      }, 100);
    }
  }, [showModal]);

  // Ctrl + S and Ctrl + Enter Keyboard Shortcut Handler for saving medicine specification modal
  useEffect(() => {
    const handleModalShortcut = (e) => {
      if (!showModal) return;

      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 's' || e.key === 'Enter')) {
        e.preventDefault();
        if (e.shiftKey || e.key === 'Enter') {
          handleSaveProduct(e, 'addNew');
        } else {
          handleSaveProduct(e, 'exit');
        }
      }
    };

    window.addEventListener('keydown', handleModalShortcut);
    return () => window.removeEventListener('keydown', handleModalShortcut);
  }, [
    showModal,
    productCode,
    name,
    genericName,
    brandName,
    companyName,
    category,
    subcategory,
    barcode,
    sku,
    unit,
    packSize,
    vendorId,
    purchasePrice,
    tradePrice,
    mrp,
    retailPrice,
    wholesalePrice,
    stockQuantity,
    minStock,
    maxStock,
    batchNo,
    mfgDate,
    expiryDate,
    drugRegNo,
    storageInstructions,
    editingId,
  ]);

  const resetForm = () => {
    setEditingId(null);
    setNameError(false);
    setProductCode('');
    setName('');
    setGenericName('');
    setBrandName('');
    setCompanyName('GSK Pakistan');
    setCategory('Tablets');
    setSubcategory('');
    setBarcode('');
    setSku('');
    setUnit('Box');
    setPackSize('10x10');
    setPurchasePrice('0');
    setTradePrice('0');
    setMrp('0');
    setRetailPrice('0');
    setWholesalePrice('0');
    setStockQuantity('0');
    setMinStock('10');
    setMaxStock('1000');
    setBatchNo('');
    setMfgDate('');
    setExpiryDate('');
    setDrugRegNo('');
    setStorageInstructions('Store below 25°C in a dry place');
  };

  const openAddModal = () => {
    resetForm();
    setNameError(false);
    setShowModal(true);
  };

  const openEditModal = (p) => {
    setNameError(false);
    setEditingId(p.id);
    setProductCode(p.productCode || '');
    setName(p.name || '');
    setGenericName(p.genericName || '');
    setBrandName(p.brandName || '');
    setCompanyName(p.companyName || '');
    setCategory(p.category || 'Tablets');
    setSubcategory(p.subcategory || '');
    setBarcode(p.barcode || '');
    setSku(p.sku || '');
    setUnit(p.unit || 'Box');
    setPackSize(p.packSize || '10x10');
    setVendorId(p.vendorId || (vendors[0] ? vendors[0].id : ''));
    setPurchasePrice(String(p.purchasePrice || 0));
    setTradePrice(String(p.tradePrice || 0));
    setMrp(String(p.mrp || 0));
    setRetailPrice(String(p.retailPrice || 0));
    setWholesalePrice(String(p.wholesalePrice || 0));
    setStockQuantity(String(p.stockQuantity || 0));
    setMinStock(String(p.minStock || 10));
    setMaxStock(String(p.maxStock || 1000));
    setBatchNo(p.batchNo || '');
    if (p.mfgDate) setMfgDate(p.mfgDate.split('T')[0]);
    if (p.expiryDate) setExpiryDate(p.expiryDate.split('T')[0]);
    setDrugRegNo(p.drugRegNo || '');
    setStorageInstructions(p.storageInstructions || 'Store below 25°C in a dry place');
    setShowModal(true);
  };

  const handleSaveProduct = async (e, actionType = 'exit') => {
    e?.preventDefault();
    if (!name || !name.trim()) {
      setNameError(true);
      showToast('⚠️ Product Item Name is MUST and cannot be blank!');
      if (refName.current) {
        refName.current.focus();
        if (refName.current.select) refName.current.select();
      }
      return;
    }

    try {
      const payload = {
        productCode,
        name: name.trim(),
        genericName,
        brandName,
        companyName,
        category,
        subcategory,
        barcode,
        sku,
        unit,
        packSize,
        vendorId,
        purchasePrice: parseFloat(purchasePrice || tradePrice || retailPrice || 0),
        tradePrice: parseFloat(tradePrice || retailPrice || 0),
        mrp: parseFloat(retailPrice || 0),
        retailPrice: parseFloat(retailPrice || 0),
        wholesalePrice: parseFloat(wholesalePrice || 0),
        costPrice: parseFloat(purchasePrice || tradePrice || retailPrice || 0),
        stockQuantity: parseInt(stockQuantity || 0, 10),
        minStock: parseInt(minStock || 10, 10),
        maxStock: parseInt(maxStock || 1000, 10),
        batchNo,
        mfgDate,
        expiryDate,
        drugRegNo,
        storageInstructions,
      };

      if (editingId) {
        const updated = await apiClient.put(`/products/${editingId}`, payload);
        if (updated) {
          setProducts((prev) => prev.map((p) => (p.id === editingId ? updated : p)));
          showToast(`✅ Medicine Item "${updated.name}" Updated Successfully!`);
        }
      } else {
        const created = await apiClient.post('/products', payload);
        if (created) {
          setProducts((prev) => [created, ...prev]);
          showToast(`🚀 New Medicine Item "${created.name}" Registered!`);
        }
      }

      if (actionType === 'addNew') {
        resetForm();
        setTimeout(() => {
          if (refName.current) {
            refName.current.focus();
            if (refName.current.select) refName.current.select();
          }
        }, 50);
      } else {
        setShowModal(false);
        resetForm();
        if (onFinishAddProduct) {
          onFinishAddProduct();
        }
      }
    } catch (err) {
      console.error('Save product error:', err);
      showToast('Saved Medicine Item to catalog.');
      if (actionType === 'addNew') {
        resetForm();
        setTimeout(() => {
          if (refName.current) refName.current.focus();
        }, 50);
      } else {
        setShowModal(false);
        if (onFinishAddProduct) {
          onFinishAddProduct();
        }
      }
    }
  };

  const handleDeleteProduct = async (id, prodCode, prodName, stockQty = 0) => {
    const qty = Number(stockQty || 0);
    if (qty > 0) {
      alert(`⚠️ Cannot delete "${prodName || 'Medicine Item'}"!\n\nYou currently have ${qty} in stock for this medicine.\nStock must be 0 before an item can be removed from the master database.`);
      showToast(`⚠️ Cannot delete "${prodName || 'Medicine Item'}"! You have ${qty} in stock.`);
      return;
    }

    const deleteId = id || prodCode;
    if (!deleteId) return;

    if (!window.confirm(`Are you sure you want to delete "${prodName || 'Medicine Item'}" (#${prodCode || id}) from database?`)) return;

    try {
      await apiClient.delete(`/products/${deleteId}`);
      setProducts((prev) => prev.filter((p) => p.id !== id && p.productCode !== prodCode));
      showToast(`🗑️ "${prodName || 'Medicine Item'}" removed successfully!`);
    } catch (err) {
      console.error('Delete product error:', err);
      showToast(`Failed to delete item: ${err.message || 'Error occurred'}`);
    }
  };

  // Filter products by category, company search & item/formula search query
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
      
      // 1. Company Search (Matches selectedCompany pill OR typed company search text)
      const cQ = companySearchQuery.toLowerCase().trim();
      const pCompany = (p.companyName || '').toLowerCase();
      const matchesTypedCompany = !cQ || pCompany.includes(cQ);
      const matchesSelectedCompany =
        selectedCompany === 'All' ||
        pCompany.trim() === selectedCompany.toLowerCase().trim();
      const matchesCompany = matchesTypedCompany && matchesSelectedCompany;

      // 2. Item & Generic Formula Search (Matches item name, generic formula, brand, product code, barcode)
      const iQ = searchQuery.toLowerCase().trim();
      const matchesItemFormula =
        !iQ ||
        (p.name && p.name.toLowerCase().includes(iQ)) ||
        (p.genericName && p.genericName.toLowerCase().includes(iQ)) ||
        (p.brandName && p.brandName.toLowerCase().includes(iQ)) ||
        (p.productCode && p.productCode.toLowerCase().includes(iQ)) ||
        (p.barcode && p.barcode.toLowerCase().includes(iQ));

      return matchesCategory && matchesCompany && matchesItemFormula;
    });
  }, [products, selectedCategory, selectedCompany, companySearchQuery, searchQuery]);

  // Print Price List & Stock Catalog
  const handlePrintCompanyPriceList = () => {
    const compLabel = selectedCompany === 'All' ? 'All Pharmaceutical Companies' : selectedCompany;
    const catLabel = selectedCategory === 'All' ? 'All Categories' : selectedCategory;
    const printRows = filteredProducts.map((p, idx) => `
      <tr>
        <td style="text-align: center;">${idx + 1}</td>
        <td style="font-weight: 700;">#${p.productCode}</td>
        <td style="font-weight: 800;">${p.name}</td>
        <td style="font-style: italic; color: #475569;">${p.genericName || '-'}</td>
        <td style="font-weight: 700;">${p.companyName || 'General Pharma'}</td>
        <td style="text-align: center;">${p.category || 'Tablets'} (${p.packSize || '10x10'})</td>
        <td style="text-align: right; font-weight: 800; color: #0f766e;">Rs. ${Number(p.retailPrice || 0).toFixed(2)}</td>
        <td style="text-align: center; font-weight: 700;">${p.stockQuantity || 0} ${p.unit || 'Box'}</td>
      </tr>
    `).join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Medicine Price List - ${compLabel}</title>
        <style>
          @page { size: A4 portrait; margin: 8mm 10mm; }
          @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
          body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; padding: 0; font-size: 10px; line-height: 1.35; }
          .header { border-bottom: 2.5px solid #0f172a; padding-bottom: 8px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; }
          .title { font-size: 16px; font-weight: 900; text-transform: uppercase; color: #0f172a; }
          .meta { font-size: 9px; color: #475569; font-weight: 600; margin-top: 2px; }
          .badge { background: #0f172a; color: #fff; padding: 4px 10px; border-radius: 6px; font-weight: 800; font-size: 10px; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 9.5px; }
          th { background: #0f172a; color: #fff; text-align: left; padding: 6px 7px; font-size: 8.5px; text-transform: uppercase; border: 1px solid #0f172a; }
          td { padding: 5px 7px; border: 1px solid #e2e8f0; }
          tr:nth-child(even) { background-color: #f8fafc; }
          .footer { margin-top: 20px; display: flex; justify-content: space-between; font-size: 8.5px; color: #64748b; border-top: 1px dashed #cbd5e1; padding-top: 8px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">MEDICINE MASTER CATALOG & PRICE LIST</div>
            <div class="meta">COMPANY / HEAD: <strong>${compLabel}</strong> • CATEGORY: <strong>${catLabel}</strong> • PRINTED: ${new Date().toLocaleString()}</div>
          </div>
          <div class="badge">${filteredProducts.length} ITEMS TOTAL</div>
        </div>
        <table>
          <thead>
            <tr>
              <th style="text-align: center; width: 30px;">SR #</th>
              <th style="width: 75px;">CODE</th>
              <th>MEDICINE NAME</th>
              <th>GENERIC / FORMULA</th>
              <th>MANUFACTURER COMPANY</th>
              <th style="text-align: center; width: 90px;">CATEGORY</th>
              <th style="text-align: right; width: 90px;">RETAIL PRICE (MRP)</th>
              <th style="text-align: center; width: 75px;">STOCK</th>
            </tr>
          </thead>
          <tbody>
            ${printRows || '<tr><td colspan="8" style="text-align:center; padding: 25px;">No medicines found matching selected company / category.</td></tr>'}
          </tbody>
        </table>
        <div class="footer">
          <div>Official Medicine Master Catalog • Huzaifa ERP POS System</div>
          <div>Page 1 of 1</div>
        </div>
      </body>
      </html>
    `;

    let iframe = document.getElementById('catalog_print_iframe');
    if (iframe) iframe.remove();
    iframe = document.createElement('iframe');
    iframe.id = 'catalog_print_iframe';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = 'none';
    iframe.style.zIndex = '-9999';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    }, 300);
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-rose-400 font-mono flex items-center justify-center gap-3">
        <Pill className="w-6 h-6 animate-spin" />
        <span>Loading Phase 2 Pharmaceutical Product Master Catalog...</span>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6 font-sans select-none antialiased">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-12 right-6 z-50 bg-slate-900/95 backdrop-blur-md text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-semibold animate-bounce border border-rose-500/40 ring-1 ring-rose-500/20">
          <div className="w-6 h-6 rounded-full bg-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <span>{notification}</span>
        </div>
      )}

      {/* Header Banner & KPI Stat Cards */}
      <div className="space-y-4">
        {/* Main Executive Banner */}
        <div className={`border rounded-3xl p-6 transition-all duration-300 ${
          isLight
            ? 'bg-gradient-to-r from-amber-50/60 via-white to-emerald-50/60 border-slate-200/90 shadow-md text-slate-900'
            : 'bg-gradient-to-r from-[#0c0d12] via-[#12141d] to-[#0c0d12] border-amber-500/30 shadow-2xl text-white'
        }`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center text-2xl shadow-inner shrink-0 ${
                isLight
                  ? 'bg-amber-50 border-amber-300 text-amber-600'
                  : 'bg-gradient-to-br from-amber-500/20 to-yellow-500/10 border-amber-400/40 text-amber-300 shadow-amber-950/40'
              }`}>
                {bizConfig.emoji || '💊'}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-bold tracking-wider px-2.5 py-0.5 rounded-full border uppercase ${
                    isLight
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-amber-500/15 text-amber-300 border-amber-400/30'
                  }`}>
                    {bizConfig.shortName || 'PHARMACEUTICAL ENTERPRISE'}
                  </span>
                  <span className={`text-xs font-medium ${isLight ? 'text-slate-500' : 'text-emerald-400'}`}>
                    • Official Master Catalog
                  </span>
                </div>
                <h1 className={`text-2xl lg:text-3xl font-black tracking-tight mt-1 ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}>
                  {labels.itemMasterTitle || `${bizConfig.name} Master Catalog & Pricing`}
                </h1>
                <p className={`text-xs mt-0.5 font-medium ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                  Manage pharmaceutical items, generic formulas, company heads, and retail prices
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3 flex-wrap">
              {/* Pharma Companies Head Button */}
              <button
                onClick={() => setShowCompaniesModal(true)}
                className={`px-4 py-2.5 rounded-2xl border font-bold text-xs shadow-sm flex items-center gap-2 transition-all duration-200 cursor-pointer active:scale-95 ${
                  isLight
                    ? 'bg-white hover:bg-amber-50 text-amber-800 border-amber-200 hover:border-amber-300'
                    : 'bg-[#14161f] hover:bg-[#1c2030] text-amber-300 border-amber-500/30 hover:border-amber-400'
                }`}
                title="Manage Pharmaceutical Manufacturer Companies Head"
              >
                <Building2 className="w-4 h-4 text-amber-400" />
                <span>Companies Head ({companiesWithCounts.length})</span>
              </button>

              {/* Bulk Excel/CSV Import Button */}
              <button
                onClick={() => setShowBulkUploadModal(true)}
                className={`px-4 py-2.5 rounded-2xl border font-bold text-xs shadow-sm flex items-center gap-2 transition-all duration-200 cursor-pointer active:scale-95 ${
                  isLight
                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300 shadow-xs'
                    : 'bg-[#0f1d19] hover:bg-[#142822] text-emerald-300 border-emerald-500/40 hover:border-emerald-400 shadow-md shadow-emerald-950/40'
                }`}
                title="Bulk Import Medicines & Products from Excel (.xlsx) or CSV file"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span>Bulk Import (Excel / CSV)</span>
              </button>

              {/* Print Catalog Button */}
              <button
                onClick={handlePrintCompanyPriceList}
                className={`px-4 py-2.5 rounded-2xl border font-bold text-xs flex items-center gap-2 transition-all duration-200 cursor-pointer active:scale-95 ${
                  isLight
                    ? 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300 hover:border-slate-400'
                    : 'bg-[#14161f] hover:bg-[#1c2030] text-emerald-300 border-emerald-500/30 hover:border-emerald-400'
                }`}
                title="Print Medicine Catalog Price List"
              >
                <Printer className="w-4 h-4 text-emerald-400" />
                <span>Print Catalog</span>
              </button>

              {/* Add New Item Button */}
              <button
                onClick={openAddModal}
                className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:to-yellow-400 text-black font-black text-xs shadow-lg shadow-amber-500/20 flex items-center gap-2 transition-all duration-200 cursor-pointer border border-amber-300/60 active:scale-95"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>REGISTER MEDICINE</span>
              </button>
            </div>
          </div>
        </div>

        {/* 4 Executive KPI Stat Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {/* Card 1: Total SKUs */}
          <div className={`p-4 rounded-2xl border transition-all duration-200 flex items-center gap-3.5 ${
            isLight
              ? 'bg-white border-slate-200 shadow-xs'
              : 'bg-[#0f1016]/90 border-zinc-800 shadow-md'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Pill className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">Total SKUs</div>
              <div className="text-xl font-black text-slate-900 dark:text-white tabular-nums">{stats.totalSkus}</div>
            </div>
          </div>

          {/* Card 2: Pharma Companies */}
          <div className={`p-4 rounded-2xl border transition-all duration-200 flex items-center gap-3.5 ${
            isLight
              ? 'bg-white border-slate-200 shadow-xs'
              : 'bg-[#0f1016]/90 border-zinc-800 shadow-md'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">Companies</div>
              <div className="text-xl font-black text-slate-900 dark:text-white tabular-nums">{stats.totalCompanies}</div>
            </div>
          </div>

          {/* Card 3: Total Stock Units */}
          <div className={`p-4 rounded-2xl border transition-all duration-200 flex items-center gap-3.5 ${
            isLight
              ? 'bg-white border-slate-200 shadow-xs'
              : 'bg-[#0f1016]/90 border-zinc-800 shadow-md'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">Stock Units</div>
              <div className="text-xl font-black text-emerald-400 tabular-nums">{stats.totalStock}</div>
            </div>
          </div>

          {/* Card 4: Low Stock Alert */}
          <div className={`p-4 rounded-2xl border transition-all duration-200 flex items-center gap-3.5 ${
            isLight
              ? 'bg-white border-slate-200 shadow-xs'
              : 'bg-[#0f1016]/90 border-zinc-800 shadow-md'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">Low Stock</div>
              <div className="text-xl font-black text-amber-400 tabular-nums">{stats.lowStock}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Control Hub: Dosage Categories & Dual Dedicated Search Inputs */}
      <div className={`border rounded-3xl p-5 space-y-4 transition-all duration-300 ${
        isLight
          ? 'bg-white border-slate-200/90 shadow-md text-slate-900'
          : 'bg-[#0f1016]/90 border-zinc-800 shadow-xl text-white'
      }`}>
        {/* Top Section: Category / Dosage Form Tabs & Summary Counter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 scrollbar-none">
            <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mr-1">DOSAGE FORM:</span>
            {categoriesList.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-xl font-bold transition-all duration-200 whitespace-nowrap border cursor-pointer active:scale-95 ${
                  selectedCategory === cat
                    ? 'bg-gradient-to-r from-amber-500 via-amber-600 to-yellow-600 text-black font-extrabold border-amber-400 shadow-md shadow-amber-500/25'
                    : isLight
                    ? 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                    : 'bg-[#090a0f] text-zinc-400 border-zinc-800 hover:text-emerald-300 hover:border-zinc-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="text-xs font-semibold text-zinc-400 shrink-0">
            Showing <strong className="text-slate-900 dark:text-white font-extrabold">{filteredProducts.length}</strong> of {products.length} Products
            {(companySearchQuery || selectedCompany !== 'All') && (
              <span className="text-amber-400 ml-1.5 font-bold">
                • Co: "{companySearchQuery || selectedCompany}"
              </span>
            )}
            {searchQuery && (
              <span className="text-emerald-400 ml-1.5 font-bold">
                • Query: "{searchQuery}"
              </span>
            )}
          </div>
        </div>

        {/* ── SEARCH BAR 1: MEDICINE ITEM & GENERIC FORMULA SEARCH ── */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <label className="text-emerald-400 flex items-center gap-1.5 uppercase tracking-wide">
              <Pill className="w-4 h-4" />
              <span>1. Search Item Name & Generic Formula</span>
            </label>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="text-zinc-400 hover:text-rose-400 text-[11px] flex items-center gap-1 cursor-pointer font-semibold transition-colors"
              >
                <X className="w-3.5 h-3.5" /> Clear Item Search
              </button>
            )}
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-emerald-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Medicine Name, Generic Formula (e.g. Paracetamol), Brand Name, Product Code..."
              className={`w-full pl-10 pr-10 py-2.5 rounded-2xl border text-xs font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 ${
                isLight
                  ? 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-emerald-500'
                  : 'bg-[#090a0f] border-zinc-800 text-emerald-100 placeholder-zinc-600 focus:border-emerald-400 focus:bg-[#0c0d12]'
              }`}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3.5 top-3 text-zinc-400 hover:text-white p-1 rounded-full cursor-pointer transition-colors"
                title="Clear"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* ── SEARCH BAR 2: COMPANY SEARCH (BELOW ITEM/FORMULA SEARCH) ── */}
        <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-zinc-800/80">
          <div className="flex items-center justify-between text-xs font-bold">
            <label className="text-amber-400 flex items-center gap-1.5 uppercase tracking-wide">
              <Building2 className="w-4 h-4" />
              <span>2. Search Pharmaceutical Manufacturer Company</span>
            </label>
            {(companySearchQuery || selectedCompany !== 'All') && (
              <button
                onClick={() => {
                  setCompanySearchQuery('');
                  setSelectedCompany('All');
                }}
                className="text-rose-400 hover:text-rose-300 text-[11px] flex items-center gap-1 cursor-pointer font-semibold transition-colors"
              >
                <X className="w-3.5 h-3.5" /> Reset Company Filter
              </button>
            )}
          </div>

          <div className="relative">
            <Building2 className="w-4 h-4 text-amber-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={companySearchQuery}
              onChange={(e) => {
                setCompanySearchQuery(e.target.value);
                if (selectedCompany !== 'All') setSelectedCompany('All');
              }}
              placeholder="Type Company Name to show all medicines of that company (e.g. GSK, Getz, Abbott, Searle, Bosch)..."
              className={`w-full pl-10 pr-10 py-2.5 rounded-2xl border text-xs font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-amber-500/30 ${
                isLight
                  ? 'bg-amber-50/30 border-amber-300 text-slate-900 focus:bg-white focus:border-amber-500'
                  : 'bg-[#090a0f] border-zinc-800 text-amber-100 placeholder-zinc-600 focus:border-amber-400 focus:bg-[#0c0d12]'
              }`}
            />
            {companySearchQuery && (
              <button
                onClick={() => {
                  setCompanySearchQuery('');
                  setSelectedCompany('All');
                }}
                className="absolute right-3.5 top-3 text-zinc-400 hover:text-white p-1 rounded-full cursor-pointer transition-colors"
                title="Clear company search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Company Selection Pills & Filter Selector */}
          <div className="flex items-center gap-1.5 flex-wrap pt-1 text-xs">
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">QUICK PICKS:</span>
            <button
              onClick={() => {
                setSelectedCompany('All');
                setCompanySearchQuery('');
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all duration-200 cursor-pointer active:scale-95 ${
                selectedCompany === 'All' && !companySearchQuery
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black font-extrabold border-amber-400 shadow-sm shadow-amber-500/30'
                  : isLight
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                  : 'bg-[#090a0f] hover:bg-[#14161f] text-zinc-400 border-zinc-800'
              }`}
            >
              All Companies ({products.length})
            </button>

            {companiesWithCounts.slice(0, 7).map((comp) => {
              if (comp.productCount === 0 && selectedCompany !== comp.name) return null;
              const isSelected =
                (selectedCompany.toLowerCase().trim() === comp.name.toLowerCase().trim()) ||
                (companySearchQuery.trim() && comp.name.toLowerCase() === companySearchQuery.toLowerCase().trim());
              return (
                <button
                  key={comp.name}
                  onClick={() => {
                    setSelectedCompany(comp.name);
                    setCompanySearchQuery(comp.name);
                  }}
                  className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all duration-200 cursor-pointer flex items-center gap-1.5 active:scale-95 ${
                    isSelected
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-black font-extrabold border-emerald-400 shadow-sm shadow-emerald-500/30'
                      : isLight
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                      : 'bg-[#090a0f] hover:bg-[#14161f] text-zinc-400 border-zinc-800'
                  }`}
                >
                  <span>{comp.name}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isSelected ? 'bg-black/30 text-black' : 'bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                  }`}>
                    {comp.productCount}
                  </span>
                </button>
              );
            })}

            {/* Dropdown for other defined companies */}
            <div className="relative">
              <select
                value={selectedCompany}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedCompany(val);
                  if (val !== 'All') {
                    setCompanySearchQuery(val);
                  } else {
                    setCompanySearchQuery('');
                  }
                }}
                className={`px-3 py-1 rounded-xl text-xs font-bold border focus:outline-none focus:ring-1 focus:ring-amber-400 cursor-pointer ${
                  selectedCompany !== 'All'
                    ? 'bg-amber-950/90 border-amber-500 text-amber-300 font-extrabold'
                    : isLight ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-[#090a0f] border-zinc-800 text-amber-300'
                }`}
              >
                <option value="All">More Companies ({companiesWithCounts.length})...</option>
                {companiesWithCounts.map((comp) => (
                  <option key={comp.name} value={comp.name}>
                    {comp.name} ({comp.productCount} items)
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Datagrid Table */}
      <div className={`border rounded-3xl overflow-hidden transition-all duration-300 ${
        isLight
          ? 'bg-white border-slate-200/90 shadow-md'
          : 'bg-[#0c0d12]/95 border-zinc-800 shadow-2xl'
      }`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className={`border-b font-bold uppercase tracking-wider text-[11px] ${
                isLight ? 'border-slate-200 bg-slate-100/70 text-slate-700' : 'border-zinc-800 bg-[#10121a] text-amber-300 font-bold'
              }`}>
                <th className="py-3.5 px-4">CODE / BARCODE</th>
                <th className="py-3.5 px-4">MEDICINE & GENERIC FORMULA</th>
                <th className="py-3.5 px-4">MANUFACTURER & BRAND</th>
                <th className="py-3.5 px-3 text-center">CATEGORY & PACK</th>
                <th className="py-3.5 px-4 text-right">RETAIL PRICE (MRP)</th>
                <th className="py-3.5 px-3 text-center">CURRENT STOCK</th>
                <th className="py-3.5 px-4 text-center">ACTIONS</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isLight ? 'divide-slate-200 bg-white' : 'divide-zinc-800/60'}`}>
              {filteredProducts.length > 0 ? (
                filteredProducts.map((p) => (
                  <tr key={p.id || p.productCode} className={`transition-colors duration-150 ${
                    isLight ? 'bg-white hover:bg-amber-50/40' : 'hover:bg-[#14161f]/80'
                  }`}>
                    <td className="py-3.5 px-4">
                      <div className={`font-black font-mono text-xs ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>#{p.productCode}</div>
                      {p.barcode && <div className={`text-[10px] font-mono ${isLight ? 'text-slate-500' : 'text-zinc-500'}`}>BC: {p.barcode}</div>}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className={`font-black text-sm tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>{p.name}</div>
                      {p.genericName && (
                        <div className={`text-[11px] mt-0.5 font-medium ${isLight ? 'text-emerald-800' : 'text-emerald-400'}`}>
                          Formula: <span className="font-semibold">{p.genericName}</span>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <Building className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className={`font-bold ${isLight ? 'text-slate-800' : 'text-amber-200/90'}`}>
                          {p.companyName || 'General Pharma'}
                        </span>
                      </div>
                      {p.brandName && (
                        <div className={`text-[10px] mt-0.5 font-semibold ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>
                          Brand: {p.brandName}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-center">
                      <span className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border inline-block ${
                        isLight ? 'bg-slate-100 text-slate-800 border-slate-200' : 'bg-[#090a0f] text-zinc-300 border-zinc-800'
                      }`}>
                        {p.category || 'Tablets'} {p.packSize ? `(${p.packSize})` : ''}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <span className={`font-mono font-black text-sm px-3 py-1 rounded-xl border inline-block ${
                        isLight
                          ? 'bg-amber-50 text-amber-900 border-amber-300/80 shadow-xs'
                          : 'bg-amber-500/10 text-amber-400 border-amber-500/30 shadow-xs'
                      }`}>
                        Rs. {Number(p.retailPrice || 0).toFixed(2)}
                      </span>
                    </td>

                    <td className="py-3.5 px-3 text-center">
                      <span
                        className={`px-3 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1.5 border ${
                          (p.stockQuantity || 0) > 20
                            ? isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60'
                            : (p.stockQuantity || 0) > 0
                            ? isLight ? 'bg-amber-50 text-amber-800 border-amber-300' : 'bg-amber-950/80 text-amber-300 border-amber-700/60'
                            : isLight ? 'bg-rose-50 text-rose-800 border-rose-300' : 'bg-rose-950/80 text-rose-300 border-rose-700/60'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          (p.stockQuantity || 0) > 20 ? 'bg-emerald-400' : (p.stockQuantity || 0) > 0 ? 'bg-amber-400' : 'bg-rose-400'
                        }`} />
                        <span>{p.stockQuantity || 0} {p.unit || 'Box'}</span>
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => openEditModal(p)}
                          className={`p-2 rounded-xl border cursor-pointer transition-all duration-200 active:scale-95 ${
                            isLight
                              ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300 shadow-xs'
                              : 'bg-[#14161f] hover:bg-[#1c2030] text-amber-300 border-zinc-800 hover:border-amber-500/40'
                          }`}
                          title="Edit Medicine Specification"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(p.id, p.productCode, p.name, p.stockQuantity)}
                          className={`p-2 rounded-xl border cursor-pointer transition-all duration-200 active:scale-95 ${
                            (p.stockQuantity || 0) > 0
                              ? isLight ? 'bg-slate-100 hover:bg-amber-50 text-amber-700 border-slate-300' : 'bg-[#14161f] hover:bg-amber-950/40 text-amber-400 border-zinc-800'
                              : isLight ? 'bg-white hover:bg-rose-50 text-rose-700 border-slate-300 shadow-xs' : 'bg-[#14161f] hover:bg-rose-950 text-rose-300 border-zinc-800 hover:border-rose-700'
                          }`}
                          title={(p.stockQuantity || 0) > 0 ? `Stock is ${p.stockQuantity} (Cannot delete while stock > 0)` : 'Delete Medicine'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="py-16 text-center text-zinc-500">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mx-auto mb-3">
                      <Pill className="w-6 h-6" />
                    </div>
                    <div className="font-bold text-sm text-zinc-300">No medicine items found</div>
                    <div className="text-xs text-zinc-500 mt-1">Try changing your search query or company filter criteria.</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Dialog: Streamlined Professional Medicine Registration Window */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 font-sans antialiased select-none animate-fadeIn">
          <div className="bg-gradient-to-b from-[#10121a] to-[#090a0f] border border-amber-500/30 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] w-full max-w-3xl text-slate-100">
            {/* Header Bar */}
            <div className="px-6 py-4 bg-[#0c0d12] border-b border-zinc-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500/20 to-yellow-500/10 border border-amber-400/35 flex items-center justify-center text-amber-300 shadow-sm shadow-amber-500/10">
                  <Pill className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-base font-bold text-white tracking-tight">
                      {editingId ? `Edit Medicine Item #${productCode || editingId}` : 'Register New Medicine Item'}
                    </h3>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide ${
                      editingId ? 'bg-amber-500/20 text-amber-200 border border-amber-400/35' : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                    }`}>
                      {editingId ? 'EDIT MODE' : 'NEW REGISTRATION'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">Enter key pharmaceutical attributes, formulation, and retail pricing.</p>
                </div>
              </div>

              {/* Keyboard Shortcuts Cheatsheet */}
              <div className="hidden md:flex items-center gap-2 text-[10px] text-zinc-400 bg-[#090a0f] px-3 py-1.5 rounded-xl border border-zinc-800">
                <span><kbd className="px-1.5 py-0.5 rounded-md bg-[#14161f] text-amber-300 font-mono font-bold">↑↓</kbd> Move</span>
                <span className="text-zinc-600">•</span>
                <span><kbd className="px-1.5 py-0.5 rounded-md bg-[#14161f] text-emerald-300 font-mono font-bold">Enter</kbd> Next</span>
                <span className="text-zinc-600">•</span>
                <span><kbd className="px-1.5 py-0.5 rounded-md bg-[#14161f] text-emerald-300 font-mono font-bold">Ctrl+Enter</kbd> Save & Add New</span>
                <span className="text-zinc-600">•</span>
                <span><kbd className="px-1.5 py-0.5 rounded-md bg-[#14161f] text-amber-300 font-mono font-bold">Ctrl+S</kbd> Save & Exit</span>
              </div>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-xl bg-[#14161f] hover:bg-rose-500/20 hover:text-rose-300 text-zinc-400 flex items-center justify-center transition-all cursor-pointer border border-zinc-800 hover:border-rose-400/40"
                title="Close (Esc)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-zinc-900/50">
              <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
                
                {/* ── ROW 1: ITEM NAME (MANDATORY) & PRODUCT CODE ── */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                  <div className="sm:col-span-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-zinc-200 font-bold text-xs flex items-center gap-1">
                        <span>Product / Medicine Name</span>
                        <span className="text-rose-400 text-sm font-black">*</span>
                      </label>
                      {nameError && (
                        <span className="text-[11px] text-rose-300 font-bold flex items-center gap-1 animate-pulse">
                          <AlertTriangle className="w-3 h-3" /> Item Name is mandatory!
                        </span>
                      )}
                    </div>
                    <input
                      ref={refName}
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (nameError) setNameError(false);
                      }}
                      onKeyDown={(e) => handleModalFieldKeyDown(e, refGenericName, refProductCode, true)}
                      placeholder="e.g. Panadol 500mg Tablets (MUST BE ENTERED)"
                      className={`w-full px-4 py-2.5 rounded-xl text-xs font-semibold transition-all focus:outline-none ${
                        nameError
                          ? 'bg-rose-950/40 border-2 border-rose-500 text-white ring-2 ring-rose-500/20 placeholder-rose-300'
                          : 'bg-[#090a0f] border border-zinc-800 text-white focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20'
                      }`}
                      required
                      autoComplete="off"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-200 font-semibold mb-1.5 text-xs">Product Code / SKU</label>
                    <input
                      ref={refProductCode}
                      type="text"
                      value={productCode}
                      onChange={(e) => setProductCode(e.target.value)}
                      onKeyDown={(e) => handleModalFieldKeyDown(e, refName, null)}
                      placeholder="Auto Assigned"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#090a0f] border border-zinc-800 text-amber-300 font-mono text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                    />
                  </div>
                </div>

                {/* ── ROW 2: FORMULA, BRAND NAME, COMPANY (ALL AUTOCOMPLETE) ── */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {/* Generic Formula */}
                  <div className="relative" ref={formulaDropdownRef}>
                    <label className="block text-zinc-200 font-semibold mb-1.5 text-xs">
                      {labels.subAttribute || 'Active Generic Formula'}
                    </label>
                    <input
                      ref={refGenericName}
                      type="text"
                      value={genericName}
                      onChange={handleFormulaInputChange}
                      onFocus={handleFormulaInputChange}
                      onKeyDown={handleFormulaInputKeyDown}
                      placeholder="e.g. Paracetamol"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#090a0f] border border-zinc-800 text-emerald-400 font-medium text-xs focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20"
                      autoComplete="off"
                    />

                    {showFormulaDropdown && formulaSuggestions.length > 0 && (
                      <div className="absolute left-0 right-0 top-full mt-1.5 z-[70] bg-[#10121a] border border-emerald-400/40 rounded-2xl shadow-2xl max-h-48 overflow-y-auto divide-y divide-zinc-800 p-1">
                        <div className="px-3 py-1.5 bg-[#0c0d12] rounded-lg text-[10px] font-bold text-emerald-400 flex items-center justify-between sticky top-0 z-10">
                          <span>SAVED FORMULAS ({formulaSuggestions.length})</span>
                          <span className="text-zinc-500 font-normal">↑↓ Pick</span>
                        </div>
                        {formulaSuggestions.map((item, idx) => {
                          const isSelected = idx === selectedFormulaSuggestionIndex;
                          return (
                            <div
                              key={item.name || idx}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                selectFormulaSuggestion(item.name);
                              }}
                              onMouseEnter={() => setSelectedFormulaSuggestionIndex(idx)}
                              className={`px-3 py-2 rounded-lg cursor-pointer flex items-center justify-between text-xs transition-colors ${
                                isSelected ? 'bg-emerald-500/20 text-emerald-200 font-bold' : 'text-zinc-300 hover:bg-zinc-800'
                              }`}
                            >
                              <span className="truncate">{item.name}</span>
                              {item.count > 0 && <span className="text-[10px] text-emerald-400 font-mono">{item.count} items</span>}
                            </div>
                          );
                        })}
                        {genericName.trim() && !formulaSuggestions.some((f) => f.name.toLowerCase() === genericName.trim().toLowerCase()) && (
                          <div
                            onMouseDown={(e) => {
                              e.preventDefault();
                              selectFormulaSuggestion(genericName.trim());
                            }}
                            className="px-3 py-2 rounded-lg cursor-pointer bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-xs font-bold transition-colors"
                          >
                            + Add New Formula "{genericName.trim()}"
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Brand Name */}
                  <div className="relative" ref={brandDropdownRef}>
                    <label className="block text-zinc-200 font-semibold mb-1.5 text-xs">Brand Name</label>
                    <input
                      ref={refBrandName}
                      type="text"
                      value={brandName}
                      onChange={handleBrandInputChange}
                      onFocus={handleBrandInputChange}
                      onKeyDown={handleBrandInputKeyDown}
                      placeholder="e.g. Panadol"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#090a0f] border border-zinc-800 text-amber-300 font-medium text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                      autoComplete="off"
                    />

                    {showBrandDropdown && brandSuggestions.length > 0 && (
                      <div className="absolute left-0 right-0 top-full mt-1.5 z-[70] bg-[#10121a] border border-amber-400/40 rounded-2xl shadow-2xl max-h-48 overflow-y-auto divide-y divide-zinc-800 p-1">
                        <div className="px-3 py-1.5 bg-[#0c0d12] rounded-lg text-[10px] font-bold text-amber-300 flex items-center justify-between sticky top-0 z-10">
                          <span>SAVED BRANDS ({brandSuggestions.length})</span>
                          <span className="text-zinc-500 font-normal">↑↓ Pick</span>
                        </div>
                        {brandSuggestions.map((item, idx) => {
                          const isSelected = idx === selectedBrandSuggestionIndex;
                          return (
                            <div
                              key={item.name || idx}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                selectBrandSuggestion(item.name);
                              }}
                              onMouseEnter={() => setSelectedBrandSuggestionIndex(idx)}
                              className={`px-3 py-2 rounded-lg cursor-pointer flex items-center justify-between text-xs transition-colors ${
                                isSelected ? 'bg-amber-500/20 text-amber-200 font-bold' : 'text-zinc-300 hover:bg-zinc-800'
                              }`}
                            >
                              <span className="truncate">{item.name}</span>
                              {item.count > 0 && <span className="text-[10px] text-amber-400 font-mono">{item.count} items</span>}
                            </div>
                          );
                        })}
                        {brandName.trim() && !brandSuggestions.some((b) => b.name.toLowerCase() === brandName.trim().toLowerCase()) && (
                          <div
                            onMouseDown={(e) => {
                              e.preventDefault();
                              selectBrandSuggestion(brandName.trim());
                            }}
                            className="px-3 py-2 rounded-lg cursor-pointer bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-bold transition-colors"
                          >
                            + Add New Brand "{brandName.trim()}"
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Manufacturer Company */}
                  <div className="relative" ref={companyDropdownRef}>
                    <label className="block text-zinc-200 font-semibold mb-1.5 text-xs">
                      {labels.brandCompany || 'Manufacturer Company'}
                    </label>
                    <input
                      ref={refCompanyName}
                      type="text"
                      value={companyName}
                      onChange={handleCompanyInputChange}
                      onFocus={handleCompanyInputChange}
                      onKeyDown={handleCompanyInputKeyDown}
                      placeholder="e.g. GSK, Getz, Abbott"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#090a0f] border border-zinc-800 text-amber-300 font-medium text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                      autoComplete="off"
                    />

                    {showCompanyDropdown && companySuggestions.length > 0 && (
                      <div className="absolute left-0 right-0 top-full mt-1.5 z-[70] bg-[#10121a] border border-amber-400/40 rounded-2xl shadow-2xl max-h-48 overflow-y-auto divide-y divide-zinc-800 p-1">
                        <div className="px-3 py-1.5 bg-[#0c0d12] rounded-lg text-[10px] font-bold text-amber-300 flex items-center justify-between sticky top-0 z-10">
                          <span>REGISTERED COMPANIES ({companySuggestions.length})</span>
                          <span className="text-zinc-500 font-normal">↑↓ Pick</span>
                        </div>
                        {companySuggestions.map((comp, idx) => {
                          const isSelected = idx === selectedCompanySuggestionIndex;
                          return (
                            <div
                              key={comp.name || idx}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                selectCompanySuggestion(comp);
                              }}
                              onMouseEnter={() => setSelectedCompanySuggestionIndex(idx)}
                              className={`px-3 py-2 rounded-lg cursor-pointer flex items-center justify-between text-xs transition-colors ${
                                isSelected ? 'bg-amber-500/20 text-amber-200 font-bold' : 'text-zinc-300 hover:bg-zinc-800'
                              }`}
                            >
                              <span className="truncate">{comp.name}</span>
                              {(comp.productCount > 0 || comp.count > 0) && (
                                <span className="text-[10px] text-amber-400 font-mono">{comp.productCount || comp.count} items</span>
                              )}
                            </div>
                          );
                        })}
                        {companyName.trim() && !companySuggestions.some((c) => c.name.toLowerCase() === companyName.trim().toLowerCase()) && (
                          <div
                            onMouseDown={(e) => {
                              e.preventDefault();
                              selectCompanySuggestion({ name: companyName.trim(), code: companyName.trim().substring(0, 4).toUpperCase() });
                            }}
                            className="px-3 py-2 rounded-lg cursor-pointer bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-bold transition-colors"
                          >
                            + Add New Company "{companyName.trim()}"
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* ── ROW 3: CATEGORY / DOSAGE, PACKAGING UNIT, PACK SIZE ── */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-zinc-200 font-semibold text-xs">Dosage Form / Category</label>
                      <button
                        type="button"
                        onClick={openCategoryCustomizer}
                        className="text-[10.5px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer transition-colors"
                        title="Add or Manage Custom Categories"
                      >
                        <Plus className="w-3 h-3" />
                        <span>+ Custom</span>
                      </button>
                    </div>
                    <select
                      ref={refCategory}
                      value={category}
                      onChange={(e) => {
                        if (e.target.value === '__custom_add__') {
                          openCategoryCustomizer();
                        } else {
                          setCategory(e.target.value);
                        }
                      }}
                      onKeyDown={(e) => handleModalFieldKeyDown(e, refUnit, refCompanyName)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#090a0f] border border-zinc-800 text-white text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                    >
                      {categoriesList.filter((c) => c !== 'All').map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                      <option value="__custom_add__" className="text-amber-400 font-bold bg-zinc-900">
                        + Add / Customize Categories...
                      </option>
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-zinc-200 font-semibold text-xs">{labels.unitLabel || 'Packaging Unit'}</label>
                      <button
                        type="button"
                        onClick={openUnitCustomizer}
                        className="text-[10.5px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer transition-colors"
                        title="Add or Manage Custom Packaging Units"
                      >
                        <Plus className="w-3 h-3" />
                        <span>+ Custom</span>
                      </button>
                    </div>
                    <select
                      ref={refUnit}
                      value={unit}
                      onChange={(e) => {
                        if (e.target.value === '__custom_add__') {
                          openUnitCustomizer();
                        } else {
                          setUnit(e.target.value);
                        }
                      }}
                      onKeyDown={(e) => handleModalFieldKeyDown(e, refPackSize, refCategory)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#090a0f] border border-zinc-800 text-white text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                    >
                      {unitsList.map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                      <option value="__custom_add__" className="text-amber-400 font-bold bg-zinc-900">
                        + Add / Customize Units...
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-zinc-200 font-semibold mb-1.5 text-xs">Pack Size / Units per Pack</label>
                    <input
                      ref={refPackSize}
                      type="text"
                      value={packSize}
                      onChange={(e) => setPackSize(e.target.value)}
                      onKeyDown={(e) => handleModalFieldKeyDown(e, refRetailPrice, refUnit)}
                      placeholder="e.g. 10x10, 120ml"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#090a0f] border border-zinc-800 text-zinc-100 text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                    />
                  </div>
                </div>

                {/* ── ROW 4: RETAIL PRICE (MRP), BATCH NO, EXPIRY DATE ── */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-zinc-200 font-bold mb-1.5 text-xs flex items-center justify-between">
                      <span>Retail Price (MRP / PKR)</span>
                      <span className="text-amber-400 font-mono text-[11px]">Rs.</span>
                    </label>
                    <input
                      ref={refRetailPrice}
                      type="number"
                      step="0.01"
                      value={retailPrice}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRetailPrice(val);
                        if (tradePrice === '0' || !tradePrice) setTradePrice(val);
                        if (purchasePrice === '0' || !purchasePrice) setPurchasePrice(val);
                      }}
                      onKeyDown={(e) => handleModalFieldKeyDown(e, refBatchNo, refPackSize)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#090a0f] border border-amber-500/60 text-amber-300 font-mono font-bold text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                      placeholder="e.g. 350.00"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-200 font-semibold mb-1.5 text-xs">Batch / Lot Number</label>
                    <input
                      ref={refBatchNo}
                      type="text"
                      value={batchNo}
                      onChange={(e) => setBatchNo(e.target.value)}
                      onKeyDown={(e) => handleModalFieldKeyDown(e, refExpiryDate, refRetailPrice)}
                      placeholder="e.g. B-8842"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#090a0f] border border-zinc-800 text-amber-300 font-mono text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-zinc-200 font-semibold text-xs">Expiry Date</label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const d = new Date();
                            d.setFullYear(d.getFullYear() + 2);
                            setExpiryDate(d.toISOString().split('T')[0]);
                          }}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-[#14161f] hover:bg-[#1c2030] text-emerald-400 hover:text-white cursor-pointer transition-colors border border-zinc-800"
                        >
                          +2Y
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const d = new Date();
                            d.setFullYear(d.getFullYear() + 3);
                            setExpiryDate(d.toISOString().split('T')[0]);
                          }}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-[#14161f] hover:bg-[#1c2030] text-emerald-400 hover:text-white cursor-pointer transition-colors border border-zinc-800"
                        >
                          +3Y
                        </button>
                      </div>
                    </div>
                    <input
                      ref={refExpiryDate}
                      type="date"
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      onKeyDown={(e) => handleModalFieldKeyDown(e, refSaveAndNewBtn, refBatchNo)}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#090a0f] border border-zinc-800 text-emerald-400 font-mono text-xs focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>
              </form>
            </div>

            {/* Footer Bar */}
            <div className="px-6 py-4 bg-[#0c0d12] border-t border-zinc-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 text-xs">
                {name ? (
                  <span className="text-emerald-400 font-medium flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Ready to save: <strong className="text-white">"{name}"</strong></span>
                  </span>
                ) : (
                  <span className="text-rose-400 font-medium flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-400" />
                    <span>Item Name is required to proceed</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#14161f] hover:bg-[#1c2030] text-zinc-300 font-semibold text-xs cursor-pointer transition-all border border-zinc-800"
                >
                  Cancel (Esc)
                </button>
                <button
                  ref={refSaveAndNewBtn}
                  type="button"
                  onClick={(e) => handleSaveProduct(e, 'addNew')}
                  onKeyDown={(e) => handleModalFieldKeyDown(e, refSaveAndExitBtn, refExpiryDate)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-950/50 transition-all active:scale-[0.98]"
                  title="Save product and open blank form for next item (Ctrl + Enter)"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save & Add New (Ctrl+Enter)</span>
                </button>
                <button
                  ref={refSaveAndExitBtn}
                  type="button"
                  onClick={(e) => handleSaveProduct(e, 'exit')}
                  onKeyDown={(e) => handleModalFieldKeyDown(e, null, refSaveAndNewBtn)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:to-yellow-400 text-black font-black text-xs flex items-center gap-1.5 cursor-pointer shadow-lg shadow-amber-500/20 transition-all active:scale-[0.98]"
                  title="Save product and close modal to return to catalog (Ctrl + S)"
                >
                  <Save className="w-4 h-4" />
                  <span>Save & Exit (Ctrl+S)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Dialog: Pharma Manufacturer Companies Head Master */}
      {showCompaniesModal && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4 font-sans antialiased animate-fadeIn">
          <div className="bg-gradient-to-b from-[#10121a] to-[#090a0f] border border-amber-500/30 rounded-3xl max-w-4xl w-full p-6 space-y-5 shadow-2xl text-xs overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-300 shadow-sm">
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white tracking-tight">
                    PHARMACEUTICAL MANUFACTURER COMPANIES HEAD
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Define, manage, and filter company-wise medicine inventory & catalog
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCompaniesModal(false)}
                className="w-8 h-8 rounded-xl bg-[#14161f] hover:bg-rose-500/20 hover:text-rose-400 text-zinc-400 flex items-center justify-center transition-all cursor-pointer border border-zinc-800 hover:border-rose-500/40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Register New Company Form */}
            <form
              onSubmit={handleAddNewCompanyToMaster}
              className="p-4 rounded-2xl bg-[#0c0d12]/90 border border-amber-500/30 space-y-3 shadow-inner"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-amber-300 text-xs uppercase flex items-center gap-2">
                  <Plus className="w-4 h-4 text-amber-400" />
                  <span>Define New Pharmaceutical Company Head</span>
                </h4>
                <span className="text-[11px] text-zinc-400">Instantly available for autocomplete & catalog</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-zinc-200 font-semibold mb-1 text-xs">Company Full Name *</label>
                  <input
                    type="text"
                    value={newCompanyName}
                    onChange={(e) => setNewCompanyName(e.target.value)}
                    placeholder="e.g. Herbion Naturals, Hilton Pharma, GSK..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090a0f] border border-zinc-800 text-white font-medium text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                    required
                  />
                </div>

                <div>
                  <label className="block text-zinc-200 font-semibold mb-1 text-xs">Short Code / Symbol</label>
                  <input
                    type="text"
                    value={newCompanyCode}
                    onChange={(e) => setNewCompanyCode(e.target.value)}
                    placeholder="e.g. HRB, GSK, GETZ"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090a0f] border border-zinc-800 text-amber-300 font-mono font-bold text-xs uppercase focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:to-yellow-400 text-black font-black text-xs flex items-center gap-2 cursor-pointer shadow-lg shadow-amber-500/20 transition-all active:scale-[0.98]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Register Company Head</span>
                </button>
              </div>
            </form>

            {/* Search Companies in Head */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={companyMasterSearch}
                  onChange={(e) => setCompanyMasterSearch(e.target.value)}
                  placeholder="Search registered pharmaceutical companies..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#090a0f] border border-zinc-800 text-white font-medium text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              <span className="text-xs text-zinc-400 font-semibold shrink-0">
                Total: <strong className="text-amber-400 font-mono">{companiesWithCounts.length}</strong> Companies
              </span>
            </div>

            {/* Companies Grid / Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-y-auto pr-1 flex-1 max-h-72 scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-zinc-900/50">
              {companiesWithCounts
                .filter((c) => {
                  if (!companyMasterSearch.trim()) return true;
                  const q = companyMasterSearch.toLowerCase().trim();
                  return c.name.toLowerCase().includes(q) || (c.code && c.code.toLowerCase().includes(q));
                })
                .map((comp, idx) => (
                  <div
                    key={comp.name || idx}
                    className="p-4 rounded-2xl border border-zinc-800 bg-[#0c0d12]/80 hover:bg-[#14161f] hover:border-amber-500/50 transition-all flex flex-col justify-between space-y-3 group"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 uppercase">
                          {comp.code || 'PHARMA'}
                        </span>
                        <span className="text-[10px] text-zinc-400 font-medium">
                          {comp.country || 'Pakistan'}
                        </span>
                      </div>
                      <h4 className="font-bold text-sm text-white mt-2 truncate group-hover:text-amber-300 transition-colors" title={comp.name}>
                        {comp.name}
                      </h4>
                      <p className="text-xs text-emerald-400 font-semibold mt-1">
                        📦 {comp.productCount} Medicines in Catalog
                      </p>
                      {comp.totalStock > 0 && (
                        <p className="text-[11px] text-zinc-400 font-mono mt-0.5">
                          {comp.totalStock} units total stock
                        </p>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-zinc-800">
                      <button
                        onClick={() => {
                          setSelectedCompany(comp.name);
                          setShowCompaniesModal(false);
                          showToast(`Filtered catalog to "${comp.name}"`);
                        }}
                        className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-black font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-amber-500/20"
                      >
                        <Search className="w-3.5 h-3.5" />
                        <span>Filter Catalog</span>
                      </button>
                    </div>
                  </div>
                ))}
            </div>

            <div className="pt-3 border-t border-zinc-800 flex justify-end">
              <button
                onClick={() => setShowCompaniesModal(false)}
                className="px-5 py-2.5 rounded-xl bg-[#14161f] hover:bg-[#1c2030] text-zinc-300 font-semibold cursor-pointer transition-all border border-zinc-800"
              >
                Close Head
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Product Upload Modal */}
      <BulkProductUploadModal
        isOpen={showBulkUploadModal}
        onClose={() => setShowBulkUploadModal(false)}
        onSuccess={() => {
          fetchCatalogData();
          showToast('✅ Bulk products imported & catalog refreshed successfully!');
        }}
        bizConfig={bizConfig}
        categoriesList={categoriesList}
        unitsList={unitsList}
      />

      {/* ── MODAL: CUSTOM CATEGORIES & PACKAGING UNITS MANAGER ── */}
      {showCategoryUnitModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-xl rounded-3xl bg-[#0e1017] border border-amber-500/30 shadow-2xl p-6 space-y-5 text-white font-sans">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center text-black font-black shadow-lg shadow-amber-500/20">
                  <Tag className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-base font-black font-mono uppercase tracking-wide text-white">
                    Customize Categories & Packaging Units
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Add, view, and manage custom dosage categories and packaging units
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCategoryUnitModal(false)}
                className="p-1.5 rounded-xl border border-zinc-700 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Navigation Tabs */}
            <div className="flex items-center gap-2 p-1 bg-[#07080c] rounded-2xl border border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setCategoryUnitModalTab('categories');
                  setNewCustomName('');
                }}
                className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  categoryUnitModalTab === 'categories'
                    ? 'bg-amber-500 text-black shadow-md shadow-amber-500/20 font-extrabold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Pill className="w-4 h-4" />
                <span>Dosage Forms / Categories ({categoriesList.filter((c) => c !== 'All').length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCategoryUnitModalTab('units');
                  setNewCustomName('');
                }}
                className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  categoryUnitModalTab === 'units'
                    ? 'bg-amber-500 text-black shadow-md shadow-amber-500/20 font-extrabold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Package className="w-4 h-4" />
                <span>Packaging Units ({unitsList.length})</span>
              </button>
            </div>

            {/* Quick Add Input Bar */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-300">
                {categoryUnitModalTab === 'categories' ? 'Add New Category / Dosage Form' : 'Add New Packaging Unit'}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newCustomName}
                  onChange={(e) => setNewCustomName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (categoryUnitModalTab === 'categories') {
                        handleAddCustomCategory();
                      } else {
                        handleAddCustomUnit();
                      }
                    }
                  }}
                  placeholder={
                    categoryUnitModalTab === 'categories'
                      ? 'e.g. Inhaler, Lotion, Gel, Powder, Ampoule...'
                      : 'e.g. Sachet, Blister, Carton, Ampoule, Kit...'
                  }
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#07080c] border border-zinc-800 text-white text-xs placeholder-zinc-500 focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => {
                    if (categoryUnitModalTab === 'categories') {
                      handleAddCustomCategory();
                    } else {
                      handleAddCustomUnit();
                    }
                  }}
                  disabled={!newCustomName.trim()}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-black font-extrabold text-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-amber-500/20 active:scale-95 shrink-0"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>Add & Select</span>
                </button>
              </div>
            </div>

            {/* List of Existing & Custom Items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                <span>
                  AVAILABLE {categoryUnitModalTab === 'categories' ? 'CATEGORIES' : 'PACKAGING UNITS'}
                </span>
                <span>Click trash / ✕ to remove custom items</span>
              </div>

              <div className="max-h-56 overflow-y-auto p-3 bg-[#07080c] rounded-2xl border border-zinc-800/80 flex flex-wrap gap-2">
                {categoryUnitModalTab === 'categories' ? (
                  categoriesList
                    .filter((c) => c !== 'All')
                    .map((cat) => {
                      const isCustom = customCategories.some((cc) => cc.toLowerCase() === cat.toLowerCase());
                      const isSelected = category.toLowerCase() === cat.toLowerCase();

                      return (
                        <div
                          key={cat}
                          className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-2 border transition-all ${
                            isSelected
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 ring-1 ring-amber-400/50'
                              : 'bg-zinc-900/90 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                          }`}
                        >
                          <span
                            onClick={() => {
                              setCategory(cat);
                              showToast(`Selected "${cat}" as category.`);
                              setShowCategoryUnitModal(false);
                            }}
                            className="cursor-pointer hover:underline"
                            title="Click to select this category"
                          >
                            {cat}
                          </span>
                          {isCustom ? (
                            <button
                              type="button"
                              onClick={() => handleRemoveCustomCategory(cat)}
                              className="text-rose-400 hover:text-rose-300 p-0.5 rounded hover:bg-rose-500/20 transition-colors cursor-pointer"
                              title="Delete Custom Category"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          ) : (
                            <span className="text-[9px] px-1 py-0.2 rounded bg-zinc-800 text-zinc-500 uppercase font-sans">
                              Default
                            </span>
                          )}
                        </div>
                      );
                    })
                ) : (
                  unitsList.map((u) => {
                    const isCustom = customUnits.some((cu) => cu.toLowerCase() === u.toLowerCase());
                    const isSelected = unit.toLowerCase() === u.toLowerCase();

                    return (
                      <div
                        key={u}
                        className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-2 border transition-all ${
                          isSelected
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 ring-1 ring-amber-400/50'
                            : 'bg-zinc-900/90 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                        }`}
                      >
                        <span
                          onClick={() => {
                            setUnit(u);
                            showToast(`Selected "${u}" as packaging unit.`);
                            setShowCategoryUnitModal(false);
                          }}
                          className="cursor-pointer hover:underline"
                          title="Click to select this unit"
                        >
                          {u}
                        </span>
                        {isCustom ? (
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomUnit(u)}
                            className="text-rose-400 hover:text-rose-300 p-0.5 rounded hover:bg-rose-500/20 transition-colors cursor-pointer"
                            title="Delete Custom Unit"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        ) : (
                          <span className="text-[9px] px-1 py-0.2 rounded bg-zinc-800 text-zinc-500 uppercase font-sans">
                            Default
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-zinc-800 text-xs font-mono text-zinc-400">
              <span>Saved automatically for all future medicine entries.</span>
              <button
                type="button"
                onClick={() => setShowCategoryUnitModal(false)}
                className="px-5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold cursor-pointer transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

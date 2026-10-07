'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Package,
  Search,
  ShoppingCart,
  Send,
  Plus,
  Minus,
  CheckCircle2,
  AlertCircle,
  Building2,
  Phone,
  MapPin,
  Clock,
  Sparkles,
  RefreshCw,
  Share2,
  Tag,
  Percent,
  LayoutGrid,
  List,
  MessageSquare,
  Printer,
  ArrowRight,
  ShieldCheck,
  X,
  TrendingDown,
  Check,
  SlidersHorizontal,
  Flame
} from 'lucide-react';
import apiClient from '../services/apiClient';

export default function CustomerOrderPortal() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'table'
  const [filterSpecialOnly, setFilterSpecialOnly] = useState(false);
  const [filterInCartOnly, setFilterInCartOnly] = useState(false);
  const [orderQuantities, setOrderQuantities] = useState({});
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(null);
  const [notification, setNotification] = useState(null);

  // Portal Pricing & Visibility Settings from Store Owner
  const [portalSettings, setPortalSettings] = useState({
    showPrices: true,
    pricingMode: 'custom', // 'custom' | 'discount' | 'all_standard'
    flatDiscountPercent: 0,
    customPrices: {},
  });

  // Store profile metadata
  const [storeInfo, setStoreInfo] = useState({
    name: 'Pharmacy Wholesale & Retail Distribution',
    phone: '0300-0000000',
    address: 'Wholesale Medicine Market',
    tagline: 'Direct Order Placement Portal',
  });

  const showToast = (msg, type = 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3500);
  };

  // Customer Details Form
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [bookerName, setBookerName] = useState('');
  const [notes, setNotes] = useState('');

  // Fetch available products and portal settings from backend
  const fetchProductsAndSettings = async () => {
    setLoading(true);
    try {
      const [prodsRes, companyRes, settingsRes] = await Promise.all([
        apiClient.get('/products'),
        apiClient.get('/company').catch(() => null),
        apiClient.get('/orders/settings').catch(() => null),
      ]);

      if (Array.isArray(prodsRes)) {
        // Filter out quarantined items or negative stock
        const available = prodsRes.filter((p) => {
          const qty = Number(p.stockQuantity !== undefined ? p.stockQuantity : (p.availableStock || 0));
          return qty > 0 && !p.isQuarantined;
        });
        setProducts(available);
      }

      if (companyRes && companyRes.name) {
        setStoreInfo({
          name: companyRes.name || 'Pharmacy Distribution Center',
          phone: companyRes.phone || '0300-0000000',
          address: companyRes.address || 'Wholesale Medicine Market',
          tagline: companyRes.tagline || 'Direct Order Booking Portal',
        });
      }

      if (settingsRes && typeof settingsRes === 'object') {
        setPortalSettings({
          showPrices: settingsRes.showPrices !== undefined ? Boolean(settingsRes.showPrices) : true,
          pricingMode: settingsRes.pricingMode || 'custom',
          flatDiscountPercent: Number(settingsRes.flatDiscountPercent || 0),
          customPrices: settingsRes.customPrices || {},
        });
      }
    } catch (err) {
      console.warn('Error loading products for portal:', err);
      showToast('Could not load product catalogue. Please check connection.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProductsAndSettings();
  }, []);

  // Compute effective price for a product based on owner settings
  const getProductPricing = (p) => {
    const basePrice = Number(p.tradePrice || p.retailPrice || 0);

    // 1. Check if owner set a specific custom rate for this item
    if (portalSettings.customPrices) {
      const cust = portalSettings.customPrices[p.id] || portalSettings.customPrices[p.productCode];
      if (cust && cust.rate !== undefined && cust.rate !== null && cust.rate !== '') {
        const rate = Number(cust.rate);
        if (rate > 0) {
          const disc = basePrice > 0 && rate < basePrice ? Math.round(((basePrice - rate) / basePrice) * 100) : 0;
          return { hasRate: true, basePrice, finalPrice: rate, discountPercent: disc };
        }
      } else if (cust && cust.discountPercent !== undefined && cust.discountPercent !== '' && Number(cust.discountPercent) > 0) {
        const disc = Number(cust.discountPercent);
        const rate = basePrice * (1 - disc / 100);
        return { hasRate: true, basePrice, finalPrice: rate, discountPercent: disc };
      }
    }

    // 2. Check if global flat discount mode is activated
    if (portalSettings.pricingMode === 'discount' && Number(portalSettings.flatDiscountPercent) > 0) {
      const disc = Math.max(0, Math.min(100, Number(portalSettings.flatDiscountPercent || 0)));
      const finalPrice = basePrice * (1 - disc / 100);
      return { hasRate: true, basePrice, finalPrice, discountPercent: disc };
    }

    // 3. Check if all standard rates mode is selected
    if (portalSettings.pricingMode === 'all_standard' && basePrice > 0) {
      return { hasRate: true, basePrice, finalPrice: basePrice, discountPercent: 0 };
    }

    // 4. Default: No custom rate given by owner for this item -> Show NO rate
    return { hasRate: false, basePrice, finalPrice: 0, discountPercent: 0 };
  };

  // Update order quantity
  const updateQty = (productId, delta) => {
    setOrderQuantities((prev) => {
      const current = prev[productId] || 0;
      const next = Math.max(0, current + delta);
      return { ...prev, [productId]: next };
    });
  };

  const setDirectQty = (productId, val) => {
    const num = Math.max(0, parseInt(val || 0, 10));
    setOrderQuantities((prev) => ({
      ...prev,
      [productId]: isNaN(num) ? 0 : num,
    }));
  };

  const clearCart = () => {
    setOrderQuantities({});
  };

  // Categories list with item counts
  const categoryCounts = useMemo(() => {
    const counts = { ALL: products.length };
    products.forEach((p) => {
      const cat = p.category || 'General';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [products]);

  const categories = useMemo(() => {
    return Object.keys(categoryCounts);
  }, [categoryCounts]);

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedCategory !== 'ALL' && (p.category || 'General') !== selectedCategory) return false;
      
      const currentQty = orderQuantities[p.id] || 0;
      if (filterInCartOnly && currentQty <= 0) return false;

      const pricing = getProductPricing(p);
      if (filterSpecialOnly && (!pricing.hasRate || pricing.discountPercent <= 0)) return false;

      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.productCode && String(p.productCode).toLowerCase().includes(q)) ||
        (p.genericName && p.genericName.toLowerCase().includes(q)) ||
        (p.brandName && p.brandName.toLowerCase().includes(q))
      );
    });
  }, [products, searchQuery, selectedCategory, filterInCartOnly, filterSpecialOnly, orderQuantities, portalSettings]);

  // Selected Order Items
  const selectedItems = useMemo(() => {
    return Object.entries(orderQuantities)
      .filter(([_, qty]) => qty > 0)
      .map(([productId, qty]) => {
        const prod = products.find((p) => String(p.id) === String(productId));
        const pricing = prod ? getProductPricing(prod) : { hasRate: false, basePrice: 0, finalPrice: 0, discountPercent: 0 };
        return {
          productId,
          productCode: prod?.productCode || '',
          productName: prod?.name || 'Medicine',
          genericName: prod?.genericName || '',
          packSize: prod?.packSize || prod?.unit || 'Box',
          unit: prod?.unit || 'Box',
          quantity: qty,
          hasRate: pricing.hasRate,
          basePrice: pricing.basePrice,
          stp: pricing.finalPrice,
          discountPercent: pricing.discountPercent,
        };
      });
  }, [orderQuantities, products, portalSettings]);

  const totalOrderUnits = useMemo(() => {
    return selectedItems.reduce((acc, curr) => acc + curr.quantity, 0);
  }, [selectedItems]);

  const pricedOrderAmount = useMemo(() => {
    return selectedItems.reduce((acc, curr) => acc + (curr.hasRate ? curr.quantity * curr.stp : 0), 0);
  }, [selectedItems]);

  const pricedItemsCount = useMemo(() => {
    return selectedItems.filter(it => it.hasRate).length;
  }, [selectedItems]);

  // Handle Order Submit
  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (selectedItems.length === 0) {
      showToast('Please select at least one medicine item.', 'error');
      return;
    }
    if (!customerName.trim()) {
      showToast('Please enter your Name or Store Name.', 'error');
      return;
    }
    if (!customerPhone.trim()) {
      showToast('Please enter your Contact Phone Number.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        bookerName: bookerName.trim() || 'Online Customer Portal',
        notes: notes.trim(),
        items: selectedItems,
        totalAmount: pricedOrderAmount,
      };

      const res = await apiClient.post('/orders', payload);
      if (res && res.success) {
        setOrderSuccess(res.order);
        setShowCheckoutModal(false);
        clearCart();
        setCustomerName('');
        setCustomerPhone('');
        setCustomerAddress('');
        setNotes('');
        showToast(`🎉 Order #${res.order.orderNo} placed successfully!`);
      }
    } catch (err) {
      console.error('Order submission error:', err);
      showToast('Failed to submit order. Please check network connection.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Generate WhatsApp Share Message
  const getWhatsAppShareLink = () => {
    if (!orderSuccess) return '';
    const phone = (storeInfo.phone || '').replace(/[^0-9]/g, '');
    let msg = `*NEW DIGITAL ORDER #${orderSuccess.orderNo}*\n`;
    msg += `--------------------------------\n`;
    msg += `👤 *Customer:* ${orderSuccess.customerName}\n`;
    if (orderSuccess.customerPhone) msg += `📞 *Phone:* ${orderSuccess.customerPhone}\n`;
    if (orderSuccess.customerAddress) msg += `📍 *Address:* ${orderSuccess.customerAddress}\n`;
    if (orderSuccess.bookerName) msg += `💼 *Booker:* ${orderSuccess.bookerName}\n`;
    msg += `--------------------------------\n`;
    msg += `*ORDER ITEMS:*\n`;
    if (Array.isArray(orderSuccess.items)) {
      orderSuccess.items.forEach((it, i) => {
        msg += `${i + 1}. ${it.productName} [Qty: ${it.quantity} ${it.unit || 'Pack'}]`;
        if (Number(it.stp) > 0) {
          msg += ` @ Rs. ${Number(it.stp).toFixed(2)}`;
        }
        msg += `\n`;
      });
    }
    msg += `--------------------------------\n`;
    msg += `📦 *Total Units:* ${orderSuccess.totalQty}\n`;
    if (Number(orderSuccess.totalAmount) > 0) {
      msg += `💰 *Est. Amount:* Rs. ${Number(orderSuccess.totalAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}\n`;
    }
    if (orderSuccess.notes) msg += `📝 *Notes:* ${orderSuccess.notes}\n`;
    msg += `--------------------------------\n`;
    msg += `Placed via ${storeInfo.name} Digital Portal`;

    return `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="min-h-screen bg-[#060b14] text-slate-100 flex flex-col font-sans select-none selection:bg-emerald-500 selection:text-slate-950">
      {/* Toast Notification */}
      {notification && (
        <div className={`fixed top-4 right-4 z-50 px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-bold font-mono border backdrop-blur-md animate-bounce ${
          notification.type === 'error'
            ? 'bg-rose-950/90 text-rose-200 border-rose-500'
            : 'bg-emerald-950/90 text-emerald-200 border-emerald-500'
        }`}>
          {notification.type === 'error' ? <AlertCircle className="w-4 h-4 text-rose-400" /> : <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
          <span>{notification.msg}</span>
        </div>
      )}

      {/* Modern Glassmorphism Hero Header Banner */}
      <header className="border-b border-slate-800/80 bg-[#091224]/90 backdrop-blur-xl sticky top-0 z-30 shadow-2xl">
        <div className="max-w-7xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 via-teal-500 to-cyan-500 text-slate-950 font-black text-2xl flex items-center justify-center shadow-lg shadow-emerald-500/25 shrink-0 border border-emerald-400/40">
              💊
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-black text-base sm:text-lg text-white tracking-tight">
                  {storeInfo.name}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-mono font-extrabold border border-emerald-500/30 flex items-center gap-1.5 shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  PORTAL ONLINE
                </span>
              </div>
              <p className="text-xs text-slate-400 flex items-center gap-3 flex-wrap mt-0.5">
                <span className="flex items-center gap-1">📍 {storeInfo.address}</span>
                {storeInfo.phone && <span className="flex items-center gap-1 font-mono text-cyan-400">📞 {storeInfo.phone}</span>}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Quick Refresh Button */}
            <button
              type="button"
              onClick={fetchProductsAndSettings}
              className="p-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-all cursor-pointer shadow-xs active:scale-95"
              title="Refresh product catalogue"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
            </button>

            {/* Cart Button with Live Pill */}
            <button
              type="button"
              onClick={() => {
                if (selectedItems.length > 0) setShowCheckoutModal(true);
                else showToast('Your cart is empty. Please add medicines first.', 'error');
              }}
              className={`px-4 py-2.5 rounded-xl font-black text-xs transition-all cursor-pointer flex items-center gap-2.5 border ${
                selectedItems.length > 0
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 border-emerald-400 shadow-lg shadow-emerald-500/30 active:scale-95'
                  : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              <ShoppingCart className="w-4 h-4" />
              <span>
                {selectedItems.length > 0
                  ? `ORDER (${selectedItems.length} ITEMS • ${totalOrderUnits} QTY)`
                  : 'CART (0)'}
              </span>
              {pricedOrderAmount > 0 && (
                <span className="px-2 py-0.5 rounded-lg bg-slate-950/80 text-emerald-300 font-mono font-black text-[11px]">
                  Rs. {pricedOrderAmount.toLocaleString('en-US', { minimumFractionDigits: 0 })}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 py-6 flex-1 w-full space-y-5">
        {/* Search, View Modes & Filter Bar */}
        <div className="bg-[#0b1426] border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-2xl space-y-4">
          <div className="flex flex-col sm:flex-row items-center gap-3">
            {/* Search Input */}
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Medicine Name, Formula / Generic, Item Code (e.g. Panadol, Cac 1000, Augmentin)..."
                className="w-full pl-10 pr-9 py-3 rounded-2xl bg-[#060c18] border border-slate-700/80 text-white placeholder-slate-500 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all shadow-inner"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 rounded-full text-xs font-bold cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Quick Toggle Filters */}
            <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
              {/* Special Rate Filter */}
              <button
                type="button"
                onClick={() => setFilterSpecialOnly(prev => !prev)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                  filterSpecialOnly
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-xs'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Flame className={`w-3.5 h-3.5 ${filterSpecialOnly ? 'text-amber-400' : 'text-slate-500'}`} />
                <span>Special Offers</span>
              </button>

              {/* In Cart Filter */}
              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterInCartOnly(prev => !prev)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                    filterInCartOnly
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-xs'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <ShoppingCart className="w-3.5 h-3.5 text-emerald-400" />
                  <span>In Cart ({selectedItems.length})</span>
                </button>
              )}

              {/* View Switcher (Grid vs Table) */}
              <div className="flex items-center bg-[#060c18] p-1 rounded-xl border border-slate-800 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="Grid Cards View"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="Compact Table View"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Category Filter Pills */}
          {categories.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-mono no-scrollbar">
              {categories.map((cat) => {
                const isSelected = selectedCategory === cat;
                const count = categoryCounts[cat] || 0;
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl font-bold uppercase transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 text-[11px] ${
                      isSelected
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                        : 'bg-slate-900/90 text-slate-400 hover:bg-slate-800 hover:text-white border border-slate-800'
                    }`}
                  >
                    <span>{cat}</span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-black ${
                      isSelected ? 'bg-emerald-950 text-emerald-200' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Product Catalogue Content */}
        {loading ? (
          <div className="bg-[#0b1426] border border-slate-800 rounded-3xl p-16 text-center text-slate-400 font-mono shadow-2xl space-y-3">
            <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="font-bold text-sm text-slate-300 font-sans">Connecting to live pharmacy catalog...</p>
            <p className="text-xs text-slate-500">Fetching latest pricing and inventory status</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-[#0b1426] border border-slate-800 rounded-3xl p-16 text-center text-slate-400 font-sans shadow-2xl space-y-3">
            <div className="text-4xl">🔍</div>
            <h3 className="font-extrabold text-base text-white">No Medicines Found</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              No products match your current search or category filter. Try clearing your filters or searching another keyword.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('ALL');
                setFilterSpecialOnly(false);
                setFilterInCartOnly(false);
              }}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : viewMode === 'grid' ? (
          /* 1. GRID CARDS VIEW */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredProducts.map((p) => {
              const currentQty = orderQuantities[p.id] || 0;
              const pricing = getProductPricing(p);

              return (
                <div
                  key={p.id}
                  className={`rounded-3xl border transition-all duration-200 p-4 flex flex-col justify-between gap-3 relative overflow-hidden group shadow-lg ${
                    currentQty > 0
                      ? 'bg-gradient-to-b from-[#092222] to-[#08171f] border-emerald-500/80 ring-2 ring-emerald-500/30 shadow-emerald-950/50'
                      : 'bg-[#091122] border-slate-800/90 hover:border-slate-700 hover:bg-[#0c162b]'
                  }`}
                >
                  {/* Top Header info */}
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <span className="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-lg bg-slate-950/80 text-emerald-400 border border-slate-800">
                        #{p.productCode || p.id.slice(-4)}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 bg-slate-800/60 px-2 py-0.5 rounded-lg">
                        {p.category || 'General'}
                      </span>
                    </div>

                    <h3 className="font-black text-sm text-white font-sans line-clamp-1 group-hover:text-emerald-300 transition-colors">
                      {p.name}
                    </h3>
                    
                    <p className="text-[11px] text-slate-400 font-sans line-clamp-1 mt-0.5">
                      {p.genericName || p.brandName || '—'}
                    </p>

                    {/* Metadata tags */}
                    <div className="flex items-center gap-2 mt-2 text-[10px] font-mono text-slate-400 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-slate-800/80 text-slate-300">
                        📦 {p.packSize || p.unit || '10x10'}
                      </span>
                      {p.expiryDate && (
                        <span className="px-2 py-0.5 rounded bg-slate-800/80 text-slate-400">
                          📅 {p.expiryDate.split('T')[0]}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Pricing & Stepper Section */}
                  <div className="pt-2 border-t border-slate-800/80 space-y-2.5">
                    {/* Rate Display */}
                    <div className="flex items-center justify-between">
                      <div>
                        {pricing.hasRate ? (
                          <div>
                            <div className="text-[10px] text-slate-400 uppercase font-bold">Portal Rate</div>
                            <div className="font-mono font-black text-base text-cyan-300">
                              Rs. {pricing.finalPrice.toFixed(2)}
                            </div>
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-500 font-mono italic">
                            Rate on bill
                          </div>
                        )}
                      </div>

                      {pricing.discountPercent > 0 && (
                        <div className="text-right">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                            {pricing.discountPercent}% OFF
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Quantity Stepper Controls */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-1 bg-slate-950/80 p-1 rounded-2xl border border-slate-800">
                        <button
                          type="button"
                          onClick={() => updateQty(p.id, -1)}
                          className={`w-8 h-8 rounded-xl font-black flex items-center justify-center transition-all cursor-pointer ${
                            currentQty > 0
                              ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-xs'
                              : 'bg-slate-800/50 text-slate-600'
                          }`}
                          disabled={currentQty <= 0}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>

                        <input
                          type="number"
                          min="0"
                          value={currentQty > 0 ? currentQty : ''}
                          onChange={(e) => setDirectQty(p.id, e.target.value)}
                          placeholder="0"
                          className={`flex-1 w-full text-center font-mono font-black text-xs py-1 rounded-lg focus:outline-none ${
                            currentQty > 0 ? 'text-emerald-300' : 'text-slate-400'
                          }`}
                        />

                        <button
                          type="button"
                          onClick={() => updateQty(p.id, 1)}
                          className="w-8 h-8 rounded-xl font-black bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-95"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Quick Presets (+5, +10) */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => updateQty(p.id, 5)}
                          className="px-2 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-mono font-bold cursor-pointer transition-colors"
                          title="Add 5 units"
                        >
                          +5
                        </button>
                        <button
                          type="button"
                          onClick={() => updateQty(p.id, 10)}
                          className="px-2 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-mono font-bold cursor-pointer transition-colors"
                          title="Add 10 units"
                        >
                          +10
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* 2. COMPACT TABLE VIEW */
          <div className="bg-[#091122] border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#060d1c] text-slate-300 font-bold uppercase text-[11px]">
                    <th className="py-3.5 px-3 text-center w-12">SR #</th>
                    <th className="py-3.5 px-3 w-20">CODE</th>
                    <th className="py-3.5 px-4">MEDICINE PRODUCT NAME</th>
                    <th className="py-3.5 px-4">GENERIC / FORMULA</th>
                    <th className="py-3.5 px-3">CATEGORY</th>
                    <th className="py-3.5 px-3">PACK SIZE</th>
                    <th className="py-3.5 px-3">EXPIRY</th>
                    <th className="py-3.5 px-3 text-right bg-blue-950/40 text-blue-300 w-36">SPECIAL RATE (Rs.)</th>
                    <th className="py-3.5 px-3 text-center bg-emerald-950/40 w-48">ORDER BOOKING QTY</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredProducts.map((p, idx) => {
                    const currentQty = orderQuantities[p.id] || 0;
                    const pricing = getProductPricing(p);
                    const isEven = idx % 2 === 0;

                    return (
                      <tr
                        key={p.id}
                        className={`transition-colors ${
                          currentQty > 0
                            ? 'bg-emerald-950/40 font-bold'
                            : isEven
                              ? 'bg-[#091122] hover:bg-slate-800/50'
                              : 'bg-[#070e1c] hover:bg-slate-800/50'
                        }`}
                      >
                        <td className="py-3 px-3 text-center text-slate-500 font-bold">
                          {idx + 1}
                        </td>

                        <td className="py-3 px-3 font-black text-emerald-400">
                          #{p.productCode || p.id.slice(-4)}
                        </td>

                        <td className="py-3 px-4">
                          <div className="font-extrabold text-sm text-white font-sans">
                            {p.name}
                          </div>
                          {p.brandName && (
                            <div className="text-[10px] text-slate-400">{p.brandName}</div>
                          )}
                        </td>

                        <td className="py-3 px-4 text-slate-300">
                          <span className="font-sans text-xs">{p.genericName || '—'}</span>
                        </td>

                        <td className="py-3 px-3 text-slate-400">
                          {p.category || 'General'}
                        </td>

                        <td className="py-3 px-3 text-slate-300 font-medium">
                          {p.packSize || p.unit || '10x10'}
                        </td>

                        <td className="py-3 px-3">
                          {p.expiryDate ? (
                            <span className="text-slate-300">
                              {p.expiryDate.split('T')[0]}
                            </span>
                          ) : (
                            <span className="text-slate-500">N/A</span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right bg-blue-950/20">
                          {pricing.hasRate ? (
                            <div>
                              <span className="font-black text-sm text-cyan-300">
                                Rs. {pricing.finalPrice.toFixed(2)}
                              </span>
                              {pricing.discountPercent > 0 && (
                                <div className="text-[10px] text-emerald-400 font-sans">
                                  <span className="line-through text-slate-500 mr-1">Rs. {pricing.basePrice.toFixed(2)}</span>
                                  <span className="bg-emerald-950 px-1 py-0.2 rounded font-bold">{pricing.discountPercent}% OFF</span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-600 font-bold text-sm">—</span>
                          )}
                        </td>

                        <td className="py-2.5 px-3 text-center bg-emerald-950/20">
                          <div className="flex items-center justify-center gap-1.5 max-w-[160px] mx-auto">
                            <button
                              type="button"
                              onClick={() => updateQty(p.id, -1)}
                              className={`w-7 h-7 rounded-lg font-black flex items-center justify-center transition-all cursor-pointer border ${
                                currentQty > 0
                                  ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-700'
                                  : 'bg-slate-800 text-slate-600 border-slate-700'
                              }`}
                              disabled={currentQty <= 0}
                            >
                              <Minus className="w-3 h-3" />
                            </button>

                            <input
                              type="number"
                              min="0"
                              value={currentQty > 0 ? currentQty : ''}
                              onChange={(e) => setDirectQty(p.id, e.target.value)}
                              placeholder="0"
                              className={`w-14 px-1 py-1 text-center font-mono font-black text-xs rounded-lg border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                                currentQty > 0
                                  ? 'bg-emerald-600 text-white border-emerald-700 shadow-md'
                                  : 'bg-slate-900 border-slate-700 text-slate-100'
                              }`}
                            />

                            <button
                              type="button"
                              onClick={() => updateQty(p.id, 1)}
                              className="w-7 h-7 rounded-lg font-black bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center transition-all cursor-pointer border border-emerald-700 shadow-md"
                            >
                              <Plus className="w-3 h-3" />
                            </button>

                            <button
                              type="button"
                              onClick={() => updateQty(p.id, 10)}
                              className="px-1.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold"
                              title="+10 units"
                            >
                              +10
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Floating Bottom Cart Drawer for Mobile & Desktop */}
        {selectedItems.length > 0 && (
          <div className="sticky bottom-4 z-40 bg-[#091428]/95 backdrop-blur-xl border-2 border-emerald-500/80 rounded-3xl p-4 sm:p-5 shadow-2xl shadow-emerald-950/60 flex flex-wrap items-center justify-between gap-4 font-mono animate-fadeIn">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-slate-950 flex items-center justify-center font-black text-2xl shadow-lg shadow-emerald-500/40 shrink-0">
                🛒
              </div>
              <div>
                <h4 className="font-black text-sm sm:text-base text-white font-sans flex items-center gap-2">
                  <span>{selectedItems.length} Products in Order</span>
                  <span className="text-emerald-400 font-mono">({totalOrderUnits} Units)</span>
                </h4>
                <p className="text-xs text-slate-300 font-sans mt-0.5">
                  {pricedOrderAmount > 0
                    ? `Estimated Total: Rs. ${pricedOrderAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} (${pricedItemsCount} items priced)`
                    : `Ready to send order to ${storeInfo.name}.`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={clearCart}
                className="px-4 py-2.5 rounded-2xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer transition-colors"
              >
                Clear Cart
              </button>

              <button
                type="button"
                onClick={() => setShowCheckoutModal(true)}
                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-sm shadow-xl shadow-emerald-500/30 transition-all cursor-pointer flex items-center gap-2 active:scale-95"
              >
                <Send className="w-4 h-4 text-slate-950" />
                <span>
                  CONFIRM & PLACE ORDER 🚀
                  {pricedOrderAmount > 0 && ` (Rs. ${Math.round(pricedOrderAmount).toLocaleString()})`}
                </span>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Checkout / Order Details Modal */}
      {showCheckoutModal && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#091428] border-2 border-emerald-500/80 rounded-3xl max-w-2xl w-full p-6 space-y-5 shadow-2xl text-xs font-mono max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-slate-950 flex items-center justify-center font-black text-xl shadow-lg">
                  🚀
                </div>
                <div>
                  <h3 className="font-black text-base uppercase text-white font-sans">
                    COMPLETE ORDER DETAILS
                  </h3>
                  <p className="text-[11px] text-slate-400 font-sans mt-0.5">
                    Order will be instantly transmitted to the billing counter.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCheckoutModal(false)}
                className="w-8 h-8 rounded-xl bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitOrder} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold mb-1 text-slate-300 text-[11px]">
                    Customer / Pharmacy / Doctor Name *
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Al-Madina Medicos / Dr. Tariq"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#060c18] border border-slate-700 text-white font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-300 text-[11px]">
                    Contact Phone Number (WhatsApp) *
                  </label>
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g. 0300-1234567"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#060c18] border border-slate-700 text-white font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-300 text-[11px]">
                    Delivery Address / Area
                  </label>
                  <input
                    type="text"
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="e.g. Saddar Bazaar, Shop #12"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#060c18] border border-slate-700 text-white font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-300 text-[11px]">
                    Booker / Reference Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={bookerName}
                    onChange={(e) => setBookerName(e.target.value)}
                    placeholder="e.g. Market Booker / Direct Order"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#060c18] border border-slate-700 text-white font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300 text-[11px]">
                  Special Delivery Instructions / Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Please deliver urgent before 5 PM"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#060c18] border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Order Items Table Summary */}
              <div className="space-y-2">
                <div className="font-bold flex items-center justify-between text-xs text-emerald-400 uppercase tracking-wider">
                  <span>Selected Products ({selectedItems.length} Items, {totalOrderUnits} Units)</span>
                  {pricedOrderAmount > 0 && (
                    <span className="font-mono">Est. Total: Rs. {pricedOrderAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                  )}
                </div>

                <div className="border border-slate-800 rounded-2xl max-h-48 overflow-y-auto bg-[#060c18]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-900/90 text-slate-300 text-[11px]">
                        <th className="py-2.5 px-3">Code</th>
                        <th className="py-2.5 px-3">Medicine</th>
                        <th className="py-2.5 px-3 text-center">Pack</th>
                        <th className="py-2.5 px-3 text-center bg-emerald-950/60 text-emerald-400 font-bold">Qty</th>
                        <th className="py-2.5 px-3 text-right text-cyan-300 font-bold">Rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {selectedItems.map((it) => (
                        <tr key={it.productId}>
                          <td className="py-2 px-3 font-bold text-emerald-400">#{it.productCode || it.productId.slice(-4)}</td>
                          <td className="py-2 px-3 font-bold text-white font-sans">{it.productName}</td>
                          <td className="py-2 px-3 text-center text-slate-400">{it.packSize}</td>
                          <td className="py-2 px-3 text-center font-black bg-emerald-950/40 text-emerald-400">
                            {it.quantity} {it.unit}
                          </td>
                          <td className="py-2 px-3 text-right font-black text-cyan-300">
                            {it.hasRate ? `Rs. ${(it.quantity * it.stp).toLocaleString('en-US', { minimumFractionDigits: 2 })}` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-between border-t border-slate-800 gap-3">
                <button
                  type="button"
                  onClick={() => setShowCheckoutModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 font-bold cursor-pointer transition-colors"
                >
                  Cancel / Back
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs cursor-pointer shadow-xl shadow-emerald-500/20 flex items-center gap-2 disabled:opacity-50 active:scale-95 transition-all"
                >
                  <Send className="w-4 h-4 text-slate-950" />
                  <span>{submitting ? 'Transmitting Order...' : 'SUBMIT ORDER NOW 🚀'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Success Screen Modal */}
      {orderSuccess && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-[#09152a] border-2 border-emerald-500 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl text-xs font-mono text-center">
            <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 text-slate-950 flex items-center justify-center mx-auto text-3xl font-black shadow-lg shadow-emerald-500/40 animate-bounce">
              ✓
            </div>

            <div>
              <h3 className="text-xl font-black uppercase text-emerald-400 font-sans tracking-tight">
                ORDER TRANSMITTED!
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Order Tracking ID: <strong className="text-white text-base">#{orderSuccess.orderNo}</strong>
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#060c18] border border-slate-800 text-left space-y-2 font-mono">
              <div className="flex justify-between">
                <span className="text-slate-400">Customer:</span>
                <strong className="text-white">{orderSuccess.customerName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Contact:</span>
                <strong className="text-white">{orderSuccess.customerPhone || 'N/A'}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Ordered:</span>
                <strong className="text-emerald-400">{orderSuccess.totalItems} Products ({orderSuccess.totalQty} Units)</strong>
              </div>
              {orderSuccess.totalAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400">Estimated Total:</span>
                  <strong className="text-cyan-400">Rs. {Number(orderSuccess.totalAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-400">Status:</span>
                <span className="text-amber-400 font-bold bg-amber-950/80 px-2 py-0.5 rounded border border-amber-800">
                  Received by Billing Counter
                </span>
              </div>
            </div>

            {/* Direct WhatsApp Share Button */}
            {storeInfo.phone && (
              <a
                href={getWhatsAppShareLink()}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3 rounded-2xl bg-[#25D366] hover:bg-[#20bd5a] text-slate-950 font-black text-xs shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <Share2 className="w-4 h-4" />
                <span>FORWARD TO STORE VIA WHATSAPP</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => setOrderSuccess(null)}
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-lg cursor-pointer transition-all uppercase tracking-wider"
            >
              Place Another Order
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

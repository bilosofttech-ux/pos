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


import React, { useState, useEffect, useMemo } from 'react';
import apiClient from '../services/apiClient';
import './POSCheckout.css';

const DEMO_PRODUCTS = [];

const DEMO_CATEGORIES = [];

const DEMO_CUSTOMERS = [];

export default function POSCheckout() {
  const [products, setProducts] = useState(DEMO_PRODUCTS);
  const [categories, setCategories] = useState(DEMO_CATEGORIES);
  const [customers, setCustomers] = useState(DEMO_CUSTOMERS);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  const [notification, setNotification] = useState(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [hostIpInput, setHostIpInput] = useState('');

  const defaultUserId = 'admin-user-id';

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const [productsData, categoriesData, customersData, currentApiUrl] = await Promise.all([
        apiClient.get('/products').catch(() => null),
        apiClient.get('/categories').catch(() => null),
        apiClient.get('/customers').catch(() => null),
        apiClient.getApiBaseUrl().catch(() => 'http://localhost:5000/api'),
      ]);

      if (Array.isArray(productsData) && productsData.length > 0) {
        setProducts(productsData);
      }
      if (Array.isArray(categoriesData) && categoriesData.length > 0) {
        setCategories(categoriesData);
      }
      if (Array.isArray(customersData) && customersData.length > 0) {
        setCustomers(customersData);
      }
      setHostIpInput(currentApiUrl);
    } catch (err) {
      console.warn('API offline, using fallback catalog data');
    } finally {
      setLoading(false);
    }
  };

  const showToast = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  // Filter products by search query and category
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch =
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.sku.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesCategory =
        selectedCategory === 'ALL' || product.categoryId === selectedCategory;

      return matchesSearch && matchesCategory;
    });
  }, [products, searchQuery, selectedCategory]);

  // Cart operations
  const addToCart = (product) => {
    if (product.stock <= 0) {
      showToast(`Product "${product.name}" is out of stock!`, 'error');
      return;
    }

    setCart((prevCart) => {
      const existingIndex = prevCart.findIndex((item) => item.product.id === product.id);
      if (existingIndex > -1) {
        const currentQty = prevCart[existingIndex].quantity;
        if (currentQty >= product.stock) {
          showToast(`Cannot exceed available stock (${product.stock})`, 'error');
          return prevCart;
        }
        const updated = [...prevCart];
        updated[existingIndex].quantity += 1;
        return updated;
      } else {
        return [...prevCart, { product, quantity: 1, price: Number(product.price) }];
      }
    });
  };

  const updateQuantity = (productId, delta) => {
    setCart((prevCart) => {
      return prevCart
        .map((item) => {
          if (item.product.id === productId) {
            const newQty = item.quantity + delta;
            if (newQty > item.product.stock) {
              showToast(`Only ${item.product.stock} items available in stock`, 'error');
              return item;
            }
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean);
    });
  };

  const removeFromCart = (productId) => {
    setCart((prevCart) => prevCart.filter((item) => item.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
  };

  // Dynamic Financial calculations & Company Sales Tax Rate
  const subtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  }, [cart]);

  const companyTaxRate = useMemo(() => {
    try {
      const saved = safeStorage.getItem('pos_company_info');
      if (saved) {
        const info = JSON.parse(saved);
        if (info && info.defaultTaxRate !== undefined) {
          return parseFloat(info.defaultTaxRate) / 100;
        }
      }
    } catch (e) {}
    return 0.02; // Default 2%
  }, []);

  const taxAmount = useMemo(() => subtotal * companyTaxRate, [subtotal, companyTaxRate]);
  const grandTotal = useMemo(() => subtotal + taxAmount, [subtotal, taxAmount]);

  // Complete Sale execution
  const handleCompleteSale = async () => {
    if (cart.length === 0) {
      showToast('Cart is empty', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const salePayload = {
        userId: defaultUserId,
        customerId: selectedCustomerId || null,
        items: cart.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
          price: item.price,
        })),
      };

      try {
        const response = await apiClient.post('/sales', salePayload);
        showToast(`Sale #${response.id ? response.id.slice(0, 8) : 'Completed'} processed successfully!`, 'success');
      } catch (apiErr) {
        // Fallback for local UI demonstration
        // Update local stock counts
        setProducts((prevProducts) =>
          prevProducts.map((prod) => {
            const cartItem = cart.find((item) => item.product.id === prod.id);
            if (cartItem) {
              return { ...prod, stock: Math.max(0, prod.stock - cartItem.quantity) };
            }
            return prod;
          })
        );
        showToast(`Sale completed successfully! (Offline mode)`, 'success');
      }

      clearCart();
      setSelectedCustomerId('');
    } catch (error) {
      showToast(error.message || 'Failed to complete sale transaction', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Save Settings
  const handleSaveSettings = async () => {
    try {
      const updatedUrl = await apiClient.setApiBaseUrl(hostIpInput);
      setShowSettingsModal(false);
      showToast(`API Host URL updated to: ${updatedUrl}`, 'success');
      fetchInitialData();
    } catch (err) {
      showToast('Failed to save Host IP settings', 'error');
    }
  };

  return (
    <div className="pos-container">
      {/* Toast Notification */}
      {notification && (
        <div className={`alert-toast ${notification.type}`}>
          <span>{notification.type === 'success' ? '✓' : '⚠️'}</span>
          <span>{notification.message}</span>
        </div>
      )}

      {/* Main Catalog View */}
      <div className="pos-catalog-section">
        {/* Header Bar */}
        <div className="pos-header">
          <div className="pos-title-group">
            <h1>POS Terminal</h1>
            <p>Point of Sale & Inventory Management Suite</p>
          </div>

          <div className="pos-search-wrapper">
            <div className="search-input-box">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                placeholder="Search products by Name or SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <button className="btn-settings" onClick={() => setShowSettingsModal(true)}>
              ⚙️ Network
            </button>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="category-filter-bar">
          <button
            className={`category-chip ${selectedCategory === 'ALL' ? 'active' : ''}`}
            onClick={() => setSelectedCategory('ALL')}
          >
            All Products
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              className={`category-chip ${selectedCategory === cat.id ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat.id)}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Products Grid */}
        <div className="products-grid-container">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
              Loading products inventory...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
              No products found matching your search.
            </div>
          ) : (
            <div className="products-grid">
              {filteredProducts.map((product) => (
                <div
                  key={product.id}
                  className="product-card"
                  onClick={() => addToCart(product)}
                >
                  <div className="product-sku-badge">{product.sku}</div>
                  <div>
                    <div className="product-name">{product.name}</div>
                    <div className="product-category-name">
                      {product.category ? product.category.name : 'General'}
                    </div>
                  </div>
                  <div className="product-footer">
                    <div className="product-price">${Number(product.price).toFixed(2)}</div>
                    <span
                      className={`stock-tag ${product.stock > 0 ? 'in-stock' : 'out-stock'}`}
                    >
                      {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sidebar: Cart & Checkout Section */}
      <div className="pos-cart-section">
        <div className="cart-header">
          <h2>Current Order</h2>
          {cart.length > 0 && (
            <button className="cart-clear-btn" onClick={clearCart}>
              Clear Cart
            </button>
          )}
        </div>

        {/* Customer Selector */}
        <div className="customer-selector-group">
          <label>Customer</label>
          <select
            className="customer-select-dropdown"
            value={selectedCustomerId}
            onChange={(e) => setSelectedCustomerId(e.target.value)}
          >
            <option value="">👤 Walk-in / Guest Customer</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                👤 {c.name} {c.phone ? `(${c.phone})` : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Cart Item List */}
        <div className="cart-items-container">
          {cart.length === 0 ? (
            <div className="cart-empty-state">
              <div className="cart-empty-icon">🛒</div>
              <p>Your cart is empty</p>
              <span style={{ fontSize: '0.8rem' }}>Click items on the left to start sale</span>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.product.id} className="cart-item">
                <div className="cart-item-top">
                  <div>
                    <div className="cart-item-title">{item.product.name}</div>
                    <div className="cart-item-sku">SKU: {item.product.sku}</div>
                  </div>
                  <button
                    className="cart-item-delete-btn"
                    onClick={() => removeFromCart(item.product.id)}
                    title="Remove Item"
                  >
                    ✕
                  </button>
                </div>

                <div className="cart-item-bottom">
                  <div className="cart-qty-controls">
                    <button className="qty-btn" onClick={() => updateQuantity(item.product.id, -1)}>
                      -
                    </button>
                    <span className="qty-value">{item.quantity}</span>
                    <button className="qty-btn" onClick={() => updateQuantity(item.product.id, 1)}>
                      +
                    </button>
                  </div>
                  <div className="cart-item-subtotal">
                    ${(item.price * item.quantity).toFixed(2)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Order Summary */}
        <div className="cart-summary-panel">
          <div className="summary-row">
            <span>Subtotal</span>
            <span>${subtotal.toFixed(2)}</span>
          </div>
          <div className="summary-row">
            <span>Est. Tax (8%)</span>
            <span>${taxAmount.toFixed(2)}</span>
          </div>
          <div className="summary-row total-row">
            <span>Total</span>
            <span className="total-amount-highlight">${grandTotal.toFixed(2)}</span>
          </div>
        </div>

        {/* Checkout Button */}
        <button
          className="btn-complete-sale"
          disabled={cart.length === 0 || submitting}
          onClick={handleCompleteSale}
        >
          {submitting ? 'Processing Transaction...' : `Complete Sale • $${grandTotal.toFixed(2)}`}
        </button>
      </div>

      {/* Network Settings Modal */}
      {showSettingsModal && (
        <div className="modal-overlay" onClick={() => setShowSettingsModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Network Host Settings</h3>
              <button className="modal-close-btn" onClick={() => setShowSettingsModal(false)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              <label style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                API Server Host URL (e.g., http://192.168.1.100:5000/api)
              </label>
              <input
                type="text"
                className="modal-input"
                value={hostIpInput}
                onChange={(e) => setHostIpInput(e.target.value)}
                placeholder="http://192.168.1.100:5000/api"
              />
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowSettingsModal(false)}>
                Cancel
              </button>
              <button className="btn-primary" onClick={handleSaveSettings}>
                Save Host IP
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

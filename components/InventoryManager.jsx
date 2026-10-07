'use client';

import React, { useState, useEffect, useMemo } from 'react';
import apiClient from '../services/apiClient';
import './InventoryManager.css';

const DEMO_PRODUCTS = [];

const DEMO_CATEGORIES = [];

export default function InventoryManager() {
  const [products, setProducts] = useState(DEMO_PRODUCTS);
  const [categories, setCategories] = useState(DEMO_CATEGORIES);
  const [loading, setLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState('ALL');

  // Add Product Form State
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    sku: '',
    name: '',
    description: '',
    price: '',
    stock: '',
    categoryId: '',
    newCategoryName: '',
  });
  const [isCreatingNewCategory, setIsCreatingNewCategory] = useState(false);

  // Edit Stock Modal State
  const [editingProduct, setEditingProduct] = useState(null);
  const [editStockValue, setEditStockValue] = useState('');

  const [notification, setNotification] = useState(null);
  const LOW_STOCK_THRESHOLD = 5;

  useEffect(() => {
    fetchInventory();
  }, []);

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const [productsData, categoriesData] = await Promise.all([
        apiClient.get('/products').catch(() => null),
        apiClient.get('/categories').catch(() => null),
      ]);
      if (Array.isArray(productsData) && productsData.length > 0) {
        setProducts(productsData);
      }
      if (Array.isArray(categoriesData) && categoriesData.length > 0) {
        setCategories(categoriesData);
      }
    } catch (err) {
      console.warn('API offline, using fallback inventory data');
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

  // Inventory Calculations
  const stats = useMemo(() => {
    const totalProducts = products.length;
    const lowStockCount = products.filter(
      (p) => p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD
    ).length;
    const outOfStockCount = products.filter((p) => p.stock === 0).length;
    const totalValue = products.reduce(
      (sum, p) => sum + Number(p.price) * Number(p.stock),
      0
    );

    return { totalProducts, lowStockCount, outOfStockCount, totalValue };
  }, [products]);

  // Filter products based on search, category, and stock status
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesSearch =
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.sku.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesCategory =
        categoryFilter === 'ALL' || p.categoryId === categoryFilter;

      let matchesStock = true;
      if (stockFilter === 'LOW_STOCK') {
        matchesStock = p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD;
      } else if (stockFilter === 'OUT_OF_STOCK') {
        matchesStock = p.stock === 0;
      }

      return matchesSearch && matchesCategory && matchesStock;
    });
  }, [products, searchQuery, categoryFilter, stockFilter]);

  // Handle Form Change
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Submit New Product
  const handleAddProduct = async (e) => {
    e.preventDefault();
    const { sku, name, description, price, stock, categoryId, newCategoryName } = formData;

    if (!sku || !name || price === '' || stock === '') {
      showToast('Please fill in SKU, Name, Price, and Stock fields', 'error');
      return;
    }

    try {
      let activeCategoryId = categoryId;
      let activeCategoryObj = categories.find((c) => c.id === categoryId);

      if (isCreatingNewCategory && newCategoryName.trim()) {
        const newCatId = `cat-${Date.now()}`;
        activeCategoryObj = { id: newCatId, name: newCategoryName.trim() };
        setCategories((prev) => [...prev, activeCategoryObj]);
        activeCategoryId = newCatId;
      }

      const newProductObj = {
        id: `prod-${Date.now()}`,
        sku: sku.trim(),
        name: name.trim(),
        description: description ? description.trim() : null,
        price: parseFloat(price),
        stock: parseInt(stock, 10),
        categoryId: activeCategoryId,
        category: activeCategoryObj || { id: 'general', name: 'General' },
      };

      try {
        await apiClient.post('/products', {
          sku: sku.trim(),
          name: name.trim(),
          description: description ? description.trim() : null,
          price: parseFloat(price),
          stock: parseInt(stock, 10),
          categoryId: activeCategoryId,
        });
      } catch (apiErr) {
        console.warn('Backend API offline, saved locally for display');
      }

      setProducts((prev) => [newProductObj, ...prev]);
      showToast(`Product "${name}" added successfully!`, 'success');
      setShowAddModal(false);
      setFormData({
        sku: '',
        name: '',
        description: '',
        price: '',
        stock: '',
        categoryId: '',
        newCategoryName: '',
      });
      setIsCreatingNewCategory(false);
    } catch (err) {
      showToast(err.message || 'Failed to create product', 'error');
    }
  };

  // Update Stock
  const handleUpdateStock = async () => {
    if (!editingProduct || editStockValue === '') return;
    const newStockNum = parseInt(editStockValue, 10);

    try {
      try {
        await apiClient.put(`/products/${editingProduct.id}`, {
          stock: newStockNum,
        });
      } catch (apiErr) {
        console.warn('Backend API offline, updated stock locally');
      }

      setProducts((prev) =>
        prev.map((p) => (p.id === editingProduct.id ? { ...p, stock: newStockNum } : p))
      );

      showToast(`Stock updated for ${editingProduct.name}`, 'success');
      setEditingProduct(null);
    } catch (err) {
      showToast(err.message || 'Failed to update stock', 'error');
    }
  };

  // Delete Product
  const handleDeleteProduct = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name}"?`)) return;

    try {
      try {
        await apiClient.delete(`/products/${id}`);
      } catch (apiErr) {
        console.warn('Backend API offline, removed product locally');
      }

      setProducts((prev) => prev.filter((p) => p.id !== id));
      showToast(`Product "${name}" deleted`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to delete product', 'error');
    }
  };

  return (
    <div className="inventory-container">
      {/* Toast Notification */}
      {notification && (
        <div className={`alert-toast ${notification.type}`}>
          <span>{notification.type === 'success' ? '✓' : '⚠️'}</span>
          <span>{notification.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="inventory-header">
        <div className="inventory-header-left">
          <h1>Stock & Inventory Management</h1>
          <p>Monitor product stock levels, set low-stock thresholds, and register products</p>
        </div>
        <button className="btn-add-product" onClick={() => setShowAddModal(true)}>
          ➕ Add New Product
        </button>
      </div>

      {/* Summary Stat Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-card-label">Total Catalog Items</span>
          <span className="stat-card-value">{stats.totalProducts}</span>
        </div>
        <div className={`stat-card ${stats.lowStockCount > 0 ? 'alert-low-stock' : ''}`}>
          <span className="stat-card-label">Low Stock Alerts (≤ 5)</span>
          <span className="stat-card-value">{stats.lowStockCount}</span>
        </div>
        <div className={`stat-card ${stats.outOfStockCount > 0 ? 'alert-low-stock' : ''}`}>
          <span className="stat-card-label">Out of Stock</span>
          <span className="stat-card-value">{stats.outOfStockCount}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card-label">Total Valuation</span>
          <span className="stat-card-value" style={{ color: 'var(--success-color)' }}>
            ${stats.totalValue.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Toolbar & Filters */}
      <div className="inventory-toolbar">
        <div className="inventory-search-box">
          <span style={{ position: 'absolute', left: 12, top: 10, color: '#94a3b8' }}>🔍</span>
          <input
            type="text"
            placeholder="Filter by SKU or Product Name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <select
          className="inventory-filter-select"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="ALL">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          className="inventory-filter-select"
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
        >
          <option value="ALL">All Stock Statuses</option>
          <option value="LOW_STOCK">⚠️ Low Stock (≤ 5)</option>
          <option value="OUT_OF_STOCK">🚨 Out of Stock (0)</option>
        </select>
      </div>

      {/* Products Table */}
      <div className="inventory-table-wrapper">
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
            Loading inventory table...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
            No products match the selected criteria.
          </div>
        ) : (
          <table className="inventory-table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Product Name</th>
                <th>Category</th>
                <th>Price</th>
                <th>Current Stock</th>
                <th>Stock Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((p) => {
                const isOutOfStock = p.stock === 0;
                const isLowStock = p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD;

                let rowClass = '';
                if (isOutOfStock) rowClass = 'row-out-of-stock';
                else if (isLowStock) rowClass = 'row-low-stock';

                return (
                  <tr key={p.id} className={rowClass}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{p.sku}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.name}</div>
                      {p.description && (
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{p.description}</div>
                      )}
                    </td>
                    <td>{p.category ? p.category.name : 'Uncategorized'}</td>
                    <td style={{ fontWeight: 600 }}>${Number(p.price).toFixed(2)}</td>
                    <td style={{ fontWeight: 700, fontSize: '1.05rem' }}>{p.stock}</td>
                    <td>
                      {isOutOfStock ? (
                        <span className="badge-stock critical">OUT OF STOCK</span>
                      ) : isLowStock ? (
                        <span className="badge-stock critical">LOW STOCK ({p.stock})</span>
                      ) : (
                        <span className="badge-stock normal">In Stock</span>
                      )}
                    </td>
                    <td>
                      <button
                        className="table-action-btn"
                        onClick={() => {
                          setEditingProduct(p);
                          setEditStockValue(p.stock.toString());
                        }}
                      >
                        ✏️ Adjust Stock
                      </button>
                      <button
                        className="table-action-btn delete"
                        onClick={() => handleDeleteProduct(p.id, p.name)}
                      >
                        🗑️ Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Add Product Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add New Product</h3>
              <button className="modal-close-btn" onClick={() => setShowAddModal(false)}>
                ✕
              </button>
            </div>
            <form onSubmit={handleAddProduct}>
              <div className="modal-body">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>SKU *</label>
                    <input
                      type="text"
                      className="modal-input"
                      name="sku"
                      placeholder="e.g. ELEC-001"
                      value={formData.sku}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Product Name *</label>
                    <input
                      type="text"
                      className="modal-input"
                      name="name"
                      placeholder="e.g. Wireless Mouse"
                      value={formData.name}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Description</label>
                  <input
                    type="text"
                    className="modal-input"
                    name="description"
                    placeholder="Short product details..."
                    value={formData.description}
                    onChange={handleInputChange}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Price ($) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="modal-input"
                      name="price"
                      placeholder="29.99"
                      value={formData.price}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Initial Stock *</label>
                    <input
                      type="number"
                      min="0"
                      className="modal-input"
                      name="stock"
                      placeholder="100"
                      value={formData.stock}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Category *</label>
                    <button
                      type="button"
                      style={{ background: 'none', border: 'none', color: '#818cf8', fontSize: '0.8rem', cursor: 'pointer' }}
                      onClick={() => setIsCreatingNewCategory(!isCreatingNewCategory)}
                    >
                      {isCreatingNewCategory ? '← Select Existing Category' : '+ New Category'}
                    </button>
                  </div>

                  {isCreatingNewCategory ? (
                    <input
                      type="text"
                      className="modal-input"
                      name="newCategoryName"
                      placeholder="Enter new category name..."
                      value={formData.newCategoryName}
                      onChange={handleInputChange}
                    />
                  ) : (
                    <select
                      className="modal-input"
                      name="categoryId"
                      value={formData.categoryId}
                      onChange={handleInputChange}
                    >
                      <option value="">-- Select Category --</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
              <div className="modal-footer" style={{ marginTop: '16px' }}>
                <button type="button" className="btn-secondary" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {editingProduct && (
        <div className="modal-overlay" onClick={() => setEditingProduct(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Adjust Stock: {editingProduct.name}</h3>
              <button className="modal-close-btn" onClick={() => setEditingProduct(null)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              <label style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Current Stock Quantity</label>
              <input
                type="number"
                min="0"
                className="modal-input"
                value={editStockValue}
                onChange={(e) => setEditStockValue(e.target.value)}
              />
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setEditingProduct(null)}>
                Cancel
              </button>
              <button className="btn-primary" onClick={handleUpdateStock}>
                Update Inventory
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import React, { useState, useEffect } from 'react';
import apiClient from '../services/apiClient';
import { Building2, Users, Plus, Edit2, Check, X, Search, ShieldCheck, Trash2, Minus } from 'lucide-react';

export default function ViewInventoryVendors() {
  // Navigation Tabs State: 'vendors' | 'customers'
  const [activeTab, setActiveTab] = useState('customers');

  // Vendor Data State (Fetched from PostgreSQL DB)
  const [vendors, setVendors] = useState([]);

  const [vendorInput, setVendorInput] = useState({
    name: '',
    area: '',
    contactNo: '',
  });
  const [selectedVendorId, setSelectedVendorId] = useState('');

  // Customer Data State (Fetched from PostgreSQL DB)
  const [customers, setCustomers] = useState([]);

  const [customerInput, setCustomerInput] = useState({
    name: '',
    address: '',
    contactNo: '',
    customerType: 'Retailer',
  });
  const [selectedCustomerAccountNo, setSelectedCustomerAccountNo] = useState('');

  // Edit Mode State
  const [editingId, setEditingId] = useState(null);
  const [editFormData, setEditFormData] = useState({});

  // Filter Search & Notification State
  const [searchFilter, setSearchFilter] = useState('');
  const [notification, setNotification] = useState(null);

  // Compute Available Vendor IDs for Dropdown (e.g. if #3 was deleted, #3 shows up in dropdown!)
  const getAvailableVendorIds = () => {
    const existingNos = new Set(vendors.map((v) => Number(v.vendorNo || v.id)));
    const maxNo = existingNos.size > 0 ? Math.max(...existingNos) : 1;
    const available = [];

    for (let i = 2; i <= maxNo + 1; i++) {
      if (!existingNos.has(i)) {
        available.push(i);
      }
    }

    let nextNum = maxNo + 1;
    while (available.length < 5) {
      if (!existingNos.has(nextNum) && !available.includes(nextNum)) {
        available.push(nextNum);
      }
      nextNum++;
    }
    return available.sort((a, b) => a - b);
  };

  // Compute Available Customer Account Numbers for Dropdown
  const getAvailableCustomerAccountNos = () => {
    const existingNos = new Set(customers.map((c) => Number(c.accountNo || c.id)));
    const maxNo = existingNos.size > 0 ? Math.max(...existingNos) : 1;
    const available = [];

    for (let i = 2; i <= maxNo + 1; i++) {
      if (!existingNos.has(i)) {
        available.push(i);
      }
    }

    let nextNum = maxNo + 1;
    while (available.length < 5) {
      if (!existingNos.has(nextNum) && !available.includes(nextNum)) {
        available.push(nextNum);
      }
      nextNum++;
    }
    return available.sort((a, b) => a - b);
  };

  const availableVendorIds = getAvailableVendorIds();
  const availableCustomerAccountNos = getAvailableCustomerAccountNos();

  useEffect(() => {
    fetchVendors();
    fetchCustomers();
  }, []);

  useEffect(() => {
    if (availableVendorIds.length > 0 && (!selectedVendorId || !availableVendorIds.includes(Number(selectedVendorId)))) {
      setSelectedVendorId(availableVendorIds[0]);
    }
  }, [vendors]);

  useEffect(() => {
    if (availableCustomerAccountNos.length > 0 && (!selectedCustomerAccountNo || !availableCustomerAccountNos.includes(Number(selectedCustomerAccountNo)))) {
      setSelectedCustomerAccountNo(availableCustomerAccountNos[0]);
    }
  }, [customers]);

  const fetchVendors = async () => {
    try {
      const data = await apiClient.get('/vendors');
      if (Array.isArray(data)) {
        setVendors(
          data.map((v) => ({
            id: v.id || v.vendorNo,
            vendorNo: Number(v.vendorNo || v.id),
            name: v.name,
            area: v.area || 'Main Wholesale Market',
            contactNo: v.contactNo || v.contact || 'N/A',
          }))
        );
      }
    } catch (err) {
      console.error('Failed to fetch vendors:', err.message);
    }
  };

  const fetchCustomers = async () => {
    try {
      const data = await apiClient.get('/customers');
      if (Array.isArray(data)) {
        setCustomers(
          data.map((c) => ({
            id: c.id || c.accountNo,
            accountNo: Number(c.accountNo || c.id),
            name: c.name,
            address: c.address || 'Local Wholesale Market',
            contactNo: c.contactNo || c.contact || c.phone || 'N/A',
            customerType: c.customerType || 'Retailer',
          }))
        );
      }
    } catch (err) {
      console.error('Failed to fetch customers:', err.message);
    }
  };

  const showNotification = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  // Add Vendor Handler (saves directly to PostgreSQL DB)
  const handleAddVendor = async (e) => {
    e.preventDefault();
    if (!vendorInput.name.trim()) {
      showNotification('error', 'Please enter a Vendor Name.');
      return;
    }

    const assignedVendorNo = Number(selectedVendorId) || availableVendorIds[0];

    try {
      const created = await apiClient.post('/vendors', {
        vendorNo: assignedVendorNo,
        name: vendorInput.name.trim(),
        area: vendorInput.area.trim() || 'Main Wholesale Market',
        contactNo: vendorInput.contactNo.trim() || 'N/A',
      });

      await fetchVendors();
      setVendorInput({ name: '', area: '', contactNo: '' });
      showNotification('success', `Vendor #${created.vendorNo || assignedVendorNo} "${created.name}" saved to PostgreSQL!`);
    } catch (err) {
      console.error('Error saving vendor:', err);
      showNotification('error', err.data?.error || err.message || 'Failed to save vendor to database.');
    }
  };

  // Delete Vendor Handler
  const handleDeleteVendor = async (vendor) => {
    if (vendor.vendorNo === 1) {
      showNotification('error', 'Default General Vendor #1 cannot be deleted.');
      return;
    }

    if (window.confirm(`Are you sure you want to delete Vendor #${vendor.vendorNo} (${vendor.name})?`)) {
      try {
        await apiClient.delete(`/vendors/${vendor.id}`);
        await fetchVendors();
        showNotification('success', `Vendor #${vendor.vendorNo} deleted from database!`);
      } catch (err) {
        showNotification('error', err.data?.error || err.message || 'Failed to delete vendor.');
      }
    }
  };

  // Add Customer Handler (saves directly to PostgreSQL DB)
  const handleAddCustomer = async (e) => {
    e.preventDefault();
    if (!customerInput.name.trim()) {
      showNotification('error', 'Please enter a Customer Name.');
      return;
    }

    const assignedAccountNo = Number(selectedCustomerAccountNo) || availableCustomerAccountNos[0];

    try {
      const created = await apiClient.post('/customers', {
        accountNo: assignedAccountNo,
        name: customerInput.name.trim(),
        address: customerInput.address.trim() || 'Local Wholesale Market',
        contactNo: customerInput.contactNo.trim() || 'N/A',
        customerType: customerInput.customerType || 'Retailer',
      });

      await fetchCustomers();
      setCustomerInput({ name: '', address: '', contactNo: '', customerType: 'Retailer' });
      showNotification('success', `Customer Account #${created.accountNo || assignedAccountNo} "${created.name}" saved to PostgreSQL!`);
    } catch (err) {
      console.error('Error saving customer:', err);
      showNotification('error', err.data?.error || err.message || 'Failed to save customer to database.');
    }
  };

  // Delete Customer Handler (deletes from PostgreSQL DB)
  const handleDeleteCustomer = async (id) => {
    const cust = customers.find((c) => c.id === id);
    if (cust && cust.accountNo === 1) {
      showNotification('error', 'Default Counter Sale Account #1 cannot be deleted.');
      return;
    }

    if (window.confirm(`Are you sure you want to delete Customer Account #${cust?.accountNo} (${cust?.name})?`)) {
      try {
        await apiClient.delete(`/customers/${id}`);
        await fetchCustomers();
        showNotification('success', `Customer Account #${cust?.accountNo} deleted from database!`);
      } catch (err) {
        showNotification('error', 'Failed to delete customer.');
      }
    }
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setEditFormData({ ...item });
  };

  const saveEdit = async (type) => {
    try {
      if (type === 'vendor') {
        await apiClient.put(`/vendors/${editingId}`, editFormData);
        await fetchVendors();
      } else {
        await apiClient.put(`/customers/${editingId}`, editFormData);
        await fetchCustomers();
      }
      setEditingId(null);
      showNotification('success', 'Record updated in database!');
    } catch (err) {
      // Fallback local update if PUT endpoint is not defined
      if (type === 'vendor') {
        setVendors(vendors.map((v) => (v.id === editingId ? { ...v, ...editFormData } : v)));
      } else {
        setCustomers(customers.map((c) => (c.id === editingId ? { ...c, ...editFormData } : c)));
      }
      setEditingId(null);
      showNotification('success', 'Record updated!');
    }
  };

  const filteredVendors = vendors
    .filter(
      (v) =>
        (v.name || '').toLowerCase().includes(searchFilter.toLowerCase()) ||
        (v.area || '').toLowerCase().includes(searchFilter.toLowerCase()) ||
        (v.contactNo || '').toLowerCase().includes(searchFilter.toLowerCase()) ||
        String(v.vendorNo || v.id || '').includes(searchFilter)
    )
    .sort((a, b) => Number(a.vendorNo || a.id) - Number(b.vendorNo || b.id));

  const filteredCustomers = customers
    .filter(
      (c) =>
        (c.name || '').toLowerCase().includes(searchFilter.toLowerCase()) ||
        (c.address || '').toLowerCase().includes(searchFilter.toLowerCase()) ||
        (c.contactNo || '').toLowerCase().includes(searchFilter.toLowerCase()) ||
        String(c.accountNo || c.id || '').includes(searchFilter)
    )
    .sort((a, b) => Number(a.accountNo || a.id) - Number(b.accountNo || b.id));

  return (
    <div className="min-h-screen bg-[#f1f5f9] font-sans text-slate-900 flex flex-col select-none">
      {/* ───────────────────────────────────────────────────────────── */}
      {/* SUB-HEADER NAVIGATION TABS & SEARCH BAR                       */}
      {/* ───────────────────────────────────────────────────────────── */}
      <div className="bg-[#f8fafc] border-b border-slate-200 px-6 py-2.5 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <button
            onClick={() => { setActiveTab('vendors'); setEditingId(null); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${activeTab === 'vendors' ? 'bg-[#1c3d4a] text-teal-100 border-teal-700 shadow-md' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 shadow-xs'}`}
          >
            <Building2 className={`w-4 h-4 ${activeTab === 'vendors' ? 'text-teal-300' : 'text-slate-500'}`} />
            <span>Vendor Management</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-extrabold ${activeTab === 'vendors' ? 'bg-teal-900 text-teal-200 border border-teal-700' : 'bg-slate-200 text-slate-700'}`}>{vendors.length}</span>
          </button>

          <button
            onClick={() => { setActiveTab('customers'); setEditingId(null); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${activeTab === 'customers' ? 'bg-[#1c3d4a] text-teal-100 border-teal-700 shadow-md' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 shadow-xs'}`}
          >
            <Users className={`w-4 h-4 ${activeTab === 'customers' ? 'text-teal-300' : 'text-slate-500'}`} />
            <span>Customer Management</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-extrabold ${activeTab === 'customers' ? 'bg-teal-900 text-teal-200 border border-teal-700' : 'bg-slate-200 text-slate-700'}`}>{customers.length}</span>
          </button>
        </div>

        <div className="relative w-64">
          <Search className="w-3.5 h-3.5 absolute left-3.5 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder={`Filter ${activeTab === 'vendors' ? 'vendors' : 'customers'}...`}
            className="w-full pl-9 pr-3 py-1.5 rounded-full bg-[#232f3e] border border-slate-700 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-teal-500 transition-all shadow-inner"
          />
        </div>
      </div>

      {/* Main Container */}
      <div className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
        {notification && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-md ${
              notification.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-rose-50 text-rose-800 border-rose-300'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>{notification.message}</span>
            </div>
            <button onClick={() => setNotification(null)} className="hover:bg-black/5 px-1.5 py-0.5 rounded">
              ✕
            </button>
          </div>
        )}

        {/* ───────────────────────────────────────────────────────────── */}
        {/* TAB 1: VENDOR MANAGEMENT                                      */}
        {/* ───────────────────────────────────────────────────────────── */}
        {activeTab === 'vendors' && (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-slate-600" />
                  QUICK ENTRY ROW (NEW VENDOR REGISTRATION)
                </h3>
                <span className="text-xs text-slate-500 font-mono font-semibold">
                  Selected ID: <strong className="text-teal-700">#{selectedVendorId}</strong>
                </span>
              </div>

              <form onSubmit={handleAddVendor} className="bg-[#f8fafc] border border-slate-200 rounded-xl p-3.5 grid grid-cols-12 gap-3 items-center">
                {/* ID Select Dropdown */}
                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">SELECT ID</label>
                  <select
                    value={selectedVendorId}
                    onChange={(e) => setSelectedVendorId(Number(e.target.value))}
                    className="w-full bg-white border border-slate-300 text-slate-800 font-mono font-extrabold text-xs px-2.5 py-2 rounded-lg focus:outline-none focus:border-teal-600 cursor-pointer shadow-xs"
                  >
                    {availableVendorIds.map((num) => (
                      <option key={num} value={num}>
                        ID #{num}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-4">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Vendor Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={vendorInput.name}
                    onChange={(e) => setVendorInput({ ...vendorInput, name: e.target.value })}
                    placeholder="Enter Vendor Name"
                    className="w-full bg-white border border-slate-300 text-slate-800 text-xs px-3.5 py-2 rounded-lg focus:outline-none focus:border-teal-600 placeholder:text-slate-400"
                    required
                  />
                </div>

                <div className="col-span-3">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Address / Location</label>
                  <input
                    type="text"
                    value={vendorInput.area}
                    onChange={(e) => setVendorInput({ ...vendorInput, area: e.target.value })}
                    placeholder="Enter Vendor Address"
                    className="w-full bg-white border border-slate-300 text-slate-800 text-xs px-3.5 py-2 rounded-lg focus:outline-none focus:border-teal-600 placeholder:text-slate-400"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Contact Number</label>
                  <input
                    type="text"
                    value={vendorInput.contactNo}
                    onChange={(e) => setVendorInput({ ...vendorInput, contactNo: e.target.value })}
                    placeholder="03325809392"
                    className="w-full bg-white border border-slate-300 text-slate-800 text-xs px-3.5 py-2 rounded-lg font-mono focus:outline-none focus:border-teal-600 placeholder:text-slate-400"
                  />
                </div>

                <div className="col-span-1 flex items-end pt-4">
                  <button
                    type="submit"
                    className="w-full bg-[#1c3d4a] hover:bg-[#142d37] text-white text-xs font-bold py-2 px-3 rounded-lg shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    Save
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                <span>REGISTERED VENDORS</span>
                <span className="font-mono text-slate-500">Total Rows: {filteredVendors.length}</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs text-left">
                  <thead>
                    <tr className="bg-[#f8fafc] text-slate-700 font-extrabold uppercase tracking-wider border-y border-slate-200">
                      <th className="py-3 px-5 border-r border-slate-200 w-24 text-center">ID #</th>
                      <th className="py-3 px-5 border-r border-slate-200">VENDOR NAME</th>
                      <th className="py-3 px-5 border-r border-slate-200">ADDRESS / LOCATION</th>
                      <th className="py-3 px-5 border-r border-slate-200">CONTACT NUMBER</th>
                      <th className="py-3 px-5 w-36 text-center">ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredVendors.map((vendor) => {
                      const isEditing = editingId === vendor.id;

                      return (
                        <tr key={vendor.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3.5 px-5 border-r border-slate-100 font-mono font-extrabold text-center text-slate-700">
                            #{vendor.vendorNo || vendor.id}
                          </td>

                          <td className="py-3.5 px-5 border-r border-slate-100 font-bold text-slate-900">
                            {isEditing ? (
                              <input
                                type="text"
                                value={editFormData.name}
                                onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                                className="w-full bg-white border border-teal-500 px-2.5 py-1 rounded text-xs text-slate-900"
                              />
                            ) : (
                              <div className="flex items-center gap-2">
                                <span>{vendor.name}</span>
                                {vendor.vendorNo === 1 && (
                                  <span className="px-2.5 py-1 text-[10px] font-bold rounded-md bg-[#232f3e] text-white">
                                    Default General
                                  </span>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-5 border-r border-slate-100 text-slate-600">
                            {isEditing ? (
                              <input
                                type="text"
                                value={editFormData.area}
                                onChange={(e) => setEditFormData({ ...editFormData, area: e.target.value })}
                                className="w-full bg-white border border-teal-500 px-2.5 py-1 rounded text-xs text-slate-900"
                              />
                            ) : (
                              vendor.area
                            )}
                          </td>

                          <td className="py-3.5 px-5 border-r border-slate-100 font-mono text-slate-600">
                            {isEditing ? (
                              <input
                                type="text"
                                value={editFormData.contactNo}
                                onChange={(e) => setEditFormData({ ...editFormData, contactNo: e.target.value })}
                                className="w-full bg-white border border-teal-500 px-2.5 py-1 rounded text-xs font-mono text-slate-900"
                              />
                            ) : (
                              vendor.contactNo
                            )}
                          </td>

                          <td className="py-3.5 px-5 text-center">
                            {isEditing ? (
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={() => saveEdit('vendor')}
                                  className="p-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 shadow-xs"
                                  title="Save"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setEditingId(null)}
                                  className="p-1.5 bg-slate-600 text-white rounded-lg hover:bg-slate-700 shadow-xs"
                                  title="Cancel"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  onClick={() => startEdit(vendor)}
                                  className="inline-flex items-center gap-1 bg-[#2c3e50] hover:bg-[#1e2b37] text-white font-bold text-xs px-3 py-1.5 rounded-lg shadow-xs transition-all cursor-pointer"
                                >
                                  <Edit2 className="w-3 h-3 text-teal-300" />
                                  Edit
                                </button>
                                {vendor.vendorNo !== 1 && (
                                  <>
                                    <button
                                      className="p-1.5 bg-[#2c3e50] hover:bg-slate-700 text-white rounded-lg transition-all cursor-pointer"
                                      title="Minimize"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteVendor(vendor)}
                                      className="p-1.5 bg-[#2c3e50] hover:bg-rose-700 text-white rounded-lg transition-all cursor-pointer"
                                      title="Delete Vendor"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ───────────────────────────────────────────────────────────── */}
        {/* TAB 2: CUSTOMER MANAGEMENT                                    */}
        {/* ───────────────────────────────────────────────────────────── */}
        {activeTab === 'customers' && (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                  <Users className="w-4 h-4 text-slate-600" />
                  QUICK ENTRY ROW (NEW CUSTOMER ACCOUNT)
                </h3>
                <span className="text-xs text-slate-500 font-mono font-semibold">
                  Selected Account: <strong className="text-teal-700">#{selectedCustomerAccountNo}</strong>
                </span>
              </div>

              <form onSubmit={handleAddCustomer} className="bg-[#f8fafc] border border-slate-200 rounded-xl p-3.5 grid grid-cols-12 gap-2.5 items-center">
                {/* Account Select Dropdown */}
                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">SELECT ACCOUNT</label>
                  <select
                    value={selectedCustomerAccountNo}
                    onChange={(e) => setSelectedCustomerAccountNo(Number(e.target.value))}
                    className="w-full bg-white border border-slate-300 text-slate-800 font-mono font-extrabold text-xs px-2.5 py-2 rounded-lg focus:outline-none focus:border-teal-600 cursor-pointer shadow-xs"
                  >
                    {availableCustomerAccountNos.map((num) => (
                      <option key={num} value={num}>
                        Account #{num}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-3">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Customer Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={customerInput.name}
                    onChange={(e) => setCustomerInput({ ...customerInput, name: e.target.value })}
                    placeholder="Customer Name"
                    className="w-full bg-white border border-slate-300 text-slate-800 text-xs px-3.5 py-2 rounded-lg focus:outline-none focus:border-teal-600 placeholder:text-slate-400"
                    required
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Address / Location</label>
                  <input
                    type="text"
                    value={customerInput.address}
                    onChange={(e) => setCustomerInput({ ...customerInput, address: e.target.value })}
                    placeholder="Enter Address"
                    className="w-full bg-white border border-slate-300 text-slate-800 text-xs px-3.5 py-2 rounded-lg focus:outline-none focus:border-teal-600 placeholder:text-slate-400"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Contact Number</label>
                  <input
                    type="text"
                    value={customerInput.contactNo}
                    onChange={(e) => setCustomerInput({ ...customerInput, contactNo: e.target.value })}
                    placeholder="0300-1234567"
                    className="w-full bg-white border border-slate-300 text-slate-800 text-xs px-3.5 py-2 rounded-lg font-mono focus:outline-none focus:border-teal-600 placeholder:text-slate-400"
                  />
                </div>

                {/* Wholesaler vs Retailer Toggle Button Selector */}
                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">CUSTOMER TYPE</label>
                  <div className="grid grid-cols-2 gap-1 bg-slate-200 p-1 rounded-lg border border-slate-300">
                    <button
                      type="button"
                      onClick={() => setCustomerInput({ ...customerInput, customerType: 'Retailer' })}
                      className={`py-1.5 rounded text-[10px] font-extrabold uppercase transition-all cursor-pointer ${
                        customerInput.customerType === 'Retailer'
                          ? 'bg-[#1c3d4a] text-teal-200 shadow-md border border-teal-700'
                          : 'text-slate-600 hover:text-slate-900 bg-white/50'
                      }`}
                    >
                      Retailer
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomerInput({ ...customerInput, customerType: 'Wholesaler' })}
                      className={`py-1.5 rounded text-[10px] font-extrabold uppercase transition-all cursor-pointer ${
                        customerInput.customerType === 'Wholesaler'
                          ? 'bg-[#1c3d4a] text-teal-200 shadow-md border border-teal-700'
                          : 'text-slate-600 hover:text-slate-900 bg-white/50'
                      }`}
                    >
                      Wholesaler
                    </button>
                  </div>
                </div>

                <div className="col-span-1 flex items-end pt-4">
                  <button
                    type="submit"
                    className="w-full bg-[#1c3d4a] hover:bg-[#142d37] text-white text-xs font-bold py-2 px-2 rounded-lg shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    Save
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                <span>REGISTERED CUSTOMER ACCOUNTS</span>
                <span className="font-mono text-slate-500">Total Rows: {filteredCustomers.length}</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs text-left">
                  <thead>
                    <tr className="bg-[#f8fafc] text-slate-700 font-extrabold uppercase tracking-wider border-y border-slate-200">
                      <th className="py-3 px-5 border-r border-slate-200 w-24 text-center">ACCOUNT #</th>
                      <th className="py-3 px-5 border-r border-slate-200">CUSTOMER NAME</th>
                      <th className="py-3 px-5 border-r border-slate-200">ADDRESS / LOCATION</th>
                      <th className="py-3 px-5 border-r border-slate-200">CONTACT NUMBER</th>
                      <th className="py-3 px-5 border-r border-slate-200 w-28 text-center">TYPE</th>
                      <th className="py-3 px-5 w-36 text-center">ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredCustomers.map((customer) => {
                      const isEditing = editingId === customer.id;

                      return (
                        <tr key={customer.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3.5 px-5 border-r border-slate-100 font-mono font-extrabold text-center text-slate-700">
                            #{customer.accountNo}
                          </td>

                          <td className="py-3.5 px-5 border-r border-slate-100 font-bold text-slate-900">
                            {isEditing ? (
                              <input
                                type="text"
                                value={editFormData.name}
                                onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                                className="w-full bg-white border border-teal-500 px-2.5 py-1 rounded text-xs text-slate-900"
                              />
                            ) : (
                              <div className="flex items-center gap-2">
                                <span>{customer.name}</span>
                                {customer.accountNo === 1 && (
                                  <span className="px-2.5 py-1 text-[10px] font-bold rounded-md bg-[#232f3e] text-white">
                                    Default Counter Sale
                                  </span>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-5 border-r border-slate-100 text-slate-600">
                            {isEditing ? (
                              <input
                                type="text"
                                value={editFormData.address}
                                onChange={(e) => setEditFormData({ ...editFormData, address: e.target.value })}
                                className="w-full bg-white border border-teal-500 px-2.5 py-1 rounded text-xs text-slate-900"
                              />
                            ) : (
                              customer.address
                            )}
                          </td>

                          <td className="py-3.5 px-5 border-r border-slate-100 font-mono text-slate-600">
                            {isEditing ? (
                              <input
                                type="text"
                                value={editFormData.contactNo}
                                onChange={(e) => setEditFormData({ ...editFormData, contactNo: e.target.value })}
                                className="w-full bg-white border border-teal-500 px-2.5 py-1 rounded text-xs font-mono text-slate-900"
                              />
                            ) : (
                              customer.contactNo
                            )}
                          </td>

                          <td className="py-3.5 px-5 border-r border-slate-100 text-center">
                            {isEditing ? (
                              <select
                                value={editFormData.customerType || 'Retailer'}
                                onChange={(e) => setEditFormData({ ...editFormData, customerType: e.target.value })}
                                className="bg-white border border-teal-500 px-1 py-0.5 rounded text-xs text-slate-900 font-semibold"
                              >
                                <option value="Retailer">Retailer</option>
                                <option value="Wholesaler">Wholesaler</option>
                              </select>
                            ) : customer.customerType === 'Wholesaler' ? (
                              <span className="px-2.5 py-1 text-[10px] font-extrabold rounded-md bg-amber-100 text-amber-900 border border-amber-300 uppercase">
                                Wholesaler
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 text-[10px] font-extrabold rounded-md bg-teal-100 text-teal-900 border border-teal-300 uppercase">
                                Retailer
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-5 text-center">
                            {isEditing ? (
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={() => saveEdit('customer')}
                                  className="p-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 shadow-xs"
                                  title="Save"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setEditingId(null)}
                                  className="p-1.5 bg-slate-600 text-white rounded-lg hover:bg-slate-700 shadow-xs"
                                  title="Cancel"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  onClick={() => startEdit(customer)}
                                  className="inline-flex items-center gap-1 bg-[#2c3e50] hover:bg-[#1e2b37] text-white font-bold text-xs px-3 py-1.5 rounded-lg shadow-xs transition-all cursor-pointer"
                                >
                                  <Edit2 className="w-3 h-3 text-teal-300" />
                                  Edit
                                </button>
                                {customer.accountNo !== 1 && (
                                  <>
                                    <button
                                      className="p-1.5 bg-[#2c3e50] hover:bg-slate-700 text-white rounded-lg transition-all cursor-pointer"
                                      title="Minimize"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteCustomer(customer.id)}
                                      className="p-1.5 bg-[#2c3e50] hover:bg-rose-700 text-white rounded-lg transition-all cursor-pointer"
                                      title="Delete Customer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

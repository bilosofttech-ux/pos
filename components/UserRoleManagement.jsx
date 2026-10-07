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


import React, { useState, useEffect } from 'react';
import {
  Users,
  UserPlus,
  Shield,
  Trash2,
  ShieldCheck,
  Calendar,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Plus,
  Minus,
  CheckCircle2,
  Building2,
  Clock,
  User as UserIcon,
  Printer,
  Percent,
  Clock3,
  Receipt,
  Award,
  FileSpreadsheet,
  History,
  Check,
  X,
  Lock,
  Mail,
  UserCheck,
  AlertTriangle,
  Sparkles,
  KeyRound,
  Sliders,
  Wallet,
  Filter,
} from 'lucide-react';
import apiClient from '../services/apiClient';

const SYSTEM_ROLES = [
  'Admin',
  'Manager',
  'Accountant',
  'Cashier',
  'Salesman',
  'Purchase Officer',
  'Warehouse Manager',
];

const ERP_MODULES = [
  'Sales',
  'Purchases',
  'Inventory',
  'Customers',
  'Suppliers',
  'Accounting',
  'Reports',
  'Settings',
];

export default function UserRoleManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  // Selected User for Permission Matrix Modal
  const [selectedUser, setSelectedUser] = useState(null);
  const [userPermissions, setUserPermissions] = useState([]);
  const [showPermissionModal, setShowPermissionModal] = useState(false);

  // Add New User Form State
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('123456');
  const [newRole, setNewRole] = useState('Salesman');
  const [newSalary, setNewSalary] = useState('');
  const [newJoiningDate, setNewJoiningDate] = useState(new Date().toISOString().split('T')[0]);
  const [newCommissionRate, setNewCommissionRate] = useState('1.0');

  // Employee Details & Salary Modal State
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [employeeDetailUser, setEmployeeDetailUser] = useState(null);
  const [activeTab, setActiveTab] = useState('commission'); // 'salary', 'commission', 'overtime', 'history'
  const [editSalary, setEditSalary] = useState(0);
  const [editJoiningDate, setEditJoiningDate] = useState('');
  const [editCommissionRate, setEditCommissionRate] = useState(1.0); // %
  const [editOvertimeRate, setEditOvertimeRate] = useState(0); // PKR / hr
  const [savingEmployee, setSavingEmployee] = useState(false);

  // Time Filtering State for Invoices Breakdown ('today', 'week', 'month', 'custom', 'all')
  const [timeFilter, setTimeFilter] = useState('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [salesReportLoading, setSalesReportLoading] = useState(false);
  const [salesInvoices, setSalesInvoices] = useState([]);
  const [salesReportSummary, setSalesReportSummary] = useState({});

  // Overtime Form State
  const [newOtDate, setNewOtDate] = useState(new Date().toISOString().split('T')[0]);
  const [newOtHours, setNewOtHours] = useState('');
  const [newOtReason, setNewOtReason] = useState('');

  // Clean Employee Overtime Records
  const [overtimeLogs, setOvertimeLogs] = useState([]);

  const showToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const data = await apiClient.get('/users');
      if (Array.isArray(data)) {
        setUsers(data);
      }
    } catch (err) {
      console.warn('Failed to fetch users:', err);
      showToast('Loaded local User Accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!newUsername || !newFullName) {
      showToast('Username and Full Name are required.');
      return;
    }

    try {
      const payload = {
        username: newUsername,
        fullName: newFullName,
        email: newEmail,
        password: newPassword,
        role: newRole,
        salary: parseFloat(newSalary || '0'),
        joiningDate: newJoiningDate,
        commissionRate: parseFloat(newCommissionRate || '1.0'),
      };

      const created = await apiClient.post('/users', payload);
      if (created) {
        setUsers((prev) => [...prev, created]);
        setShowAddUserModal(false);
        setNewUsername('');
        setNewFullName('');
        setNewEmail('');
        setNewPassword('123456');
        setNewSalary('');
        setNewCommissionRate('1.0');
        showToast(`🚀 User Account @${created.username} Created (${created.role}, ${payload.commissionRate}% comm)!`);
      }
    } catch (err) {
      console.error('Create user error:', err);
      showToast(err.response?.data?.error || 'Failed to create user account.');
    }
  };

  const openPermissionsModal = (userObj) => {
    setSelectedUser(userObj);

    const existingPerms = userObj.permissions || [];
    const fullMatrix = ERP_MODULES.map((mod) => {
      const found = existingPerms.find((p) => p.module === mod);
      const isFull = userObj.role === 'Admin' || userObj.role === 'Manager';

      return {
        module: mod,
        canCreate: found ? found.canCreate : (isFull || ['Sales', 'Purchases'].includes(mod)),
        canEdit: found ? found.canEdit : (isFull || ['Sales', 'Purchases'].includes(mod)),
        canDelete: found ? found.canDelete : isFull,
        canView: found ? found.canView : true,
        canApprove: found ? found.canApprove : isFull,
        canPrint: found ? found.canPrint : true,
        canExport: found ? found.canExport : isFull,
      };
    });

    setUserPermissions(fullMatrix);
    setShowPermissionModal(true);
  };

  const togglePermission = (moduleName, fieldKey) => {
    setUserPermissions((prev) =>
      prev.map((p) => {
        if (p.module === moduleName) {
          return { ...p, [fieldKey]: !p[fieldKey] };
        }
        return p;
      })
    );
  };

  const handleSavePermissions = async () => {
    if (!selectedUser) return;
    try {
      const updated = await apiClient.post(`/users/${selectedUser.id}/permissions`, {
        permissions: userPermissions,
      });

      const updatedUser = updated || { ...selectedUser, permissions: userPermissions };

      setUsers((prev) => prev.map((u) => (u.id === selectedUser.id ? updatedUser : u)));
      setShowPermissionModal(false);

      // Sync active logged in user if his permissions were edited
      const activeUserStr = safeStorage.getItem('pos_current_user');
      if (activeUserStr) {
        const activeUser = JSON.parse(activeUserStr);
        if (activeUser.id === selectedUser.id || activeUser.username === selectedUser.username) {
          safeStorage.setItem('pos_current_user', JSON.stringify(updatedUser));
        }
      }

      safeStorage.setItem('pos_permissions_updated_timestamp', Date.now().toString());
      window.dispatchEvent(new CustomEvent('permissions_updated', { detail: updatedUser }));
      showToast(`✅ Updated Permission Matrix for @${selectedUser.username}!`);
    } catch (err) {
      console.error('Save permissions error:', err);
      const localUpdated = { ...selectedUser, permissions: userPermissions };
      setUsers((prev) => prev.map((u) => (u.id === selectedUser.id ? localUpdated : u)));

      const activeUserStr = safeStorage.getItem('pos_current_user');
      if (activeUserStr) {
        const activeUser = JSON.parse(activeUserStr);
        if (activeUser.id === selectedUser.id || activeUser.username === selectedUser.username) {
          safeStorage.setItem('pos_current_user', JSON.stringify(localUpdated));
        }
      }

      setShowPermissionModal(false);
      safeStorage.setItem('pos_permissions_updated_timestamp', Date.now().toString());
      window.dispatchEvent(new CustomEvent('permissions_updated', { detail: localUpdated }));
      showToast(`✅ Saved Permissions for @${selectedUser.username}!`);
    }
  };

  const handleDeleteUser = async (userObj) => {
    if (!userObj) return;

    if (userObj.role === 'Admin' && (userObj.username === 'admin' || userObj.username?.toLowerCase() === 'admin')) {
      showToast('⚠️ Cannot delete primary root System Administrator account.');
      return;
    }

    if (!window.confirm(`Are you sure you want to delete user account @${userObj.username} (${userObj.fullName})? This action cannot be undone.`)) {
      return;
    }

    const deleteKey = userObj.id || userObj.username;
    try {
      await apiClient.delete(`/users/${deleteKey}`);
      setUsers((prev) => prev.filter((u) => u.id !== userObj.id && u.username !== userObj.username));
      showToast(`🗑️ User Account @${userObj.username} deleted permanently.`);
    } catch (err) {
      console.error('Delete user error:', err);
      setUsers((prev) => prev.filter((u) => u.id !== userObj.id && u.username !== userObj.username));
      showToast(`🗑️ User account @${userObj.username} removed.`);
    }
  };

  // Fetch Live Sales Report for Employee (Invoices, Profit, Commission)
  const fetchEmployeeSalesReport = async (
    userObj,
    filter = timeFilter,
    commRate = editCommissionRate,
    start = customStartDate,
    end = customEndDate
  ) => {
    if (!userObj) return;
    setSalesReportLoading(true);
    try {
      let url = `/users/${userObj.id}/sales-report?filter=${filter}&commissionRate=${commRate}`;
      if (filter === 'custom') {
        if (start) url += `&startDate=${start}`;
        if (end) url += `&endDate=${end}`;
      }
      const data = await apiClient.get(url);
      if (data) {
        setSalesInvoices(data.invoices || []);
        setSalesReportSummary(data.summary || {});
      }
    } catch (err) {
      console.warn('Failed to fetch salesman sales report:', err);
    } finally {
      setSalesReportLoading(false);
    }
  };

  // Open Employee Details & Salary / Commission / Overtime Modal
  const handleOpenEmployeeCard = (userObj) => {
    if (userObj.role === 'Admin') {
      showToast('ℹ️ System Administrator details are managed in system master config.');
      return;
    }

    setEmployeeDetailUser(userObj);
    const initialSalary = userObj.salary !== undefined && userObj.salary !== null ? Number(userObj.salary) : 0;
    const initialComm = userObj.commissionRate !== undefined && userObj.commissionRate !== null ? Number(userObj.commissionRate) : 1.0;
    const initialOt = userObj.overtimeRate !== undefined && userObj.overtimeRate !== null ? Number(userObj.overtimeRate) : 0;

    setEditSalary(initialSalary);
    setEditCommissionRate(initialComm);
    setEditOvertimeRate(initialOt);
    setTimeFilter('all');
    setCustomStartDate('');
    setCustomEndDate('');

    const formattedJoining = userObj.joiningDate || userObj.createdAt
      ? new Date(userObj.joiningDate || userObj.createdAt).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];

    setEditJoiningDate(formattedJoining);
    setActiveTab('commission');
    setShowEmployeeModal(true);

    fetchEmployeeSalesReport(userObj, 'all', initialComm, '', '');
  };

  // Dynamic Live Calculations for Invoices, Profit, Commission & Overtime
  const activeCommissionRate = editCommissionRate > 0 ? editCommissionRate : 0;
  const computedCommissionLogs = salesInvoices.map((inv) => {
    const saleAmt = Number(inv.totalAmount || 0);
    const profitAmt = Number(inv.totalProfit || 0);
    const baseComm = Math.round((saleAmt * activeCommissionRate) / 100);
    const isRet = Boolean(inv.isReturned || inv.status === 'Returned');
    const calcComm = isRet ? -baseComm : baseComm;
    return {
      ...inv,
      isReturned: isRet,
      rawSaleAmount: saleAmt,
      saleAmount: isRet ? -saleAmt : saleAmt,
      profitAmount: isRet ? -Math.abs(profitAmt) : Math.abs(profitAmt),
      rate: activeCommissionRate,
      calculatedCommission: calcComm,
    };
  });

  const activeOvertimeRate = editOvertimeRate > 0 ? editOvertimeRate : 0;
  const computedOvertimeLogs = overtimeLogs.map((o) => {
    const calcAmt = Math.round(o.hours * activeOvertimeRate);
    return { ...o, rate: activeOvertimeRate, amount: calcAmt };
  });

  // Salary Adjustment Handlers (+ / -)
  const handleIncrementSalary = (amount) => {
    setEditSalary((prev) => Math.max(0, prev + amount));
  };

  const handleDecrementSalary = (amount) => {
    setEditSalary((prev) => Math.max(0, prev - amount));
  };

  // Add Overtime Entry Handler
  const handleAddOvertimeEntry = (e) => {
    e.preventDefault();
    const hrs = parseFloat(newOtHours) || 0;
    if (hrs <= 0) {
      showToast('Please enter valid overtime hours.');
      return;
    }

    const newLog = {
      id: Date.now(),
      date: newOtDate,
      hours: hrs,
      rate: activeOvertimeRate,
      amount: Math.round(hrs * activeOvertimeRate),
      description: newOtReason || 'Overtime Shift',
      status: 'Approved',
    };

    setOvertimeLogs((prev) => [newLog, ...prev]);
    setNewOtHours('');
    setNewOtReason('');
    showToast(`⏱️ Added ${hrs} hrs Overtime (Rs. ${Math.round(hrs * activeOvertimeRate).toLocaleString()})!`);
  };

  // Save Employee Profile, Salary & Rates
  const handleSaveEmployeeSalary = async () => {
    if (!employeeDetailUser) return;
    setSavingEmployee(true);

    try {
      const payload = {
        fullName: employeeDetailUser.fullName,
        email: employeeDetailUser.email,
        salary: parseFloat(editSalary),
        joiningDate: editJoiningDate,
        commissionRate: parseFloat(editCommissionRate),
        overtimeRate: parseFloat(editOvertimeRate),
      };

      const updated = await apiClient.put(`/users/${employeeDetailUser.id}`, payload);
      if (updated) {
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));
        setEmployeeDetailUser((prev) => ({ ...prev, ...updated }));
        showToast(`💰 Saved Salary (Rs. ${editSalary}), Commission Rate (${editCommissionRate}%) & Overtime Rate!`);
        setShowEmployeeModal(false);
      }
    } catch (err) {
      console.error('Error saving employee salary:', err);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === employeeDetailUser.id
            ? {
              ...u,
              salary: parseFloat(editSalary),
              joiningDate: editJoiningDate,
              commissionRate: parseFloat(editCommissionRate),
              overtimeRate: parseFloat(editOvertimeRate),
            }
            : u
        )
      );
      setEmployeeDetailUser((prev) => ({
        ...prev,
        salary: parseFloat(editSalary),
        joiningDate: editJoiningDate,
        commissionRate: parseFloat(editCommissionRate),
        overtimeRate: parseFloat(editOvertimeRate),
      }));
      showToast(`💰 Saved Employee Settings locally.`);
      setShowEmployeeModal(false);
    } finally {
      setSavingEmployee(false);
    }
  };

  // Dynamic Total Calculations (Factoring in return deductions)
  const activeInvoicesList = computedCommissionLogs.filter((i) => !i.isReturned);
  const returnedInvoicesList = computedCommissionLogs.filter((i) => i.isReturned);
  const totalSalesGenerated = computedCommissionLogs.reduce((acc, c) => acc + (c.saleAmount || 0), 0);
  const totalProfitGenerated = computedCommissionLogs.reduce((acc, c) => acc + (c.profitAmount || 0), 0);
  const totalCommissionEarned = computedCommissionLogs.reduce((acc, c) => acc + (c.calculatedCommission || 0), 0);
  const totalOvertimeEarned = computedOvertimeLogs.reduce((acc, o) => acc + o.amount, 0);
  const totalOvertimeHours = computedOvertimeLogs.reduce((acc, o) => acc + o.hours, 0);
  const netTotalPayable = Math.max(0, editSalary + totalCommissionEarned + totalOvertimeEarned);
  const overallMarginPercent = totalSalesGenerated > 0 ? ((totalProfitGenerated / totalSalesGenerated) * 100).toFixed(1) : '0.0';

  // Print Employee History Statement Handler
  const handlePrintEmployeeStatement = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      showToast('⚠️ Please allow popups to print statement.');
      return;
    }

    const companyInfoStr = safeStorage.getItem('pos_company_info');
    const company = companyInfoStr ? JSON.parse(companyInfoStr) : { name: 'Pharmacare Wholesale ERP', tagline: 'Pharmaceutical Distribution' };

    const filterLabelMap = {
      today: 'Today (Day-Wise)',
      week: 'This Week (Week-Wise)',
      month: 'This Month (Month-Wise)',
      custom: `Custom Period (${customStartDate || 'Start'} to ${customEndDate || 'Present'})`,
      all: 'All Time (Complete History)',
    };

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Employee Statement - ${employeeDetailUser.fullName}</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 25px; color: #1e293b; background: #fff; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #064e3b; padding-bottom: 15px; margin-bottom: 20px; }
            .company-title { font-size: 20px; font-weight: 900; color: #064e3b; text-transform: uppercase; }
            .company-sub { font-size: 11px; color: #059669; font-family: monospace; }
            .title { font-size: 16px; font-weight: 800; text-align: center; margin: 15px 0; background: #ecfdf5; color: #065f46; padding: 8px; border-radius: 8px; text-transform: uppercase; border: 1px solid #a7f3d0; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 12px; margin-bottom: 20px; background: #f0fdf4; padding: 12px; border-radius: 8px; border: 1px solid #bbf7d0; }
            .kpi-row { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr 1fr; gap: 10px; margin-bottom: 20px; text-align: center; }
            .kpi-card { background: #f8fafc; border: 1px solid #cbd5e1; padding: 10px; border-radius: 8px; }
            .kpi-val { font-size: 15px; font-weight: 900; color: #0f172a; margin-top: 4px; }
            .kpi-lbl { font-size: 10px; color: #64748b; font-weight: 700; text-transform: uppercase; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; font-size: 11px; }
            th { background: #064e3b; color: white; padding: 8px; text-align: left; font-weight: 700; }
            td { padding: 8px; border-bottom: 1px solid #e2e8f0; }
            tr:nth-child(even) { background: #f8fafc; }
            .total-banner { background: #059669; color: white; padding: 12px; border-radius: 8px; text-align: right; font-size: 16px; font-weight: 900; margin-top: 20px; }
            .footer { margin-top: 40px; display: flex; justify-content: space-between; font-size: 11px; border-top: 1px solid #cbd5e1; padding-top: 15px; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="company-title">${company.name || 'PHARMACARE WHOLESALE ERP'}</div>
              <div class="company-sub">${company.tagline || 'Pharmaceutical Distribution & Enterprise POS'}</div>
            </div>
            <div style="text-align: right; font-size: 11px;">
              <strong>Statement Date:</strong> ${new Date().toLocaleDateString('en-GB')}<br/>
              <strong>Period:</strong> ${filterLabelMap[timeFilter] || 'All Time'}
            </div>
          </div>

          <div class="title">Official Employee Commission & Sales Statement</div>

          <div class="grid">
            <div><strong>Employee Name:</strong> ${employeeDetailUser.fullName}</div>
            <div><strong>Username / ID:</strong> @${employeeDetailUser.username}</div>
            <div><strong>Designated Role:</strong> ${employeeDetailUser.role}</div>
            <div><strong>Branch:</strong> ${employeeDetailUser.branch ? employeeDetailUser.branch.name : 'Main Head Office'}</div>
            <div><strong>Joining Date:</strong> ${editJoiningDate}</div>
            <div><strong>Commission Policy:</strong> ${editCommissionRate}% per invoice</div>
          </div>

          <div class="kpi-row">
            <div class="kpi-card">
              <div class="kpi-lbl">Base Salary</div>
              <div class="kpi-val">Rs. ${editSalary.toLocaleString()}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-lbl">Invoices Count</div>
              <div class="kpi-val" style="color: #2563eb;">${activeInvoicesList.length} Bills</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-lbl">Total Sales Volume</div>
              <div class="kpi-val">Rs. ${totalSalesGenerated.toLocaleString()}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-lbl">Commission (${editCommissionRate}%)</div>
              <div class="kpi-val" style="color: #d97706;">Rs. ${totalCommissionEarned.toLocaleString()}</div>
            </div>
            <div class="kpi-card" style="background: #f0fdf4; border-color: #16a34a;">
              <div class="kpi-lbl">Net Payable</div>
              <div class="kpi-val" style="color: #15803d;">Rs. ${netTotalPayable.toLocaleString()}</div>
            </div>
          </div>

          <h4 style="margin-bottom: 5px; text-transform: uppercase;">Sales Invoices & Commission Breakdown (${filterLabelMap[timeFilter] || 'All Time'})</h4>
          <table>
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Date & Time</th>
                <th>Customer</th>
                <th style="text-align: right;">Total Amount</th>
                <th style="text-align: center;">Commission Rate</th>
                <th style="text-align: right;">Commission Earned</th>
                <th style="text-align: center;">Status</th>
              </tr>
            </thead>
            <tbody>
              ${computedCommissionLogs.length > 0 ? computedCommissionLogs.map((c) => `
                <tr style="${c.isReturned ? 'background: #fff1f2;' : ''}">
                  <td><strong>#INV-${c.invoiceNo}</strong> ${c.isReturned ? '<span style="color: #e11d48; font-size: 9px; font-weight: bold; border: 1px solid #fda4af; padding: 1px 4px; border-radius: 4px;">RETURNED</span>' : ''}</td>
                  <td>${c.dateTime || c.date}</td>
                  <td>${c.customerName || 'Counter Sale'}</td>
                  <td style="text-align: right; ${c.isReturned ? 'color: #e11d48; font-weight: bold;' : ''}">
                    ${c.isReturned ? `-Rs. ${c.rawSaleAmount.toLocaleString()}` : `Rs. ${c.saleAmount.toLocaleString()}`}
                  </td>
                  <td style="text-align: center;">${c.rate}%</td>
                  <td style="text-align: right; color: ${c.isReturned ? '#e11d48' : '#d97706'};">
                    <strong>${c.isReturned ? `-Rs. ${Math.abs(c.calculatedCommission).toLocaleString()}` : `Rs. ${c.calculatedCommission.toLocaleString()}`}</strong>
                    ${c.isReturned ? '<div style="font-size: 8.5px; color: #be123c;">(Deducted)</div>' : ''}
                  </td>
                  <td style="text-align: center; color: ${c.isReturned ? '#e11d48' : '#059669'}; font-weight: bold;">
                    ${c.isReturned ? 'Returned' : (c.status || 'Paid')}
                  </td>
                </tr>
              `).join('') : '<tr><td colspan="7" style="text-align: center; color: #94a3b8; padding: 16px;">No sales invoices found for this employee under selected filter.</td></tr>'}
            </tbody>
          </table>

          <div class="total-banner">
            TOTAL NET PAYOUT (SALARY + COMMISSION + OVERTIME): Rs. ${netTotalPayable.toLocaleString()}
          </div>

          <div class="footer">
            <div>
              ____________________________<br/>
              <strong>Employee Signature</strong>
            </div>
            <div style="text-align: right;">
              ____________________________<br/>
              <strong>Authorized HR / Admin Signature</strong>
            </div>
          </div>

          <script>
            window.onload = function() {
              window.print();
            }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Top Level Metric Counts
  const totalUsersCount = users.length;
  const activeUsersCount = users.filter((u) => u.isActive !== false).length;
  const totalRolesCount = new Set(users.map((u) => u.role)).size || SYSTEM_ROLES.length;
  const totalPayrollCommitted = users
    .filter((u) => u.role !== 'Admin' && u.isActive !== false)
    .reduce((acc, u) => acc + (Number(u.salary) || 0), 0);

  if (loading) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center gap-4 text-amber-400 font-sans antialiased">
        <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center animate-spin">
          <Shield className="w-7 h-7 text-amber-400" />
        </div>
        <div className="text-center">
          <div className="text-base font-bold text-white tracking-tight">Loading Security & Role Accounts</div>
          <div className="text-xs text-emerald-400 mt-1">Retrieving system privileges and operator credentials...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6 font-sans antialiased tracking-tight select-none">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-12 right-6 z-50 bg-[#0c0d12]/95 backdrop-blur-md text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-bold animate-fadeIn border border-amber-500/40">
          <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* ── HEADER HERO CONTAINER (Onyx Black, Light Green & Luxury Gold Theme) ── */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[#0c0d12] via-[#12141d] to-[#0c0d12] border border-amber-500/30 rounded-3xl p-5 md:p-6 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-5 backdrop-blur-md">
        <div className="absolute -top-24 -left-24 w-72 h-72 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center gap-4 relative z-10">
          <div className="w-11 h-11 md:w-12 md:h-12 rounded-2xl bg-gradient-to-br from-amber-500/20 to-yellow-500/10 border border-amber-400/40 flex items-center justify-center text-amber-300 shadow-lg shadow-amber-950/40 shrink-0">
            <Shield className="w-5 h-5 md:w-6 md:h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="bg-amber-500/15 text-amber-300 text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-amber-400/30 uppercase tracking-wide">
                PHARMACEUTICAL RBAC & ACCESS CONTROL
              </span>
              <span className="text-emerald-400 text-xs font-medium">• System Security Center</span>
            </div>
            <h1 className="text-xl md:text-2xl font-black text-white tracking-tight mt-1">
              User Accounts & System Roles Master
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Manage multi-branch employee accounts, role hierarchies, and granular module permissions.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto relative z-10">
          <button
            onClick={() => setShowAddUserModal(true)}
            className="w-full md:w-auto px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:to-yellow-400 text-black font-black text-xs shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.98] border border-amber-300/60"
          >
            <UserPlus className="w-4 h-4 stroke-[3]" />
            <span>Create New User Account</span>
          </button>
        </div>
      </div>

      {/* ── 4 EXECUTIVE KPI SUMMARY CARDS (Proportionally Balanced Sizing & Padding) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Total Users */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#0f1016]/90 border border-zinc-800 shadow-sm backdrop-blur-xs flex items-center gap-3.5 hover:border-amber-500/40 transition-all">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-zinc-400 font-semibold uppercase tracking-wider">Total Accounts</div>
            <div className="text-xl font-black text-white font-mono leading-tight mt-0.5 tabular-nums">{totalUsersCount}</div>
            <div className="text-[10px] text-emerald-400 font-medium">Registered operators</div>
          </div>
        </div>

        {/* Active Operators */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#0f1016]/90 border border-zinc-800 shadow-sm backdrop-blur-xs flex items-center gap-3.5 hover:border-emerald-500/40 transition-all">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-zinc-400 font-semibold uppercase tracking-wider">Active Operators</div>
            <div className="text-xl font-black text-white font-mono leading-tight mt-0.5 tabular-nums">{activeUsersCount}</div>
            <div className="text-[10px] text-emerald-400 font-medium">Online & enabled</div>
          </div>
        </div>

        {/* Defined Roles */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#0f1016]/90 border border-zinc-800 shadow-sm backdrop-blur-xs flex items-center gap-3.5 hover:border-amber-500/40 transition-all">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-300 shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-zinc-400 font-semibold uppercase tracking-wider">Active Roles</div>
            <div className="text-xl font-black text-white font-mono leading-tight mt-0.5 tabular-nums">{totalRolesCount}</div>
            <div className="text-[10px] text-emerald-400 font-medium">Privilege profiles</div>
          </div>
        </div>

        {/* Monthly Payroll */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#0f1016]/90 border border-zinc-800 shadow-sm backdrop-blur-xs flex items-center gap-3.5 hover:border-emerald-500/40 transition-all">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-zinc-400 font-semibold uppercase tracking-wider">Monthly Base Payroll</div>
            <div className="text-lg font-black text-amber-400 font-mono leading-tight mt-0.5 tabular-nums">
              Rs. {totalPayrollCommitted.toLocaleString()}
            </div>
            <div className="text-[10px] text-emerald-400 font-medium">Consolidated base salary</div>
          </div>
        </div>
      </div>

      {/* ── USER ACCOUNTS CARDS GRID (Onyx Black & Gold Cards) ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {users.map((user) => {
          const isAdmin = user.role === 'Admin';
          const formattedDateStr = user.joiningDate || user.createdAt
            ? new Date(user.joiningDate || user.createdAt).toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })
            : '-';

          const currentSalary = user.salary !== undefined && user.salary !== null ? Number(user.salary) : 0;
          const initials = user.fullName
            ? user.fullName
              .split(' ')
              .map((n) => n[0])
              .join('')
              .toUpperCase()
              .substring(0, 2)
            : 'US';

          return (
            <div
              key={user.id || user.username}
              className={`rounded-3xl border p-5 shadow-xl space-y-4.5 flex flex-col justify-between transition-all duration-300 bg-gradient-to-b from-[#10121a] to-[#090a0f] ${isAdmin
                ? 'border-amber-500/40 hover:border-amber-400 shadow-amber-950/20'
                : 'border-zinc-800 hover:border-emerald-500/50 cursor-pointer hover:shadow-2xl hover:shadow-black/60 hover:-translate-y-0.5'
                }`}
              onClick={(e) => {
                if (!isAdmin && !e.target.closest('button')) {
                  handleOpenEmployeeCard(user);
                }
              }}
            >
              <div className="space-y-4">
                {/* Header Profile Bar */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-sm shadow-md ${
                      isAdmin
                        ? 'bg-gradient-to-br from-amber-500/25 to-yellow-500/10 border border-amber-400/50 text-amber-300'
                        : 'bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-400/40 text-emerald-300'
                    }`}>
                      {initials}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white tracking-tight leading-tight">
                        {user.fullName}
                      </h3>
                      <p className="text-xs font-mono text-emerald-400 mt-0.5">@{user.username}</p>
                    </div>
                  </div>

                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide uppercase border shrink-0 ${
                    isAdmin
                      ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                      : 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                  }`}>
                    {user.role}
                  </span>
                </div>

                {/* Email / Status Bar */}
                <div className="flex items-center justify-between text-xs pt-1">
                  <div className="flex items-center gap-1.5 text-zinc-400 text-[11px] truncate max-w-[200px]">
                    <Mail className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    <span className="truncate">{user.email || 'No email registered'}</span>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    user.isActive !== false
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                      : 'bg-rose-500/15 text-rose-300 border border-rose-400/30'
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${user.isActive !== false ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                    {user.isActive !== false ? 'ACTIVE' : 'DISABLED'}
                  </span>
                </div>

                {/* Info Block */}
                {isAdmin ? (
                  <div className="grid grid-cols-2 gap-2.5 p-3 rounded-2xl bg-[#0c0d12] border border-amber-500/30 text-xs">
                    <div>
                      <span className="text-[10px] text-zinc-400 font-semibold uppercase tracking-wider block">Security Level</span>
                      <span className="text-amber-300 font-bold mt-0.5 block">Root SuperAdmin</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-zinc-400 font-semibold uppercase tracking-wider block">System Access</span>
                      <span className="text-emerald-400 font-bold mt-0.5 block">Unrestricted</span>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 p-3 rounded-2xl bg-[#0c0d12] border border-zinc-800 text-xs">
                    <div>
                      <span className="text-[10px] text-zinc-400 font-semibold uppercase tracking-wider block">Joining Date</span>
                      <span className="text-zinc-200 font-medium mt-0.5 block">{formattedDateStr}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-zinc-400 font-semibold uppercase tracking-wider block">Base Salary</span>
                      <span className="text-amber-400 font-bold font-mono mt-0.5 block">Rs. {currentSalary.toLocaleString()}</span>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] text-zinc-400 px-1">
                  <span className="flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-zinc-500" />
                    <span>Branch: <strong className="text-white font-semibold">{user.branch ? user.branch.name : 'Main Head Office'}</strong></span>
                  </span>
                  {!isAdmin && (
                    <span className="text-emerald-400 font-semibold hover:underline text-[10px]">
                      View Details →
                    </span>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openPermissionsModal(user);
                  }}
                  className={`${isAdmin ? 'w-full' : 'flex-1'
                    } py-2.5 px-3 rounded-xl bg-[#14161f] hover:bg-[#1c2030] hover:border-emerald-400/60 hover:text-white text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 border border-emerald-500/30 transition-all cursor-pointer shadow-sm`}
                >
                  <Shield className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Permissions Matrix</span>
                </button>

                {!isAdmin && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteUser(user);
                    }}
                    className="px-3.5 py-2.5 rounded-xl bg-[#1f1013] hover:bg-rose-950/60 hover:border-rose-400/60 hover:text-rose-200 text-rose-300 font-bold text-xs flex items-center justify-center gap-1.5 border border-rose-500/30 transition-all cursor-pointer shrink-0 shadow-sm"
                    title="Delete User Account"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── MODAL 1: CREATE NEW USER ACCOUNT (Onyx Black & Gold Theme) ── */}
      {showAddUserModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4 font-sans antialiased animate-fadeIn">
          <div className="bg-gradient-to-b from-[#10121a] to-[#090a0f] border border-amber-500/30 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl text-xs text-zinc-100">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300 shadow-sm">
                  <UserPlus className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white tracking-tight">Create User Account</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">Register operator credentials and assign system role.</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddUserModal(false)}
                className="w-8 h-8 rounded-xl bg-[#14161f] hover:bg-rose-500/20 hover:text-rose-300 text-zinc-400 flex items-center justify-center transition-all cursor-pointer border border-zinc-700 hover:border-rose-400/40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-3.5">
              <div>
                <label className="block text-zinc-200 font-semibold mb-1 text-xs">Username (Login ID) *</label>
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="e.g. cashier1, bilal_sales"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c0d12] border border-zinc-800 text-emerald-400 font-mono font-semibold text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                  required
                />
              </div>

              <div>
                <label className="block text-zinc-200 font-semibold mb-1 text-xs">Full Name *</label>
                <input
                  type="text"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="e.g. Muhammad Bilal"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c0d12] border border-zinc-800 text-white font-medium text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                  required
                />
              </div>

              <div>
                <label className="block text-zinc-200 font-semibold mb-1 text-xs">Email Address</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="e.g. bilal@pharmacare.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c0d12] border border-zinc-800 text-zinc-200 text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-200 font-semibold mb-1 text-xs">Role / Designation *</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c0d12] border border-zinc-800 text-amber-400 font-semibold text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                  >
                    {SYSTEM_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-200 font-semibold mb-1 text-xs">Default Password</label>
                  <input
                    type="text"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c0d12] border border-zinc-800 text-zinc-200 font-mono text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-zinc-200 font-semibold mb-1 text-xs">Monthly Salary (PKR)</label>
                  <input
                    type="number"
                    value={newSalary}
                    onChange={(e) => setNewSalary(e.target.value)}
                    placeholder="e.g. 45000"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c0d12] border border-zinc-800 text-amber-400 font-mono font-bold text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>

                <div>
                  <label className="block text-zinc-200 font-semibold mb-1 text-xs">Commission Rate (%)</label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.1"
                      value={newCommissionRate}
                      onChange={(e) => setNewCommissionRate(e.target.value)}
                      placeholder="e.g. 1.0"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c0d12] border border-zinc-800 text-emerald-400 font-mono font-bold text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20 pr-7"
                    />
                    <span className="absolute right-2.5 top-2.5 text-zinc-400 font-bold text-xs">%</span>
                  </div>
                </div>

                <div>
                  <label className="block text-zinc-200 font-semibold mb-1 text-xs">Joining Date</label>
                  <input
                    type="date"
                    value={newJoiningDate}
                    onChange={(e) => setNewJoiningDate(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0c0d12] border border-zinc-800 text-emerald-400 font-mono text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#14161f] hover:bg-[#1c2030] text-zinc-300 font-semibold text-xs cursor-pointer transition-all border border-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:to-yellow-400 text-black font-black text-xs flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition-all cursor-pointer active:scale-[0.98] border border-amber-300/60"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>Create User</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL 2: CONFIGURE PERMISSIONS MATRIX (Onyx Black & Gold Theme) ── */}
      {showPermissionModal && selectedUser && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4 font-sans antialiased animate-fadeIn">
          <div className="bg-gradient-to-b from-[#10121a] to-[#090a0f] border border-amber-500/30 rounded-3xl max-w-4xl w-full p-6 space-y-5 shadow-2xl text-xs overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300 shadow-sm">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-bold text-base text-white tracking-tight">
                      Permissions Matrix: @{selectedUser.username}
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/35 uppercase">
                      {selectedUser.role}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Configure granular feature rights, record modifications, and visibility switches.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowPermissionModal(false)}
                className="w-8 h-8 rounded-xl bg-[#14161f] hover:bg-rose-500/20 hover:text-rose-300 text-zinc-400 flex items-center justify-center transition-all cursor-pointer border border-zinc-700 hover:border-rose-400/40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Action Master Controls */}
            <div className="flex items-center justify-between bg-[#0c0d12] p-3.5 rounded-2xl border border-zinc-800 flex-wrap gap-3">
              <div className="flex items-center gap-2 text-zinc-200 text-xs font-semibold">
                <Sliders className="w-4 h-4 text-amber-400" />
                <span>Quick Authority Presets:</span>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setUserPermissions((prev) =>
                      prev.map((p) => ({
                        ...p,
                        canCreate: true, canEdit: true, canDelete: true, canView: true,
                        canApprove: true, canPrint: true, canExport: true,
                      }))
                    );
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/35 text-xs font-bold cursor-pointer flex items-center gap-1.5 transition-all"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Grant All Access</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUserPermissions((prev) =>
                      prev.map((p) => ({
                        ...p,
                        canCreate: false, canEdit: false, canDelete: false, canView: false,
                        canApprove: false, canPrint: false, canExport: false,
                      }))
                    );
                  }}
                  className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-400/35 text-xs font-bold cursor-pointer flex items-center gap-1.5 transition-all"
                >
                  <Minus className="w-3.5 h-3.5 text-rose-400" />
                  <span>Revoke All Access</span>
                </button>
              </div>
            </div>

            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-xs text-amber-200">
              💡 <strong>Visibility Rule:</strong> Checking <strong>VIEW</strong> enables that module card and navigation link. Unchecking <strong>VIEW</strong> completely hides that entire module for this operator.
            </div>

            {/* Matrix Table */}
            <div className="overflow-x-auto flex-1 overflow-y-auto max-h-72 scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-zinc-900 rounded-2xl border border-zinc-800">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-800 bg-[#0c0d12] text-amber-300 text-xs font-bold sticky top-0 z-10">
                    <th className="py-3 px-4">MODULE & FUNCTION</th>
                    <th className="py-3 px-3 text-center bg-[#14161f] text-emerald-300 border-x border-zinc-800">
                      VIEW<br /><span className="text-[10px] font-normal text-emerald-400/80">(Menu Card)</span>
                    </th>
                    <th className="py-3 px-2.5 text-center">CREATE<br /><span className="text-[10px] font-normal text-zinc-400">(Add)</span></th>
                    <th className="py-3 px-2.5 text-center">EDIT<br /><span className="text-[10px] font-normal text-zinc-400">(Update)</span></th>
                    <th className="py-3 px-2.5 text-center">DELETE<br /><span className="text-[10px] font-normal text-zinc-400">(Remove)</span></th>
                    <th className="py-3 px-2.5 text-center">APPROVE<br /><span className="text-[10px] font-normal text-zinc-400">(Validate)</span></th>
                    <th className="py-3 px-2.5 text-center">PRINT<br /><span className="text-[10px] font-normal text-zinc-400">(Print Slip)</span></th>
                    <th className="py-3 px-2.5 text-center">EXPORT<br /><span className="text-[10px] font-normal text-zinc-400">(Reports)</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {userPermissions.map((perm) => {
                    const moduleDescriptions = {
                      Sales: 'POS Checkout, Sale Invoices, Receipts',
                      Purchases: 'Add Purchase Bill, Stock Cards & Suppliers',
                      Inventory: 'Phase 3 Stock Control, Alerts & Demand Sheet',
                      Customers: 'Wholesale Buyers & Customer Ledgers',
                      Suppliers: 'Vendor List & Supplier Claim Returns',
                      Accounting: 'Financial Ledgers, Expenses & Aging',
                      Reports: 'Daily Sales Reports & Revenue Analytics',
                      Settings: 'Company Setup, User Accounts & Security',
                    };

                    return (
                      <tr key={perm.module} className="hover:bg-[#14161f]/60 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-white text-xs">{perm.module}</div>
                          <div className="text-[11px] text-zinc-400 mt-0.5">{moduleDescriptions[perm.module] || 'Module permissions'}</div>
                        </td>

                        {/* VIEW (EMERALD HIGHLIGHTED COLUMN FOR MENU ACCESS) */}
                        <td className="py-3 px-3 text-center bg-[#14161f]/60 border-x border-zinc-800">
                          <button
                            type="button"
                            onClick={() => togglePermission(perm.module, 'canView')}
                            className="cursor-pointer p-1 rounded-lg hover:bg-zinc-800 transition-colors"
                          >
                            {perm.canView ? (
                              <div className="flex items-center justify-center gap-1 text-emerald-300 font-bold text-xs">
                                <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400" />
                                <span>ENABLED</span>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-1 text-zinc-500 font-medium text-xs">
                                <div className="w-4 h-4 rounded-md border border-zinc-700 bg-[#0c0d12]"></div>
                                <span>HIDDEN</span>
                              </div>
                            )}
                          </button>
                        </td>

                        {['canCreate', 'canEdit', 'canDelete', 'canApprove', 'canPrint', 'canExport'].map((key) => (
                          <td key={key} className="py-3 px-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => togglePermission(perm.module, key)}
                              className="cursor-pointer p-1 rounded-lg hover:bg-zinc-800 transition-colors inline-block"
                            >
                              {perm[key] ? (
                                <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400 mx-auto" />
                              ) : (
                                <div className="w-4 h-4 rounded-md border border-zinc-700 bg-[#0c0d12] mx-auto"></div>
                              )}
                            </button>
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-zinc-800 pt-4">
              <div className="text-zinc-300 text-xs">
                Modifying permissions for: <strong className="text-emerald-400 font-mono">@{selectedUser.username}</strong>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowPermissionModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#14161f] hover:bg-[#1c2030] text-zinc-300 font-semibold cursor-pointer transition-all border border-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSavePermissions}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:to-yellow-400 text-black font-black shadow-lg shadow-amber-500/20 cursor-pointer flex items-center gap-2 transition-all active:scale-[0.98] border border-amber-300/60"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[3]" />
                  <span>Save & Apply Matrix</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 3: FULL EXPANDED WINDOW: EMPLOYEE DETAILS, COMMISSION, OVERTIME & PRINT CONSOLE (Onyx Black & Gold) ── */}
      {showEmployeeModal && employeeDetailUser && (
        <div className="fixed inset-0 bg-[#090a0f] z-50 overflow-y-auto flex flex-col justify-between w-full h-full min-h-screen text-xs font-sans antialiased p-4 md:p-8 space-y-6 select-none animate-fadeIn">
          <div className="max-w-7xl mx-auto w-full space-y-6 flex flex-col justify-between flex-1">
            {/* Modal Header Banner */}
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300 shadow-sm shrink-0">
                  <UserIcon className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-bold text-lg text-white tracking-tight">
                      {employeeDetailUser.fullName}
                    </h3>
                    <span className="bg-amber-500/15 text-amber-300 text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border border-amber-400/35">
                      @{employeeDetailUser.username}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {employeeDetailUser.role} • {employeeDetailUser.branch ? employeeDetailUser.branch.name : 'Main Head Office'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handlePrintEmployeeStatement}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:to-yellow-400 text-black font-black text-xs shadow-lg shadow-amber-500/20 flex items-center gap-2 transition-all cursor-pointer border border-amber-300/60 active:scale-[0.98]"
                >
                  <Printer className="w-4 h-4 stroke-[3]" />
                  <span>Print Statement</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowEmployeeModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#14161f] hover:bg-[#1c2030] text-zinc-300 hover:text-white font-semibold text-xs cursor-pointer border border-zinc-700 flex items-center gap-1.5 transition-all"
                >
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>
            </div>

            {/* Quick KPI Overview Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 bg-[#0c0d12] p-4 sm:p-5 rounded-3xl border border-zinc-800 text-xs">
              <div className="bg-[#10121a] p-3.5 rounded-2xl border border-zinc-800">
                <span className="text-zinc-400 text-[10px] font-semibold uppercase tracking-wider block">Base Salary</span>
                <span className="text-white text-base font-bold font-mono mt-1 block">Rs. {editSalary.toLocaleString()}</span>
              </div>

              <div className="bg-[#10121a] p-3.5 rounded-2xl border border-zinc-800">
                <span className="text-zinc-400 text-[10px] font-semibold uppercase tracking-wider block">Invoices Count</span>
                <span className="text-blue-400 text-base font-bold font-mono mt-1 block">{activeInvoicesList.length} Bills</span>
              </div>

              <div className="bg-[#10121a] p-3.5 rounded-2xl border border-amber-500/30">
                <span className="text-amber-400 text-[10px] font-semibold uppercase tracking-wider block">Sales Volume</span>
                <span className="text-white text-base font-bold font-mono mt-1 block">Rs. {totalSalesGenerated.toLocaleString()}</span>
              </div>

              <div className="bg-[#10121a] p-3.5 rounded-2xl border border-emerald-500/35">
                <span className="text-emerald-400 text-[10px] font-semibold uppercase tracking-wider block">Total Profit</span>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-emerald-300 text-base font-bold font-mono">Rs. {totalProfitGenerated.toLocaleString()}</span>
                  <span className="text-[10px] text-emerald-400/80 font-mono">({overallMarginPercent}%)</span>
                </div>
              </div>

              <div className="bg-[#10121a] p-3.5 rounded-2xl border border-amber-400/40">
                <span className="text-amber-300 text-[10px] font-semibold uppercase tracking-wider block">Commission ({editCommissionRate}%)</span>
                <span className="text-amber-400 text-base font-bold font-mono mt-1 block">Rs. {totalCommissionEarned.toLocaleString()}</span>
              </div>

              <div className="bg-gradient-to-br from-amber-500/20 via-yellow-500/15 to-emerald-500/10 p-3.5 rounded-2xl border border-amber-400/50">
                <span className="text-amber-300 text-[10px] font-semibold uppercase tracking-wider block">Net Payable</span>
                <span className="text-white text-base font-black font-mono mt-1 block">Rs. {netTotalPayable.toLocaleString()}</span>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 border-b border-zinc-800 pb-2">
              <button
                type="button"
                onClick={() => setActiveTab('commission')}
                className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer transition-all ${activeTab === 'commission'
                  ? 'bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 text-black font-black shadow-md shadow-amber-500/20'
                  : 'bg-[#10121a] text-zinc-400 hover:text-white border border-zinc-800'
                  }`}
              >
                <Percent className="w-4 h-4" />
                <span>Sales Commission & Invoices</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('salary')}
                className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer transition-all ${activeTab === 'salary'
                  ? 'bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 text-black font-black shadow-md shadow-amber-500/20'
                  : 'bg-[#10121a] text-zinc-400 hover:text-white border border-zinc-800'
                  }`}
              >
                <DollarSign className="w-4 h-4" />
                <span>Base Salary & Joining</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('overtime')}
                className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer transition-all ${activeTab === 'overtime'
                  ? 'bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 text-black font-black shadow-md shadow-amber-500/20'
                  : 'bg-[#10121a] text-zinc-400 hover:text-white border border-zinc-800'
                  }`}
              >
                <Clock3 className="w-4 h-4" />
                <span>Overtime Charges</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer transition-all ${activeTab === 'history'
                  ? 'bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 text-black font-black shadow-md shadow-amber-500/20'
                  : 'bg-[#10121a] text-zinc-400 hover:text-white border border-zinc-800'
                  }`}
              >
                <History className="w-4 h-4" />
                <span>Transaction History</span>
              </button>
            </div>

            {/* TAB CONTENT 1: SALES COMMISSION & LIVE INVOICES BREAKDOWN */}
            {activeTab === 'commission' && (
              <div className="space-y-5">
                {/* Top Control Bar: Commission Rate Adjuster & Live Filter Tabs */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#0c0d12] p-4 sm:p-5 rounded-3xl border border-zinc-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300 shadow-sm shrink-0">
                      <Percent className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                        <span>Commission & Profit Engine</span>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                          Live DB Sync
                        </span>
                      </h4>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Invoices generated by <strong className="text-emerald-400">@{employeeDetailUser.username}</strong> ({employeeDetailUser.fullName})
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {/* Rate Adjuster Field */}
                    <div className="flex items-center gap-2 bg-[#10121a] px-3 py-1.5 rounded-2xl border border-amber-500/40">
                      <span className="text-zinc-300 font-semibold text-xs">Rate:</span>
                      <div className="relative w-20">
                        <input
                          type="number"
                          step="0.1"
                          value={editCommissionRate}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            setEditCommissionRate(val);
                          }}
                          className="w-full px-2 py-1 rounded-lg bg-[#0c0d12] border border-zinc-700 text-amber-400 font-mono font-bold text-xs text-center focus:outline-none focus:border-amber-400"
                        />
                        <span className="absolute right-1.5 top-1 font-bold text-amber-400 text-xs">%</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveEmployeeSalary}
                        disabled={savingEmployee}
                        className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold text-xs border border-amber-400/40 cursor-pointer transition-all active:scale-[0.98]"
                      >
                        {savingEmployee ? 'Saving...' : 'Save Rate'}
                      </button>
                    </div>

                    {/* Time Filters Bar */}
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center bg-[#10121a] p-1 rounded-2xl border border-zinc-800">
                        {[
                          { id: 'today', label: 'Day-Wise (Today)' },
                          { id: 'week', label: 'Week-Wise' },
                          { id: 'month', label: 'Month-Wise' },
                          { id: 'custom', label: 'Manual Date' },
                          { id: 'all', label: 'All Time' },
                        ].map((btn) => (
                          <button
                            key={btn.id}
                            type="button"
                            onClick={() => {
                              setTimeFilter(btn.id);
                              if (btn.id !== 'custom') {
                                fetchEmployeeSalesReport(employeeDetailUser, btn.id, editCommissionRate, customStartDate, customEndDate);
                              }
                            }}
                            className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                              timeFilter === btn.id
                                ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black font-black shadow-sm'
                                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
                            }`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Manual Date Filter Inputs Drawer */}
                  {timeFilter === 'custom' && (
                    <div className="p-3.5 bg-[#10121a] rounded-2xl border border-amber-500/40 shadow-lg flex flex-wrap items-center justify-between gap-3 animate-in fade-in slide-in-from-top-1 duration-200">
                      <div className="flex items-center gap-2 font-mono text-xs">
                        <span className="text-amber-400 font-bold flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Filter By Specific Date / Range:</span>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-1.5 font-mono text-xs">
                          <span className="text-zinc-400 font-semibold text-[11px]">From:</span>
                          <input
                            type="date"
                            value={customStartDate}
                            onChange={(e) => setCustomStartDate(e.target.value)}
                            className="px-2.5 py-1.5 rounded-xl bg-[#0c0d12] border border-zinc-700 text-white font-mono font-bold text-xs focus:outline-none focus:border-amber-400"
                          />
                        </div>

                        <div className="flex items-center gap-1.5 font-mono text-xs">
                          <span className="text-zinc-400 font-semibold text-[11px]">To:</span>
                          <input
                            type="date"
                            value={customEndDate}
                            onChange={(e) => setCustomEndDate(e.target.value)}
                            className="px-2.5 py-1.5 rounded-xl bg-[#0c0d12] border border-zinc-700 text-white font-mono font-bold text-xs focus:outline-none focus:border-amber-400"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (!customStartDate && !customEndDate) {
                              showToast('⚠️ Please select at least a Start Date or End Date.');
                              return;
                            }
                            fetchEmployeeSalesReport(employeeDetailUser, 'custom', editCommissionRate, customStartDate, customEndDate);
                          }}
                          className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-black font-black text-xs cursor-pointer shadow-md transition-all active:scale-[0.98] flex items-center gap-1.5"
                        >
                          <Filter className="w-3.5 h-3.5" />
                          <span>Apply Date Filter</span>
                        </button>

                        {(customStartDate || customEndDate) && (
                          <button
                            type="button"
                            onClick={() => {
                              setCustomStartDate('');
                              setCustomEndDate('');
                              setTimeFilter('all');
                              fetchEmployeeSalesReport(employeeDetailUser, 'all', editCommissionRate, '', '');
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs cursor-pointer transition-all"
                            title="Reset date filter"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Live Invoices Breakdown Table */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-xs text-white uppercase tracking-wider flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-amber-400" />
                      <span>Sales Invoices Breakdown ({computedCommissionLogs.length} Records)</span>
                    </h4>
                    {salesReportLoading && (
                      <span className="text-amber-400 text-xs font-mono animate-pulse flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 animate-spin" />
                        <span>Refreshing Invoices...</span>
                      </span>
                    )}
                  </div>

                  <div className="border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl bg-[#0c0d12]">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-[700px]">
                        <thead>
                          <tr className="bg-[#10121a] text-amber-300 text-[11px] font-bold border-b border-zinc-800 uppercase tracking-wider">
                            <th className="py-3.5 px-4">Invoice #</th>
                            <th className="py-3.5 px-4">Date & Time</th>
                            <th className="py-3.5 px-4">Customer</th>
                            <th className="py-3.5 px-4 text-right">Invoice Amount</th>
                            <th className="py-3.5 px-4 text-right">Profit in Invoice</th>
                            <th className="py-3.5 px-4 text-center">Rate</th>
                            <th className="py-3.5 px-4 text-right">{editCommissionRate}% Commission</th>
                            <th className="py-3.5 px-4 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800 text-xs font-sans">
                          {computedCommissionLogs.length > 0 ? (
                            computedCommissionLogs.map((c) => (
                              <tr key={c.id} className={`transition-colors ${c.isReturned ? 'bg-rose-950/20 hover:bg-rose-950/30' : 'hover:bg-[#14161f]/80'}`}>
                                <td className="py-3.5 px-4 font-mono font-bold text-emerald-400">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span>#INV-{c.invoiceNo}</span>
                                    {c.isReturned && (
                                      <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-rose-600 text-white uppercase tracking-wider">
                                        RETURNED
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-3.5 px-4 font-mono text-zinc-300 text-[11px]">
                                  {c.dateTime || c.date}
                                </td>
                                <td className="py-3.5 px-4">
                                  <span className="text-white font-bold block">{c.customerName || 'Counter Sale'}</span>
                                  {c.customerAccNo && (
                                    <span className="text-[10px] text-zinc-500 font-mono">Acc #{c.customerAccNo}</span>
                                  )}
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono font-bold">
                                  {c.isReturned ? (
                                    <span className="text-rose-400 font-black">
                                      -Rs. {c.rawSaleAmount.toLocaleString()}
                                    </span>
                                  ) : (
                                    <span className="text-zinc-100">
                                      Rs. {c.saleAmount.toLocaleString()}
                                    </span>
                                  )}
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono">
                                  {c.isReturned ? (
                                    <span className="text-rose-400 font-bold">
                                      -Rs. {Math.abs(c.profitAmount).toLocaleString()}
                                      <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-500/15 text-rose-300 border border-rose-400/25 inline-block">
                                        Deducted
                                      </span>
                                    </span>
                                  ) : (
                                    <>
                                      <span className="text-emerald-400 font-bold">Rs. {c.profitAmount.toLocaleString()}</span>
                                      <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25 inline-block">
                                        +{c.profitMarginPercent}%
                                      </span>
                                    </>
                                  )}
                                </td>
                                <td className="py-3.5 px-4 text-center font-bold text-amber-400 font-mono">
                                  {c.rate}%
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono font-black text-sm">
                                  {c.isReturned ? (
                                    <div className="text-rose-400">
                                      <span>-Rs. {Math.abs(c.calculatedCommission).toLocaleString()}</span>
                                      <span className="block text-[9.5px] font-extrabold text-rose-300">(Deducted)</span>
                                    </div>
                                  ) : (
                                    <span className="text-amber-300">
                                      Rs. {c.calculatedCommission.toLocaleString()}
                                    </span>
                                  )}
                                </td>
                                <td className="py-3.5 px-4 text-center">
                                  <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold border ${
                                    c.isReturned
                                      ? 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                                      : 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                                  }`}>
                                    {c.status || (c.isReturned ? 'Returned' : 'Paid')}
                                  </span>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan="8" className="py-12 text-center text-zinc-500 text-xs">
                                <div className="flex flex-col items-center justify-center space-y-2">
                                  <Receipt className="w-8 h-8 text-zinc-600 stroke-[1.5]" />
                                  <p className="text-zinc-400 font-semibold">No invoices generated by this salesman in the selected period.</p>
                                  <p className="text-[11px] text-zinc-500">When @{employeeDetailUser.username} logs in and creates POS invoices, they will automatically appear here with exact profits and commissions.</p>
                                </div>
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT 2: BASE SALARY & JOINING DATE */}
            {activeTab === 'salary' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Joining Date Field */}
                  <div className="space-y-1.5 bg-[#0c0d12] p-4.5 rounded-3xl border border-zinc-800">
                    <label className="block text-zinc-200 font-bold flex items-center gap-1.5 text-xs">
                      <Calendar className="w-4 h-4 text-emerald-400" />
                      <span>Employee Joining Date</span>
                    </label>
                    <input
                      type="date"
                      value={editJoiningDate}
                      onChange={(e) => setEditJoiningDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#10121a] border border-zinc-800 text-emerald-400 font-mono font-bold text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                    />
                  </div>

                  {/* Base Salary Input */}
                  <div className="space-y-1.5 bg-[#0c0d12] p-4.5 rounded-3xl border border-zinc-800">
                    <label className="block text-zinc-200 font-bold flex items-center gap-1.5 text-xs">
                      <DollarSign className="w-4 h-4 text-amber-400" />
                      <span>Base Monthly Salary (PKR)</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-2.5 font-bold text-amber-500 font-mono">Rs.</span>
                      <input
                        type="number"
                        value={editSalary}
                        onChange={(e) => setEditSalary(parseFloat(e.target.value) || 0)}
                        className="w-full pl-12 pr-4 py-2.5 rounded-xl bg-[#10121a] border border-amber-500/50 text-amber-400 font-mono font-bold text-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                      />
                    </div>
                  </div>
                </div>

                {/* Quick Increment / Decrement Buttons */}
                <div className="space-y-3 bg-[#0c0d12] p-5 rounded-3xl border border-zinc-800">
                  <span className="text-xs text-zinc-300 font-bold uppercase tracking-wider block">
                    Quick Salary Adjustments (Increment / Decrement):
                  </span>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <button
                      type="button"
                      onClick={() => handleIncrementSalary(5000)}
                      className="py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 font-bold text-xs border border-emerald-400/35 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-emerald-400" />
                      <span>Increment +5,000</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleIncrementSalary(1000)}
                      className="py-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 font-semibold text-xs border border-emerald-400/25 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Increment +1,000</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDecrementSalary(5000)}
                      className="py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-bold text-xs border border-rose-400/35 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Minus className="w-4 h-4 text-rose-400" />
                      <span>Decrement -5,000</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDecrementSalary(1000)}
                      className="py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 font-semibold text-xs border border-rose-400/25 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5 text-rose-400" />
                      <span>Decrement -1,000</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT 3: OVERTIME CHARGES */}
            {activeTab === 'overtime' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#0c0d12] p-5 rounded-3xl border border-zinc-800">
                  <div>
                    <label className="block text-zinc-200 font-semibold mb-1">Overtime Hourly Rate (PKR/hr)</label>
                    <div className="relative">
                      <input
                        type="number"
                        value={editOvertimeRate}
                        onChange={(e) => setEditOvertimeRate(parseFloat(e.target.value) || 0)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#10121a] border border-amber-500/50 text-amber-400 font-mono font-bold text-sm"
                      />
                      <span className="absolute right-3.5 top-2.5 font-bold text-amber-400/70 text-xs">Rs/hr</span>
                    </div>
                  </div>

                  <div>
                    <span className="block text-zinc-400 font-semibold mb-1">Total Overtime Hours</span>
                    <div className="px-3.5 py-2.5 rounded-xl bg-[#10121a] border border-zinc-800 font-mono font-bold text-sm text-white">
                      {totalOvertimeHours} Hours
                    </div>
                  </div>

                  <div>
                    <span className="block text-zinc-400 font-semibold mb-1">Total Overtime Earnings</span>
                    <div className="px-3.5 py-2.5 rounded-xl bg-[#10121a] border border-emerald-500/50 font-mono font-bold text-sm text-emerald-400">
                      Rs. {totalOvertimeEarned.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Add Overtime Entry Mini Form */}
                <form onSubmit={handleAddOvertimeEntry} className="bg-[#0c0d12] p-5 rounded-3xl border border-zinc-800 space-y-3.5">
                  <h4 className="font-bold text-xs text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Plus className="w-4 h-4" />
                    <span>Log New Overtime Entry</span>
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-zinc-400 text-xs font-medium mb-1">Shift Date</label>
                      <input
                        type="date"
                        value={newOtDate}
                        onChange={(e) => setNewOtDate(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl bg-[#10121a] border border-zinc-800 text-white font-mono text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-zinc-400 text-xs font-medium mb-1">Overtime Hours</label>
                      <input
                        type="number"
                        step="0.5"
                        value={newOtHours}
                        onChange={(e) => setNewOtHours(e.target.value)}
                        placeholder="e.g. 2.5"
                        className="w-full px-3.5 py-2 rounded-xl bg-[#10121a] border border-zinc-800 text-emerald-400 font-mono font-bold text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-zinc-400 text-xs font-medium mb-1">Reason / Shift Detail</label>
                      <input
                        type="text"
                        value={newOtReason}
                        onChange={(e) => setNewOtReason(e.target.value)}
                        placeholder="e.g. Month End Audit"
                        className="w-full px-3.5 py-2 rounded-xl bg-[#10121a] border border-zinc-800 text-white text-xs"
                      />
                    </div>

                    <div className="flex items-end">
                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:to-yellow-400 text-black font-black text-xs shadow-md transition-all cursor-pointer border border-amber-300/60"
                      >
                        + Add Overtime Log
                      </button>
                    </div>
                  </div>
                </form>

                {/* Overtime Log Table */}
                <div className="border border-zinc-800 rounded-2xl overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#0c0d12] text-amber-300 text-xs font-bold border-b border-zinc-800">
                        <th className="py-2.5 px-4">DATE</th>
                        <th className="py-2.5 px-4">TASK / SHIFT DESCRIPTION</th>
                        <th className="py-2.5 px-3 text-center">HOURS</th>
                        <th className="py-2.5 px-3 text-right">HOURLY RATE</th>
                        <th className="py-2.5 px-3 text-right">TOTAL AMOUNT</th>
                        <th className="py-2.5 px-3 text-center">STATUS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800">
                      {computedOvertimeLogs.length > 0 ? (
                        computedOvertimeLogs.map((o) => (
                          <tr key={o.id} className="hover:bg-[#14161f]/70">
                            <td className="py-2.5 px-4 font-mono font-bold text-zinc-200">{o.date}</td>
                            <td className="py-2.5 px-4 text-white font-bold">{o.description}</td>
                            <td className="py-2.5 px-3 text-center font-bold text-emerald-400">{o.hours} hrs</td>
                            <td className="py-2.5 px-3 text-right font-mono text-zinc-300">Rs. {o.rate}/hr</td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-400">Rs. {o.amount.toLocaleString()}</td>
                            <td className="py-2.5 px-3 text-center">
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                                {o.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="6" className="py-8 text-center text-zinc-500 text-xs">
                            No overtime records logged for this employee.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB CONTENT 4: FULL TRANSACTION LEDGER HISTORY */}
            {activeTab === 'history' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs text-amber-300 uppercase tracking-wider flex items-center gap-2">
                    <History className="w-4 h-4 text-amber-300" />
                    <span>Payroll & Transaction Ledger</span>
                  </h4>

                  <button
                    type="button"
                    onClick={handlePrintEmployeeStatement}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold text-xs border border-amber-400/35 flex items-center gap-1.5 cursor-pointer transition-all"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Ledger Statement</span>
                  </button>
                </div>

                <div className="border border-zinc-800 rounded-2xl overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#0c0d12] text-amber-300 text-xs font-bold border-b border-zinc-800">
                        <th className="py-2.5 px-4">DATE</th>
                        <th className="py-2.5 px-4">TYPE</th>
                        <th className="py-2.5 px-4">DESCRIPTION / REFERENCE</th>
                        <th className="py-2.5 px-4 text-right">AMOUNT (PKR)</th>
                        <th className="py-2.5 px-4 text-center">METHOD</th>
                        <th className="py-2.5 px-4 text-center">STATUS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800">
                      <tr>
                        <td colSpan="6" className="py-8 text-center text-zinc-500 text-xs">
                          No payroll or ledger transactions recorded for this employee.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Modal Footer Actions */}
            <div className="flex items-center justify-between border-t border-zinc-800 pt-4">
              <div className="text-zinc-300 text-xs">
                <span>Net Total Payable: </span>
                <strong className="text-amber-400 font-bold font-mono text-base">Rs. {netTotalPayable.toLocaleString()}</strong>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowEmployeeModal(false)}
                  className="px-5 py-2.5 rounded-xl bg-[#14161f] hover:bg-[#1c2030] text-zinc-300 font-semibold text-xs cursor-pointer border border-zinc-700"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleSaveEmployeeSalary}
                  disabled={savingEmployee}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:to-yellow-400 text-black font-black text-xs shadow-lg shadow-amber-500/20 flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98] border border-amber-300/60"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[3]" />
                  <span>{savingEmployee ? 'Saving...' : 'Save Employee Details & Salary'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

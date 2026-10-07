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
  Calendar,
  Clock,
  DollarSign,
  FileText,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Award,
  Search,
  Plus,
  Printer,
  CheckSquare,
  XSquare,
  CreditCard,
  RefreshCw,
  Building2,
  Briefcase,
  Percent,
  Banknote,
  Trash2,
  ArrowDownCircle,
  ArrowUpRight,
  HelpCircle,
  Receipt,
  FileSpreadsheet,
  ChevronRight,
  UserCheck,
  Crown,
  PieChart,
  Wallet,
  Scale,
  Landmark,
  ShieldCheck,
  Lock,
  BadgeCheck,
  Layers,
  ArrowDownRight,
  BarChart3,
  ShieldAlert,
} from 'lucide-react';
import apiClient from '../services/apiClient';

export default function HRPayrollManager({ themeMode = 'light', isLight: propIsLight, initialTab, autoOpenTakeProfit }) {
  const [localThemeMode] = useState(() => {
    return safeStorage.getItem('pos_theme') || 'light';
  });
  const isLight = propIsLight !== undefined ? propIsLight : (themeMode === 'light' || localThemeMode === 'light');

  // Active Tab: 'directory' | 'attendance' | 'leaves' | 'advances' | 'payroll' | 'owner-profit'
  const [activeTab, setActiveTab] = useState(() => {
    const target = safeStorage.getItem('hr_target_tab');
    if (target) {
      safeStorage.removeItem('hr_target_tab');
      return target;
    }
    return initialTab || 'directory';
  });
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  // Core Data States
  const [employees, setEmployees] = useState([]);
  const [attendanceLogs, setAttendanceLogs] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [salaryAdvances, setSalaryAdvances] = useState([]);
  const [payrolls, setPayrolls] = useState([]);

  // Store Owner Profit & Drawings States
  const [ownerProfitData, setOwnerProfitData] = useState(null);
  const [loadingOwnerProfit, setLoadingOwnerProfit] = useState(false);
  const [showTakeProfitModal, setShowTakeProfitModal] = useState(() => {
    const shouldOpen = safeStorage.getItem('hr_open_take_profit');
    if (shouldOpen === 'true') {
      safeStorage.removeItem('hr_open_take_profit');
      return true;
    }
    return Boolean(autoOpenTakeProfit);
  });
  const [showOwnerProfitStatementModal, setShowOwnerProfitStatementModal] = useState(false);
  const [selectedDrawingForPrint, setSelectedDrawingForPrint] = useState(null);
  const [profitWithdrawAmount, setProfitWithdrawAmount] = useState('');
  const [profitWithdrawMethod, setProfitWithdrawMethod] = useState('Cash');
  const [profitWithdrawReason, setProfitWithdrawReason] = useState('Store Owner Profit Distribution');
  const [profitWithdrawNotes, setProfitWithdrawNotes] = useState('');
  const [profitWithdrawDate, setProfitWithdrawDate] = useState(() => {
    const d = new Date();
    return d.toISOString().split('T')[0];
  });
  const [submittingProfitWithdraw, setSubmittingProfitWithdraw] = useState(false);

  // Month-Wise Period Tracking for Owner Profit & Payroll
  const [profitMonthFilter, setProfitMonthFilter] = useState(() => {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${d.getFullYear()}-${mm}`;
  });

  // Search & Filter
  const [empSearch, setEmpSearch] = useState('');
  const [advanceSearch, setAdvanceSearch] = useState('');
  const [monthYearFilter, setMonthYearFilter] = useState(() => {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${d.getFullYear()}-${mm}`;
  });

  // Modals State
  const [showAddEmpModal, setShowAddEmpModal] = useState(false);
  const [showLogAttendanceModal, setShowLogAttendanceModal] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [showGeneratePayrollModal, setShowGeneratePayrollModal] = useState(false);
  const [selectedSlipForPrint, setSelectedSlipForPrint] = useState(null);

  // Employee Advance Statement Modal State
  const [selectedEmpForStatement, setSelectedEmpForStatement] = useState(null);
  const [employeeStatementData, setEmployeeStatementData] = useState(null);
  const [loadingStatement, setLoadingStatement] = useState(false);
  const [isPrintingStatement, setIsPrintingStatement] = useState(false);

  // Disburse Salary Modal State
  const [showDisburseModal, setShowDisburseModal] = useState(false);
  const [disburseTargetSlip, setDisburseTargetSlip] = useState(null);
  const [disburseMethod, setDisburseMethod] = useState('Cash');
  const [accountLiquidity, setAccountLiquidity] = useState({ cashInHand: 0, bankBalance: 0 });

  // Form States
  // 1. Employee
  const [empName, setEmpName] = useState('');
  const [empCnic, setEmpCnic] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empDesignation, setEmpDesignation] = useState('Pharmacist');
  const [empDepartment, setEmpDepartment] = useState('Pharmacy Operations');
  const [empSalary, setEmpSalary] = useState(35000);
  const [empCommission, setEmpCommission] = useState(1.0);
  const [empBankAccount, setEmpBankAccount] = useState('');

  // 2. Attendance
  const [selectedEmpForAtt, setSelectedEmpForAtt] = useState('');
  const [attStatus, setAttStatus] = useState('Present');
  const [attTimeIn, setAttTimeIn] = useState('09:00');
  const [attTimeOut, setAttTimeOut] = useState('18:00');
  const [attOvertime, setAttOvertime] = useState(0);

  // 3. Leaves
  const [selectedEmpForLeave, setSelectedEmpForLeave] = useState('');
  const [leaveType, setLeaveType] = useState('Casual');
  const [leaveFrom, setLeaveFrom] = useState('');
  const [leaveTo, setLeaveTo] = useState('');
  const [leaveReason, setLeaveReason] = useState('');

  // 4. Advances
  const [selectedEmpForAdvance, setSelectedEmpForAdvance] = useState('');
  const [advAmount, setAdvAmount] = useState(5000);
  const [advPaymentMethod, setAdvPaymentMethod] = useState('Cash');
  const [advReason, setAdvReason] = useState('');
  const [advNotes, setAdvNotes] = useState('');

  // 5. Payroll
  const [selectedEmpForPay, setSelectedEmpForPay] = useState('');
  const [payOvertime, setPayOvertime] = useState(0);
  const [payCommission, setPayCommission] = useState(0);
  const [payAdvanceDeduction, setPayAdvanceDeduction] = useState(0);
  const [payDeductions, setPayDeductions] = useState(0);
  const [empCommissionMeta, setEmpCommissionMeta] = useState(null);

  const showToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3800);
  };

  const fetchOwnerProfitData = async (targetMonth) => {
    setLoadingOwnerProfit(true);
    try {
      const m = targetMonth !== undefined ? targetMonth : profitMonthFilter;
      const url = m ? `/hr/owner-profit-summary?monthYear=${m}` : '/hr/owner-profit-summary';
      const res = await apiClient.get(url);
      if (res) {
        setOwnerProfitData(res);
      }
    } catch (err) {
      console.error('Error fetching owner profit data:', err);
    } finally {
      setLoadingOwnerProfit(false);
    }
  };

  const fetchHRData = async () => {
    setLoading(true);
    try {
      const [empRes, attRes, leaveRes, advRes, payRes, summaryRes, profitRes] = await Promise.all([
        apiClient.get('/hr/employees'),
        apiClient.get('/hr/attendance'),
        apiClient.get('/hr/leaves'),
        apiClient.get('/hr/advances').catch(() => []),
        apiClient.get('/hr/payrolls'),
        apiClient.get('/accounts/summary').catch(() => ({ cashInHand: 0, bankBalance: 0 })),
        apiClient.get(`/hr/owner-profit-summary?monthYear=${profitMonthFilter}`).catch(() => null),
      ]);

      if (Array.isArray(empRes)) {
        setEmployees(empRes);
        if (empRes.length > 0) {
          if (!selectedEmpForAtt) setSelectedEmpForAtt(empRes[0].id);
          if (!selectedEmpForLeave) setSelectedEmpForLeave(empRes[0].id);
          if (!selectedEmpForAdvance) setSelectedEmpForAdvance(empRes[0].id);
          if (!selectedEmpForPay) setSelectedEmpForPay(empRes[0].id);
        }
      }
      if (Array.isArray(attRes)) setAttendanceLogs(attRes);
      if (Array.isArray(leaveRes)) setLeaveRequests(leaveRes);
      if (Array.isArray(advRes)) setSalaryAdvances(advRes);
      if (Array.isArray(payRes)) setPayrolls(payRes);
      if (summaryRes) {
        setAccountLiquidity({
          cashInHand: summaryRes.cashInHand || 0,
          bankBalance: summaryRes.bankBalance || 0,
        });
      }
      if (profitRes) {
        setOwnerProfitData(profitRes);
      }
    } catch (err) {
      console.warn('Error loading HR data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHRData();

    const handleOpenHRTab = (e) => {
      if (e.detail) {
        if (typeof e.detail === 'string') {
          setActiveTab(e.detail);
        } else if (typeof e.detail === 'object') {
          if (e.detail.tab) setActiveTab(e.detail.tab);
          if (e.detail.openTakeProfit) setShowTakeProfitModal(true);
        }
      }
    };

    window.addEventListener('open_hr_tab', handleOpenHRTab);
    return () => {
      window.removeEventListener('open_hr_tab', handleOpenHRTab);
    };
  }, []);

  // Auto-fetch live profit data when Owner Profit tab is active or month filter changes
  useEffect(() => {
    if (activeTab === 'owner-profit') {
      fetchOwnerProfitData(profitMonthFilter);
    }
  }, [activeTab, profitMonthFilter]);

  // Calculate live sales commission and pending advance balance when selecting employee for payroll
  useEffect(() => {
    if (!selectedEmpForPay) return;
    const fetchCommissionAndAdvance = async () => {
      try {
        const res = await apiClient.get(`/hr/employees/${selectedEmpForPay}/commission?monthYear=${monthYearFilter}`);
        if (res) {
          setEmpCommissionMeta(res);
          if (res.calculatedCommission !== undefined) {
            setPayCommission(res.calculatedCommission);
          }
          if (res.pendingAdvanceBalance !== undefined) {
            setPayAdvanceDeduction(res.pendingAdvanceBalance);
          }
        }
      } catch (err) {
        console.warn('Error fetching commission & advance balance:', err);
      }
    };
    fetchCommissionAndAdvance();
  }, [selectedEmpForPay, monthYearFilter]);

  // Fetch Full Employee Advance Statement & Ledger
  const handleOpenStatement = async (emp) => {
    setSelectedEmpForStatement(emp);
    setLoadingStatement(true);
    try {
      const res = await apiClient.get(`/hr/employees/${emp.id}/advance-statement`);
      if (res) {
        setEmployeeStatementData(res);
      }
    } catch (err) {
      console.error('Error fetching advance statement:', err);
      showToast('Failed to load advance statement.');
    } finally {
      setLoadingStatement(false);
    }
  };

  // Handle Record Owner Profit Withdrawal / Drawing
  const handleRecordProfitWithdrawal = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const parsedAmt = parseFloat(profitWithdrawAmount);
    if (isNaN(parsedAmt) || parsedAmt <= 0) {
      showToast('Please enter a valid profit withdrawal amount greater than 0.');
      return;
    }

    setSubmittingProfitWithdraw(true);
    try {
      const payload = {
        amount: parsedAmt,
        paymentMethod: profitWithdrawMethod,
        reason: profitWithdrawReason,
        notes: profitWithdrawNotes,
        date: profitWithdrawDate,
      };

      const res = await apiClient.post('/hr/owner-drawings', payload);
      if (res && res.transaction) {
        showToast(`✅ Store Owner Profit Drawing #${res.transaction.voucherNo} of Rs. ${Number(res.transaction.amount).toLocaleString()} logged successfully!`);
        setShowTakeProfitModal(false);
        setProfitWithdrawAmount('');
        setProfitWithdrawNotes('');
        fetchOwnerProfitData();
        fetchHRData();
      }
    } catch (err) {
      console.error('Error recording profit drawing:', err);
      showToast(err.response?.data?.error || 'Failed to record owner profit drawing.');
    } finally {
      setSubmittingProfitWithdraw(false);
    }
  };

  // Handle Delete/Void Owner Profit Drawing
  const handleDeleteOwnerDrawing = async (txId) => {
    if (!window.confirm('Are you sure you want to void / delete this owner profit withdrawal voucher?')) return;
    try {
      await apiClient.delete(`/hr/owner-drawings/${txId}`);
      showToast('Owner profit drawing voucher deleted.');
      fetchOwnerProfitData();
      fetchHRData();
    } catch (err) {
      console.error('Error deleting profit drawing:', err);
      showToast('Failed to delete profit drawing voucher.');
    }
  };

  // Handle Register Employee
  const handleRegisterEmployee = async (e) => {
    e.preventDefault();
    if (!empName) {
      showToast('Employee Full Name is required.');
      return;
    }

    try {
      const payload = {
        fullName: empName,
        cnic: empCnic,
        phone: empPhone,
        email: empEmail,
        designation: empDesignation,
        department: empDepartment,
        basicSalary: empSalary,
        commissionRate: empCommission,
        bankAccount: empBankAccount,
      };

      const res = await apiClient.post('/hr/employees', payload);
      if (res && res.id) {
        showToast(`✅ Registered Employee @${res.fullName} (${res.empNo})`);
        setShowAddEmpModal(false);
        setEmpName('');
        setEmpCnic('');
        setEmpPhone('');
        fetchHRData();
      }
    } catch (err) {
      console.error('Error adding employee:', err);
      showToast('Failed to register employee.');
    }
  };

  // Handle Log Attendance
  const handleLogAttendance = async (e) => {
    e.preventDefault();
    if (!selectedEmpForAtt) return;

    try {
      const payload = {
        employeeId: selectedEmpForAtt,
        status: attStatus,
        timeIn: attTimeIn,
        timeOut: attTimeOut,
        overtimeHrs: attOvertime,
      };

      const res = await apiClient.post('/hr/attendance', payload);
      if (res && res.id) {
        showToast(`✅ Attendance logged for ${res.employee ? res.employee.fullName : 'Employee'}`);
        setShowLogAttendanceModal(false);
        fetchHRData();
      }
    } catch (err) {
      console.error('Error logging attendance:', err);
      showToast('Failed to log attendance.');
    }
  };

  // Handle Submit Leave Request
  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    if (!selectedEmpForLeave || !leaveStartDate || !leaveEndDate) {
      showToast('Please select Employee and leave dates.');
      return;
    }

    try {
      const payload = {
        employeeId: selectedEmpForLeave,
        leaveType,
        startDate: leaveStartDate,
        endDate: leaveEndDate,
        reason: leaveReason,
      };

      const res = await apiClient.post('/hr/leaves', payload);
      if (res && res.id) {
        showToast('✅ Leave request submitted successfully.');
        setShowLeaveModal(false);
        setLeaveReason('');
        fetchHRData();
      }
    } catch (err) {
      console.error('Error submitting leave:', err);
      showToast('Failed to submit leave request.');
    }
  };

  // Handle Approve/Reject Leave
  const handleUpdateLeaveStatus = async (leaveId, statusVal) => {
    try {
      const res = await apiClient.patch(`/hr/leaves/${leaveId}/status`, { status: statusVal });
      if (res) {
        showToast(`Leave status updated to ${statusVal}.`);
        fetchHRData();
      }
    } catch (err) {
      console.error('Error updating leave status:', err);
      showToast('Failed to update leave status.');
    }
  };

  // Handle Disburse Salary Advance
  const handleDisburseAdvance = async (e) => {
    e.preventDefault();
    if (!selectedEmpForAdvance || !advAmount || parseFloat(advAmount) <= 0) {
      showToast('Please select Employee and enter valid advance amount.');
      return;
    }

    try {
      const payload = {
        employeeId: selectedEmpForAdvance,
        amount: parseFloat(advAmount),
        paymentMethod: advPaymentMethod,
        reason: advReason,
        notes: advNotes,
      };

      const res = await apiClient.post('/hr/advances', payload);
      if (res && res.id) {
        showToast(`✅ Advance #${res.advanceNo} of Rs. ${Number(res.amount).toLocaleString()} Disbursed via ${advPaymentMethod}! Logged to Shop Expenses.`);
        setShowAdvanceModal(false);
        setAdvReason('');
        setAdvNotes('');
        fetchHRData();
        if (selectedEmpForStatement && selectedEmpForStatement.id === selectedEmpForAdvance) {
          handleOpenStatement(selectedEmpForStatement);
        }
      }
    } catch (err) {
      console.error('Error issuing advance:', err);
      showToast(err.response?.data?.error || 'Failed to issue salary advance.');
    }
  };

  // Handle Delete Advance
  const handleDeleteAdvance = async (advanceId) => {
    if (!window.confirm('Are you sure you want to void/delete this salary advance?')) return;
    try {
      await apiClient.delete(`/hr/advances/${advanceId}`);
      showToast('✅ Salary advance deleted successfully.');
      fetchHRData();
      if (selectedEmpForStatement) {
        handleOpenStatement(selectedEmpForStatement);
      }
    } catch (err) {
      console.error('Error deleting advance:', err);
      showToast(err.response?.data?.error || 'Failed to delete advance.');
    }
  };

  // Handle Generate Payroll Slip
  const handleGeneratePayroll = async (e) => {
    e.preventDefault();
    if (!selectedEmpForPay) return;

    try {
      const payload = {
        employeeId: selectedEmpForPay,
        monthYear: monthYearFilter,
        overtimePay: payOvertime,
        salesCommission: payCommission,
        advanceDeduction: payAdvanceDeduction,
        deductions: payDeductions,
      };

      const res = await apiClient.post('/hr/payrolls/generate', payload);
      if (res && res.id) {
        showToast(`✅ Payroll Slip ${res.payrollNo} Generated for ${res.employee ? res.employee.fullName : 'Employee'}`);
        setShowGeneratePayrollModal(false);
        fetchHRData();
        if (selectedEmpForStatement && selectedEmpForStatement.id === selectedEmpForPay) {
          handleOpenStatement(selectedEmpForStatement);
        }
      }
    } catch (err) {
      console.error('Error generating payroll:', err);
      showToast(err.response?.data?.error || 'Failed to generate payroll.');
    }
  };

  // Open Disburse Modal
  const handleOpenDisburseModal = (payrollSlip) => {
    setDisburseTargetSlip(payrollSlip);
    setDisburseMethod('Cash');
    setShowDisburseModal(true);
  };

  // Confirm Pay Salary & Post Expense
  const handlePaySalaryConfirm = async () => {
    if (!disburseTargetSlip) return;

    try {
      const res = await apiClient.post(`/hr/payrolls/${disburseTargetSlip.id}/pay`, {
        paymentMethod: disburseMethod,
      });

      if (res && res.id) {
        showToast(`✅ Salary of Rs. ${Number(disburseTargetSlip.netSalary).toLocaleString()} Disbursed via ${disburseMethod}! Posted to Shop Expenses.`);
        setShowDisburseModal(false);
        setDisburseTargetSlip(null);
        fetchHRData();
      }
    } catch (err) {
      console.error('Error disbursing salary:', err);
      showToast(err.response?.data?.error || 'Failed to disburse salary.');
    }
  };

  // Quick Action to open advance modal for specific employee
  const handleOpenAdvanceForEmp = (empId) => {
    setSelectedEmpForAdvance(empId);
    setAdvAmount(5000);
    setShowAdvanceModal(true);
  };

  // Quick Action to open payroll generation for specific employee
  const handleOpenPayrollForEmp = (empId) => {
    setSelectedEmpForPay(empId);
    setShowGeneratePayrollModal(true);
  };

  // Filter Employees
  const filteredEmployees = employees.filter((emp) => {
    const q = empSearch.toLowerCase();
    return !empSearch || emp.fullName.toLowerCase().includes(q) || emp.empNo.toLowerCase().includes(q) || emp.designation.toLowerCase().includes(q);
  });

  // Filter Advances
  const filteredAdvances = salaryAdvances.filter((adv) => {
    const q = advanceSearch.toLowerCase();
    const empName = adv.employee ? adv.employee.fullName.toLowerCase() : '';
    const advNo = (adv.advanceNo || '').toLowerCase();
    const reason = (adv.reason || '').toLowerCase();
    return !advanceSearch || empName.includes(q) || advNo.includes(q) || reason.includes(q);
  });

  // Calculate Metrics (Matches Users & Roles staff base payroll)
  const totalPayrollBudget = employees
    .filter((e) => e.designation !== 'Admin' && e.isActive !== false)
    .reduce((s, e) => s + (e.basicSalary || 0), 0);
  const totalDisbursed = payrolls.filter((p) => p.paymentStatus === 'Paid').reduce((s, p) => s + (p.netSalary || 0), 0);
  const totalPendingPayrolls = payrolls.filter((p) => p.paymentStatus === 'Unpaid').length;
  const totalAdvancesActive = salaryAdvances
    .filter((a) => a.status === 'Approved' || a.status === 'Pending')
    .reduce((s, a) => s + (a.amount || 0), 0);

  const selectedPayEmp = employees.find((e) => e.id === selectedEmpForPay);
  const currentBasic = selectedPayEmp ? selectedPayEmp.basicSalary : 0;
  const calculatedNetPay = Math.max(0, currentBasic + parseFloat(payOvertime || 0) + parseFloat(payCommission || 0) - parseFloat(payAdvanceDeduction || 0) - parseFloat(payDeductions || 0));

  if (loading) {
    return (
      <div className={`p-8 text-center font-sans font-medium flex items-center justify-center gap-3 ${isLight ? 'text-indigo-800 bg-slate-50' : 'text-indigo-300 bg-[#04060c]'}`}>
        <RefreshCw className="w-6 h-6 animate-spin text-indigo-600" />
        <span className="text-sm font-semibold tracking-wide">Loading HR & Payroll Management System...</span>
      </div>
    );
  }

  return (
    <div className={`w-full max-w-7xl mx-auto flex-1 min-h-full flex flex-col space-y-4 font-sans select-none overflow-y-auto overflow-x-hidden p-2 sm:p-4 md:p-6 transition-colors duration-300 ${
      isLight ? 'bg-slate-100 text-slate-900' : 'bg-[#04060c] text-slate-100'
    }`}>
      {/* Toast Notification */}
      {notification && (
        <div className={`fixed top-6 right-6 z-50 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-2 text-xs font-bold animate-bounce border backdrop-blur-md ${
          isLight ? 'bg-indigo-600/95 text-white border-indigo-400 shadow-indigo-500/30' : 'bg-indigo-900/95 text-white border-indigo-500 shadow-indigo-900/50'
        }`}>
          <CheckCircle2 className="w-4 h-4 text-emerald-300" />
          <span>{notification}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className={`border rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 transition-all ${
        isLight
          ? 'bg-gradient-to-r from-white via-indigo-50/50 to-white border-indigo-200 text-slate-900 shadow-slate-200/80'
          : 'bg-gradient-to-r from-[#0a0e1c] via-[#101428] to-[#0a0e1c] border-indigo-500/40 text-white shadow-2xl'
      }`}>
        <div className="flex items-center gap-3.5">
          <div className={`p-3 rounded-2xl border shadow-inner flex items-center justify-center shrink-0 ${
            isLight ? 'bg-indigo-100 border-indigo-300' : 'bg-indigo-950/90 border-indigo-500/60'
          }`}>
            <Users className={`w-7 h-7 sm:w-8 sm:h-8 ${isLight ? 'text-indigo-700' : 'text-indigo-300'}`} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-[10px] font-sans font-bold px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${
                isLight ? 'bg-indigo-100 text-indigo-900 border-indigo-300' : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
              }`}>
                HR & PAYROLL SUITE
              </span>
              <span className={`text-xs font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                Staff Directory • Attendance • Advances • Store Owner Profit
              </span>
            </div>
            <h1 className={`text-xl sm:text-2xl font-black tracking-tight font-sans mt-0.5 ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Human Resources & Payroll Management
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto justify-start lg:justify-end">
          <button
            onClick={() => { setActiveTab('owner-profit'); fetchOwnerProfitData(profitMonthFilter); }}
            className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg font-bold text-xs shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer border active:scale-98 ${
              activeTab === 'owner-profit'
                ? 'bg-amber-600 text-white border-amber-500 shadow-amber-900/30'
                : isLight
                ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                : 'bg-[#181206] hover:bg-[#251b0a] text-amber-300 border-amber-800'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span className="whitespace-nowrap font-bold uppercase tracking-wider">STORE OWNER PROFIT</span>
          </button>
          <button
            onClick={() => setShowAdvanceModal(true)}
            className="flex-1 sm:flex-none px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs shadow-md flex items-center justify-center gap-1.5 transition-all cursor-pointer border border-slate-700 active:scale-98"
          >
            <Banknote className="w-4 h-4 text-amber-400" />
            <span className="whitespace-nowrap uppercase tracking-wider">ISSUE ADVANCE</span>
          </button>
          <button
            onClick={() => setShowAddEmpModal(true)}
            className="flex-1 sm:flex-none px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer border border-indigo-500 active:scale-98"
          >
            <UserPlus className="w-4 h-4" />
            <span className="whitespace-nowrap uppercase tracking-wider">+ NEW EMPLOYEE</span>
          </button>
        </div>
      </div>

      {/* Top 5 KPI Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3 font-sans text-xs">
        <div className={`border rounded-2xl p-3.5 space-y-1 transition-all ${isLight ? 'bg-white border-indigo-200 shadow-xs' : 'bg-[#070c18] border-indigo-900/80 shadow-md'}`}>
          <span className={`font-semibold text-[10px] uppercase tracking-wider block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>STAFF HEADCOUNT</span>
          <div className={`text-lg sm:text-xl font-black tabular-nums ${isLight ? 'text-indigo-900' : 'text-indigo-300'}`}>{employees.length} Staff</div>
          <div className={`text-[11px] font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Active Profiles</div>
        </div>

        <div className={`border rounded-2xl p-3.5 space-y-1 transition-all ${isLight ? 'bg-white border-blue-200 shadow-xs' : 'bg-[#070c18] border-blue-900/80 shadow-md'}`}>
          <span className={`font-semibold text-[10px] uppercase tracking-wider block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>MONTHLY BASE BUDGET</span>
          <div className={`text-lg sm:text-xl font-black tabular-nums ${isLight ? 'text-blue-900' : 'text-blue-300'}`}>Rs. {totalPayrollBudget.toLocaleString()}</div>
          <div className={`text-[11px] font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Staff Base Salaries</div>
        </div>

        <div className={`border rounded-2xl p-3.5 space-y-1 transition-all ${isLight ? 'bg-white border-amber-200 shadow-xs' : 'bg-[#070c18] border-amber-900/80 shadow-md'}`}>
          <span className={`font-semibold text-[10px] uppercase tracking-wider block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>ACTIVE ADVANCES</span>
          <div className={`text-lg sm:text-xl font-black tabular-nums ${isLight ? 'text-amber-700' : 'text-amber-300'}`}>Rs. {totalAdvancesActive.toLocaleString()}</div>
          <div className={`text-[11px] font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Pending Deduction</div>
        </div>

        <div className={`border rounded-2xl p-3.5 space-y-1 transition-all ${isLight ? 'bg-white border-emerald-200 shadow-xs' : 'bg-[#070c18] border-emerald-900/80 shadow-md'}`}>
          <span className={`font-semibold text-[10px] uppercase tracking-wider block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>DISBURSED SALARIES</span>
          <div className={`text-lg sm:text-xl font-black tabular-nums ${isLight ? 'text-emerald-800' : 'text-emerald-300'}`}>Rs. {totalDisbursed.toLocaleString()}</div>
          <div className={`text-[11px] font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Paid Payroll Expenses</div>
        </div>

        <div className={`col-span-2 sm:col-span-1 border rounded-2xl p-3.5 space-y-1 transition-all ${isLight ? 'bg-white border-rose-200 shadow-xs' : 'bg-[#070c18] border-rose-900/80 shadow-md'}`}>
          <span className={`font-semibold text-[10px] uppercase tracking-wider block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>PENDING SLIPS</span>
          <div className={`text-lg sm:text-xl font-black tabular-nums ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>{totalPendingPayrolls} Slips</div>
          <div className={`text-[11px] font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Awaiting Payout</div>
        </div>
      </div>

      {/* Navigation Tabs Header */}
      <div className={`flex items-center justify-between border-b pb-2 ${isLight ? 'border-slate-300' : 'border-slate-800'}`}>
        <div className="flex items-center gap-1.5 sm:gap-2 font-sans text-xs overflow-x-auto w-full py-1">
          <button
            onClick={() => setActiveTab('directory')}
            className={`px-3 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer border flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'directory'
                ? isLight ? 'bg-indigo-600 text-white border-indigo-700 shadow-md' : 'bg-indigo-950 text-indigo-300 border-indigo-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>1. DIRECTORY ({employees.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('attendance')}
            className={`px-3 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer border flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'attendance'
                ? isLight ? 'bg-indigo-600 text-white border-indigo-700 shadow-md' : 'bg-indigo-950 text-indigo-300 border-indigo-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>2. ATTENDANCE</span>
          </button>

          <button
            onClick={() => setActiveTab('leaves')}
            className={`px-3 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer border flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'leaves'
                ? isLight ? 'bg-indigo-600 text-white border-indigo-700 shadow-md' : 'bg-indigo-950 text-indigo-300 border-indigo-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>3. LEAVES ({leaveRequests.filter(l => l.status === 'Pending').length})</span>
          </button>

          <button
            onClick={() => setActiveTab('advances')}
            className={`px-3 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer border flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'advances'
                ? isLight ? 'bg-amber-600 text-white border-amber-700 shadow-md' : 'bg-amber-950 text-amber-300 border-amber-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <Banknote className="w-3.5 h-3.5" />
            <span>4. ADVANCES ({salaryAdvances.filter(a => a.status === 'Approved').length})</span>
          </button>

          <button
            onClick={() => setActiveTab('payroll')}
            className={`px-3 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer border flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'payroll'
                ? isLight ? 'bg-indigo-600 text-white border-indigo-700 shadow-md' : 'bg-indigo-950 text-indigo-300 border-indigo-700 shadow-md'
                : isLight ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span>5. PAYROLL SLIPS</span>
          </button>

          <button
            onClick={() => { setActiveTab('owner-profit'); fetchOwnerProfitData(profitMonthFilter); }}
            className={`px-3 sm:px-3.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer border flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'owner-profit'
                ? isLight ? 'bg-slate-900 text-amber-300 border-slate-900 shadow-lg' : 'bg-amber-950/80 text-amber-300 border-amber-600 shadow-lg ring-1 ring-amber-500/40'
                : isLight ? 'bg-amber-100/70 text-amber-950 border-amber-300 hover:bg-amber-200/80' : 'bg-[#181105] text-amber-300 border-amber-800 hover:border-amber-600'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span>6. OWNER PROFIT & EQUITY</span>
          </button>
        </div>
      </div>

      {/* TAB 1: EMPLOYEE DIRECTORY */}
      {activeTab === 'directory' && (
        <div className="space-y-4 font-sans text-xs flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="w-full sm:w-80 relative">
              <Search className={`w-4 h-4 absolute left-3 top-2.5 ${isLight ? 'text-slate-400' : 'text-slate-500'}`} />
              <input
                type="text"
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder="Search staff #, name, or designation..."
                className={`w-full pl-9 pr-3 py-2 rounded-xl border font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                  isLight ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400' : 'bg-[#040812] border-slate-700 text-white placeholder:text-slate-500'
                }`}
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowAdvanceModal(true)}
                className="px-2.5 py-1.5 rounded-lg text-[11px] bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-sm flex items-center gap-1.5 cursor-pointer transition-all active:scale-98"
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>+ Issue Advance</span>
              </button>
              <button
                onClick={() => setShowAddEmpModal(true)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md flex items-center gap-1.5 cursor-pointer transition-all active:scale-98"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>+ Add Employee Profile</span>
              </button>
            </div>
          </div>

          <div className={`border rounded-2xl overflow-hidden flex-1 min-h-0 flex flex-col shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
          }`}>
            <div className="overflow-x-auto overflow-y-auto flex-1 min-h-0">
              <table className="w-full text-left border-collapse font-sans text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase tracking-wider text-[11px] ${
                    isLight ? 'bg-slate-100/90 border-slate-300 text-slate-700' : 'bg-[#091122] border-slate-800 text-slate-300'
                  }`}>
                    <th className="py-3 px-3.5">EMP #</th>
                    <th className="py-3 px-3.5">EMPLOYEE NAME</th>
                    <th className="py-3 px-3.5">DESIGNATION & DEPT</th>
                    <th className="py-3 px-3 text-right">BASIC SALARY</th>
                    <th className="py-3 px-3 text-center">COMM RATE</th>
                    <th className="py-3 px-3.5 text-right">LIVE SALES COMM</th>
                    <th className="py-3 px-3 text-center">ADVANCES TAKEN</th>
                    <th className="py-3 px-3 text-center">REMAINING ADVANCE</th>
                    <th className="py-3 px-3 text-center">STATUS</th>
                    <th className="py-3 px-3.5 text-center">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className={`divide-y font-medium ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800/80 bg-[#070c18]'}`}>
                  {filteredEmployees.length === 0 ? (
                    <tr>
                      <td colSpan="10" className="py-10 text-center text-slate-500 font-medium">
                        No employee profiles matching search criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredEmployees.map((emp) => (
                      <tr key={emp.id} className={`transition-colors hover:${isLight ? 'bg-indigo-50/50' : 'bg-slate-900/60'}`}>
                        <td className={`py-3 px-3.5 font-bold tabular-nums ${isLight ? 'text-indigo-900' : 'text-indigo-300'}`}>
                          {emp.empNo}
                        </td>
                        <td className="py-3 px-3.5 font-bold">
                          <div className="flex items-center gap-2">
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                              isLight ? 'bg-indigo-100 text-indigo-800' : 'bg-indigo-950 text-indigo-300 border border-indigo-700/50'
                            }`}>
                              {emp.fullName.charAt(0)}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className={`font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>{emp.fullName}</span>
                                {emp.username && (
                                  <span className="text-[10px] text-indigo-400 font-semibold">(@{emp.username})</span>
                                )}
                              </div>
                              {emp.email && <div className={`text-[10px] font-normal ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{emp.email}</div>}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {emp.role === 'Admin' || emp.designation === 'Admin' ? (
                              <span className="font-bold text-amber-500 flex items-center gap-1">
                                <Crown className="w-3.5 h-3.5 text-amber-400" />
                                <span>Store Owner & Proprietor</span>
                              </span>
                            ) : (
                              <span className={`font-semibold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>{emp.designation || emp.role}</span>
                            )}
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border tracking-wider ${
                              emp.role === 'Admin' || emp.designation === 'Admin'
                                ? 'bg-amber-950/80 text-amber-300 border-amber-600'
                                : emp.role === 'Manager'
                                ? 'bg-indigo-950/80 text-indigo-300 border-indigo-700'
                                : emp.role === 'Accountant'
                                ? 'bg-blue-950/80 text-blue-300 border-blue-700'
                                : emp.role === 'Cashier' || emp.role === 'Salesman'
                                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
                                : 'bg-slate-900 text-slate-300 border-slate-700'
                            }`}>
                              {emp.role === 'Admin' || emp.designation === 'Admin' ? 'PROFIT SHARE' : (emp.role || 'Staff')}
                            </span>
                          </div>
                          <div className={`text-[11px] font-normal ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{emp.department}</div>
                        </td>
                        <td className={`py-3 px-3 text-right font-bold tabular-nums ${isLight ? 'text-slate-900' : 'text-white'}`}>
                          {emp.role === 'Admin' || emp.designation === 'Admin' ? (
                            <div className="text-right">
                              <span className="text-amber-500 font-bold text-xs block">Owner Profit Model</span>
                              <span className={`text-[10px] font-normal ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>(No Base Wage)</span>
                            </div>
                          ) : (
                            <span className="text-xs font-bold">Rs. {Number(emp.basicSalary).toLocaleString()}</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
                            isLight ? 'bg-indigo-50 text-indigo-900 border border-indigo-200' : 'bg-indigo-950 text-indigo-300 border border-indigo-700'
                          }`}>
                            {emp.commissionRate || 0}%
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-right tabular-nums">
                          <div className={`font-bold ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                            + Rs. {Number(emp.liveCommission || 0).toLocaleString()}
                          </div>
                          <div className={`text-[10px] font-normal ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                            Vol: Rs. {Number(emp.totalSalesVolume || 0).toLocaleString()} ({emp.activeInvoicesCount || 0} Invs)
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          <span className={`font-semibold text-[11px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                            Rs. {Number(emp.totalAdvancesTaken || 0).toLocaleString()}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          {emp.pendingAdvanceBalance > 0 ? (
                            <div className="inline-flex flex-col items-center">
                              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-amber-950/80 text-amber-300 border border-amber-700">
                                Rs. {Number(emp.pendingAdvanceBalance).toLocaleString()}
                              </span>
                              <span className="text-[9px] text-amber-500 font-semibold mt-0.5">Pending Deduction</span>
                            </div>
                          ) : (
                            <span className="text-emerald-500 text-[11px] font-semibold">Rs. 0 (Nil)</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase border ${
                            emp.isActive ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700' : 'bg-rose-950/80 text-rose-300 border-rose-700'
                          }`}>
                            {emp.isActive ? 'ACTIVE' : 'INACTIVE'}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-center">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            {emp.role === 'Admin' || emp.designation === 'Admin' ? (
                              <button
                                onClick={() => { setActiveTab('owner-profit'); fetchOwnerProfitData(); }}
                                title="Manage Store Owner Profit & Drawings"
                                className="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border flex items-center gap-1 shadow-sm bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white border-amber-400/50"
                              >
                                <ShieldCheck className="w-3 h-3 text-amber-200" />
                                <span>Owner Profit</span>
                              </button>
                            ) : null}
                            <button
                              onClick={() => handleOpenStatement(emp)}
                              title="View Advance Statement & Ledger"
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border flex items-center gap-1 shadow-xs transition-all ${
                                isLight ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-700' : 'bg-indigo-950 hover:bg-indigo-900 text-indigo-300 border-indigo-600'
                              }`}
                            >
                              <FileSpreadsheet className="w-3 h-3 text-white" />
                              <span>Statement</span>
                            </button>
                            <button
                              onClick={() => handleOpenAdvanceForEmp(emp.id)}
                              title="Issue Salary Advance"
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border flex items-center gap-1 transition-all ${
                                isLight ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300' : 'bg-amber-950/60 hover:bg-amber-900/80 text-amber-300 border-amber-700'
                              }`}
                            >
                              <Banknote className="w-3 h-3" />
                              <span>Advance</span>
                            </button>
                            {emp.role !== 'Admin' && emp.designation !== 'Admin' && (
                              <button
                                onClick={() => handleOpenPayrollForEmp(emp.id)}
                                title="Generate Payroll Slip"
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border flex items-center gap-1 transition-all ${
                                  isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                                }`}
                              >
                                <DollarSign className="w-3 h-3" />
                                <span>Slip</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ATTENDANCE LOGS */}
      {activeTab === 'attendance' && (
        <div className="space-y-4 font-sans text-xs flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className={`font-bold text-sm ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>Daily Staff Attendance & Timesheets</h3>
              <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Punch-in logs, shifts, and overtime tracking</p>
            </div>
            <button
              onClick={() => setShowLogAttendanceModal(true)}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm transition-all active:scale-98"
            >
              <Clock className="w-4 h-4" />
              <span>+ Log Daily Attendance</span>
            </button>
          </div>

          <div className={`border rounded-2xl overflow-hidden shadow-sm flex-1 min-h-0 flex flex-col ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
          }`}>
            <div className="overflow-x-auto overflow-y-auto flex-1 min-h-0">
              <table className="w-full text-left border-collapse font-sans text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase tracking-wider text-[11px] ${
                    isLight ? 'bg-slate-100/90 border-slate-300 text-slate-700' : 'bg-[#091122] border-slate-800 text-slate-300'
                  }`}>
                    <th className="py-3 px-3.5">DATE</th>
                    <th className="py-3 px-3.5">EMPLOYEE</th>
                    <th className="py-3 px-3.5">DESIGNATION</th>
                    <th className="py-3 px-3 text-center">STATUS</th>
                    <th className="py-3 px-3 text-center">TIME IN</th>
                    <th className="py-3 px-3 text-center">TIME OUT</th>
                    <th className="py-3 px-3.5 text-center">OVERTIME (HRS)</th>
                  </tr>
                </thead>
                <tbody className={`divide-y font-medium ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800/80 bg-[#070c18]'}`}>
                  {attendanceLogs.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-10 text-center text-slate-500 font-medium">
                        No attendance logs recorded today yet.
                      </td>
                    </tr>
                  ) : (
                    attendanceLogs.map((log) => (
                      <tr key={log.id} className={`transition-colors hover:${isLight ? 'bg-indigo-50/50' : 'bg-slate-900/60'}`}>
                        <td className={`py-3 px-3.5 tabular-nums ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                          {new Date(log.date).toLocaleDateString()}
                        </td>
                        <td className={`py-3 px-3.5 font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                          {log.employee ? log.employee.fullName : 'Employee'}
                        </td>
                        <td className={`py-3 px-3.5 font-normal ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                          {log.employee ? log.employee.designation : 'Staff'}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                            log.status === 'Present'
                              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
                              : log.status === 'Late'
                              ? 'bg-amber-950/80 text-amber-300 border-amber-700'
                              : log.status === 'Absent'
                              ? 'bg-rose-950/80 text-rose-300 border-rose-700'
                              : 'bg-blue-950/80 text-blue-300 border-blue-700'
                          }`}>
                            {log.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-bold tabular-nums">{log.timeIn || '--'}</td>
                        <td className="py-3 px-3 text-center font-bold tabular-nums">{log.timeOut || '--'}</td>
                        <td className="py-3 px-3.5 text-center font-bold text-indigo-400 tabular-nums">{log.overtimeHrs || 0} hrs</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LEAVE REQUESTS */}
      {activeTab === 'leaves' && (
        <div className="space-y-4 font-sans text-xs flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className={`font-bold text-sm ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>Employee Leave Applications & Approvals</h3>
              <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Review, approve, or reject employee leave requests</p>
            </div>
            <button
              onClick={() => setShowLeaveModal(true)}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm transition-all active:scale-98"
            >
              <Plus className="w-4 h-4" />
              <span>+ Submit Leave Request</span>
            </button>
          </div>

          <div className={`border rounded-2xl overflow-hidden flex-1 min-h-0 flex flex-col shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
          }`}>
            <div className="overflow-x-auto overflow-y-auto flex-1 min-h-0">
              <table className="w-full text-left border-collapse font-sans text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase tracking-wider text-[11px] ${
                    isLight ? 'bg-slate-100/90 border-slate-300 text-slate-700' : 'bg-[#091122] border-slate-800 text-slate-300'
                  }`}>
                    <th className="py-3 px-3.5">EMPLOYEE</th>
                    <th className="py-3 px-3.5">LEAVE TYPE</th>
                    <th className="py-3 px-3">START DATE</th>
                    <th className="py-3 px-3">END DATE</th>
                    <th className="py-3 px-3 text-center">TOTAL DAYS</th>
                    <th className="py-3 px-3.5">REASON</th>
                    <th className="py-3 px-3 text-center">STATUS</th>
                    <th className="py-3 px-3.5 text-center">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className={`divide-y font-medium ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800/80 bg-[#070c18]'}`}>
                  {leaveRequests.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-10 text-center text-slate-500 font-medium">
                        No leave applications pending review.
                      </td>
                    </tr>
                  ) : (
                    leaveRequests.map((leave) => (
                      <tr key={leave.id} className={`transition-colors hover:${isLight ? 'bg-indigo-50/50' : 'bg-slate-900/60'}`}>
                        <td className={`py-3 px-3.5 font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                          {leave.employee ? leave.employee.fullName : 'Employee'}
                        </td>
                        <td className="py-3 px-3.5 font-semibold">{leave.leaveType}</td>
                        <td className={`py-3 px-3 tabular-nums ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                          {new Date(leave.startDate).toLocaleDateString()}
                        </td>
                        <td className={`py-3 px-3 tabular-nums ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                          {new Date(leave.endDate).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-indigo-400 tabular-nums">{leave.totalDays} Days</td>
                        <td className={`py-3 px-3.5 font-normal ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>{leave.reason || 'N/A'}</td>
                        <td className="py-3 px-3 text-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                            leave.status === 'Approved'
                              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
                              : leave.status === 'Rejected'
                              ? 'bg-rose-950/80 text-rose-300 border-rose-700'
                              : 'bg-amber-950/80 text-amber-300 border-amber-700'
                          }`}>
                            {leave.status}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-center">
                          {leave.status === 'Pending' ? (
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => handleUpdateLeaveStatus(leave.id, 'Approved')}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-bold cursor-pointer transition-all active:scale-95 shadow-xs"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleUpdateLeaveStatus(leave.id, 'Rejected')}
                                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-[10px] font-bold cursor-pointer transition-all active:scale-95 shadow-xs"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-500">Processed</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SALARY ADVANCES & LOANS */}
      {activeTab === 'advances' && (
        <div className="space-y-4 font-sans text-xs flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Employee Balances Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {employees.map((emp) => (
              <div
                key={emp.id}
                onClick={() => handleOpenStatement(emp)}
                className={`p-4 rounded-2xl border transition-all cursor-pointer shadow-sm hover:scale-[1.01] ${
                  emp.pendingAdvanceBalance > 0
                    ? isLight
                      ? 'bg-amber-50/80 border-amber-300 text-slate-900 shadow-amber-200/50'
                      : 'bg-[#181206] border-amber-700/60 text-white shadow-amber-950/40'
                    : isLight
                      ? 'bg-white border-slate-300 text-slate-900'
                      : 'bg-[#070c18] border-slate-800 text-white'
                }`}
              >
                <div className="flex items-center justify-between border-b pb-2 mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white font-bold flex items-center justify-center text-xs shadow-sm">
                      {emp.fullName.charAt(0)}
                    </div>
                    <div>
                      <div className="font-bold text-xs">{emp.fullName}</div>
                      <div className="text-[10px] text-slate-400 font-medium">{emp.empNo} • {emp.designation}</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-400 block text-[10px] font-medium">Total Taken:</span>
                    <span className="font-bold tabular-nums">Rs. {Number(emp.totalAdvancesTaken || 0).toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] font-medium">Deducted:</span>
                    <span className="font-bold text-emerald-400 tabular-nums">Rs. {Number(emp.totalAdvancesDeducted || 0).toLocaleString()}</span>
                  </div>
                </div>

                <div className="mt-2.5 pt-2 border-t flex justify-between items-center">
                  <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider">REMAINING BALANCE:</span>
                  <span className={`text-sm font-extrabold tabular-nums ${emp.pendingAdvanceBalance > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    Rs. {Number(emp.pendingAdvanceBalance || 0).toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <div className="w-full sm:w-80 relative">
              <Search className={`w-4 h-4 absolute left-3 top-2.5 ${isLight ? 'text-slate-400' : 'text-slate-500'}`} />
              <input
                type="text"
                value={advanceSearch}
                onChange={(e) => setAdvanceSearch(e.target.value)}
                placeholder="Search by advance #, employee, or reason..."
                className={`w-full pl-9 pr-3 py-2 rounded-xl border font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                  isLight ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400' : 'bg-[#040812] border-slate-700 text-white placeholder:text-slate-500'
                }`}
              />
            </div>

            <button
              onClick={() => setShowAdvanceModal(true)}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-md flex items-center gap-1.5 cursor-pointer transition-all active:scale-98"
            >
              <Banknote className="w-4 h-4" />
              <span>+ Issue Salary Advance</span>
            </button>
          </div>

          <div className={`border rounded-2xl overflow-hidden flex-1 min-h-0 flex flex-col shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
          }`}>
            <div className="overflow-x-auto overflow-y-auto flex-1 min-h-0">
              <table className="w-full text-left border-collapse font-sans text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase tracking-wider text-[11px] ${
                    isLight ? 'bg-amber-100/70 border-slate-300 text-amber-950' : 'bg-[#181106] border-slate-800 text-amber-300'
                  }`}>
                    <th className="py-3 px-3.5">ADVANCE #</th>
                    <th className="py-3 px-3.5">EMPLOYEE</th>
                    <th className="py-3 px-3">DISBURSED DATE</th>
                    <th className="py-3 px-3 text-right">AMOUNT (PKR)</th>
                    <th className="py-3 px-3 text-center">METHOD</th>
                    <th className="py-3 px-3.5">REASON / PURPOSE</th>
                    <th className="py-3 px-3 text-center">STATUS</th>
                    <th className="py-3 px-3 text-center">PAYROLL SLIP #</th>
                    <th className="py-3 px-3.5 text-center">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className={`divide-y font-medium ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800/80 bg-[#070c18]'}`}>
                  {filteredAdvances.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="py-10 text-center text-slate-500 font-medium">
                        No salary advances recorded.
                      </td>
                    </tr>
                  ) : (
                    filteredAdvances.map((adv) => (
                      <tr key={adv.id} className={`transition-colors hover:${isLight ? 'bg-amber-50/40' : 'bg-slate-900/60'}`}>
                        <td className={`py-3 px-3.5 font-bold tabular-nums ${isLight ? 'text-amber-900' : 'text-amber-300'}`}>
                          {adv.advanceNo}
                        </td>
                        <td className="py-3 px-3.5 font-bold">
                          <div className="flex items-center gap-1.5">
                            <span className={isLight ? 'text-slate-900' : 'text-white'}>{adv.employee ? adv.employee.fullName : 'Employee'}</span>
                            <button
                              onClick={() => adv.employee && handleOpenStatement(adv.employee)}
                              className="text-[10px] text-indigo-400 hover:underline cursor-pointer font-semibold"
                            >
                              [Ledger]
                            </button>
                          </div>
                          <div className={`text-[10px] font-normal ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                            {adv.employee ? adv.employee.empNo : 'N/A'} • {adv.employee ? adv.employee.designation : 'Staff'}
                          </div>
                        </td>
                        <td className={`py-3 px-3 tabular-nums ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                          {new Date(adv.disbursedDate || adv.requestDate).toLocaleDateString()}
                        </td>
                        <td className={`py-3 px-3 text-right font-bold text-sm tabular-nums ${isLight ? 'text-amber-900' : 'text-amber-300'}`}>
                          Rs. {Number(adv.amount).toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                            adv.paymentMethod === 'Cash'
                              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
                              : 'bg-blue-950/80 text-blue-300 border-blue-700'
                          }`}>
                            {adv.paymentMethod || 'Cash'}
                          </span>
                        </td>
                        <td className={`py-3 px-3.5 font-normal ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                          {adv.reason || 'Advance Request'}
                          {adv.notes && <div className="text-[10px] text-slate-500">{adv.notes}</div>}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                            adv.status === 'Approved'
                              ? 'bg-amber-950/80 text-amber-300 border-amber-700'
                              : adv.status === 'DeductedInPayroll'
                              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
                              : 'bg-rose-950/80 text-rose-300 border-rose-700'
                          }`}>
                            {adv.status === 'Approved' ? 'PENDING DEDUCTION' : adv.status === 'DeductedInPayroll' ? 'DEDUCTED' : adv.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-indigo-400 tabular-nums">
                          {adv.payrollSlipNo ? (
                            <span className="px-2 py-0.5 rounded-md bg-indigo-950 text-indigo-300 border border-indigo-700 font-semibold">
                              {adv.payrollSlipNo}
                            </span>
                          ) : (
                            <span className="text-slate-500">--</span>
                          )}
                        </td>
                        <td className="py-3 px-3.5 text-center">
                          {adv.status !== 'DeductedInPayroll' ? (
                            <button
                              onClick={() => handleDeleteAdvance(adv.id)}
                              title="Delete / Void Advance"
                              className="p-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/40 text-rose-400 border border-rose-600/40 cursor-pointer transition-all active:scale-95"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span className="text-[10px] font-medium text-slate-500">Settled</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: PAYROLL & SALARY SLIPS */}
      {activeTab === 'payroll' && (
        <div className="space-y-4 font-sans text-xs flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className={`font-semibold ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>Select Month/Year:</span>
              <input
                type="month"
                value={monthYearFilter}
                onChange={(e) => setMonthYearFilter(e.target.value)}
                className={`px-3 py-1.5 rounded-xl border font-bold ${
                  isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                }`}
              />
            </div>

            <button
              onClick={() => setShowGeneratePayrollModal(true)}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md transition-all active:scale-98"
            >
              <DollarSign className="w-4 h-4" />
              <span>+ Generate Salary Slip</span>
            </button>
          </div>

          <div className={`border rounded-2xl overflow-hidden flex-1 min-h-0 flex flex-col shadow-sm ${
            isLight ? 'bg-white border-slate-300' : 'bg-[#070c18] border-slate-800 shadow-xl'
          }`}>
            <div className="overflow-x-auto overflow-y-auto flex-1 min-h-0">
              <table className="w-full text-left border-collapse font-sans text-xs">
                <thead>
                  <tr className={`border-b font-bold uppercase tracking-wider text-[11px] ${
                    isLight ? 'bg-slate-100/90 border-slate-300 text-slate-700' : 'bg-[#091122] border-slate-800 text-slate-300'
                  }`}>
                    <th className="py-3 px-3.5">SLIP #</th>
                    <th className="py-3 px-3.5">EMPLOYEE</th>
                    <th className="py-3 px-3">MONTH</th>
                    <th className="py-3 px-3 text-right">BASIC SALARY</th>
                    <th className="py-3 px-3 text-right">OVERTIME</th>
                    <th className="py-3 px-3 text-right">COMMISSION</th>
                    <th className="py-3 px-3 text-right">ADV DEDUCTION</th>
                    <th className="py-3 px-3 text-right">NET PAYABLE</th>
                    <th className="py-3 px-3 text-center">PAYMENT STATUS</th>
                    <th className="py-3 px-3.5 text-center">COMMANDS</th>
                  </tr>
                </thead>
                <tbody className={`divide-y font-medium ${isLight ? 'divide-slate-200 bg-white' : 'divide-slate-800/80 bg-[#070c18]'}`}>
                  {payrolls.length === 0 ? (
                    <tr>
                      <td colSpan="10" className="py-10 text-center text-slate-500 font-medium">
                        No payroll salary slips generated for this period yet.
                      </td>
                    </tr>
                  ) : (
                    payrolls.map((p) => (
                      <tr key={p.id} className={`transition-colors hover:${isLight ? 'bg-indigo-50/50' : 'bg-slate-900/60'}`}>
                        <td className={`py-3 px-3.5 font-bold tabular-nums ${isLight ? 'text-indigo-900' : 'text-indigo-300'}`}>
                          {p.payrollNo}
                        </td>
                        <td className={`py-3 px-3.5 font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                          {p.employee ? p.employee.fullName : 'Employee'}
                        </td>
                        <td className="py-3 px-3 font-semibold">{p.monthYear}</td>
                        <td className="py-3 px-3 text-right font-bold tabular-nums">Rs. {Number(p.basicSalary).toLocaleString()}</td>
                        <td className="py-3 px-3 text-right font-bold text-blue-500 tabular-nums">+ Rs. {Number(p.overtimePay).toLocaleString()}</td>
                        <td className="py-3 px-3 text-right font-bold text-emerald-500 tabular-nums">+ Rs. {Number(p.salesCommission).toLocaleString()}</td>
                        <td className="py-3 px-3 text-right font-bold text-amber-500 tabular-nums">
                          {p.advanceDeduction > 0 ? `- Rs. ${Number(p.advanceDeduction).toLocaleString()}` : '--'}
                        </td>
                        <td className={`py-3 px-3 text-right font-bold text-sm tabular-nums ${isLight ? 'text-indigo-900' : 'text-indigo-300'}`}>
                          Rs. {Number(p.netSalary).toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                            p.paymentStatus === 'Paid'
                              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
                              : 'bg-amber-950/80 text-amber-300 border-amber-700'
                          }`}>
                            {p.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {p.paymentStatus === 'Unpaid' ? (
                              <button
                                onClick={() => handleOpenDisburseModal(p)}
                                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[11px] font-bold cursor-pointer shadow-sm flex items-center gap-1 transition-all active:scale-95"
                              >
                                <DollarSign className="w-3.5 h-3.5" />
                                <span>Disburse</span>
                              </button>
                            ) : (
                              <span className="text-[10px] font-bold text-emerald-400 px-2 py-0.5 rounded-md bg-emerald-950/60 border border-emerald-800">
                                {p.paymentMethod || 'Paid'}
                              </span>
                            )}
                            <button
                              onClick={() => setSelectedSlipForPrint(p)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border flex items-center gap-1 transition-all ${
                                isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-900 hover:bg-slate-800 text-indigo-300 border-slate-700'
                              }`}
                            >
                              <Printer className="w-3 h-3" />
                              <span>Slip</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: STORE OWNER PROFIT & DRAWINGS */}
      {activeTab === 'owner-profit' && (
        <div className="space-y-4 sm:space-y-5 font-sans text-xs flex-1 min-h-0 flex flex-col overflow-y-auto pr-0 sm:pr-1">
          {/* Top Control Bar: Store Owner Identity & Period Selector */}
          <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4 shadow-sm transition-all ${
            isLight
              ? 'bg-white border-slate-200 text-slate-900 shadow-slate-200/60'
              : 'bg-slate-900/90 border-slate-800 text-white shadow-lg'
          }`}>
            <div className="flex items-center gap-3.5">
              <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
                isLight ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-amber-950/40 border-amber-500/30 text-amber-400'
              }`}>
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-bold tracking-tight uppercase">
                    {ownerProfitData?.adminUser?.fullName || 'System Administrator'}
                  </h2>
                  <span className={`text-[11px] font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    (@{ownerProfitData?.adminUser?.username || 'admin'})
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border flex items-center gap-1 ${
                    isLight ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-amber-950/60 text-amber-300 border-amber-800/60'
                  }`}>
                    <Lock className="w-3 h-3 text-amber-500" />
                    <span>REGISTERED PROPRIETOR (100% STORE EQUITY)</span>
                  </span>
                </div>
                <div className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  Store Owner Equity Model • Non-Salary Payouts • Permanent Non-Deletable Audit Ledger
                </div>
              </div>
            </div>

            {/* Period Filter & Actions */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full xl:w-auto justify-start xl:justify-end">
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950 border-slate-750 text-slate-200'
              }`}>
                <Calendar className="w-4 h-4 text-amber-500" />
                <span className="font-bold text-[10px] uppercase text-slate-400">PERIOD:</span>
                <input
                  type="month"
                  value={profitMonthFilter}
                  onChange={(e) => {
                    setProfitMonthFilter(e.target.value);
                    fetchOwnerProfitData(e.target.value);
                  }}
                  className={`bg-transparent font-bold text-xs focus:outline-none cursor-pointer ${
                    isLight ? 'text-slate-900' : 'text-white'
                  }`}
                />
              </div>

              <button
                onClick={() => {
                  const now = new Date();
                  const mm = String(now.getMonth() + 1).padStart(2, '0');
                  const curr = `${now.getFullYear()}-${mm}`;
                  setProfitMonthFilter(curr);
                  fetchOwnerProfitData(curr);
                }}
                className={`px-3 py-2 rounded-xl font-semibold text-xs cursor-pointer border transition-all active:scale-98 ${
                  isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                }`}
              >
                Current Month
              </button>

              <button
                onClick={() => fetchOwnerProfitData(profitMonthFilter)}
                disabled={loadingOwnerProfit}
                className={`px-3 py-2 rounded-xl font-semibold text-xs cursor-pointer border flex items-center gap-1.5 transition-all active:scale-98 ${
                  isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingOwnerProfit ? 'animate-spin text-amber-500' : 'text-slate-400'}`} />
                <span>Sync</span>
              </button>

              <button
                onClick={() => setShowOwnerProfitStatementModal(true)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-xs cursor-pointer border flex items-center gap-1.5 shadow-sm transition-all active:scale-98 ${
                  isLight ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-200' : 'bg-indigo-950/50 hover:bg-indigo-900/60 text-indigo-300 border-indigo-800/60'
                }`}
              >
                <Printer className="w-4 h-4 text-indigo-400" />
                <span className="whitespace-nowrap">Full Statement</span>
              </button>

              <button
                onClick={() => {
                  setProfitWithdrawAmount('');
                  setShowTakeProfitModal(true);
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer shadow-md flex items-center gap-1.5 transition-all active:scale-98"
              >
                <Wallet className="w-4 h-4 text-slate-950" />
                <span className="whitespace-nowrap uppercase">+ LOG PROFIT DRAWING</span>
              </button>
            </div>
          </div>

          {/* PROMINENT: SELECTED MONTH FINANCIAL STATEMENT & PROFIT TRACKING */}
          <div className={`p-4 sm:p-5 rounded-2xl border space-y-4 shadow-sm ${
            isLight ? 'bg-white border-slate-200' : 'bg-slate-900/70 border-slate-800'
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3 border-slate-700/30">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-indigo-400" />
                <h3 className={`font-bold text-sm tracking-wide ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  FINANCIAL PERFORMANCE & PROFIT TRACKING — {ownerProfitData?.selectedPeriod?.monthLabel || 'Current Month'}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                  isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-emerald-950/50 text-emerald-300 border-emerald-800/50'
                }`}>
                  Monthly Profit Utilization: <span className="font-bold tabular-nums">{ownerProfitData?.periodMetrics?.profitUtilizationRate || 0}%</span>
                </span>
              </div>
            </div>

            {/* 6 Prominent Monthly Financial KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
              {/* 1. Monthly Net Sales */}
              <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Month Net Sales</span>
                  <Receipt className="w-3.5 h-3.5 text-blue-400" />
                </div>
                <div className={`text-base sm:text-lg font-bold tracking-tight tabular-nums my-1.5 ${isLight ? 'text-blue-900' : 'text-blue-300'}`}>
                  Rs. {Number(ownerProfitData?.periodMetrics?.netSalesRevenue || 0).toLocaleString()}
                </div>
                <span className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  {ownerProfitData?.periodMetrics?.activeInvoicesCount || 0} Invoices (Less Returns)
                </span>
              </div>

              {/* 2. Monthly COGS */}
              <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Month COGS</span>
                  <Layers className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <div className={`text-base sm:text-lg font-bold tracking-tight tabular-nums my-1.5 ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                  Rs. {Number(ownerProfitData?.periodMetrics?.netCostOfGoods || 0).toLocaleString()}
                </div>
                <span className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Inventory Purchase Cost
                </span>
              </div>

              {/* 3. Monthly Operating Expenses */}
              <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Month Expenses</span>
                  <FileSpreadsheet className="w-3.5 h-3.5 text-rose-400" />
                </div>
                <div className={`text-base sm:text-lg font-bold tracking-tight tabular-nums my-1.5 ${isLight ? 'text-rose-900' : 'text-rose-300'}`}>
                  Rs. {Number(ownerProfitData?.periodMetrics?.totalGeneralExpenses || 0).toLocaleString()}
                </div>
                <span className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Salaries: Rs. {Number(ownerProfitData?.periodMetrics?.totalSalaryExpenses || 0).toLocaleString()}
                </span>
              </div>

              {/* 4. MONTH NET PROFIT GENERATED (PROMINENT) */}
              <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${
                isLight ? 'bg-emerald-50/80 border-emerald-200' : 'bg-emerald-950/30 border-emerald-800/50'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Month Net Profit</span>
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="text-base sm:text-lg font-extrabold tracking-tight tabular-nums my-1.5 text-emerald-600 dark:text-emerald-400">
                  Rs. {Number(ownerProfitData?.periodMetrics?.storeNetProfit || 0).toLocaleString()}
                </div>
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  {ownerProfitData?.periodMetrics?.netProfitMarginPercent || 0}% Net Margin
                </span>
              </div>

              {/* 5. PROFIT TAKEN IN MONTH (PROMINENT) */}
              <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${
                isLight ? 'bg-amber-50/80 border-amber-200' : 'bg-amber-950/30 border-amber-800/50'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Profit Taken ({ownerProfitData?.selectedPeriod?.monthLabel ? ownerProfitData.selectedPeriod.monthLabel.split(' ')[0] : 'Month'})</span>
                  <Wallet className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <div className="text-base sm:text-lg font-extrabold tracking-tight tabular-nums my-1.5 text-amber-600 dark:text-amber-400">
                  Rs. {Number(ownerProfitData?.periodMetrics?.profitTaken || 0).toLocaleString()}
                </div>
                <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  {ownerProfitData?.periodMetrics?.drawingsCount || 0} Drawing Vouchers
                </span>
              </div>

              {/* 6. RETAINED PROFIT FOR MONTH */}
              <div className={`p-3.5 rounded-xl border flex flex-col justify-between ${
                isLight ? 'bg-indigo-50/70 border-indigo-200' : 'bg-indigo-950/30 border-indigo-800/50'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Month Retained</span>
                  <Scale className="w-3.5 h-3.5 text-indigo-400" />
                </div>
                <div className="text-base sm:text-lg font-bold tracking-tight tabular-nums my-1.5 text-indigo-700 dark:text-indigo-300">
                  Rs. {Number(ownerProfitData?.periodMetrics?.retainedProfit || 0).toLocaleString()}
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Retained in Store
                </span>
              </div>
            </div>

            {/* Monthly Utilization Bar */}
            <div className={`p-3 rounded-xl border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'
            }`}>
              <div className="flex flex-wrap items-center gap-4 w-full sm:w-auto">
                <span className="font-bold text-slate-400 uppercase text-[10px]">Monthly Profit Breakdown:</span>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                  <span>Drawn by Owner: <strong className="tabular-nums">Rs. {Number(ownerProfitData?.periodMetrics?.profitTaken || 0).toLocaleString()}</strong></span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  <span>Retained in Store: <strong className="tabular-nums">Rs. {Number(ownerProfitData?.periodMetrics?.retainedProfit || 0).toLocaleString()}</strong></span>
                </div>
              </div>
              <div className="w-full sm:w-64 bg-slate-800 rounded-full h-2.5 overflow-hidden flex border border-slate-700">
                <div
                  className="bg-amber-500 h-full transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, parseFloat(ownerProfitData?.periodMetrics?.profitUtilizationRate || 0)))}%` }}
                  title={`Profit Taken: ${ownerProfitData?.periodMetrics?.profitUtilizationRate || 0}%`}
                ></div>
                <div
                  className="bg-emerald-500 h-full transition-all flex-1"
                  title="Retained Profit"
                ></div>
              </div>
            </div>
          </div>

          {/* CUMULATIVE ALL-TIME EQUITY & LIQUIDITY STRIP */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className={`p-4 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <span className={`text-[10px] font-bold uppercase tracking-wider block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>ALL-TIME NET PROFIT</span>
              <span className={`text-base font-bold tabular-nums block mt-1 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                Rs. {Number(ownerProfitData?.allTimeMetrics?.storeNetProfit || ownerProfitData?.metrics?.storeNetProfit || 0).toLocaleString()}
              </span>
              <span className={`text-[11px] block mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Cumulative Store Earnings</span>
            </div>

            <div className={`p-4 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <span className={`text-[10px] font-bold uppercase tracking-wider block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>ALL-TIME PROFIT TAKEN</span>
              <span className={`text-base font-bold tabular-nums block mt-1 ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>
                Rs. {Number(ownerProfitData?.allTimeMetrics?.totalProfitTaken || ownerProfitData?.metrics?.totalProfitTaken || 0).toLocaleString()}
              </span>
              <span className={`text-[11px] block mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {ownerProfitData?.allTimeMetrics?.totalDrawingsCount || ownerProfitData?.metrics?.totalDrawingsCount || 0} Total Drawings Logged
              </span>
            </div>

            <div className={`p-4 rounded-2xl border ${isLight ? 'bg-amber-50/60 border-amber-200' : 'bg-slate-900 border-amber-800/40'}`}>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 block">TOTAL RETAINED CAPITAL</span>
              <span className="text-base font-bold tabular-nums text-amber-700 dark:text-amber-400 block mt-1">
                Rs. {Number(ownerProfitData?.allTimeMetrics?.remainingStoreProfit || ownerProfitData?.metrics?.remainingStoreProfit || 0).toLocaleString()}
              </span>
              <span className={`text-[11px] block mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Withdrawable Retained Equity</span>
            </div>

            <div className={`p-4 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <span className={`text-[10px] font-bold uppercase tracking-wider block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>ACCOUNT LIQUIDITY</span>
              <div className="flex items-center justify-between mt-1 text-xs font-bold tabular-nums">
                <span className="text-emerald-600 dark:text-emerald-400">Till: Rs. {Number(ownerProfitData?.allTimeMetrics?.cashInHand || ownerProfitData?.metrics?.cashInHand || accountLiquidity?.cashInHand || 0).toLocaleString()}</span>
                <span className="text-blue-600 dark:text-blue-400">Bank: Rs. {Number(ownerProfitData?.allTimeMetrics?.bankBalance || ownerProfitData?.metrics?.bankBalance || accountLiquidity?.bankBalance || 0).toLocaleString()}</span>
              </div>
              <span className={`text-[11px] block mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Live Liquid Assets</span>
            </div>
          </div>

          {/* MONTH-BY-MONTH HISTORICAL PERFORMANCE & DRAWINGS TABLE */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className={`font-bold text-xs uppercase flex items-center gap-2 ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>
                <FileSpreadsheet className="w-4 h-4 text-indigo-400" />
                <span>Month-By-Month Historical Profit & Drawings Statement</span>
              </h3>
              <span className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                Click any row to view period metrics
              </span>
            </div>

            <div className={`border rounded-2xl overflow-hidden shadow-sm ${
              isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
            }`}>
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left border-collapse text-xs min-w-[800px]">
                  <thead>
                    <tr className={`border-b font-bold uppercase text-[10px] ${
                      isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}>
                      <th className="py-3 px-3.5">Financial Period</th>
                      <th className="py-3 px-2 text-center">Invoices</th>
                      <th className="py-3 px-3 text-right">Net Sales (PKR)</th>
                      <th className="py-3 px-3 text-right">COGS (PKR)</th>
                      <th className="py-3 px-3 text-right">Expenses (PKR)</th>
                      <th className="py-3 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">Net Profit (PKR)</th>
                      <th className="py-3 px-3 text-right font-bold text-amber-600 dark:text-amber-400">Profit Drawn (PKR)</th>
                      <th className="py-3 px-3 text-right">Retained (PKR)</th>
                      <th className="py-3 px-2 text-center">Vouchers</th>
                      <th className="py-3 px-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-slate-800'}`}>
                    {!ownerProfitData?.monthlyHistory || ownerProfitData.monthlyHistory.length === 0 ? (
                      <tr>
                        <td colSpan="10" className="py-8 text-center text-slate-500">
                          No historical monthly data recorded.
                        </td>
                      </tr>
                    ) : (
                      ownerProfitData.monthlyHistory.map((m) => {
                        const isSelected = profitMonthFilter === m.monthYear;
                        return (
                          <tr
                            key={m.monthYear}
                            onClick={() => {
                              setProfitMonthFilter(m.monthYear);
                              fetchOwnerProfitData(m.monthYear);
                            }}
                            className={`transition-colors cursor-pointer ${
                              isSelected
                                ? isLight
                                  ? 'bg-amber-50/80 font-semibold'
                                  : 'bg-amber-950/30 font-semibold'
                                : isLight
                                ? 'hover:bg-slate-50'
                                : 'hover:bg-slate-850'
                            }`}
                          >
                            <td className="py-3 px-3.5 font-bold whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                {isSelected && <span className="w-2 h-2 rounded-full bg-amber-500"></span>}
                                <span>{m.monthLabel}</span>
                              </div>
                            </td>
                            <td className="py-3 px-2 text-center tabular-nums">{m.invoicesCount}</td>
                            <td className="py-3 px-3 text-right tabular-nums">Rs. {Number(m.netSales).toLocaleString()}</td>
                            <td className="py-3 px-3 text-right tabular-nums">Rs. {Number(m.cogs).toLocaleString()}</td>
                            <td className="py-3 px-3 text-right tabular-nums">Rs. {Number(m.operatingExpenses).toLocaleString()}</td>
                            <td className="py-3 px-3 text-right font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                              Rs. {Number(m.netProfit).toLocaleString()}
                            </td>
                            <td className="py-3 px-3 text-right font-bold tabular-nums text-amber-600 dark:text-amber-400">
                              Rs. {Number(m.profitTaken).toLocaleString()}
                            </td>
                            <td className="py-3 px-3 text-right font-medium tabular-nums text-indigo-600 dark:text-indigo-300">
                              Rs. {Number(m.retainedProfit).toLocaleString()}
                            </td>
                            <td className="py-3 px-2 text-center">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                m.drawingsCount > 0
                                  ? 'bg-amber-950/50 text-amber-300 border border-amber-800/50'
                                  : 'text-slate-500'
                              }`}>
                                {m.drawingsCount}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setProfitMonthFilter(m.monthYear);
                                  fetchOwnerProfitData(m.monthYear);
                                }}
                                className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase cursor-pointer border ${
                                  isSelected
                                    ? 'bg-amber-500 text-slate-950 border-amber-500'
                                    : isLight
                                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                                }`}
                              >
                                {isSelected ? 'Active' : 'Select'}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* PERMANENT CHRONOLOGICAL AUDIT LEDGER OF ALL OWNER DRAWINGS */}
          <div className="space-y-2.5 flex-1 min-h-0 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-amber-400" />
                <h3 className={`font-bold text-xs uppercase ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>
                  Permanent Owner Profit Drawing Vouchers (Immutable Audit Trail)
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase border flex items-center gap-1 ${
                  isLight ? 'bg-slate-100 text-slate-800 border-slate-200' : 'bg-slate-900 text-slate-300 border-slate-750'
                }`}>
                  <Lock className="w-3 h-3 text-emerald-400" />
                  <span>Permanent GAAP Records ({ownerProfitData?.timeline?.length || 0} Vouchers)</span>
                </span>
              </div>
            </div>

            <div className={`border rounded-2xl overflow-hidden shadow-sm flex-1 min-h-0 flex flex-col ${
              isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
            }`}>
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left border-collapse text-xs min-w-[750px]">
                  <thead>
                    <tr className={`border-b font-bold uppercase text-[10px] ${
                      isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}>
                      <th className="py-3 px-3.5">Voucher #</th>
                      <th className="py-3 px-3.5">Date & Time</th>
                      <th className="py-3 px-3 text-center">Channel</th>
                      <th className="py-3 px-4">Description / Purpose</th>
                      <th className="py-3 px-3 text-right font-bold">Amount Drawn</th>
                      <th className="py-3 px-3 text-right">Cumulative Drawn</th>
                      <th className="py-3 px-3 text-right">Retained Profit</th>
                      <th className="py-3 px-3 text-center">Security Status</th>
                      <th className="py-3 px-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-slate-800'}`}>
                    {!ownerProfitData?.timeline || ownerProfitData.timeline.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="py-12 text-center text-slate-500">
                          <div className="flex flex-col items-center gap-2">
                            <ShieldCheck className="w-8 h-8 text-slate-600" />
                            <span className="font-bold text-sm">No owner profit drawings recorded to date.</span>
                            <span className="text-xs text-slate-400">
                              All Rs. {Number(ownerProfitData?.allTimeMetrics?.storeNetProfit || ownerProfitData?.metrics?.storeNetProfit || 0).toLocaleString()} in net profit is currently retained in the business.
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      ownerProfitData.timeline.map((item) => (
                        <tr key={item.id} className={`transition-colors ${isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-850'}`}>
                          <td className="py-3 px-3.5 font-bold whitespace-nowrap text-amber-500">
                            {item.voucherNo}
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap text-slate-400 text-[11px] tabular-nums">
                            {new Date(item.date).toLocaleDateString()} {new Date(item.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                              item.paymentMethod === 'Cash'
                                ? 'bg-emerald-950/50 text-emerald-300 border-emerald-800/50'
                                : 'bg-blue-950/50 text-blue-300 border-blue-800/50'
                            }`}>
                              {item.paymentMethod}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-300">
                            {item.description}
                          </td>
                          <td className="py-3 px-3 text-right font-bold tabular-nums text-amber-400 text-sm">
                            Rs. {Number(item.amountTaken).toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums text-slate-400">
                            Rs. {Number(item.cumulativeProfitTaken).toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right font-semibold tabular-nums text-emerald-400">
                            Rs. {Number(item.runningRemainingProfit).toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-slate-800 text-slate-300 border border-slate-700 flex items-center justify-center gap-1">
                              <Lock className="w-2.5 h-2.5 text-emerald-400" />
                              <span>PERMANENT</span>
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <button
                              onClick={() => setSelectedDrawingForPrint(item)}
                              title="Print Official Voucher"
                              className={`px-3 py-1 rounded-lg border cursor-pointer font-bold text-xs flex items-center justify-center gap-1 transition-all active:scale-98 ${
                                isLight
                                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                              }`}
                            >
                              <Printer className="w-3.5 h-3.5 text-amber-400" />
                              <span>Voucher</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

        {/* Modal: Comprehensive Employee Advance Statement & Ledger */}
        {selectedEmpForStatement && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className={`border rounded-2xl max-w-4xl w-full p-5 sm:p-6 space-y-4 shadow-2xl font-sans text-xs my-8 ${
            isLight ? 'bg-white border-indigo-300 text-slate-900 shadow-indigo-100' : 'bg-[#070c18] border-indigo-500/80 text-white shadow-2xl'
          }`}>
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b pb-3.5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-800 text-white font-bold flex items-center justify-center text-base shadow-md">
                  {selectedEmpForStatement.fullName.charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold tracking-tight text-indigo-400 uppercase">
                      {selectedEmpForStatement.fullName}
                    </h2>
                    {selectedEmpForStatement.username && (
                      <span className="text-[11px] text-indigo-300 font-semibold">(@{selectedEmpForStatement.username})</span>
                    )}
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-950 text-indigo-300 border border-indigo-700">
                      {selectedEmpForStatement.designation || 'Staff'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 font-medium">
                    Emp #{selectedEmpForStatement.empNo} • {selectedEmpForStatement.department} • CNIC: {selectedEmpForStatement.cnic || 'N/A'} • Phone: {selectedEmpForStatement.phone || 'N/A'}
                  </div>
                </div>
              </div>
              <button
                onClick={() => { setSelectedEmpForStatement(null); setEmployeeStatementData(null); }}
                className="font-bold text-xl cursor-pointer p-1 text-slate-400 hover:text-rose-400 transition-colors"
              >
                ✕
              </button>
            </div>

            {loadingStatement ? (
              <div className="py-12 text-center flex items-center justify-center gap-2 text-indigo-400 font-medium">
                <RefreshCw className="w-5 h-5 animate-spin" />
                <span>Loading complete financial ledger and advance chronology...</span>
              </div>
            ) : employeeStatementData ? (
              <div className="space-y-4 font-sans">
                {/* Financial Metric Cards Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  <div className={`p-3 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-[#0c1322] border-slate-800'}`}>
                    <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Basic Salary</span>
                    <span className="text-sm font-bold tabular-nums">Rs. {Number(employeeStatementData.summary.basicSalary).toLocaleString()}</span>
                  </div>

                  <div className={`p-3 rounded-xl border ${isLight ? 'bg-emerald-50 border-emerald-300' : 'bg-[#061810] border-emerald-800/60'}`}>
                    <span className="text-[10px] font-semibold text-emerald-400 block uppercase tracking-wider">Sales Commission</span>
                    <span className="text-sm font-bold text-emerald-400 tabular-nums">+ Rs. {Number(employeeStatementData.summary.liveCommission || 0).toLocaleString()}</span>
                    <span className="text-[9px] text-slate-400 block font-medium">{employeeStatementData.summary.activeInvoicesCount || 0} Invoices</span>
                  </div>

                  <div className={`p-3 rounded-xl border ${isLight ? 'bg-blue-50 border-blue-300' : 'bg-[#09152a] border-blue-800/60'}`}>
                    <span className="text-[10px] font-semibold text-blue-400 block uppercase tracking-wider">Total Advances</span>
                    <span className="text-sm font-bold text-blue-300 tabular-nums">Rs. {Number(employeeStatementData.summary.totalAdvancesTaken).toLocaleString()}</span>
                    <span className="text-[9px] text-slate-400 block font-medium">{employeeStatementData.summary.advancesCount} Disbursements</span>
                  </div>

                  <div className={`p-3 rounded-xl border ${isLight ? 'bg-purple-50 border-purple-300' : 'bg-[#160b24] border-purple-800/60'}`}>
                    <span className="text-[10px] font-semibold text-purple-400 block uppercase tracking-wider">Deducted In Payroll</span>
                    <span className="text-sm font-bold text-purple-300 tabular-nums">- Rs. {Number(employeeStatementData.summary.totalAdvancesDeducted).toLocaleString()}</span>
                    <span className="text-[9px] text-slate-400 block font-medium">Recovered in Slips</span>
                  </div>

                  <div className={`p-3 rounded-xl border ${isLight ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-400/50' : 'bg-[#221706] border-amber-600 ring-2 ring-amber-500/40'}`}>
                    <span className="text-[10px] font-bold text-amber-500 block uppercase tracking-wider">REMAINING ADVANCE</span>
                    <span className="text-base font-extrabold text-amber-400 tabular-nums">Rs. {Number(employeeStatementData.summary.remainingAdvanceBalance).toLocaleString()}</span>
                    <span className="text-[9px] text-amber-300 block font-semibold">Pending Recovery</span>
                  </div>

                  <div className={`p-3 rounded-xl border ${isLight ? 'bg-emerald-50 border-emerald-300' : 'bg-[#051c14] border-emerald-600/70'}`}>
                    <span className="text-[10px] font-bold text-emerald-400 block uppercase tracking-wider">Est. Take-Home</span>
                    <span className="text-sm font-bold text-emerald-300 tabular-nums">Rs. {Number(employeeStatementData.summary.netRemainingSalaryEstimate).toLocaleString()}</span>
                    <span className="text-[9px] text-slate-400 block font-medium">After Advances</span>
                  </div>
                </div>

                {/* Detailed Timeline Table */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-xs text-indigo-400 uppercase tracking-wide flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5" />
                      <span>Itemized Advance Disbursement & Deduction Chronology</span>
                    </h3>
                    <span className="text-[11px] text-slate-400 font-semibold tabular-nums">
                      {employeeStatementData.timeline.length} Total Transactions
                    </span>
                  </div>

                  <div className={`border rounded-xl overflow-hidden max-h-72 overflow-y-auto ${
                    isLight ? 'bg-white border-slate-300' : 'bg-[#040812] border-slate-800'
                  }`}>
                    <table className="w-full text-left border-collapse text-xs font-sans">
                      <thead>
                        <tr className={`border-b font-bold uppercase tracking-wider text-[11px] ${
                          isLight ? 'bg-slate-100 border-slate-300 text-slate-800' : 'bg-[#091122] border-slate-800 text-slate-300'
                        }`}>
                          <th className="py-2.5 px-3">DATE & TIME</th>
                          <th className="py-2.5 px-3">VOUCHER / REF #</th>
                          <th className="py-2.5 px-3">EVENT TYPE</th>
                          <th className="py-2.5 px-3 text-center">METHOD</th>
                          <th className="py-2.5 px-3">REASON / DESCRIPTION</th>
                          <th className="py-2.5 px-3 text-right">TAKEN (PKR)</th>
                          <th className="py-2.5 px-3 text-right">DEDUCTED (PKR)</th>
                          <th className="py-2.5 px-3 text-right font-bold">REMAINING BALANCE</th>
                          <th className="py-2.5 px-3 text-center">STATUS</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y font-medium ${isLight ? 'divide-slate-200' : 'divide-slate-800'}`}>
                        {employeeStatementData.timeline.length === 0 ? (
                          <tr>
                            <td colSpan="9" className="py-8 text-center text-slate-500 font-medium">
                              No advance history recorded for this employee.
                            </td>
                          </tr>
                        ) : (
                          employeeStatementData.timeline.map((tx) => (
                            <tr key={tx.id} className={`transition-colors hover:${isLight ? 'bg-indigo-50/40' : 'bg-slate-900/60'}`}>
                              <td className="py-2 px-3 whitespace-nowrap text-slate-400 tabular-nums">
                                {new Date(tx.date).toLocaleDateString()} {new Date(tx.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </td>
                              <td className="py-2 px-3 font-bold text-indigo-400 whitespace-nowrap tabular-nums">
                                {tx.refNo}
                              </td>
                              <td className="py-2 px-3 font-bold">
                                {tx.type === 'AdvanceDisbursement' ? (
                                  <span className="text-amber-400 flex items-center gap-1">
                                    <ArrowDownCircle className="w-3 h-3" />
                                    <span>Advance Taken</span>
                                  </span>
                                ) : (
                                  <span className="text-emerald-400 flex items-center gap-1">
                                    <ArrowUpRight className="w-3 h-3" />
                                    <span>Payroll Deduction</span>
                                  </span>
                                )}
                              </td>
                              <td className="py-2 px-3 text-center">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                  tx.paymentMethod === 'Cash'
                                    ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
                                    : tx.paymentMethod === 'PayrollDeduction'
                                    ? 'bg-purple-950/80 text-purple-300 border-purple-700'
                                    : 'bg-blue-950/80 text-blue-300 border-blue-700'
                                }`}>
                                  {tx.paymentMethod}
                                </span>
                              </td>
                              <td className="py-2 px-3 font-normal">
                                {tx.description}
                                {tx.payrollSlipNo && (
                                  <span className="ml-1.5 text-indigo-400 font-semibold text-[10px]">
                                    (Slip #{tx.payrollSlipNo})
                                  </span>
                                )}
                              </td>
                              <td className="py-2 px-3 text-right font-bold text-amber-400 tabular-nums">
                                {tx.debit > 0 ? `+ Rs. ${Number(tx.debit).toLocaleString()}` : '--'}
                              </td>
                              <td className="py-2 px-3 text-right font-bold text-emerald-400 tabular-nums">
                                {tx.credit > 0 ? `- Rs. ${Number(tx.credit).toLocaleString()}` : '--'}
                              </td>
                              <td className="py-2 px-3 text-right font-bold text-sm text-indigo-300 tabular-nums">
                                Rs. {Number(tx.runningBalance).toLocaleString()}
                              </td>
                              <td className="py-2 px-3 text-center">
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${
                                  tx.status === 'Settled' || tx.status === 'DeductedInPayroll'
                                    ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
                                    : 'bg-amber-950/80 text-amber-300 border-amber-700'
                                }`}>
                                  {tx.status === 'Settled' || tx.status === 'DeductedInPayroll' ? 'RECOVERED' : 'PENDING'}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Footer Controls & Quick Actions */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-800">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleOpenAdvanceForEmp(selectedEmpForStatement.id)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] bg-amber-600 hover:bg-amber-500 text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-sm transition-all active:scale-98"
                    >
                      <Banknote className="w-3.5 h-3.5" />
                      <span>+ Issue Another Advance</span>
                    </button>
                    <button
                      onClick={() => handleOpenPayrollForEmp(selectedEmpForStatement.id)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-sm transition-all active:scale-98"
                    >
                      <DollarSign className="w-3.5 h-3.5" />
                      <span>+ Generate Payroll Slip</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => window.print()}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-md transition-all active:scale-98"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Advance Statement</span>
                    </button>
                    <button
                      onClick={() => { setSelectedEmpForStatement(null); setEmployeeStatementData(null); }}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer transition-all active:scale-98"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Modal 1: Register New Employee */}
      {showAddEmpModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
          <div className={`border rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl font-sans text-xs ${
            isLight ? 'bg-white border-slate-300 text-slate-900 shadow-slate-300' : 'bg-[#070c18] border-indigo-500/80 text-white shadow-2xl'
          }`}>
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-sm uppercase tracking-wide text-indigo-400">REGISTER NEW EMPLOYEE</h3>
              <button onClick={() => setShowAddEmpModal(false)} className="font-bold text-lg cursor-pointer text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleRegisterEmployee} className="space-y-3.5 font-sans">
              <div>
                <label className="block font-semibold mb-1">Full Name *</label>
                <input
                  type="text"
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  placeholder="e.g. Shaheer Ahmed"
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Designation</label>
                  <input
                    type="text"
                    value={empDesignation}
                    onChange={(e) => setEmpDesignation(e.target.value)}
                    placeholder="Pharmacist"
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Department</label>
                  <input
                    type="text"
                    value={empDepartment}
                    onChange={(e) => setEmpDepartment(e.target.value)}
                    placeholder="Counter Sales"
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">CNIC Number</label>
                  <input
                    type="text"
                    value={empCnic}
                    onChange={(e) => setEmpCnic(e.target.value)}
                    placeholder="35202-1234567-1"
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={empPhone}
                    onChange={(e) => setEmpPhone(e.target.value)}
                    placeholder="0300-1112233"
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Basic Salary (PKR) *</label>
                  <input
                    type="number"
                    value={empSalary}
                    onChange={(e) => setEmpSalary(parseFloat(e.target.value) || 0)}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Sales Commission %</label>
                  <input
                    type="number"
                    step="0.1"
                    value={empCommission}
                    onChange={(e) => setEmpCommission(parseFloat(e.target.value) || 0)}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Bank Account / IBAN</label>
                <input
                  type="text"
                  value={empBankAccount}
                  onChange={(e) => setEmpBankAccount(e.target.value)}
                  placeholder="PK12-HABB-0001-9988-77"
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-slate-800/40">
                <button type="button" onClick={() => setShowAddEmpModal(false)} className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer transition-all active:scale-98">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer shadow-md transition-all active:scale-98">Register Employee</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Log Attendance */}
      {showLogAttendanceModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
          <div className={`border rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl font-sans text-xs ${
            isLight ? 'bg-white border-slate-300 text-slate-900 shadow-slate-300' : 'bg-[#070c18] border-indigo-500/80 text-white shadow-2xl'
          }`}>
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-sm uppercase tracking-wide text-indigo-400">LOG DAILY ATTENDANCE</h3>
              <button onClick={() => setShowLogAttendanceModal(false)} className="font-bold text-lg cursor-pointer text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleLogAttendance} className="space-y-3.5 font-sans">
              <div>
                <label className="block font-semibold mb-1">Select Employee *</label>
                <select
                  value={selectedEmpForAtt}
                  onChange={(e) => setSelectedEmpForAtt(e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>{e.empNo} - {e.fullName} ({e.designation})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Attendance Status *</label>
                <select
                  value={attStatus}
                  onChange={(e) => setAttStatus(e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                >
                  <option value="Present">Present</option>
                  <option value="Late">Late Entry</option>
                  <option value="HalfDay">Half Day</option>
                  <option value="Absent">Absent</option>
                  <option value="OnLeave">On Leave</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Time In</label>
                  <input
                    type="text"
                    value={attTimeIn}
                    onChange={(e) => setAttTimeIn(e.target.value)}
                    placeholder="09:00 AM"
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Time Out</label>
                  <input
                    type="text"
                    value={attTimeOut}
                    onChange={(e) => setAttTimeOut(e.target.value)}
                    placeholder="06:00 PM"
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Overtime Hours</label>
                <input
                  type="number"
                  step="0.5"
                  value={attOvertime}
                  onChange={(e) => setAttOvertime(parseFloat(e.target.value) || 0)}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-slate-800/40">
                <button type="button" onClick={() => setShowLogAttendanceModal(false)} className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer transition-all active:scale-98">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer shadow-md transition-all active:scale-98">Save Attendance</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Submit Leave Request */}
      {showLeaveModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
          <div className={`border rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl font-sans text-xs ${
            isLight ? 'bg-white border-slate-300 text-slate-900 shadow-slate-300' : 'bg-[#070c18] border-indigo-500/80 text-white shadow-2xl'
          }`}>
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-sm uppercase tracking-wide text-indigo-400">SUBMIT LEAVE APPLICATION</h3>
              <button onClick={() => setShowLeaveModal(false)} className="font-bold text-lg cursor-pointer text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSubmitLeave} className="space-y-3.5 font-sans">
              <div>
                <label className="block font-semibold mb-1">Select Employee *</label>
                <select
                  value={selectedEmpForLeave}
                  onChange={(e) => setSelectedEmpForLeave(e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>{e.empNo} - {e.fullName}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Leave Category *</label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                >
                  <option value="Casual">Casual Leave</option>
                  <option value="Sick">Sick Leave</option>
                  <option value="Annual">Annual Leave</option>
                  <option value="Unpaid">Unpaid Leave</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Start Date *</label>
                  <input
                    type="date"
                    value={leaveStartDate}
                    onChange={(e) => setLeaveStartDate(e.target.value)}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">End Date *</label>
                  <input
                    type="date"
                    value={leaveEndDate}
                    onChange={(e) => setLeaveEndDate(e.target.value)}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Reason for Leave</label>
                <input
                  type="text"
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="e.g. Medical appointment"
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-slate-800/40">
                <button type="button" onClick={() => setShowLeaveModal(false)} className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer transition-all active:scale-98">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer shadow-md transition-all active:scale-98">Submit Leave</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 4: Issue Salary Advance */}
      {showAdvanceModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
          <div className={`border rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl font-sans text-xs ${
            isLight ? 'bg-white border-amber-300 text-slate-900 shadow-amber-100' : 'bg-[#070c18] border-amber-500/80 text-white shadow-2xl'
          }`}>
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Banknote className="w-5 h-5 text-amber-500" />
                <h3 className="font-bold text-sm uppercase tracking-wide text-amber-400">ISSUE SALARY ADVANCE / LOAN</h3>
              </div>
              <button onClick={() => setShowAdvanceModal(false)} className="font-bold text-lg cursor-pointer text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleDisburseAdvance} className="space-y-3.5 font-sans">
              <div>
                <label className="block font-semibold mb-1">Select Employee *</label>
                <select
                  value={selectedEmpForAdvance}
                  onChange={(e) => setSelectedEmpForAdvance(e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.empNo} - {e.fullName} (Basic: Rs. {Number(e.basicSalary).toLocaleString()} | Pending Adv: Rs. {Number(e.pendingAdvanceBalance || 0).toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Advance Amount (PKR) *</label>
                  <input
                    type="number"
                    value={advAmount}
                    onChange={(e) => setAdvAmount(parseFloat(e.target.value) || 0)}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-bold text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                      isLight ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-slate-950 border-amber-500/60 text-amber-300'
                    }`}
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Disbursement Method *</label>
                  <select
                    value={advPaymentMethod}
                    onChange={(e) => setAdvPaymentMethod(e.target.value)}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  >
                    <option value="Cash">💵 Cash in Hand (Rs. {Number(accountLiquidity.cashInHand).toLocaleString()})</option>
                    <option value="BankTransfer">🏦 Bank Liquidity (Rs. {Number(accountLiquidity.bankBalance).toLocaleString()})</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Reason / Purpose of Advance</label>
                <input
                  type="text"
                  value={advReason}
                  onChange={(e) => setAdvReason(e.target.value)}
                  placeholder="e.g. Medical emergency, urgent family support, festival expense"
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Internal Notes (Optional)</label>
                <input
                  type="text"
                  value={advNotes}
                  onChange={(e) => setAdvNotes(e.target.value)}
                  placeholder="Additional remarks or repayment terms"
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>

              <div className={`p-3.5 rounded-xl border text-[11px] ${
                isLight ? 'bg-amber-50 border-amber-200 text-amber-950' : 'bg-amber-950/30 border-amber-800/40 text-amber-300'
              }`}>
                <span>ℹ️ <strong>Auto-Ledger & Deduction:</strong> Disbursing this advance will log an Expense Voucher in the Accounting ledger immediately and automatically deduct it when generating the monthly payroll slip.</span>
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-slate-800/40">
                <button type="button" onClick={() => setShowAdvanceModal(false)} className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer transition-all active:scale-98">Cancel</button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-bold cursor-pointer shadow-lg shadow-amber-600/30 transition-all active:scale-98">
                  Confirm & Disburse Advance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 5: Generate Salary Slip */}
      {showGeneratePayrollModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
          <div className={`border rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl font-sans text-xs ${
            isLight ? 'bg-white border-slate-300 text-slate-900 shadow-slate-300' : 'bg-[#070c18] border-indigo-500/80 text-white shadow-2xl'
          }`}>
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-sm uppercase tracking-wide text-indigo-400">GENERATE SALARY SLIP</h3>
              <button onClick={() => setShowGeneratePayrollModal(false)} className="font-bold text-lg cursor-pointer text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleGeneratePayroll} className="space-y-3.5 font-sans">
              <div>
                <label className="block font-semibold mb-1">Select Employee *</label>
                <select
                  value={selectedEmpForPay}
                  onChange={(e) => setSelectedEmpForPay(e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.empNo} - {e.fullName} {e.role === 'Admin' || e.designation === 'Admin' ? '👑 (Store Owner - Profit Share)' : `(Basic: Rs. ${Number(e.basicSalary).toLocaleString()} | Comm: ${e.commissionRate || 0}%)`}
                    </option>
                  ))}
                </select>
              </div>

              {/* Informative banner if Admin is selected in payroll */}
              {selectedPayEmp && (selectedPayEmp.role === 'Admin' || selectedPayEmp.designation === 'Admin') && (
                <div className={`p-3.5 rounded-xl border space-y-2 text-[11px] ${
                  isLight ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-[#1a1205] border-amber-600/60 text-amber-300'
                }`}>
                  <div className="flex items-center gap-1.5 font-bold text-amber-400">
                    <Crown className="w-4 h-4 text-amber-400" />
                    <span>STORE OWNER PROFIT SHARE MODEL:</span>
                  </div>
                  <p className="leading-relaxed">
                    Admin ({selectedPayEmp.fullName}) is the Store Owner / Proprietor and does not draw an employee base wage. Store earnings are distributed via the <strong>Store Owner Profit & Drawings</strong> system.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowGeneratePayrollModal(false);
                      setActiveTab('owner-profit');
                      fetchOwnerProfitData();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] cursor-pointer flex items-center gap-1 shadow-sm transition-all active:scale-98"
                  >
                    <Crown className="w-3 h-3" />
                    <span>Switch to Store Owner Profit & Drawings Tab →</span>
                  </button>
                </div>
              )}

              <div>
                <label className="block font-semibold mb-1">Payroll Month / Year *</label>
                <input
                  type="month"
                  value={monthYearFilter}
                  onChange={(e) => setMonthYearFilter(e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Overtime Pay (PKR)</label>
                  <input
                    type="number"
                    value={payOvertime}
                    onChange={(e) => setPayOvertime(parseFloat(e.target.value) || 0)}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 flex items-center justify-between">
                    <span>Sales Commission (PKR)</span>
                    {empCommissionMeta && (
                      <span className="text-[10px] text-emerald-400 font-bold tabular-nums">
                        ({empCommissionMeta.commissionRate}% of Rs. {Number(empCommissionMeta.totalSalesVolume || 0).toLocaleString()})
                      </span>
                    )}
                  </label>
                  <input
                    type="number"
                    value={payCommission}
                    onChange={(e) => setPayCommission(parseFloat(e.target.value) || 0)}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-bold text-emerald-500 tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-amber-500">Salary Advance Deduction (PKR)</label>
                  <input
                    type="number"
                    value={payAdvanceDeduction}
                    onChange={(e) => setPayAdvanceDeduction(parseFloat(e.target.value) || 0)}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-bold text-amber-500 tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
                    }`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-rose-500">Other Deductions / Tax (PKR)</label>
                  <input
                    type="number"
                    value={payDeductions}
                    onChange={(e) => setPayDeductions(parseFloat(e.target.value) || 0)}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] border font-bold text-rose-500 tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
                    }`}
                  />
                </div>
              </div>

              {/* Real-time Net Pay Calculation Summary */}
              <div className={`p-3.5 rounded-xl border space-y-1.5 ${
                isLight ? 'bg-indigo-50/80 border-indigo-200 text-slate-900' : 'bg-indigo-950/40 border-indigo-500/40 text-white'
              }`}>
                <div className="flex justify-between">
                  <span className="font-medium">Base Salary:</span>
                  <span className="font-bold tabular-nums">Rs. {Number(currentBasic).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-blue-400">
                  <span className="font-medium">Overtime Pay:</span>
                  <span className="font-bold tabular-nums">+ Rs. {Number(payOvertime || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-emerald-400">
                  <span className="font-medium">POS Sales Commission:</span>
                  <span className="font-bold tabular-nums">+ Rs. {Number(payCommission || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-amber-400">
                  <span className="font-medium">Salary Advance Deduction:</span>
                  <span className="font-bold tabular-nums">- Rs. {Number(payAdvanceDeduction || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-rose-400">
                  <span className="font-medium">Other Deductions:</span>
                  <span className="font-bold tabular-nums">- Rs. {Number(payDeductions || 0).toLocaleString()}</span>
                </div>
                <div className={`flex justify-between items-center border-t pt-2 font-bold text-sm ${
                  isLight ? 'border-indigo-200 text-indigo-950' : 'border-indigo-800 text-indigo-300'
                }`}>
                  <span className="tracking-wide">ESTIMATED NET SALARY:</span>
                  <span className="text-base font-extrabold text-emerald-400 tabular-nums">Rs. {Number(calculatedNetPay).toLocaleString()}</span>
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-slate-800/40">
                <button type="button" onClick={() => setShowGeneratePayrollModal(false)} className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer transition-all active:scale-98">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer shadow-md transition-all active:scale-98">Generate Salary Slip</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 6: Disburse Salary Payout with Cash / Bank selection */}
      {showDisburseModal && disburseTargetSlip && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
          <div className={`border rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-5 shadow-2xl font-sans text-xs ${
            isLight ? 'bg-white border-indigo-300 text-slate-900 shadow-slate-400' : 'bg-[#070c18] border-indigo-500/80 text-white'
          }`}>
            <div className={`flex items-center justify-between border-b pb-3.5 ${
              isLight ? 'border-indigo-200' : 'border-indigo-900/50'
            }`}>
              <div className="flex items-center gap-2">
                <DollarSign className={`w-5 h-5 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
                <h3 className={`font-bold text-sm uppercase tracking-wide ${isLight ? 'text-indigo-900' : 'text-indigo-300'}`}>
                  DISBURSE SALARY PAYOUT
                </h3>
              </div>
              <button
                onClick={() => setShowDisburseModal(false)}
                className={`font-bold text-lg cursor-pointer ${isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'}`}
              >
                ✕
              </button>
            </div>

            <div className={`space-y-3 p-4 rounded-xl border ${
              isLight
                ? 'bg-indigo-50/80 border-indigo-200 text-slate-900'
                : 'bg-indigo-950/40 border-indigo-500/40 text-white'
            }`}>
              <div className="flex justify-between items-center">
                <span className={`font-medium ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>Employee Name:</span>
                <span className={`font-bold text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  {disburseTargetSlip.employee?.fullName || 'Employee'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className={`font-medium ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>Payroll Slip #:</span>
                <span className={`font-bold tabular-nums ${isLight ? 'text-indigo-800' : 'text-indigo-300'}`}>
                  {disburseTargetSlip.payrollNo}
                </span>
              </div>
              <div className={`flex justify-between items-center border-t pt-2.5 ${
                isLight ? 'border-indigo-200' : 'border-indigo-800/40'
              }`}>
                <span className={`font-bold tracking-wide ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>NET PAYABLE SALARY:</span>
                <span className={`font-extrabold text-lg tabular-nums ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                  Rs. {Number(disburseTargetSlip.netSalary).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="space-y-2.5 font-sans">
              <label className={`block font-bold uppercase tracking-wider text-[11px] ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>
                SELECT PAYMENT DISBURSEMENT METHOD *
              </label>
              
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDisburseMethod('Cash')}
                  className={`p-3.5 rounded-xl border flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                    disburseMethod === 'Cash'
                      ? isLight
                        ? 'bg-emerald-100 border-emerald-600 text-emerald-950 ring-2 ring-emerald-500/50'
                        : 'bg-emerald-950 border-emerald-500 text-emerald-300 ring-2 ring-emerald-500/50'
                      : isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-700 hover:border-slate-400'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                  }`}
                >
                  <span className={`font-bold text-sm flex items-center gap-1 ${isLight ? 'text-emerald-950' : 'text-emerald-300'}`}>
                    💵 PAY BY CASH
                  </span>
                  <span className={`text-[10px] font-medium ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>Till Cash in Hand</span>
                  <span className={`text-xs font-bold tabular-nums ${isLight ? 'text-emerald-800' : 'text-emerald-300'}`}>
                    Rs. {Number(accountLiquidity.cashInHand || 0).toLocaleString()}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDisburseMethod('BankTransfer')}
                  className={`p-3.5 rounded-xl border flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                    disburseMethod === 'BankTransfer'
                      ? isLight
                        ? 'bg-blue-100 border-blue-600 text-blue-950 ring-2 ring-blue-500/50'
                        : 'bg-blue-950 border-blue-500 text-blue-300 ring-2 ring-blue-500/50'
                      : isLight
                        ? 'bg-slate-50 border-slate-300 text-slate-700 hover:border-slate-400'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                  }`}
                >
                  <span className={`font-bold text-sm flex items-center gap-1 ${isLight ? 'text-blue-950' : 'text-blue-300'}`}>
                    🏦 PAY BY BANK
                  </span>
                  <span className={`text-[10px] font-medium ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>Bank Liquidity</span>
                  <span className={`text-xs font-bold tabular-nums ${isLight ? 'text-blue-800' : 'text-blue-300'}`}>
                    Rs. {Number(accountLiquidity.bankBalance || 0).toLocaleString()}
                  </span>
                </button>
              </div>
            </div>

            <div className={`text-[11px] font-medium p-3 rounded-xl border flex items-center gap-2 ${
              isLight
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-emerald-950/40 border-emerald-800/40 text-emerald-300'
            }`}>
              <span>ℹ️ Disbursing salary will automatically log an Expense Voucher into Shop Accounting and deduct from Daily Sales Net Profit.</span>
            </div>

            <div className={`flex items-center justify-end gap-3 border-t pt-3.5 ${
              isLight ? 'border-slate-200' : 'border-slate-800'
            }`}>
              <button
                type="button"
                onClick={() => setShowDisburseModal(false)}
                className={`px-4 py-2 rounded-xl font-bold cursor-pointer border transition-all active:scale-98 ${
                  isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                }`}
              >
                CANCEL
              </button>
              <button
                type="button"
                onClick={handlePaySalaryConfirm}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-bold text-xs shadow-lg shadow-emerald-600/30 flex items-center gap-2 cursor-pointer border border-emerald-400/40 transition-all active:scale-98"
              >
                <CheckCircle2 className="w-4 h-4 text-white" />
                <span>CONFIRM & DISBURSE SALARY</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Salary Slip Modal */}
      {selectedSlipForPrint && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
          <div className={`border rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl font-sans text-xs ${
            isLight ? 'bg-white border-indigo-300 text-slate-900 shadow-slate-400' : 'bg-[#070c18] border-indigo-500/80 text-white'
          }`}>
            <div className="flex items-center justify-between border-b pb-3.5">
              <div>
                <h2 className="text-base font-bold uppercase tracking-tight text-indigo-400">MONTHLY SALARY PAY STUB</h2>
                <div className="text-[11px] font-bold tabular-nums">Slip #{selectedSlipForPrint.payrollNo}</div>
              </div>
              <button onClick={() => setSelectedSlipForPrint(null)} className="font-bold text-xl cursor-pointer text-slate-400 hover:text-white">✕</button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-[11px] border-b pb-3.5 font-sans">
              <div>
                <div><strong>Employee:</strong> {selectedSlipForPrint.employee ? selectedSlipForPrint.employee.fullName : 'Staff'}</div>
                <div><strong>Emp #:</strong> {selectedSlipForPrint.employee ? selectedSlipForPrint.employee.empNo : 'N/A'}</div>
                <div><strong>Designation:</strong> {selectedSlipForPrint.employee ? selectedSlipForPrint.employee.designation : 'Staff'}</div>
              </div>
              <div className="text-right">
                <div><strong>Pay Period:</strong> {selectedSlipForPrint.monthYear}</div>
                <div><strong>Status:</strong> <span className="text-emerald-400 font-bold">{selectedSlipForPrint.paymentStatus}</span></div>
                <div><strong>Bank:</strong> {selectedSlipForPrint.employee ? (selectedSlipForPrint.employee.bankAccount || 'Cash') : 'Cash'}</div>
              </div>
            </div>

            <div className="space-y-2 border-b pb-3.5 font-sans">
              <div className="flex justify-between">
                <span>Basic Monthly Salary:</span>
                <span className="font-bold tabular-nums">Rs. {Number(selectedSlipForPrint.basicSalary).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-blue-400">
                <span>Overtime Pay Allowance:</span>
                <span className="font-bold tabular-nums">+ Rs. {Number(selectedSlipForPrint.overtimePay).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-emerald-400">
                <span>POS Sales Commission Earned:</span>
                <span className="font-bold tabular-nums">+ Rs. {Number(selectedSlipForPrint.salesCommission).toLocaleString()}</span>
              </div>
              {selectedSlipForPrint.advanceDeduction > 0 && (
                <div className="flex justify-between text-amber-400">
                  <span>Salary Advance Deductions:</span>
                  <span className="font-bold tabular-nums">- Rs. {Number(selectedSlipForPrint.advanceDeduction).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-rose-400">
                <span>Absence / Tax Deductions:</span>
                <span className="font-bold tabular-nums">- Rs. {Number(selectedSlipForPrint.deductions).toLocaleString()}</span>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 font-sans">
              <div className="font-bold text-sm">
                Net Disbursed Salary: <span className="text-indigo-400 text-lg font-extrabold tabular-nums">Rs. {Number(selectedSlipForPrint.netSalary).toLocaleString()}</span>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setSelectedSlipForPrint(null)} className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer transition-all active:scale-98">Close</button>
                <button onClick={() => window.print()} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer shadow-md transition-all active:scale-98">Print Slip</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Withdraw Store Profit / Owner Drawing */}
      {showTakeProfitModal && (() => {
        const availableRetainedProfit = Number(
          ownerProfitData?.allTimeMetrics?.remainingStoreProfit ??
          ownerProfitData?.allTimeMetrics?.remainingRetainedProfit ??
          ownerProfitData?.metrics?.remainingStoreProfit ??
          ownerProfitData?.periodMetrics?.retainedProfit ??
          0
        );
        const totalNetProfit = Number(
          ownerProfitData?.allTimeMetrics?.storeNetProfit ??
          ownerProfitData?.allTimeMetrics?.totalNetProfit ??
          ownerProfitData?.metrics?.storeNetProfit ??
          ownerProfitData?.periodMetrics?.storeNetProfit ??
          0
        );
        const liveCashInHand = Number(
          ownerProfitData?.allTimeMetrics?.cashInHand ??
          ownerProfitData?.metrics?.cashInHand ??
          accountLiquidity?.cashInHand ??
          0
        );
        const liveBankBalance = Number(
          ownerProfitData?.allTimeMetrics?.bankBalance ??
          ownerProfitData?.metrics?.bankBalance ??
          accountLiquidity?.bankBalance ??
          0
        );

        return (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className={`border rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl text-xs font-sans my-auto max-h-[92vh] overflow-y-auto ${
              isLight ? 'bg-white border-slate-200 text-slate-900 shadow-slate-300' : 'bg-slate-950 border-slate-800 text-white shadow-black'
            }`}>
              <div className="flex items-center justify-between border-b pb-3.5 border-slate-700/50">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm uppercase tracking-wide text-amber-400">RECORD OWNER PROFIT WITHDRAWAL</h3>
                    <div className="text-[11px] text-slate-400">Equity Distribution & Cash Disbursement</div>
                  </div>
                </div>
                <button
                  onClick={() => setShowTakeProfitModal(false)}
                  className="font-bold text-lg cursor-pointer p-1 text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              </div>

              {/* Quick Profit & Liquidity Banner */}
              <div className={`p-4 rounded-xl border grid grid-cols-1 sm:grid-cols-2 gap-3.5 ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-slate-900/80 border-slate-800 text-white'
              }`}>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">Total Net Store Profit</span>
                  <span className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    Rs. {totalNetProfit.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-slate-500 block">All-time cumulative profit</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">Available Retained Balance</span>
                  <span className="text-base font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                    Rs. {availableRetainedProfit.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-slate-500 block">Available for drawing</span>
                </div>
              </div>

              <form onSubmit={handleRecordProfitWithdrawal} className="space-y-4">
                <div>
                  <label className="block font-bold text-xs mb-1 text-slate-300">
                    Withdrawal Amount (PKR) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={profitWithdrawAmount}
                    onChange={(e) => setProfitWithdrawAmount(e.target.value)}
                    placeholder="Enter amount in PKR"
                    className={`w-full px-2.5 py-1.5 rounded-lg border font-bold text-base tabular-nums focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                      isLight ? 'bg-white border-slate-300 text-slate-900 shadow-inner' : 'bg-slate-900 border-slate-700 text-white shadow-inner'
                    }`}
                    required
                  />
                </div>

                {/* Quick % buttons */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { label: '25%', val: Math.round(availableRetainedProfit * 0.25) },
                    { label: '50%', val: Math.round(availableRetainedProfit * 0.50) },
                    { label: '75%', val: Math.round(availableRetainedProfit * 0.75) },
                    { label: '100% Available', val: Math.round(availableRetainedProfit) },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setProfitWithdrawAmount(Math.max(0, p.val))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-all active:scale-95 tabular-nums ${
                        isLight
                          ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                      }`}
                    >
                      {p.label} (Rs. {Number(Math.max(0, p.val)).toLocaleString()})
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-xs mb-1 text-slate-300">
                      Disbursement Channel *
                    </label>
                    <select
                      value={profitWithdrawMethod}
                      onChange={(e) => setProfitWithdrawMethod(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl border font-semibold text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                        isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                      }`}
                    >
                      <option value="Cash">Cash in Till (Rs. {liveCashInHand.toLocaleString()})</option>
                      <option value="BankTransfer">Bank Account (Rs. {liveBankBalance.toLocaleString()})</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-xs mb-1 text-slate-300">
                      Withdrawal Date *
                    </label>
                    <input
                      type="date"
                      value={profitWithdrawDate}
                      onChange={(e) => setProfitWithdrawDate(e.target.value)}
                      className={`w-full px-3 py-2.5 rounded-xl border font-semibold text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                        isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                      }`}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-xs mb-1 text-slate-300">
                    Reason / Purpose
                  </label>
                  <input
                    type="text"
                    value={profitWithdrawReason}
                    onChange={(e) => setProfitWithdrawReason(e.target.value)}
                    placeholder="e.g. Monthly Profit Distribution to Owner"
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-bold text-xs mb-1 text-slate-300">
                    Additional Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={profitWithdrawNotes}
                    onChange={(e) => setProfitWithdrawNotes(e.target.value)}
                    placeholder="Reference or bank confirmation info"
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
                    }`}
                  />
                </div>

                <div className={`p-3.5 rounded-xl border text-xs ${
                  isLight ? 'bg-amber-50/80 border-amber-200 text-amber-950' : 'bg-amber-950/20 border-amber-800/40 text-amber-300'
                }`}>
                  <div className="font-bold flex items-center gap-1.5 mb-1">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Permanent Non-Deletable Record:</span>
                  </div>
                  <div>Once confirmed, this drawing is permanently committed to the audit ledger. It reduces available retained profit and cash/bank balances without affecting shop operating expense accounts.</div>
                </div>

                <div className="pt-3 flex flex-col-reverse sm:flex-row justify-end gap-2.5 border-t border-slate-800/40">
                  <button
                    type="button"
                    onClick={() => setShowTakeProfitModal(false)}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold cursor-pointer transition-all active:scale-98"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingProfitWithdraw}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all active:scale-98"
                  >
                    <CheckCircle2 className="w-4 h-4 text-slate-950" />
                    <span>{submittingProfitWithdraw ? 'Recording Voucher...' : 'Confirm & Commit Voucher'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Modal: Full Printable Store Owner Profit Statement */}
      {showOwnerProfitStatementModal && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className={`border rounded-2xl max-w-4xl w-full p-5 sm:p-7 space-y-5 shadow-2xl text-xs font-sans my-auto max-h-[94vh] overflow-y-auto ${
            isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-800 text-white'
          }`}>
            <div className="flex items-center justify-between border-b pb-4 border-slate-700/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold uppercase tracking-wide text-white">
                    STORE FINANCIAL & OWNER PROFIT STATEMENT
                  </h2>
                  <div className="text-[11px] text-slate-400">
                    Proprietor: {ownerProfitData?.adminUser?.fullName || 'System Administrator'} (@{ownerProfitData?.adminUser?.username || 'admin'}) • Generated: {new Date().toLocaleString()}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setShowOwnerProfitStatementModal(false)}
                className="font-bold text-xl cursor-pointer p-1 text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* Financial Summary KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                <span className="text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">Net Sales</span>
                <span className="text-sm font-bold tabular-nums text-blue-400">Rs. {Number(ownerProfitData?.allTimeMetrics?.netSalesRevenue || ownerProfitData?.metrics?.netSalesRevenue || 0).toLocaleString()}</span>
                <span className="text-[10px] text-slate-500 block">{ownerProfitData?.allTimeMetrics?.activeInvoicesCount || ownerProfitData?.metrics?.activeInvoicesCount || 0} Invoices</span>
              </div>

              <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                <span className="text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">COGS</span>
                <span className="text-sm font-bold tabular-nums text-slate-300">Rs. {Number(ownerProfitData?.allTimeMetrics?.netCostOfGoods || ownerProfitData?.metrics?.netCostOfGoods || 0).toLocaleString()}</span>
                <span className="text-[10px] text-slate-500 block">Inventory Costs</span>
              </div>

              <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                <span className="text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">Gross Profit</span>
                <span className="text-sm font-bold tabular-nums text-emerald-400">Rs. {Number(ownerProfitData?.allTimeMetrics?.grossProfit || ownerProfitData?.metrics?.storeGrossProfit || 0).toLocaleString()}</span>
                <span className="text-[10px] text-emerald-500 block font-semibold">{ownerProfitData?.allTimeMetrics?.grossProfitMarginPercent || ownerProfitData?.metrics?.grossProfitMarginPercent || 0}% Margin</span>
              </div>

              <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                <span className="text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">Operating Expenses</span>
                <span className="text-sm font-bold tabular-nums text-rose-400">Rs. {Number(ownerProfitData?.allTimeMetrics?.totalGeneralExpenses || ownerProfitData?.metrics?.totalGeneralExpenses || 0).toLocaleString()}</span>
                <span className="text-[10px] text-slate-500 block">Salaries & Bills</span>
              </div>

              <div className={`p-3.5 rounded-xl border ${
                isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-950' : 'bg-emerald-950/20 border-emerald-800/40 text-emerald-300'
              }`}>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">Net Store Profit</span>
                <span className="text-base font-extrabold tabular-nums text-emerald-400">Rs. {Number(ownerProfitData?.allTimeMetrics?.storeNetProfit || ownerProfitData?.metrics?.storeNetProfit || 0).toLocaleString()}</span>
                <span className="text-[10px] text-emerald-500 font-semibold block">{ownerProfitData?.allTimeMetrics?.netProfitMarginPercent || ownerProfitData?.metrics?.netProfitMarginPercent || 0}% Net Margin</span>
              </div>

              <div className={`p-3.5 rounded-xl border ${
                isLight ? 'bg-amber-50 border-amber-200 text-amber-950' : 'bg-amber-950/20 border-amber-800/40 text-amber-300'
              }`}>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">Retained Profit</span>
                <span className="text-base font-extrabold tabular-nums text-amber-400">Rs. {Number(ownerProfitData?.allTimeMetrics?.remainingStoreProfit || ownerProfitData?.metrics?.remainingStoreProfit || 0).toLocaleString()}</span>
                <span className="text-[10px] text-amber-500 block font-semibold">Available Equity</span>
              </div>
            </div>

            {/* Itemized Profit Drawings Table */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-xs text-white uppercase flex items-center gap-1.5">
                  <Receipt className="w-4 h-4 text-amber-400" />
                  <span>Permanent Audit Ledger of Store Profit Drawings</span>
                </h3>
                <span className="text-[11px] text-slate-400 font-semibold tabular-nums">
                  Total Drawn: Rs. {Number(ownerProfitData?.allTimeMetrics?.totalProfitTaken || ownerProfitData?.metrics?.totalProfitTaken || 0).toLocaleString()}
                </span>
              </div>

              <div className={`border rounded-xl overflow-hidden max-h-72 overflow-y-auto ${
                isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
              }`}>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className={`border-b font-semibold uppercase text-[10px] ${
                      isLight ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}>
                      <th className="py-2.5 px-3">Date & Time</th>
                      <th className="py-2.5 px-3">Voucher #</th>
                      <th className="py-2.5 px-3">Channel</th>
                      <th className="py-2.5 px-3">Description / Purpose</th>
                      <th className="py-2.5 px-3 text-right">Profit Drawn</th>
                      <th className="py-2.5 px-3 text-right">Retained Balance</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-slate-800'}`}>
                    {!ownerProfitData?.timeline || ownerProfitData.timeline.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-6 text-center text-slate-500">
                          No profit withdrawals recorded to date.
                        </td>
                      </tr>
                    ) : (
                      ownerProfitData.timeline.map((tx) => (
                        <tr key={tx.id} className={`transition-colors hover:${isLight ? 'bg-slate-50' : 'bg-slate-850'}`}>
                          <td className="py-2.5 px-3 whitespace-nowrap text-slate-400 tabular-nums">
                            {new Date(tx.date).toLocaleDateString()} {new Date(tx.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-amber-400 whitespace-nowrap">
                            {tx.voucherNo}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              tx.paymentMethod === 'Cash'
                                ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/60'
                                : 'bg-blue-950/60 text-blue-300 border border-blue-800/60'
                            }`}>
                              {tx.paymentMethod}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-300">{tx.description}</td>
                          <td className="py-2.5 px-3 text-right font-bold tabular-nums text-amber-400">
                            Rs. {Number(tx.amountTaken).toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-emerald-400">
                            Rs. {Number(tx.runningRemainingProfit).toLocaleString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Signature & Print Footer */}
            <div className="pt-4 border-t border-slate-800/60 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-6 sm:gap-8 text-[11px] text-slate-400">
                <div className="border-t border-slate-600 pt-1 text-center w-36">
                  <strong>Authorized Proprietor</strong>
                </div>
                <div className="border-t border-slate-600 pt-1 text-center w-36">
                  <strong>Auditor / Accountant</strong>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  onClick={() => setShowOwnerProfitStatementModal(false)}
                  className="flex-1 sm:flex-none px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold cursor-pointer transition-all active:scale-98"
                >
                  Close
                </button>
                <button
                  onClick={() => window.print()}
                  className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all active:scale-98"
                >
                  <Printer className="w-4 h-4 text-slate-950" />
                  <span>Print Statement (PDF)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Single Profit Drawing Voucher Print Stub */}
      {selectedDrawingForPrint && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className={`border rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl text-xs font-sans my-auto max-h-[92vh] overflow-y-auto ${
            isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-800 text-white'
          }`}>
            <div className="flex items-center justify-between border-b pb-3.5 border-slate-700/50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wide text-white">OFFICIAL PROFIT WITHDRAWAL VOUCHER</h2>
                  <div className="text-[10px] text-amber-400 font-semibold">Voucher #{selectedDrawingForPrint.voucherNo} • Permanent Audit Record</div>
                </div>
              </div>
              <button
                onClick={() => setSelectedDrawingForPrint(null)}
                className="font-bold text-lg cursor-pointer p-1 text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* Voucher Body */}
            <div className={`p-4 rounded-xl border space-y-3 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/80 border-slate-800'
            }`}>
              <div className="flex justify-between items-center border-b pb-2 border-slate-700/30">
                <span className="text-slate-400">Beneficiary / Proprietor:</span>
                <span className="font-bold text-white">{ownerProfitData?.adminUser?.fullName || 'System Administrator'}</span>
              </div>
              <div className="flex justify-between items-center border-b pb-2 border-slate-700/30">
                <span className="text-slate-400">Transaction Date:</span>
                <span className="font-semibold tabular-nums text-slate-200">{new Date(selectedDrawingForPrint.date).toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center border-b pb-2 border-slate-700/30">
                <span className="text-slate-400">Disbursement Channel:</span>
                <span className="font-bold text-emerald-400">{selectedDrawingForPrint.paymentMethod}</span>
              </div>
              <div className="flex justify-between items-center border-b pb-2 border-slate-700/30">
                <span className="text-slate-400">Accounting Purpose:</span>
                <span className="font-semibold text-slate-200">{selectedDrawingForPrint.description}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Remaining Retained Balance:</span>
                <span className="font-bold tabular-nums text-emerald-400">Rs. {Number(selectedDrawingForPrint.runningRemainingProfit).toLocaleString()}</span>
              </div>
            </div>

            {/* Accounting Entry Breakdown */}
            <div className={`p-3 rounded-xl border text-[11px] font-sans ${
              isLight ? 'bg-slate-100 border-slate-200 text-slate-800' : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}>
              <div className="font-bold text-[10px] uppercase text-slate-400 mb-1 tracking-wider">General Ledger Accounting Entry:</div>
              <div className="flex justify-between text-amber-400 tabular-nums">
                <span>DR: Owner Equity / Drawings Account</span>
                <span className="font-bold">Rs. {Number(selectedDrawingForPrint.amountTaken).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-slate-400 tabular-nums">
                <span>CR: {selectedDrawingForPrint.paymentMethod === 'Cash' ? 'Cash in Hand (Till)' : 'Corporate Bank Account'}</span>
                <span>Rs. {Number(selectedDrawingForPrint.amountTaken).toLocaleString()}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 pt-2">
              <div className="font-bold text-sm">
                Disbursed Amount: <span className="text-amber-400 text-lg font-bold tabular-nums block sm:inline">Rs. {Number(selectedDrawingForPrint.amountTaken).toLocaleString()}</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setSelectedDrawingForPrint(null)}
                  className="flex-1 sm:flex-none px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold cursor-pointer transition-all active:scale-98"
                >
                  Close
                </button>
                <button
                  onClick={() => window.print()}
                  className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer shadow-lg shadow-amber-500/20 flex items-center justify-center gap-1.5 transition-all active:scale-98"
                >
                  <Printer className="w-4 h-4 text-slate-950" />
                  <span>Print Voucher</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

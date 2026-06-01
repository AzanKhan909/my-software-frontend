//BankReocnciliation.jsx
// src/components/BankReconciliation/BankReconciliation.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { 
    ArrowLeft, Activity, LayoutList, CheckSquare, FileSpreadsheet, CheckCircle, 
    RefreshCw, Zap, PlusCircle, Building, X, Eye, Edit2, TrendingDown, TrendingUp,
    Clock, Search, Wallet
} from 'lucide-react';
import { 
    getBankAccounts, createBankAccount, updateBankAccount, 
    getBankReconciliations, getPurchases, getAccounts 
} from '../../services/FinancialService';
import { getB2BPurchases } from '../../services/B2BPurchaseService';
import { getInvoices } from '../../services/InvoiceService';
import { getAllInvoices } from '../../services/B2BSaleInvoiceService';

// Import Child Components
import FocusReconciliation from './FocusReconciliation';
import BankStatementStatus from './BankStatementStatus';
import ActualBankMatch from './ActualBankMatch';
import EditData from './EditData';

// Live Clock Component
const LiveClock = ({ format = 'full' }) => {
  const [time, setTime] = useState(new Date());
  React.useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (format === 'timeOnly') {
    return <span className="text-sm font-medium">{time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>;
  }
  
  return <span className="text-sm font-medium">{time.toLocaleString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>;
};

export default function BankReconciliation({ setActiveView }) {
    // Bank Selection State
    const [banks, setBanks] = useState([]);
    const [selectedBank, setSelectedBank] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    
    // Document States
    const [purchases, setPurchases] = useState([]);
    const [b2bPurchases, setB2bPurchases] = useState([]);
    const [b2bSales, setB2bSales] = useState([]);

    // Create Modal State
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [newBank, setNewBank] = useState({ bankName: '', accountHolderName: '', branchCode: '', iban: '', swiftCode: '' });

    // Edit Modal State
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editBank, setEditBank] = useState(null);

    // Workspace State
    const queryParams = new URLSearchParams(window.location.search);
    const initialTab = queryParams.get('tab') || 'reconcile';
    const pendingUrlBankId = queryParams.get('bankId');
    const [activeTab, setActiveTab] = useState(initialTab); 
    
    const [records, setRecords] = useState([]);
    const [accounts, setAccounts] = useState([]);
    const [physicallyMatchedTxIds, setPhysicallyMatchedTxIds] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);

    // Initial Load - Fetch Banks
    useEffect(() => {
        fetchBanks();
    }, []);

    // URL Auto-Select Logic
    useEffect(() => {
        if (banks.length > 0) {
            const params = new URLSearchParams(window.location.search);
            const urlBankId = params.get('bankId');
            const urlTab = params.get('tab');

            if (urlBankId) {
                const matchedBank = banks.find(b => 
                    String(b.id || b.Id) === String(urlBankId) || 
                    String(b.nominalCode || b.NominalCode) === String(urlBankId)
                );
                
                if (matchedBank) {
                    setSelectedBank(matchedBank);
                }
            } else {
                setSelectedBank(null);
            }

            if (urlTab) {
                setActiveTab(urlTab);
            }
        }
    }, [banks]);

    // Browser Back/Forward navigation support
    useEffect(() => {
        const handlePopState = () => {
            const params = new URLSearchParams(window.location.search);
            const urlBankId = params.get('bankId');
            const urlTab = params.get('tab');
            
            if (urlBankId && banks.length > 0) {
                const matchedBank = banks.find(b => 
                    String(b.id || b.Id) === String(urlBankId) || 
                    String(b.nominalCode || b.NominalCode) === String(urlBankId)
                );
                setSelectedBank(matchedBank || null);
            } else {
                setSelectedBank(null);
            }
            
            if (urlTab) setActiveTab(urlTab);
        };
        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, [banks]);

    const handleBankSelect = (e, bank) => {
        e.preventDefault();
        setRecords([]);
        setPhysicallyMatchedTxIds([]);
        
        setSelectedBank(bank);
        setActiveTab('reconcile');

        const bId = bank.id || bank.Id;
        window.history.pushState(null, '', `?menu=financials&view=bankrecon&bankId=${bId}`);
    };

    const handleBackToBanks = (e) => {
        e.preventDefault();
        setSelectedBank(null);
        window.history.pushState(null, '', `?menu=financials&view=bankrecon`);
    };

    useEffect(() => {
        if (selectedBank) {
            fetchBankData();
        }
    }, [selectedBank]);

    const fetchBanks = async () => {
        setIsLoading(true);
        try {
            const res = await getBankAccounts();
            if (res.data?.success) setBanks(res.data.data);
        } catch (error) {
            console.error("Error fetching banks", error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleCreateBank = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        try {
            await createBankAccount(newBank);
            setIsCreateModalOpen(false);
            setNewBank({ bankName: '', accountHolderName: '', branchCode: '', iban: '', swiftCode: '' });
            fetchBanks();
        } catch (error) {
            alert(error.response?.data?.message || "Failed to create bank.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleUpdateBank = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        try {
            const bankId = editBank.id || editBank.Id;
            await updateBankAccount(bankId, {
                bankName: editBank.bankName || editBank.BankName,
                accountHolderName: editBank.accountHolderName || editBank.AccountHolderName,
                branchCode: editBank.branchCode || editBank.BranchCode,
                swiftCode: editBank.swiftCode || editBank.SwiftCode,
                iban: editBank.iban || editBank.IBAN || editBank.Iban
            });
            setIsEditModalOpen(false);
            setEditBank(null);
            fetchBanks(); 
        } catch (error) {
            alert(error.response?.data?.message || "Failed to update bank.");
        } finally {
            setIsLoading(false);
        }
    };

    const fetchBankData = async () => {
        if (!selectedBank) return;
        setIsLoading(true);
        try {
            const bankId = selectedBank.id || selectedBank.Id; 

            const [bankRes, purchaseRes, b2bPurchaseRes, b2bSaleRes, accRes] = await Promise.all([
                getBankReconciliations(bankId),
                getPurchases(),
                getB2BPurchases(),
                getAllInvoices(),
                getAccounts()
            ]);
            
            if (bankRes.data?.success) {
                setRecords(bankRes.data.data);
                const matchedIds = bankRes.data.data.filter(r => r.IsPhysicallyMatched).map(r => r.Id || r.id);
                setPhysicallyMatchedTxIds(matchedIds);
            }
            
            if (purchaseRes.data) setPurchases(Array.isArray(purchaseRes.data) ? purchaseRes.data : []);
            if (b2bPurchaseRes.data) setB2bPurchases(Array.isArray(b2bPurchaseRes.data) ? b2bPurchaseRes.data : []);
            
            if (Array.isArray(b2bSaleRes)) {
                setB2bSales(b2bSaleRes);
            } else if (b2bSaleRes?.data && Array.isArray(b2bSaleRes.data)) {
                setB2bSales(b2bSaleRes.data);
            } else {
                setB2bSales([]);
            }
            
            if (accRes.data?.success) setAccounts(accRes.data.data);

        } catch (error) {
            console.error("Error fetching bank data", error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleRefresh = async () => {
        setIsRefreshing(true);
        await fetchBanks();
        setIsRefreshing(false);
    };

    // Filtered banks based on search
    const filteredBanks = useMemo(() => {
        if (!searchQuery) return banks;
        const q = searchQuery.toLowerCase();
        return banks.filter(b => 
            (b.bankName || b.BankName || '').toLowerCase().includes(q) ||
            (b.accountHolderName || b.AccountHolderName || '').toLowerCase().includes(q) ||
            (b.nominalCode || b.NominalCode || '').toString().includes(q)
        );
    }, [banks, searchQuery]);

    // Derived Workspace Data
    const unreconciledTransactions = useMemo(() => {
        return records.filter(r => !r.IsReconciled)
            .sort((a, b) => new Date(a.TransactionDate) - new Date(b.TransactionDate));
    }, [records]);

    const openPurchases = useMemo(() => purchases.filter(p => p.Remaining > 0), [purchases]);
    const openB2BPurchases = useMemo(() => b2bPurchases.filter(p => p.Remaining > 0), [b2bPurchases]);
    const openB2BSales = useMemo(() => b2bSales.filter(s => (s.RemainingBalance ?? s.Remaining ?? 0) > 0), [b2bSales]);

    const allOpenDocuments = useMemo(() => {
        return [
            ...openPurchases.map(doc => ({ ...doc, documentType: 'inventory_purchase' })),
            ...openB2BPurchases.map(doc => ({ ...doc, documentType: 'b2b_purchase' })),
            ...openB2BSales.map(doc => ({ ...doc, documentType: 'b2b_sale' }))
        ];
    }, [openPurchases, openB2BPurchases, openB2BSales]);

    const readyToReconcileCount = useMemo(() => {
        let count = 0;
        unreconciledTransactions.forEach(tx => {
            const txAmount = tx.Debit > 0 ? tx.Debit : tx.Credit;
            if (tx.Debit > 0) {
                if (allOpenDocuments.some(doc => 
                    (doc.documentType === 'inventory_purchase' || doc.documentType === 'b2b_purchase') && 
                    doc.Remaining === txAmount
                )) count++;
            } else if (tx.Credit > 0) {
                if (allOpenDocuments.some(doc => 
                    doc.documentType === 'b2b_sale' && 
                    (doc.RemainingBalance ?? doc.Remaining) === txAmount
                )) count++;
            }
        });
        return count;
    }, [unreconciledTransactions, allOpenDocuments]);

    // Stats for bank dashboard
    const totalBanks = banks.length;
    const totalStatements = banks.reduce((sum, b) => sum + (b.totalStatements ?? b.TotalStatements ?? 0), 0);
    const totalReconciled = banks.reduce((sum, b) => sum + (b.reconciled ?? b.Reconciled ?? 0), 0);

    // ==========================================
    // VIEW 1: BANK DASHBOARD
    // ==========================================
    if (!selectedBank) {
        if (pendingUrlBankId && banks.length === 0) {
            return (
                <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-pink-50 flex items-center justify-center">
                    <div className="text-center">
                        <RefreshCw size={48} className="animate-spin mx-auto mb-4 text-purple-500" />
                        <p className="text-slate-600 font-medium text-lg">Loading Bank Details...</p>
                    </div>
                </div>
            );
        }

        return (
            <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-pink-50">
                {/* Top Navigation Bar */}
                <div className="bg-gradient-to-r from-purple-500 to-pink-600 shadow-lg sticky top-0 z-40">
                    <div className="max-w-7xl mx-auto px-6">
                        <div className="flex items-center justify-between h-16">
                            <div className="flex items-center gap-4">
                                <button 
                                    onClick={() => setActiveView('dashboard')}
                                    className="flex items-center gap-2 text-purple-100 hover:text-white transition-colors"
                                >
                                    <ArrowLeft size={20} />
                                    <span className="text-sm font-medium">Dashboard</span>
                                </button>
                                <div className="w-px h-6 bg-purple-400/30"></div>
                                <h1 className="text-xl font-bold text-white flex items-center gap-3">
                                    <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                                        <Building size={20} className="text-white" />
                                    </div>
                                    Banking Overview
                                </h1>
                            </div>
                            <div className="flex items-center gap-3 text-purple-100">
                                <Clock size={18} />
                                <LiveClock format="full" />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="max-w-7xl mx-auto px-6 py-8">
                    {/* Stats Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                        <div className="bg-white rounded-2xl shadow-lg border border-purple-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-purple-50/50">
                            <div className="flex items-center justify-between mb-3">
                                <div className="p-2.5 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl shadow-lg shadow-purple-500/30">
                                    <Building size={20} className="text-white" />
                                </div>
                                <span className="text-xs font-semibold px-2.5 py-1 bg-purple-50 text-purple-700 rounded-full border border-purple-200">Banks</span>
                            </div>
                            <p className="text-sm font-medium text-slate-600">Total Banks</p>
                            <p className="text-xl font-bold text-slate-900">{totalBanks}</p>
                        </div>
                        <div className="bg-white rounded-2xl shadow-lg border border-purple-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-purple-50/50">
                            <div className="flex items-center justify-between mb-3">
                                <div className="p-2.5 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg shadow-blue-500/30">
                                    <FileSpreadsheet size={20} className="text-white" />
                                </div>
                                <span className="text-xs font-semibold px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full border border-blue-200">Statements</span>
                            </div>
                            <p className="text-sm font-medium text-slate-600">Total Statements</p>
                            <p className="text-xl font-bold text-slate-900">{totalStatements}</p>
                        </div>
                        <div className="bg-white rounded-2xl shadow-lg border border-purple-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-purple-50/50">
                            <div className="flex items-center justify-between mb-3">
                                <div className="p-2.5 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl shadow-lg shadow-emerald-500/30">
                                    <CheckCircle size={20} className="text-white" />
                                </div>
                                <span className="text-xs font-semibold px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">Done</span>
                            </div>
                            <p className="text-sm font-medium text-slate-600">Total Reconciled</p>
                            <p className="text-xl font-bold text-slate-900">{totalReconciled}</p>
                        </div>
                    </div>

                    {/* Search and Actions Bar */}
                    <div className="bg-white rounded-2xl shadow-lg border border-purple-100 p-4 mb-6">
                        <div className="flex flex-col sm:flex-row gap-4">
                            <div className="flex-1 relative">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-purple-400" size={20} />
                                <input 
                                    type="text" 
                                    placeholder="Search banks by name, holder, or code..." 
                                    value={searchQuery} 
                                    onChange={(e) => setSearchQuery(e.target.value)} 
                                    className="w-full pl-12 pr-4 py-3 bg-purple-50/50 border border-purple-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-sm placeholder-purple-300"
                                />
                            </div>
                            <div className="flex gap-3">
                                <button 
                                    onClick={handleRefresh}
                                    className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-purple-700 bg-purple-50 border border-purple-200 rounded-xl hover:bg-purple-100 transition-colors"
                                >
                                    <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
                                    Refresh
                                </button>
                                <button 
                                    onClick={() => setIsCreateModalOpen(true)} 
                                    className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-white bg-gradient-to-r from-purple-500 to-pink-600 rounded-xl hover:from-purple-600 hover:to-pink-700 transition-all shadow-lg shadow-purple-500/30"
                                >
                                    <PlusCircle size={18} />
                                    Add Bank Account
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Bank Cards Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredBanks.map(bank => {
                            const bankId = bank.id || bank.Id; 
                            const bName = bank.bankName || bank.BankName || 'Unknown Bank';
                            const bHolder = bank.accountHolderName || bank.AccountHolderName || '';
                            const bCode = bank.nominalCode || bank.NominalCode || '';
                            const bTotalStatements = bank.totalStatements ?? bank.TotalStatements ?? 0;
                            const bReconciled = bank.reconciled ?? bank.Reconciled ?? 0;
                            const bUnreconciled = bank.unreconciled ?? bank.Unreconciled ?? 0;
                            const bVerified = bank.verified ?? bank.Verified ?? 0;
                            const bTotalDebit = bank.totalDebit ?? bank.TotalDebit ?? 0;
                            const bTotalCredit = bank.totalCredit ?? bank.TotalCredit ?? 0;
                            
                            return (
                                <a 
                                    key={bankId} 
                                    href={`?menu=financials&view=bankrecon&bankId=${bankId}`}
                                    onClick={(e) => handleBankSelect(e, bank)}
                                    className="block bg-white rounded-2xl shadow-lg border border-purple-100 p-6 hover:shadow-xl hover:border-purple-300 transition-all group"
                                >
                                    <div className="flex items-start justify-between mb-4">
                                        <div className="flex-1">
                                            <h3 className="text-lg font-bold text-slate-900 mb-1">{bName}</h3>
                                            <p className="text-sm text-slate-500">{bHolder}</p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="px-3 py-1 text-xs font-bold text-purple-600 bg-purple-50 rounded-full border border-purple-200">
                                                {bCode}
                                            </span>
                                            <button 
                                                onClick={(e) => { 
                                                    e.preventDefault(); 
                                                    e.stopPropagation(); 
                                                    setEditBank(bank); 
                                                    setIsEditModalOpen(true); 
                                                }} 
                                                className="p-2 rounded-lg text-purple-400 hover:text-purple-600 hover:bg-purple-50 transition-colors"
                                            >
                                                <Edit2 size={16} />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 mb-4">
                                        <div className="flex justify-between items-center p-2 rounded-lg bg-purple-50 border border-purple-100">
                                            <span className="text-xs font-medium text-purple-600">Statements</span>
                                            <span className="text-sm font-bold text-purple-900">{bTotalStatements}</span>
                                        </div>
                                        <div className="flex justify-between items-center p-2 rounded-lg bg-emerald-50 border border-emerald-100">
                                            <span className="text-xs font-medium text-emerald-600">Reconciled</span>
                                            <span className="text-sm font-bold text-emerald-700">{bReconciled}</span>
                                        </div>
                                        <div className="flex justify-between items-center p-2 rounded-lg bg-amber-50 border border-amber-100">
                                            <span className="text-xs font-medium text-amber-600">Pending</span>
                                            <span className="text-sm font-bold text-amber-700">{bUnreconciled}</span>
                                        </div>
                                        <div className="flex justify-between items-center p-2 rounded-lg bg-blue-50 border border-blue-100">
                                            <span className="text-xs font-medium text-blue-600">Verified</span>
                                            <span className="text-sm font-bold text-blue-700">{bVerified}</span>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3 mb-4">
                                        <div className="p-3 rounded-xl bg-red-50 border border-red-100">
                                            <div className="flex items-center gap-1.5 mb-1">
                                                <TrendingDown size={12} className="text-red-500" />
                                                <span className="text-xs font-semibold text-red-500 uppercase tracking-wider">Debit</span>
                                            </div>
                                            <p className="text-sm font-bold text-red-700">
                                                Rs. {bTotalDebit.toLocaleString('en-IN', {minimumFractionDigits: 2})}
                                            </p>
                                        </div>
                                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                                            <div className="flex items-center gap-1.5 mb-1">
                                                <TrendingUp size={12} className="text-emerald-500" />
                                                <span className="text-xs font-semibold text-emerald-500 uppercase tracking-wider">Credit</span>
                                            </div>
                                            <p className="text-sm font-bold text-emerald-700">
                                                Rs. {bTotalCredit.toLocaleString('en-IN', {minimumFractionDigits: 2})}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="w-full py-3 text-sm font-medium text-white bg-gradient-to-r from-purple-500 to-pink-600 rounded-xl text-center group-hover:from-purple-600 group-hover:to-pink-700 transition-all shadow-lg shadow-purple-500/30">
                                        Open Bank
                                    </div>
                                </a>
                            );
                        })}

                        {filteredBanks.length === 0 && !isLoading && (
                            <div className="col-span-full text-center py-12">
                                <div className="p-4 bg-purple-50 rounded-full inline-flex mb-4">
                                    <Building size={48} className="text-purple-300" />
                                </div>
                                <p className="text-slate-500 font-medium">No banks found</p>
                                <p className="text-sm text-slate-400 mt-1">Add a bank account to get started</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Create Modal */}
                {isCreateModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-purple-200">
                            <div className="flex items-center justify-between p-6 border-b border-purple-200 bg-gradient-to-r from-purple-500 to-pink-600">
                                <h2 className="text-xl font-bold text-white flex items-center gap-3">
                                    <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                                        <Building size={20} className="text-white" />
                                    </div>
                                    New Bank Account
                                </h2>
                                <button 
                                    onClick={() => setIsCreateModalOpen(false)} 
                                    className="p-2 text-purple-100 hover:text-white transition-colors rounded-xl hover:bg-white/10"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                            <form onSubmit={handleCreateBank} className="p-6 space-y-5">
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-purple-600 uppercase tracking-wider">Bank Name *</label>
                                    <input 
                                        type="text" 
                                        required 
                                        value={newBank.bankName} 
                                        onChange={e => setNewBank({...newBank, bankName: e.target.value})} 
                                        className="w-full bg-purple-50/50 border border-purple-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all" 
                                        placeholder="e.g. Barclays, HSBC" 
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-purple-600 uppercase tracking-wider">Account Holder Name *</label>
                                    <input 
                                        type="text" 
                                        required 
                                        value={newBank.accountHolderName} 
                                        onChange={e => setNewBank({...newBank, accountHolderName: e.target.value})} 
                                        className="w-full bg-purple-50/50 border border-purple-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all" 
                                        placeholder="e.g. Acme Corp Ltd" 
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-xs font-semibold text-purple-600 uppercase tracking-wider">Sort / Branch Code</label>
                                        <input 
                                            type="text" 
                                            value={newBank.branchCode} 
                                            onChange={e => setNewBank({...newBank, branchCode: e.target.value})} 
                                            className="w-full bg-purple-50/50 border border-purple-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all" 
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-xs font-semibold text-purple-600 uppercase tracking-wider">SWIFT Code</label>
                                        <input 
                                            type="text" 
                                            value={newBank.swiftCode} 
                                            onChange={e => setNewBank({...newBank, swiftCode: e.target.value})} 
                                            className="w-full bg-purple-50/50 border border-purple-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all" 
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-purple-600 uppercase tracking-wider">IBAN</label>
                                    <input 
                                        type="text" 
                                        value={newBank.iban} 
                                        onChange={e => setNewBank({...newBank, iban: e.target.value})} 
                                        className="w-full bg-purple-50/50 border border-purple-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all" 
                                    />
                                </div>
                                <button 
                                    type="submit" 
                                    disabled={isLoading} 
                                    className="w-full py-3 text-sm font-medium text-white bg-gradient-to-r from-purple-500 to-pink-600 rounded-xl hover:from-purple-600 hover:to-pink-700 transition-all shadow-lg shadow-purple-500/30 disabled:opacity-50"
                                >
                                    {isLoading ? 'Creating...' : 'Save Bank Account'}
                                </button>
                            </form>
                        </div>
                    </div>
                )}

                {/* Edit Modal */}
                {isEditModalOpen && editBank && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-purple-200">
                            <div className="flex items-center justify-between p-6 border-b border-purple-200 bg-gradient-to-r from-purple-500 to-pink-600">
                                <h2 className="text-xl font-bold text-white flex items-center gap-3">
                                    <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                                        <Edit2 size={20} className="text-white" />
                                    </div>
                                    Edit Bank Account
                                </h2>
                                <button 
                                    onClick={() => { setIsEditModalOpen(false); setEditBank(null); }} 
                                    className="p-2 text-purple-100 hover:text-white transition-colors rounded-xl hover:bg-white/10"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                            <form onSubmit={handleUpdateBank} className="p-6 space-y-5">
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-purple-600 uppercase tracking-wider">Bank Name *</label>
                                    <input 
                                        type="text" 
                                        required 
                                        value={editBank.bankName || editBank.BankName || ''} 
                                        onChange={e => setEditBank({...editBank, bankName: e.target.value, BankName: e.target.value})} 
                                        className="w-full bg-purple-50/50 border border-purple-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all" 
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-purple-600 uppercase tracking-wider">Account Holder Name *</label>
                                    <input 
                                        type="text" 
                                        required 
                                        value={editBank.accountHolderName || editBank.AccountHolderName || ''} 
                                        onChange={e => setEditBank({...editBank, accountHolderName: e.target.value, AccountHolderName: e.target.value})} 
                                        className="w-full bg-purple-50/50 border border-purple-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all" 
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-xs font-semibold text-purple-600 uppercase tracking-wider">Sort / Branch Code</label>
                                        <input 
                                            type="text" 
                                            value={editBank.branchCode || editBank.BranchCode || ''} 
                                            onChange={e => setEditBank({...editBank, branchCode: e.target.value, BranchCode: e.target.value})} 
                                            className="w-full bg-purple-50/50 border border-purple-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all" 
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-xs font-semibold text-purple-600 uppercase tracking-wider">SWIFT Code</label>
                                        <input 
                                            type="text" 
                                            value={editBank.swiftCode || editBank.SwiftCode || ''} 
                                            onChange={e => setEditBank({...editBank, swiftCode: e.target.value, SwiftCode: e.target.value})} 
                                            className="w-full bg-purple-50/50 border border-purple-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all" 
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-purple-600 uppercase tracking-wider">IBAN</label>
                                    <input 
                                        type="text" 
                                        value={editBank.iban || editBank.IBAN || editBank.Iban || ''} 
                                        onChange={e => setEditBank({...editBank, iban: e.target.value, IBAN: e.target.value})} 
                                        className="w-full bg-purple-50/50 border border-purple-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all" 
                                    />
                                </div>
                                <button 
                                    type="submit" 
                                    disabled={isLoading} 
                                    className="w-full py-3 text-sm font-medium text-white bg-gradient-to-r from-purple-500 to-pink-600 rounded-xl hover:from-purple-600 hover:to-pink-700 transition-all shadow-lg shadow-purple-500/30 disabled:opacity-50"
                                >
                                    {isLoading ? 'Saving...' : 'Save Updates'}
                                </button>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // ==========================================
    // VIEW 2: ISOLATED BANK WORKSPACE
    // ==========================================
    const selectedBankName = selectedBank.bankName || selectedBank.BankName || 'Unknown Bank';
    const selectedNominalCode = selectedBank.nominalCode || selectedBank.NominalCode;

    return (
        <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-pink-50">
            {/* Top Navigation Bar */}
            <div className="bg-gradient-to-r from-purple-500 to-pink-600 shadow-lg sticky top-0 z-40">
                <div className="max-w-7xl mx-auto px-6">
                    <div className="flex items-center justify-between h-16">
                        <div className="flex items-center gap-4">
                            <button 
                                onClick={handleBackToBanks}
                                className="flex items-center gap-2 text-purple-100 hover:text-white transition-colors"
                            >
                                <ArrowLeft size={20} />
                                <span className="text-sm font-medium">Back to Banks</span>
                            </button>
                            <div className="w-px h-6 bg-purple-400/30"></div>
                            <h1 className="text-xl font-bold text-white flex items-center gap-3">
                                <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                                    <Building size={20} className="text-white" />
                                </div>
                                {selectedBankName}
                                <span className="px-3 py-1 text-xs font-semibold text-purple-100 bg-white/20 rounded-full border border-white/20">
                                    Code: {selectedNominalCode}
                                </span>
                            </h1>
                        </div>
                        <div className="flex items-center gap-3">
                            <button 
                                onClick={fetchBankData} 
                                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-white/20 border border-white/20 rounded-xl hover:bg-white/30 transition-colors"
                            >
                                <RefreshCw size={16} className={isLoading ? "animate-spin" : ""} />
                                Refresh
                            </button>
                            <Clock size={18} className="text-purple-200" />
                            <LiveClock format="timeOnly" />
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-6 py-6">
                {/* Navigation Tabs */}
                <div className="bg-white rounded-2xl shadow-lg border border-purple-100 p-2 mb-6">
                    <div className="flex flex-wrap gap-1">
                        <button 
                            onClick={()=>setActiveTab('reconcile')} 
                            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                                activeTab === 'reconcile' 
                                    ? 'bg-gradient-to-r from-purple-500 to-pink-600 text-white shadow-lg shadow-purple-500/30' 
                                    : 'text-purple-600 hover:bg-purple-50'
                            }`}
                        >
                            <Activity size={18}/> Focus Reconciliation
                        </button>
                        <button 
                            onClick={()=>setActiveTab('status')} 
                            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                                activeTab === 'status' 
                                    ? 'bg-gradient-to-r from-purple-500 to-pink-600 text-white shadow-lg shadow-purple-500/30' 
                                    : 'text-purple-600 hover:bg-purple-50'
                            }`}
                        >
                            <LayoutList size={18}/> Statement Status
                        </button>
                        <button 
                            onClick={()=>setActiveTab('actualMatch')} 
                            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                                activeTab === 'actualMatch' 
                                    ? 'bg-gradient-to-r from-purple-500 to-pink-600 text-white shadow-lg shadow-purple-500/30' 
                                    : 'text-purple-600 hover:bg-purple-50'
                            }`}
                        >
                            <CheckSquare size={18}/> Physical Bank Match
                        </button>
                        <button 
                            onClick={()=>setActiveTab('details')} 
                            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                                activeTab === 'details' 
                                    ? 'bg-gradient-to-r from-purple-500 to-pink-600 text-white shadow-lg shadow-purple-500/30' 
                                    : 'text-purple-600 hover:bg-purple-50'
                            }`}
                        >
                            <FileSpreadsheet size={18}/> Edit Data
                        </button>
                    </div>
                </div>

                {/* Auto-Match Alert */}
                {readyToReconcileCount > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex items-center gap-3">
                        <div className="p-2 bg-amber-100 rounded-lg">
                            <Zap size={20} className="text-amber-600" />
                        </div>
                        <div>
                            <p className="font-semibold text-amber-800">{readyToReconcileCount} Auto-Matches Ready</p>
                            <p className="text-sm text-amber-600">Transactions with exact amount matches are available for quick reconciliation.</p>
                        </div>
                    </div>
                )}

                {/* View Switching */}
                {activeTab === 'reconcile' && (
                    <FocusReconciliation 
                        selectedBank={selectedBank}
                        unreconciledTransactions={unreconciledTransactions} 
                        openPurchases={allOpenDocuments}
                        accounts={accounts} 
                        physicallyMatchedTxIds={physicallyMatchedTxIds}
                        isLoading={isLoading} 
                        setIsLoading={setIsLoading} 
                        fetchData={fetchBankData} 
                    />
                )}
                
                {activeTab === 'actualMatch' && (
                    <ActualBankMatch 
                        selectedBank={selectedBank}
                        unreconciledTransactions={unreconciledTransactions} 
                        physicallyMatchedTxIds={physicallyMatchedTxIds}
                        isLoading={isLoading}
                        setIsLoading={setIsLoading}
                        fetchData={fetchBankData}
                        setActiveTab={setActiveTab}
                    />
                )}

                {activeTab === 'status' && (
                    <BankStatementStatus 
                        records={records} 
                        physicallyMatchedTxIds={physicallyMatchedTxIds}
                        isLoading={isLoading}
                        setIsLoading={setIsLoading}
                        fetchData={fetchBankData} 
                    />
                )}

                {activeTab === 'details' && (
                    <EditData 
                        selectedBank={selectedBank}
                        records={records} 
                        isLoading={isLoading} 
                        setIsLoading={setIsLoading} 
                        fetchData={fetchBankData} 
                    />
                )}
            </div>
        </div>
    );
}
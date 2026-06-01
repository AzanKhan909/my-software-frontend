//FocusReconciliation.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { Search, ChevronLeft, ChevronRight, CheckCircle, Zap, Check, Link, Calendar, DollarSign, BookOpen, Scissors, X, RefreshCw, FileText, ShoppingCart, Users, Truck, Clock, ArrowLeft } from 'lucide-react';
import { reconcileBankTransaction, reconcileDirectCOA } from '../../services/FinancialService';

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

// Helper function to get document display info
const getDocumentInfo = (doc) => {
    switch(doc.documentType) {
        case 'inventory_purchase':
            return {
                label: 'Inventory Purchase',
                shortLabel: 'Inv Purchase',
                icon: ShoppingCart,
                color: 'bg-blue-100 text-blue-700 border-blue-200',
                textColor: 'text-blue-600',
                name: doc.Supplier || 'Unknown Supplier',
                number: doc.BillNo || '',
                date: doc.BillDate || doc.Date,
                numberLabel: 'Bill No'
            };
        case 'b2b_purchase':
            return {
                label: 'B2B Purchase',
                shortLabel: 'B2B Purchase',
                icon: Truck,
                color: 'bg-purple-100 text-purple-700 border-purple-200',
                textColor: 'text-purple-600',
                name: doc.Supplier || 'Unknown Supplier',
                number: doc.BillNo || '',
                date: doc.BillDate || doc.Date,
                numberLabel: 'Bill No'
            };
        case 'b2b_sale':
            return {
                label: 'B2B Sale',
                shortLabel: 'B2B Sale',
                icon: Users,
                color: 'bg-amber-100 text-amber-700 border-amber-200',
                textColor: 'text-amber-600',
                name: doc.CustomerName || doc.Customer || 'Unknown Customer',
                number: doc.InvoiceNumber || doc.InvoiceNo || '',
                date: doc.InvoiceDate || doc.Date,
                numberLabel: 'Invoice No'
            };
        default:
            return {
                label: 'Document',
                shortLabel: 'Doc',
                icon: FileText,
                color: 'bg-slate-100 text-slate-700 border-slate-200',
                textColor: 'text-slate-600',
                name: doc.Supplier || doc.CustomerName || doc.Customer || 'Unknown',
                number: doc.BillNo || doc.InvoiceNumber || doc.InvoiceNo || '',
                date: doc.BillDate || doc.InvoiceDate || doc.Date,
                numberLabel: 'Ref No'
            };
    }
};

const getRemainingAmount = (doc) => {
    if (doc.documentType === 'b2b_sale') {
        return doc.RemainingBalance ?? doc.Remaining ?? 0;
    }
    return doc.Remaining ?? 0;
};

export default function FocusReconciliation({ selectedBank, unreconciledTransactions, openPurchases, accounts, physicallyMatchedTxIds, isLoading, setIsLoading, fetchData }) {
    const [currentFocusTxId, setCurrentFocusTxId] = useState(null);
    const [bankAccountCode, setBankAccountCode] = useState(selectedBank?.nominalCode || selectedBank?.NominalCode || ""); 
    const [purchaseSearch, setPurchaseSearch] = useState('');
    const [selectedMatches, setSelectedMatches] = useState([]);
    const [splitModal, setSplitModal] = useState({ isOpen: false, purchase: null, amount: 0 });
    const [filterType, setFilterType] = useState('all');
    const [inboxSearch, setInboxSearch] = useState('');
    const [inboxPage, setInboxPage] = useState(1);
    const inboxItemsPerPage = 8;
    const [isDirectCoaModalOpen, setIsDirectCoaModalOpen] = useState(false);
    const [directCoaForm, setDirectCoaForm] = useState({ 
        targetAccountCode: '', targetAccountSearch: '', reason: '', taxPercentage: '', taxAccountCode: '', taxAccountSearch: '' 
    });

    useEffect(() => {
        if (selectedBank) {
            setBankAccountCode(selectedBank.nominalCode || selectedBank.NominalCode || "");
        }
    }, [selectedBank]);

    useEffect(() => {
        if (unreconciledTransactions.length > 0) {
            if (!currentFocusTxId || !unreconciledTransactions.some(t => t.Id === currentFocusTxId)) {
                setCurrentFocusTxId(unreconciledTransactions[0].Id);
            }
        } else {
            setCurrentFocusTxId(null);
        }
    }, [unreconciledTransactions, currentFocusTxId]);

    useEffect(() => {
        setSelectedMatches([]);
        setPurchaseSearch('');
        setFilterType('all');
    }, [currentFocusTxId]);

    const currentBankTx = useMemo(() => {
        return unreconciledTransactions.find(tx => tx.Id === currentFocusTxId) || null;
    }, [unreconciledTransactions, currentFocusTxId]);

    const isCreditTx = currentBankTx?.Credit > 0;
    const isDebitTx = currentBankTx?.Debit > 0;

    const documentCounts = useMemo(() => {
        const counts = { all: openPurchases.length };
        openPurchases.forEach(doc => {
            counts[doc.documentType] = (counts[doc.documentType] || 0) + 1;
        });
        return counts;
    }, [openPurchases]);

    const availableFilterTypes = useMemo(() => {
        if (isCreditTx) {
            return [
                { key: 'all', label: 'All Sales', count: documentCounts.b2b_sale || 0 },
                { key: 'b2b_sale', label: 'B2B Sales', count: documentCounts.b2b_sale || 0 },
            ];
        } else {
            return [
                { key: 'all', label: 'All Purchases', count: (documentCounts.inventory_purchase || 0) + (documentCounts.b2b_purchase || 0) },
                { key: 'inventory_purchase', label: 'Inv Purch', count: documentCounts.inventory_purchase || 0 },
                { key: 'b2b_purchase', label: 'B2B Purch', count: documentCounts.b2b_purchase || 0 },
            ];
        }
    }, [isCreditTx, isDebitTx, documentCounts]);

    const searchedInbox = useMemo(() => {
        if (!inboxSearch) return unreconciledTransactions;
        const q = inboxSearch.toLowerCase();
        return unreconciledTransactions.filter(tx => 
            (tx.Description || '').toLowerCase().includes(q) || 
            tx.Debit.toString().includes(q) ||
            tx.Credit.toString().includes(q)
        );
    }, [unreconciledTransactions, inboxSearch]);

    const inboxTotalPages = Math.max(1, Math.ceil(searchedInbox.length / inboxItemsPerPage));
    const paginatedInbox = searchedInbox.slice((inboxPage - 1) * inboxItemsPerPage, inboxPage * inboxItemsPerPage);

    const totalApplied = useMemo(() => {
        return selectedMatches.reduce((sum, match) => sum + match.appliedAmount, 0);
    }, [selectedMatches]);

    const difference = useMemo(() => {
        if (!currentBankTx) return 0;
        const txAmount = isCreditTx ? currentBankTx.Credit : currentBankTx.Debit;
        return txAmount - totalApplied;
    }, [currentBankTx, totalApplied, isCreditTx]);

    const displayPurchases = useMemo(() => {
        let open = [...openPurchases];
        
        if (isCreditTx) {
            open = open.filter(p => p.documentType === 'b2b_sale');
        } else {
            open = open.filter(p => p.documentType === 'inventory_purchase' || p.documentType === 'b2b_purchase');
        }
        
        if (filterType !== 'all') {
            open = open.filter(p => p.documentType === filterType);
        }
        
        if (purchaseSearch) {
            const q = purchaseSearch.toLowerCase();
            open = open.filter(p => {
                const info = getDocumentInfo(p);
                return info.name.toLowerCase().includes(q) || 
                    info.number.toLowerCase().includes(q) || 
                    getRemainingAmount(p).toString().includes(q);
            });
        } else if (currentBankTx) {
            const txAmount = isCreditTx ? currentBankTx.Credit : currentBankTx.Debit;
            const txDesc = (currentBankTx.Description || '').toLowerCase();
            open = open.sort((a, b) => {
                const aInfo = getDocumentInfo(a);
                const bInfo = getDocumentInfo(b);
                const aName = aInfo.name.toLowerCase();
                const bName = bInfo.name.toLowerCase();
                const aHasName = txDesc.includes(aName) ? 1 : 0;
                const bHasName = txDesc.includes(bName) ? 1 : 0;
                
                const aRemaining = getRemainingAmount(a);
                const bRemaining = getRemainingAmount(b);
                
                if (aRemaining === txAmount && bRemaining !== txAmount) return -1;
                if (bRemaining === txAmount && aRemaining !== txAmount) return 1;
                return bHasName - aHasName;
            });
        }
        return open.slice(0, 50); 
    }, [openPurchases, purchaseSearch, currentBankTx, filterType, isCreditTx]);

    const handleToggleMatch = (purchase) => {
        const docInfo = getDocumentInfo(purchase);
        const existingIndex = selectedMatches.findIndex(m => {
            const mInfo = getDocumentInfo(m.purchase);
            return mInfo.number === docInfo.number && m.purchase.documentType === purchase.documentType;
        });
        if (existingIndex >= 0) {
            setSelectedMatches(prev => prev.filter((_, i) => i !== existingIndex));
        } else {
            let amountToAdd = getRemainingAmount(purchase);
            const txAmount = isCreditTx ? currentBankTx.Credit : currentBankTx.Debit;
            if (difference > 0 && amountToAdd > difference) amountToAdd = difference; 
            setSelectedMatches(prev => [...prev, { purchase, appliedAmount: amountToAdd }]);
        }
    };

    const handleSaveSplit = (e) => {
        e.preventDefault();
        const remainingAmount = getRemainingAmount(splitModal.purchase);
        const amt = parseFloat(splitModal.amount);
        if (amt <= 0 || amt > remainingAmount) {
            alert(`Amount must be between 0.01 and ${remainingAmount}`);
            return;
        }

        const docInfo = getDocumentInfo(splitModal.purchase);
        const existingIndex = selectedMatches.findIndex(m => {
            const mInfo = getDocumentInfo(m.purchase);
            return mInfo.number === docInfo.number && m.purchase.documentType === splitModal.purchase.documentType;
        });
        if (existingIndex >= 0) {
            const updated = [...selectedMatches];
            updated[existingIndex].appliedAmount = amt;
            setSelectedMatches(updated);
        } else {
            setSelectedMatches(prev => [...prev, { purchase: splitModal.purchase, appliedAmount: amt }]);
        }
        setSplitModal({ isOpen: false, purchase: null, amount: 0 });
    };

    const handleBasketReconcile = async () => {
        if (!currentBankTx || difference !== 0) return;
        setIsLoading(true);
        try {
            const payload = {
                bankReconciliationId: currentBankTx.Id,
                bankAccountId: bankAccountCode,
                matches: selectedMatches.map(m => {
                    const info = getDocumentInfo(m.purchase);
                    return {
                        billNo: info.number,
                        appliedAmount: m.appliedAmount,
                        documentType: m.purchase.documentType,
                        transactionType: isCreditTx ? 'credit' : 'debit'
                    };
                })
            };
            const res = await reconcileBankTransaction(payload);
            if(res.data.success) fetchData(); 
        } catch (error) {
            alert(error.response?.data?.message || "Reconciliation failed.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleDirectCoaSubmit = async (e) => {
        e.preventDefault();

        if (!bankAccountCode) {
            alert("Bank Code is missing. Please enter a valid Bank Code.");
            return;
        }

        if (!currentBankTx || !directCoaForm.targetAccountCode) {
            alert("Please select a valid Target Nominal Account.");
            return;
        }
        
        setIsLoading(true);
        try {
            const txTotal = isCreditTx ? currentBankTx.Credit : currentBankTx.Debit;
            const percent = parseFloat(directCoaForm.taxPercentage) || 0;
            const calculatedTaxAmount = percent > 0 ? (txTotal * (percent / 100)) : 0;

            const payload = {
                bankReconciliationId: currentBankTx.Id,
                bankAccountId: parseInt(bankAccountCode), 
                targetAccountId: parseInt(directCoaForm.targetAccountCode),
                reason: directCoaForm.reason,
                taxAmount: calculatedTaxAmount,
                taxAccountId: directCoaForm.taxAccountCode ? parseInt(directCoaForm.taxAccountCode) : null,
                transactionType: isCreditTx ? 'credit' : 'debit'
            };
            
            const res = await reconcileDirectCOA(payload);
            if(res.data.success) {
                alert("Successfully posted to Ledger!");
                setIsDirectCoaModalOpen(false);
                setDirectCoaForm({ targetAccountCode: '', targetAccountSearch: '', reason: '', taxPercentage: '', taxAccountCode: '', taxAccountSearch: '' });
                fetchData();
            }
        } catch (error) {
            alert(error.response?.data?.message || "Direct Reconciliation failed.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleDirectReconcile = async (purchase) => {
        if (!currentBankTx) return;
        setIsLoading(true);
        try {
            const info = getDocumentInfo(purchase);
            const remainingAmount = getRemainingAmount(purchase);
            const payload = {
                bankReconciliationId: currentBankTx.Id,
                bankAccountId: bankAccountCode,
                matches: [{ 
                    billNo: info.number, 
                    appliedAmount: remainingAmount,
                    documentType: purchase.documentType,
                    transactionType: isCreditTx ? 'credit' : 'debit'
                }]
            };
            const res = await reconcileBankTransaction(payload);
            if(res.data.success) fetchData();
        } catch (error) {
            alert(error.response?.data?.message || "Reconciliation failed.");
        } finally {
            setIsLoading(false);
        }
    };

    if (unreconciledTransactions.length === 0) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-emerald-100 mb-6">
                        <CheckCircle size={48} className="text-emerald-600" />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900 mb-2">All Caught Up!</h2>
                    <p className="text-slate-500">Your bank statements are fully reconciled.</p>
                </div>
            </div>
        );
    }

    const isDirectCoaDisabled = selectedMatches.length > 0 || splitModal.isOpen;
    const targetAmount = isCreditTx ? currentBankTx?.Credit : currentBankTx?.Debit;
    const searchPlaceholder = isCreditTx ? "Search B2B sales invoices..." : "Search purchases...";

    return (
        <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
                    <div className="flex items-center justify-between mb-3">
                        <div className="p-2.5 bg-indigo-50 rounded-xl">
                            <FileText size={20} className="text-indigo-600" />
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-full">Inbox</span>
                    </div>
                    <p className="text-sm font-medium text-slate-600">Pending Items</p>
                    <p className="text-xl font-bold text-slate-900">{unreconciledTransactions.length}</p>
                </div>
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
                    <div className="flex items-center justify-between mb-3">
                        <div className="p-2.5 bg-blue-50 rounded-xl">
                            <ShoppingCart size={20} className="text-blue-600" />
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full">Purchases</span>
                    </div>
                    <p className="text-sm font-medium text-slate-600">Open Purchases</p>
                    <p className="text-xl font-bold text-slate-900">{documentCounts.inventory_purchase || 0}</p>
                </div>
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
                    <div className="flex items-center justify-between mb-3">
                        <div className="p-2.5 bg-purple-50 rounded-xl">
                            <Truck size={20} className="text-purple-600" />
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 bg-purple-50 text-purple-700 rounded-full">B2B Purch</span>
                    </div>
                    <p className="text-sm font-medium text-slate-600">B2B Purchases</p>
                    <p className="text-xl font-bold text-slate-900">{documentCounts.b2b_purchase || 0}</p>
                </div>
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
                    <div className="flex items-center justify-between mb-3">
                        <div className="p-2.5 bg-amber-50 rounded-xl">
                            <Users size={20} className="text-amber-600" />
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 bg-amber-50 text-amber-700 rounded-full">Sales</span>
                    </div>
                    <p className="text-sm font-medium text-slate-600">B2B Sales</p>
                    <p className="text-xl font-bold text-slate-900">{documentCounts.b2b_sale || 0}</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* LEFT PANE - Bank Inbox */}
                <div className="lg:col-span-7">
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-200">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h2 className="text-lg font-bold text-slate-900">Bank Inbox</h2>
                                    <p className="text-sm text-slate-500 mt-0.5">{unreconciledTransactions.length} Pending Items</p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Bank Code</label>
                                    <input 
                                        type="number" 
                                        value={bankAccountCode} 
                                        onChange={(e)=>setBankAccountCode(e.target.value)} 
                                        className="w-20 px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500 text-right" 
                                    />
                                </div>
                            </div>
                            <div className="relative">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                                <input 
                                    type="text" 
                                    placeholder="Search pending statements..." 
                                    value={inboxSearch} 
                                    onChange={(e) => { setInboxSearch(e.target.value); setInboxPage(1); }} 
                                    className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all" 
                                />
                            </div>
                        </div>
                        
                        {/* Table Header */}
                        <div className="grid grid-cols-12 gap-3 px-6 py-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                            <div className="col-span-2">Date</div>
                            <div className="col-span-5">Description</div>
                            <div className="col-span-2 text-right">Debit</div>
                            <div className="col-span-3 text-right">Credit</div>
                        </div>

                        <div className="max-h-[450px] overflow-y-auto">
                            {paginatedInbox.length === 0 ? (
                                <div className="text-center py-12">
                                    <Search size={40} className="mx-auto mb-3 text-slate-300" />
                                    <p className="text-slate-500 font-medium">No matches found</p>
                                </div>
                            ) : (
                                paginatedInbox.map((tx) => {
                                    const isActive = currentBankTx?.Id === tx.Id;
                                    const isTxDebit = tx.Debit > 0;
                                    const txAmount = isTxDebit ? tx.Debit : tx.Credit;
                                    
                                    let hasPerfectMatch = false;
                                    if (isTxDebit) {
                                        hasPerfectMatch = openPurchases.some(p => 
                                            (p.documentType === 'inventory_purchase' || p.documentType === 'b2b_purchase') && 
                                            getRemainingAmount(p) === txAmount
                                        );
                                    } else {
                                        hasPerfectMatch = openPurchases.some(p => 
                                            p.documentType === 'b2b_sale' && 
                                            getRemainingAmount(p) === txAmount
                                        );
                                    }
                                    
                                    const isVerified = physicallyMatchedTxIds.includes(tx.Id); 

                                    return (
                                        <button 
                                            key={tx.Id} 
                                            onClick={() => setCurrentFocusTxId(tx.Id)} 
                                            className={`w-full text-left grid grid-cols-12 gap-3 px-6 py-3 border-b border-slate-100 transition-all ${
                                                isActive 
                                                    ? 'bg-indigo-50 border-l-4 border-l-indigo-500' 
                                                    : hasPerfectMatch 
                                                        ? 'bg-emerald-50/50 hover:bg-emerald-50' 
                                                        : 'hover:bg-slate-50'
                                            }`}
                                        >
                                            <div className="col-span-2 flex items-center gap-1.5">
                                                {isVerified && (
                                                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-100 text-blue-600 border border-blue-200 flex-shrink-0" title="Matched with Physical Bank">
                                                        <Check size={10} className="stroke-[3]"/>
                                                    </span>
                                                )}
                                                <span className="text-xs font-medium text-slate-600">
                                                    {new Date(tx.TransactionDate).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' })}
                                                </span>
                                            </div>
                                            <div className="col-span-5 flex items-center gap-2">
                                                <span className="text-sm font-medium text-slate-900 truncate">{tx.Description}</span>
                                                {hasPerfectMatch && !isActive && (
                                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs font-medium text-emerald-700 bg-emerald-100 rounded-full flex-shrink-0">
                                                        <Zap size={10} /> Match
                                                    </span>
                                                )}
                                            </div>
                                            <div className="col-span-2 text-right">
                                                {tx.Debit > 0 ? (
                                                    <span className="text-sm font-medium text-red-600">{tx.Debit.toLocaleString('en-IN', {minimumFractionDigits: 2})}</span>
                                                ) : (
                                                    <span className="text-sm text-slate-300">-</span>
                                                )}
                                            </div>
                                            <div className="col-span-3 text-right">
                                                {tx.Credit > 0 ? (
                                                    <span className="text-sm font-medium text-emerald-600">{tx.Credit.toLocaleString('en-IN', {minimumFractionDigits: 2})}</span>
                                                ) : (
                                                    <span className="text-sm text-slate-300">-</span>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>

                        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-200 bg-slate-50">
                            <button 
                                disabled={inboxPage === 1} 
                                onClick={() => setInboxPage(p => p - 1)} 
                                className="p-2 rounded-lg hover:bg-slate-200 disabled:opacity-30 transition-all"
                            >
                                <ChevronLeft size={18}/>
                            </button>
                            <span className="text-sm font-medium text-slate-600">Page {inboxPage} of {inboxTotalPages}</span>
                            <button 
                                disabled={inboxPage === inboxTotalPages} 
                                onClick={() => setInboxPage(p => p + 1)} 
                                className="p-2 rounded-lg hover:bg-slate-200 disabled:opacity-30 transition-all"
                            >
                                <ChevronRight size={18}/>
                            </button>
                        </div>
                    </div>
                </div>

                {/* RIGHT PANE - Workspace */}
                <div className="lg:col-span-5">
                    {currentBankTx && (
                        <div className="space-y-6">
                            {/* Transaction Details Card */}
                            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-2">
                                        <Link size={18} className="text-indigo-600" />
                                        <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                                            {isCreditTx ? 'Money In (Credit)' : 'Money Out (Debit)'}
                                        </span>
                                    </div>
                                </div>
                                <h3 className="font-bold text-slate-900 mb-4">{currentBankTx.Description}</h3>
                                <div className="grid grid-cols-3 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
                                    <div>
                                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Target</p>
                                        <p className="text-lg font-bold text-slate-900">Rs. {targetAmount.toLocaleString('en-IN', {minimumFractionDigits: 2})}</p>
                                    </div>
                                    {selectedMatches.length > 0 && (
                                        <>
                                            <div>
                                                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Selected</p>
                                                <p className="text-lg font-bold text-blue-600">Rs. {totalApplied.toLocaleString('en-IN', {minimumFractionDigits: 2})}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Difference</p>
                                                <p className={`text-lg font-bold ${difference === 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                                                    Rs. {Math.abs(difference).toLocaleString('en-IN', {minimumFractionDigits: 2})}
                                                </p>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Search and Actions */}
                            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
                                <div className="space-y-4">
                                    <div className="relative">
                                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                                        <input 
                                            type="text" 
                                            placeholder={searchPlaceholder} 
                                            value={purchaseSearch} 
                                            onChange={(e) => setPurchaseSearch(e.target.value)} 
                                            className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all" 
                                        />
                                    </div>
                                    
                                    <div className="flex flex-wrap gap-2">
                                        {availableFilterTypes.map(ft => (
                                            <button
                                                key={ft.key}
                                                onClick={() => setFilterType(ft.key)}
                                                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                                                    filterType === ft.key 
                                                        ? 'bg-indigo-600 text-white' 
                                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                                }`}
                                            >
                                                {ft.label} ({ft.count})
                                            </button>
                                        ))}
                                    </div>

                                    <div className="flex gap-2">
                                        <button 
                                            disabled={isDirectCoaDisabled}
                                            onClick={() => {
                                                setDirectCoaForm({...directCoaForm, reason: currentBankTx.Description});
                                                setIsDirectCoaModalOpen(true);
                                            }} 
                                            className={`flex-1 py-2.5 text-sm font-medium rounded-xl transition-all ${
                                                isDirectCoaDisabled 
                                                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed' 
                                                    : 'bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100'
                                            }`}
                                        >
                                            <BookOpen size={16} className="inline mr-1.5" />
                                            Direct COA
                                        </button>
                                        {selectedMatches.length > 0 && (
                                            <button 
                                                onClick={handleBasketReconcile} 
                                                disabled={isLoading || difference !== 0} 
                                                className={`flex-1 py-2.5 text-sm font-medium rounded-xl transition-all ${
                                                    difference === 0 
                                                        ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm' 
                                                        : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                                }`}
                                            >
                                                <CheckCircle size={16} className="inline mr-1.5" />
                                                Reconcile
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Matching Documents */}
                            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                                <div className="p-4 space-y-2 max-h-[400px] overflow-y-auto">
                                    {displayPurchases.length === 0 ? (
                                        <div className="text-center py-8">
                                            <FileText size={40} className="mx-auto mb-3 text-slate-300" />
                                            <p className="text-slate-500 font-medium">No matching documents found</p>
                                        </div>
                                    ) : (
                                        displayPurchases.map(p => {
                                            const docInfo = getDocumentInfo(p);
                                            const DocIcon = docInfo.icon;
                                            const remainingAmount = getRemainingAmount(p);
                                            const isExactAmount = remainingAmount === targetAmount;
                                            const matchEntry = selectedMatches.find(m => {
                                                const mInfo = getDocumentInfo(m.purchase);
                                                return mInfo.number === docInfo.number && m.purchase.documentType === p.documentType;
                                            });
                                            const isSelected = !!matchEntry;
                                            const isPartial = isSelected && matchEntry.appliedAmount < remainingAmount;
                                            const appliedAmt = isSelected ? matchEntry.appliedAmount : remainingAmount;

                                            if (isExactAmount && selectedMatches.length === 0) {
                                                return (
                                                    <div key={`${p.documentType}-${docInfo.number}`} className="p-4 rounded-xl border-2 border-emerald-200 bg-emerald-50/30">
                                                        <div className="flex items-center justify-between mb-3">
                                                            <div className="flex items-center gap-2">
                                                                <DocIcon size={18} className={docInfo.textColor} />
                                                                <div>
                                                                    <p className="text-sm font-semibold text-slate-900">{docInfo.name}</p>
                                                                    <p className="text-xs text-slate-500">{docInfo.numberLabel}: {docInfo.number}</p>
                                                                </div>
                                                            </div>
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-emerald-700 bg-emerald-100 rounded-full">
                                                                <Check size={12} /> Exact Match
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center justify-between">
                                                            <p className="text-sm font-bold text-emerald-600">Rs. {remainingAmount.toLocaleString('en-IN', {minimumFractionDigits: 2})}</p>
                                                            <button 
                                                                onClick={() => handleDirectReconcile(p)} 
                                                                disabled={isLoading} 
                                                                className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 transition-colors"
                                                            >
                                                                Reconcile Now
                                                            </button>
                                                        </div>
                                                    </div>
                                                );
                                            }

                                            return (
                                                <div 
                                                    key={`${p.documentType}-${docInfo.number}`} 
                                                    className={`p-4 rounded-xl border transition-all cursor-pointer ${
                                                        isSelected ? 'border-indigo-300 bg-indigo-50' : 'border-slate-200 hover:border-slate-300'
                                                    }`}
                                                    onClick={() => handleToggleMatch(p)}
                                                >
                                                    <div className="flex items-start gap-3">
                                                        <div className={`mt-0.5 w-5 h-5 rounded flex-shrink-0 flex items-center justify-center border-2 transition-all ${
                                                            isSelected ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300'
                                                        }`}>
                                                            {isSelected && <Check size={14} className="stroke-[3]"/>}
                                                        </div>
                                                        <div className="flex-1">
                                                            <div className="flex items-center gap-2 mb-1">
                                                                <DocIcon size={16} className={docInfo.textColor} />
                                                                <span className="text-sm font-semibold text-slate-900">{docInfo.name}</span>
                                                            </div>
                                                            <div className="flex items-center gap-3 text-xs text-slate-500 mb-2">
                                                                <span>{docInfo.numberLabel}: {docInfo.number}</span>
                                                                <span>{new Date(docInfo.date).toLocaleDateString('en-GB')}</span>
                                                            </div>
                                                            <div className="flex items-center justify-between">
                                                                <div>
                                                                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                                                                        {isSelected ? 'Applied' : 'Remaining'}
                                                                    </p>
                                                                    <p className={`text-sm font-bold ${isSelected ? 'text-blue-600' : 'text-slate-700'}`}>
                                                                        Rs. {appliedAmt.toLocaleString('en-IN', {minimumFractionDigits: 2})}
                                                                    </p>
                                                                </div>
                                                                <button 
                                                                    onClick={(e) => { 
                                                                        e.stopPropagation(); 
                                                                        setSplitModal({ isOpen: true, purchase: p, amount: appliedAmt }); 
                                                                    }} 
                                                                    className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                                                                    title="Split Transaction"
                                                                >
                                                                    <Scissors size={16} />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Split Modal */}
            {splitModal.isOpen && splitModal.purchase && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
                        <div className="flex items-center justify-between p-6 border-b border-slate-200">
                            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-3">
                                <div className="p-2 bg-amber-50 rounded-xl">
                                    <Scissors size={20} className="text-amber-600" />
                                </div>
                                Split Payment
                            </h2>
                            <button 
                                onClick={() => setSplitModal({ isOpen: false, purchase: null, amount: 0 })} 
                                className="p-2 text-slate-400 hover:text-slate-600 transition-colors rounded-xl hover:bg-slate-100"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleSaveSplit} className="p-6 space-y-5">
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                                <p className="font-medium text-slate-900 mb-1">{getDocumentInfo(splitModal.purchase).name}</p>
                                <div className="flex justify-between text-sm text-slate-500">
                                    <span>{getDocumentInfo(splitModal.purchase).numberLabel}: {getDocumentInfo(splitModal.purchase).number}</span>
                                    <span>Total Due: Rs. {getRemainingAmount(splitModal.purchase).toLocaleString('en-IN', {minimumFractionDigits: 2})}</span>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Amount to Reconcile</label>
                                <div className="relative">
                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-medium">Rs.</span>
                                    <input 
                                        type="number" 
                                        step="0.01" 
                                        min="0.01" 
                                        max={getRemainingAmount(splitModal.purchase)} 
                                        required 
                                        value={splitModal.amount} 
                                        onChange={(e) => { 
                                            let val = e.target.value; 
                                            if (parseFloat(val) > getRemainingAmount(splitModal.purchase)) { 
                                                val = getRemainingAmount(splitModal.purchase); 
                                            } 
                                            setSplitModal({...splitModal, amount: val}); 
                                        }} 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-12 pr-4 py-3 font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all" 
                                    />
                                </div>
                                <p className="text-xs text-slate-500">
                                    Remaining: Rs. {Math.max(0, getRemainingAmount(splitModal.purchase) - (parseFloat(splitModal.amount) || 0)).toLocaleString('en-IN', {minimumFractionDigits: 2})}
                                </p>
                            </div>
                            <button 
                                type="submit" 
                                className="w-full py-3 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl hover:from-indigo-600 hover:to-purple-700 transition-all shadow-lg shadow-indigo-500/30"
                            >
                                Save Split
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Direct COA Modal */}
            {isDirectCoaModalOpen && currentBankTx && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
                        <div className="flex items-center justify-between p-6 border-b border-slate-200">
                            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-3">
                                <div className="p-2 bg-indigo-50 rounded-xl">
                                    <BookOpen size={20} className="text-indigo-600" />
                                </div>
                                Direct Reconciliation
                            </h2>
                            <button 
                                onClick={() => setIsDirectCoaModalOpen(false)} 
                                className="p-2 text-slate-400 hover:text-slate-600 transition-colors rounded-xl hover:bg-slate-100"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleDirectCoaSubmit} className="p-6 space-y-5">
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Transaction</p>
                                        <p className="font-medium text-slate-900">{currentBankTx.Description}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Amount</p>
                                        <p className={`font-bold ${currentBankTx.Debit > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                                            Rs. {targetAmount.toLocaleString('en-IN', {minimumFractionDigits: 2})}
                                        </p>
                                    </div>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Target Nominal Account</label>
                                <input 
                                    type="text"
                                    list="target-accounts-list"
                                    placeholder="Type account code or name..."
                                    required 
                                    value={directCoaForm.targetAccountSearch} 
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        const matched = accounts.find(a => `${a.code || a.Code} - ${a.name || a.Name}` === val);
                                        setDirectCoaForm({
                                            ...directCoaForm, 
                                            targetAccountSearch: val,
                                            targetAccountCode: matched ? (matched.code || matched.Code) : ''
                                        });
                                    }} 
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                                />
                                <datalist id="target-accounts-list">
                                    {accounts.map(acc => (
                                        <option key={acc.code || acc.Code} value={`${acc.code || acc.Code} - ${acc.name || acc.Name}`} />
                                    ))}
                                </datalist>
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Reason / Narration</label>
                                <input 
                                    type="text" 
                                    required 
                                    value={directCoaForm.reason} 
                                    onChange={(e) => setDirectCoaForm({...directCoaForm, reason: e.target.value})} 
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all" 
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200">
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">VAT/Tax (%)</label>
                                    <div className="relative">
                                        <input 
                                            type="number" 
                                            step="0.01" 
                                            min="0" 
                                            value={directCoaForm.taxPercentage} 
                                            onChange={(e) => setDirectCoaForm({...directCoaForm, taxPercentage: e.target.value})} 
                                            placeholder="0" 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 pr-10 font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all" 
                                        />
                                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 font-medium">%</span>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">VAT/Tax Code</label>
                                    <input 
                                        type="text"
                                        list="tax-accounts-list"
                                        placeholder="Search tax code..."
                                        required={parseFloat(directCoaForm.taxPercentage) > 0} 
                                        value={directCoaForm.taxAccountSearch} 
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            const matched = accounts.find(a => `${a.code || a.Code} - ${a.name || a.Name}` === val);
                                            setDirectCoaForm({
                                                ...directCoaForm, 
                                                taxAccountSearch: val,
                                                taxAccountCode: matched ? (matched.code || matched.Code) : ''
                                            });
                                        }} 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all disabled:opacity-50"
                                        disabled={!directCoaForm.taxPercentage || parseFloat(directCoaForm.taxPercentage) <= 0}
                                    />
                                    <datalist id="tax-accounts-list">
                                        {accounts.map(acc => (
                                            <option key={acc.code || acc.Code} value={`${acc.code || acc.Code} - ${acc.name || acc.Name}`} />
                                        ))}
                                    </datalist>
                                </div>
                            </div>
                            <button 
                                type="submit" 
                                disabled={isLoading} 
                                className="w-full py-3 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl hover:from-indigo-600 hover:to-purple-700 transition-all shadow-lg shadow-indigo-500/30 disabled:opacity-50"
                            >
                                {isLoading ? 'Confirming...' : 'Confirm'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
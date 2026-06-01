// src/components/Cashflow/Cashflow.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { 
    ArrowLeft, ChevronLeft, ChevronRight, Calendar as CalendarIcon, 
    TableProperties, Building2, Save, RefreshCw, Download, FileText,
    FileSpreadsheet, Clock, Search, PlusCircle
} from 'lucide-react';
import { getBankAccounts, getCashflowSnapshot, saveCashflowSnapshotBulk, getBankReconciliations } from '../../services/FinancialService';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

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

export default function Cashflow({ setActiveView, onRefresh }) {
    const queryParams = new URLSearchParams(window.location.search);
    const pendingUrlBankId = queryParams.get('bankId'); 

    const [banks, setBanks] = useState([]);
    const [selectedBank, setSelectedBank] = useState(null);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [savingRowId, setSavingRowId] = useState(null);
    const [bankTransactions, setBankTransactions] = useState([]);
    const [manualBalances, setManualBalances] = useState({});
    const [searchQuery, setSearchQuery] = useState('');

    const toYYYYMMDD = (date) => {
        const d = new Date(date);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(d.setDate(diff));
        monday.setHours(0, 0, 0, 0);
        return monday;
    });

    const [endDate, setEndDate] = useState(() => {
        const d = new Date();
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(d.setDate(diff));
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        sunday.setHours(0, 0, 0, 0);
        return sunday;
    });

    const fetchBanks = () => {
        getBankAccounts().then(res => {
            if (res.data?.success) setBanks(res.data.data);
        }).catch(err => console.error("Error fetching banks:", err));
    };

    useEffect(() => {
        fetchBanks();
    }, []);

    useEffect(() => {
        if (banks.length > 0) {
            const params = new URLSearchParams(window.location.search);
            const urlBankId = params.get('bankId');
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
        }
    }, [banks]);

    useEffect(() => {
        const handlePopState = () => {
            const params = new URLSearchParams(window.location.search);
            const urlBankId = params.get('bankId');
            if (urlBankId && banks.length > 0) {
                const matchedBank = banks.find(b => 
                    String(b.id || b.Id) === String(urlBankId) ||
                    String(b.nominalCode || b.NominalCode) === String(urlBankId)
                );
                setSelectedBank(matchedBank || null);
            } else {
                setSelectedBank(null);
            }
        };
        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, [banks]);

    const handleBankSelect = (e, bank) => {
        e.preventDefault();
        setBankTransactions([]);
        setManualBalances({});
        setSelectedBank(bank);
        
        const bId = bank.id || bank.Id;
        window.history.pushState(null, '', `?menu=financials&view=cashflow&bankId=${bId}`);
    };

    const handleBackToBanks = (e) => {
        e.preventDefault();
        setSelectedBank(null);
        window.history.pushState(null, '', `?menu=financials&view=cashflow`);
    };

    const fetchBankData = () => {
        if (!selectedBank) return;
        setIsRefreshing(true);
        
        const dateStr = toYYYYMMDD(startDate);
        const nominalCode = parseInt(selectedBank.nominalCode || selectedBank.NominalCode);
        const bankId = selectedBank.id || selectedBank.Id; 
        
        getCashflowSnapshot(nominalCode, dateStr)
            .then(res => {
                if (res.data?.success && res.data.data) {
                    setManualBalances({ 
                        [dateStr]: res.data.data.openingBalance || res.data.data.OpeningBalance 
                    });
                }
            })
            .catch(err => console.error("Error fetching snapshot:", err));

        getBankReconciliations(bankId)
            .then(res => {
                if (res.data?.success && res.data.data) {
                    setBankTransactions(res.data.data);
                }
            })
            .catch(err => console.error("Error fetching bank transactions:", err))
            .finally(() => setIsRefreshing(false));
    };

    useEffect(() => {
        fetchBankData();
    }, [selectedBank, startDate]);

    const addDays = (date, days) => {
        const result = new Date(date);
        result.setDate(result.getDate() + days);
        return result;
    };

    const formatDate = (date) => date.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const getDayName = (date) => date.toLocaleDateString('en-GB', { weekday: 'short' });
    
    const fmt = (num) => {
        if (!num || num === 0) return '-';
        return parseFloat(num).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    const handleBalanceChange = (dateStr, value) => {
        setManualBalances(prev => ({ ...prev, [dateStr]: value }));
    };

    // MATRIX DATA COMPUTATION
    const ledgerData = useMemo(() => {
        if (!selectedBank) return null;
        
        const timeDiff = endDate.getTime() - startDate.getTime();
        const totalDays = Math.max(1, Math.floor(timeDiff / (1000 * 3600 * 24)) + 1);
        const safeTotalDays = Math.min(totalDays, 365);
        
        const periodDays = Array.from({ length: safeTotalDays }).map((_, i) => addDays(startDate, i));
        
        const receiptsByCategory = {};
        const paymentsByCategory = {};
        const dailyTotals = {};

        periodDays.forEach(d => {
            dailyTotals[toYYYYMMDD(d)] = { receipts: 0, payments: 0, opening: 0, closing: 0 };
        });

        (bankTransactions || []).forEach(tx => {
            const isReconciled = tx.isReconciled || tx.IsReconciled || tx.status === 'Reconciled' || tx.Status === 'Reconciled';
            if (!isReconciled) return; 

            const txDate = new Date(tx.transactionDate || tx.TransactionDate);
            txDate.setHours(0, 0, 0, 0);
            const dateStr = toYYYYMMDD(txDate);

            if (dailyTotals[dateStr]) {
                const matchedNominals = tx.matchedNominals || tx.MatchedNominals || [];

                if (matchedNominals.length > 0) {
                    matchedNominals.forEach(nom => {
                        const receiptAmount = parseFloat(nom.credit || nom.Credit || 0);
                        const paymentAmount = parseFloat(nom.debit || nom.Debit || 0);
                        const nominalTitle = nom.nominalName || nom.NominalName || `Code: ${nom.nominalCode || nom.NominalCode}`;

                        if (receiptAmount > 0) {
                            if (!receiptsByCategory[nominalTitle]) receiptsByCategory[nominalTitle] = {};
                            receiptsByCategory[nominalTitle][dateStr] = (receiptsByCategory[nominalTitle][dateStr] || 0) + receiptAmount;
                            dailyTotals[dateStr].receipts += receiptAmount;
                        }

                        if (paymentAmount > 0) {
                            if (!paymentsByCategory[nominalTitle]) paymentsByCategory[nominalTitle] = {};
                            paymentsByCategory[nominalTitle][dateStr] = (paymentsByCategory[nominalTitle][dateStr] || 0) + paymentAmount;
                            dailyTotals[dateStr].payments += paymentAmount;
                        }
                    });
                } else {
                    const receiptAmount = parseFloat(tx.credit || tx.Credit || 0);
                    const paymentAmount = parseFloat(tx.debit || tx.Debit || 0);
                    const fallbackDesc = tx.reconciledType || tx.ReconciledType || 'Reconciled (Missing Nominal)';

                    if (receiptAmount > 0) {
                        if (!receiptsByCategory[fallbackDesc]) receiptsByCategory[fallbackDesc] = {};
                        receiptsByCategory[fallbackDesc][dateStr] = (receiptsByCategory[fallbackDesc][dateStr] || 0) + receiptAmount;
                        dailyTotals[dateStr].receipts += receiptAmount;
                    }
                    if (paymentAmount > 0) {
                        if (!paymentsByCategory[fallbackDesc]) paymentsByCategory[fallbackDesc] = {};
                        paymentsByCategory[fallbackDesc][dateStr] = (paymentsByCategory[fallbackDesc][dateStr] || 0) + paymentAmount;
                        dailyTotals[dateStr].payments += paymentAmount;
                    }
                }
            }
        });

        let runningBalance = 0;
        const days = periodDays.map((date, index) => {
            const dateStr = toYYYYMMDD(date);
            
            let opening = (manualBalances[dateStr] !== undefined && manualBalances[dateStr] !== '') 
                ? parseFloat(manualBalances[dateStr]) 
                : (index === 0 ? 0 : runningBalance);

            const closing = opening + dailyTotals[dateStr].receipts - dailyTotals[dateStr].payments;
            runningBalance = closing; 

            dailyTotals[dateStr].opening = opening;
            dailyTotals[dateStr].closing = closing;

            return { date, dateStr, dayName: getDayName(date) };
        });

        return { days, receiptsByCategory, paymentsByCategory, dailyTotals };
    }, [bankTransactions, startDate, endDate, selectedBank, manualBalances]);

    const shiftPeriod = (days) => {
        setStartDate(prev => addDays(prev, days));
        setEndDate(prev => addDays(prev, days));
    };

    const handleStartDateChange = (e) => {
        const d = new Date(e.target.value);
        if (isNaN(d)) return;
        d.setHours(0, 0, 0, 0);
        setStartDate(d);
        if (d > endDate) setEndDate(d);
    };

    const handleEndDateChange = (e) => {
        const d = new Date(e.target.value);
        if (isNaN(d)) return;
        d.setHours(0, 0, 0, 0);
        setEndDate(d);
        if (d < startDate) setStartDate(d);
    };

    const handleRefresh = async () => {
        fetchBanks();
        fetchBankData();
        if (onRefresh) await onRefresh(); 
    };

    const handleSaveBulk = async () => {
        setSavingRowId('bulk');
        try {
            const nominalCode = parseInt(selectedBank.nominalCode || selectedBank.NominalCode);
            const payload = ledgerData.days.map(day => ({
                BankAccountId: nominalCode,
                Date: day.dateStr,
                OpeningBalance: ledgerData.dailyTotals[day.dateStr].opening,
                TotalReceipts: ledgerData.dailyTotals[day.dateStr].receipts,
                TotalPayments: ledgerData.dailyTotals[day.dateStr].payments,
                ClosingBalance: ledgerData.dailyTotals[day.dateStr].closing
            }));

            await saveCashflowSnapshotBulk(payload); 
            alert("Entire period saved successfully!");
            
        } catch (error) {
            console.error(error);
            alert("Failed to save cashflow data");
        }
        setSavingRowId(null);
    };

    // EXPORT TO EXCEL LOGIC
    const handleExportExcel = () => {
        if (!ledgerData) return;
        const wb = XLSX.utils.book_new();
        const wsData = [];
        
        const headers = ['Categories / Codes', ...ledgerData.days.map(d => `${d.dayName} (${formatDate(d.date)})`), 'Total Period'];
        wsData.push(headers);
        
        wsData.push(['Opening Balance', ...ledgerData.days.map(d => ledgerData.dailyTotals[d.dateStr].opening || 0), '-']);
        
        wsData.push(['Receipts / Inflows (+)']);
        Object.entries(ledgerData.receiptsByCategory).forEach(([desc, daysMap]) => {
            const rowTotal = Object.values(daysMap).reduce((a, b) => a + b, 0);
            wsData.push([desc, ...ledgerData.days.map(d => daysMap[d.dateStr] || 0), rowTotal]);
        });
        wsData.push(['Total Receipts', ...ledgerData.days.map(d => ledgerData.dailyTotals[d.dateStr].receipts), ledgerData.days.reduce((sum, d) => sum + ledgerData.dailyTotals[d.dateStr].receipts, 0)]);
        
        wsData.push(['']); // Spacing
        wsData.push(['Payments / Outflows (-)']);
        Object.entries(ledgerData.paymentsByCategory).forEach(([desc, daysMap]) => {
            const rowTotal = Object.values(daysMap).reduce((a, b) => a + b, 0);
            wsData.push([desc, ...ledgerData.days.map(d => daysMap[d.dateStr] || 0), rowTotal]);
        });
        wsData.push(['Total Payments', ...ledgerData.days.map(d => ledgerData.dailyTotals[d.dateStr].payments), ledgerData.days.reduce((sum, d) => sum + ledgerData.dailyTotals[d.dateStr].payments, 0)]);
        
        wsData.push(['']); // Spacing
        wsData.push(['Closing Balance', ...ledgerData.days.map(d => ledgerData.dailyTotals[d.dateStr].closing), ledgerData.dailyTotals[ledgerData.days[ledgerData.days.length - 1].dateStr].closing]);

        const ws = XLSX.utils.aoa_to_sheet(wsData);
        ws['!cols'] = [{ wch: 35 }, ...ledgerData.days.map(() => ({ wch: 15 })), { wch: 20 }];
        
        XLSX.utils.book_append_sheet(wb, ws, 'Cashflow Matrix');
        XLSX.writeFile(wb, `${selectedBank.bankName || 'Bank'}_Cashflow_${toYYYYMMDD(startDate)}.xlsx`);
    };

    // EXPORT TO PDF LOGIC
    const handleExportPDF = () => {
        if (!ledgerData) return;
        const doc = new jsPDF('landscape');
        
        // Header Texts
        doc.setFontSize(18);
        doc.setTextColor(15, 23, 42); // slate-900
        doc.text(`${selectedBank.bankName || selectedBank.BankName} - Cashflow Matrix`, 14, 15);
        doc.setFontSize(11);
        doc.setTextColor(100);
        doc.text(`Reporting Period: ${formatDate(startDate)} to ${formatDate(endDate)}`, 14, 22);

        const tableColumn = ['Categories / Codes', ...ledgerData.days.map(d => `${d.dayName}\n${formatDate(d.date)}`), 'Total'];
        const tableRows = [];

        const addRow = (title, dataArray, isBold = false, textColor = [51, 65, 85]) => {
            tableRows.push([
                { content: title, styles: { fontStyle: isBold ? 'bold' : 'normal', textColor } },
                ...dataArray.map(val => ({ content: val, styles: { fontStyle: isBold ? 'bold' : 'normal', textColor } }))
            ]);
        };

        // Opening Balance
        addRow('Opening Balance', [...ledgerData.days.map(d => fmt(ledgerData.dailyTotals[d.dateStr].opening)), '-'], true, [8, 145, 178]);
        
        // Receipts Section
        tableRows.push([{ content: 'RECEIPTS / INFLOWS (+)', colSpan: ledgerData.days.length + 2, styles: { fillColor: [209, 250, 229], textColor: [4, 120, 87], fontStyle: 'bold' } }]);
        Object.entries(ledgerData.receiptsByCategory).forEach(([desc, daysMap]) => {
            const rowTotal = Object.values(daysMap).reduce((a, b) => a + b, 0);
            addRow(desc, [...ledgerData.days.map(d => fmt(daysMap[d.dateStr])), fmt(rowTotal)]);
        });
        addRow('Total Receipts', [...ledgerData.days.map(d => fmt(ledgerData.dailyTotals[d.dateStr].receipts)), fmt(ledgerData.days.reduce((sum, d) => sum + ledgerData.dailyTotals[d.dateStr].receipts, 0))], true, [4, 120, 87]);

        // Payments Section
        tableRows.push([{ content: 'PAYMENTS / OUTFLOWS (-)', colSpan: ledgerData.days.length + 2, styles: { fillColor: [255, 228, 230], textColor: [190, 18, 60], fontStyle: 'bold' } }]);
        Object.entries(ledgerData.paymentsByCategory).forEach(([desc, daysMap]) => {
            const rowTotal = Object.values(daysMap).reduce((a, b) => a + b, 0);
            addRow(desc, [...ledgerData.days.map(d => fmt(daysMap[d.dateStr])), fmt(rowTotal)]);
        });
        addRow('Total Payments', [...ledgerData.days.map(d => fmt(ledgerData.dailyTotals[d.dateStr].payments)), fmt(ledgerData.days.reduce((sum, d) => sum + ledgerData.dailyTotals[d.dateStr].payments, 0))], true, [190, 18, 60]);

        // Closing Balance
        tableRows.push([{ 
            content: 'CLOSING BALANCE', 
            styles: { fillColor: [207, 250, 254], textColor: [22, 78, 99], fontStyle: 'bold' } 
        }, ...ledgerData.days.map(d => ({
            content: fmt(ledgerData.dailyTotals[d.dateStr].closing),
            styles: { fillColor: [207, 250, 254], textColor: [22, 78, 99], fontStyle: 'bold', halign: 'right' }
        })), {
            content: fmt(ledgerData.dailyTotals[ledgerData.days[ledgerData.days.length - 1].dateStr].closing),
            styles: { fillColor: [207, 250, 254], textColor: [22, 78, 99], fontStyle: 'bold', halign: 'right' }
        }]);

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: 28,
            theme: 'grid',
            styles: { fontSize: 8, cellPadding: 3, halign: 'right' },
            headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], halign: 'center' },
            columnStyles: { 0: { cellWidth: 50, halign: 'left' } }, // Category column left aligned
            margin: { top: 20 }
        });

        doc.save(`${selectedBank.bankName || 'Bank'}_Cashflow_${toYYYYMMDD(startDate)}.pdf`);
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

    // ==========================================
    // VIEW 1: BANK SELECTOR
    // ==========================================
    if (!selectedBank) {
        if (pendingUrlBankId && banks.length === 0) {
            return (
                <div className="min-h-screen bg-gradient-to-br from-cyan-50 via-white to-blue-50 flex items-center justify-center">
                    <div className="text-center">
                        <RefreshCw size={48} className="animate-spin mx-auto mb-4 text-cyan-500" />
                        <p className="text-slate-600 font-medium text-lg">Loading Cashflow Data...</p>
                    </div>
                </div>
            );
        }

        return (
            <div className="min-h-screen bg-gradient-to-br from-cyan-50 via-white to-blue-50">
                <div className="bg-gradient-to-r from-cyan-400 to-blue-500 shadow-lg sticky top-0 z-40">
                    <div className="max-w-7xl mx-auto px-6">
                        <div className="flex items-center justify-between h-16">
                            <div className="flex items-center gap-4">
                                <button 
                                    onClick={() => setActiveView('dashboard')}
                                    className="flex items-center gap-2 text-cyan-100 hover:text-white transition-colors"
                                >
                                    <ArrowLeft size={20} />
                                    <span className="text-sm font-medium">Dashboard</span>
                                </button>
                                <div className="w-px h-6 bg-cyan-300/30"></div>
                                <h1 className="text-xl font-bold text-white flex items-center gap-3">
                                    <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                                        <TableProperties size={20} className="text-white" />
                                    </div>
                                    Cashflow Accounts
                                </h1>
                            </div>
                            <div className="flex items-center gap-3 text-cyan-100">
                                <Clock size={18} />
                                <LiveClock format="full" />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="max-w-7xl mx-auto px-6 py-8">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                        <div className="bg-white rounded-2xl shadow-lg border border-cyan-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-cyan-50/50">
                            <div className="flex items-center justify-between mb-3">
                                <div className="p-2.5 bg-gradient-to-br from-cyan-400 to-cyan-500 rounded-xl shadow-lg shadow-cyan-500/30">
                                    <Building2 size={20} className="text-white" />
                                </div>
                                <span className="text-xs font-semibold px-2.5 py-1 bg-cyan-50 text-cyan-700 rounded-full border border-cyan-200">Banks</span>
                            </div>
                            <p className="text-sm font-medium text-slate-600">Total Accounts</p>
                            <p className="text-xl font-bold text-slate-900">{banks.length}</p>
                        </div>
                        <div className="bg-white rounded-2xl shadow-lg border border-cyan-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-cyan-50/50">
                            <div className="flex items-center justify-between mb-3">
                                <div className="p-2.5 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl shadow-lg shadow-emerald-500/30">
                                    <Download size={20} className="text-white" />
                                </div>
                                <span className="text-xs font-semibold px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">Reports</span>
                            </div>
                            <p className="text-sm font-medium text-slate-600">Weekly Reports</p>
                            <p className="text-xl font-bold text-slate-900">Available</p>
                        </div>
                        <div className="bg-white rounded-2xl shadow-lg border border-cyan-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-cyan-50/50">
                            <div className="flex items-center justify-between mb-3">
                                <div className="p-2.5 bg-gradient-to-br from-cyan-400 to-blue-500 rounded-xl shadow-lg shadow-cyan-500/30">
                                    <CalendarIcon size={20} className="text-white" />
                                </div>
                                <span className="text-xs font-semibold px-2.5 py-1 bg-cyan-50 text-cyan-700 rounded-full border border-cyan-200">Period</span>
                            </div>
                            <p className="text-sm font-medium text-slate-600">Current Week</p>
                            <p className="text-xl font-bold text-slate-900">{formatDate(startDate)} - {formatDate(endDate)}</p>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-lg border border-cyan-100 p-4 mb-6">
                        <div className="flex flex-col sm:flex-row gap-4">
                            <div className="flex-1 relative">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-cyan-400" size={20} />
                                <input 
                                    type="text" 
                                    placeholder="Search banks by name, holder, or code..." 
                                    value={searchQuery} 
                                    onChange={(e) => setSearchQuery(e.target.value)} 
                                    className="w-full pl-12 pr-4 py-3 bg-cyan-50/50 border border-cyan-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all text-sm placeholder-cyan-300"
                                />
                            </div>
                            <button 
                                onClick={handleRefresh}
                                className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-cyan-700 bg-cyan-50 border border-cyan-200 rounded-xl hover:bg-cyan-100 transition-colors"
                            >
                                <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
                                Refresh
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredBanks.map(bank => {
                            const bankId = bank.id || bank.Id;
                            return (
                                <a 
                                    key={bankId} 
                                    href={`?menu=financials&view=cashflow&bankId=${bankId}`}
                                    onClick={(e) => handleBankSelect(e, bank)}
                                    className="block bg-white rounded-2xl shadow-lg border border-cyan-100 p-6 hover:shadow-xl hover:border-cyan-300 transition-all group"
                                >
                                    <div className="flex items-start justify-between mb-4">
                                        <div className="p-3 bg-gradient-to-br from-cyan-400 to-cyan-500 rounded-xl shadow-lg shadow-cyan-500/30 group-hover:shadow-xl transition-all">
                                            <Building2 size={24} className="text-white" />
                                        </div>
                                        <span className="px-3 py-1 text-xs font-bold text-cyan-600 bg-cyan-50 rounded-full border border-cyan-200">
                                            Code: {bank.nominalCode || bank.NominalCode}
                                        </span>
                                    </div>
                                    <h3 className="text-lg font-bold text-slate-900 mb-1">{bank.bankName || bank.BankName}</h3>
                                    <p className="text-sm text-slate-500 mb-4">{bank.accountHolderName || bank.AccountHolderName}</p>
                                    <div className="flex items-center gap-2 text-sm font-medium text-cyan-600 group-hover:translate-x-1 transition-transform">
                                        View Matrix <ChevronRight size={16} />
                                    </div>
                                </a>
                            );
                        })}
                    </div>
                </div>
            </div>
        );
    }

    // ==========================================
    // VIEW 2: HORIZONTAL MATRIX
    // ==========================================
    return (
        <div className="min-h-screen bg-gradient-to-br from-cyan-50 via-white to-blue-50 pb-12">
            <div className="bg-gradient-to-r from-cyan-400 to-blue-500 shadow-lg sticky top-0 z-40">
                <div className="max-w-[95%] mx-auto px-6">
                    <div className="flex items-center justify-between h-16">
                        <div className="flex items-center gap-4">
                            <button 
                                onClick={handleBackToBanks}
                                className="flex items-center gap-2 text-cyan-100 hover:text-white transition-colors"
                            >
                                <ArrowLeft size={20} />
                                <span className="text-sm font-medium">Back to Banks</span>
                            </button>
                            <div className="w-px h-6 bg-cyan-300/30"></div>
                            <h1 className="text-xl font-bold text-white flex items-center gap-3">
                                <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                                    <TableProperties size={20} className="text-white" />
                                </div>
                                {selectedBank.bankName || selectedBank.BankName} Matrix
                            </h1>
                        </div>
                        <div className="flex items-center gap-3 text-cyan-100">
                            <Clock size={18} />
                            <LiveClock format="full" />
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-[95%] mx-auto px-6 py-6">
                <div className="bg-white rounded-2xl shadow-lg border border-cyan-100 p-4 mb-6">
                    <div className="flex flex-col lg:flex-row gap-4 items-center">
                        <div className="flex items-center gap-2">
                            <button 
                                onClick={() => shiftPeriod(-7)} 
                                className="p-2 rounded-lg hover:bg-cyan-50 transition-colors text-cyan-600"
                            >
                                <ChevronLeft size={18}/>
                            </button>
                            
                            <div className="flex items-center gap-2 bg-cyan-50/50 border border-cyan-200 rounded-xl px-4 py-2.5">
                                <CalendarIcon size={16} className="text-cyan-400"/>
                                <input 
                                    type="date" 
                                    value={toYYYYMMDD(startDate)} 
                                    onChange={handleStartDateChange}
                                    className="bg-transparent text-sm font-medium text-cyan-700 outline-none cursor-pointer"
                                />
                                <span className="text-cyan-300">to</span>
                                <input 
                                    type="date" 
                                    value={toYYYYMMDD(endDate)} 
                                    onChange={handleEndDateChange}
                                    className="bg-transparent text-sm font-medium text-cyan-700 outline-none cursor-pointer"
                                />
                            </div>

                            <button 
                                onClick={() => shiftPeriod(7)} 
                                className="p-2 rounded-lg hover:bg-cyan-50 transition-colors text-cyan-600"
                            >
                                <ChevronRight size={18}/>
                            </button>
                        </div>

                        <div className="flex gap-3 ml-auto">
                            <button 
                                onClick={handleExportExcel}
                                className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition-colors"
                            >
                                <FileSpreadsheet size={16} />
                                Excel
                            </button>
                            <button 
                                onClick={handleExportPDF}
                                className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl hover:bg-rose-100 transition-colors"
                            >
                                <FileText size={16} />
                                PDF
                            </button>
                            <button 
                                onClick={handleSaveBulk}
                                className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-cyan-500 to-blue-600 rounded-xl hover:shadow-lg transition-all ml-2"
                            >
                                {savingRowId === 'bulk' ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}
                                Save Week
                            </button>
                            <button 
                                onClick={handleRefresh}
                                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-cyan-700 bg-cyan-50 border border-cyan-200 rounded-xl hover:bg-cyan-100 transition-colors"
                            >
                                <RefreshCw size={16} className={isRefreshing ? 'animate-spin' : ''} />
                                Refresh
                            </button>
                        </div>
                    </div>
                </div>

                {ledgerData && (
                    <div className="bg-white rounded-2xl shadow-xl border border-cyan-200 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full whitespace-nowrap">
                                <thead>
                                    <tr className="bg-gradient-to-r from-slate-800 to-slate-900 border-b border-slate-700">
                                        <th className="text-left py-4 px-6 text-sm font-bold text-white uppercase tracking-wider sticky left-0 bg-slate-900 z-10 w-1/5 min-w-[250px]">
                                            Categories / Codes
                                        </th>
                                        {ledgerData.days.map(day => (
                                            <th key={day.dateStr} className="text-right py-4 px-4 text-xs font-bold text-white border-l border-slate-700 min-w-[140px]">
                                                <div className="text-cyan-300 mb-1">{day.dayName}</div>
                                                <div className="text-slate-300">{formatDate(day.date)}</div>
                                            </th>
                                        ))}
                                        <th className="text-right py-4 px-6 text-xs font-bold text-emerald-300 uppercase border-l border-slate-700 bg-slate-800 min-w-[140px]">
                                            Total Period
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    
                                    {/* --- OPENING BALANCE --- */}
                                    <tr className="bg-cyan-50/50 border-b-2 border-cyan-200 hover:bg-cyan-100/50 transition-colors">
                                        <td className="py-4 px-6 text-sm font-bold text-cyan-800 sticky left-0 bg-cyan-50 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                                            Opening Balance
                                        </td>
                                        {ledgerData.days.map((day) => (
                                            <td key={`op-${day.dateStr}`} className="py-2 px-2 text-right border-l border-cyan-100 relative group">
                                                <input
                                                    type="number"
                                                    value={manualBalances[day.dateStr] ?? ''}
                                                    placeholder={fmt(ledgerData.dailyTotals[day.dateStr].opening)}
                                                    onChange={(e) => handleBalanceChange(day.dateStr, e.target.value)}
                                                    className="w-full min-w-[100px] px-3 py-2 text-sm text-right font-bold text-cyan-900 border border-transparent hover:border-cyan-300 focus:border-cyan-500 rounded-lg outline-none focus:ring-2 focus:ring-cyan-500 bg-transparent hover:bg-white focus:bg-white transition-all placeholder:text-slate-500"
                                                />
                                            </td>
                                        ))}
                                        <td className="py-4 px-6 text-right border-l border-cyan-200 bg-cyan-50/80 font-bold text-slate-400">-</td>
                                    </tr>

                                    {/* --- RECEIPTS SECTION --- */}
                                    <tr>
                                        <td colSpan={ledgerData.days.length + 2} className="py-2 px-6 text-xs font-black text-emerald-700 bg-emerald-100/50 uppercase tracking-widest border-b border-emerald-200">
                                            Receipts / Inflows (+)
                                        </td>
                                    </tr>
                                    
                                    {Object.keys(ledgerData.receiptsByCategory).length === 0 ? (
                                        <tr><td colSpan={ledgerData.days.length + 2} className="py-3 px-6 text-sm text-slate-400 italic text-center">No receipts recorded in this period.</td></tr>
                                    ) : (
                                        Object.entries(ledgerData.receiptsByCategory).map(([desc, daysMap]) => {
                                            const rowTotal = Object.values(daysMap).reduce((a, b) => a + b, 0);
                                            return (
                                                <tr key={desc} className="border-b border-slate-100 hover:bg-slate-50 transition-colors group">
                                                    <td className="py-3 px-6 text-sm font-medium text-slate-700 sticky left-0 bg-white group-hover:bg-slate-50 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">
                                                        {desc}
                                                    </td>
                                                    {ledgerData.days.map(day => (
                                                        <td key={`rec-${desc}-${day.dateStr}`} className="py-3 px-4 text-sm text-right text-emerald-600 font-medium border-l border-slate-100">
                                                            {fmt(daysMap[day.dateStr])}
                                                        </td>
                                                    ))}
                                                    <td className="py-3 px-6 text-sm text-right font-bold text-emerald-700 border-l border-slate-200 bg-slate-50">
                                                        {fmt(rowTotal)}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}

                                    {/* TOTAL RECEIPTS ROW */}
                                    <tr className="bg-emerald-50/50 border-y border-emerald-200">
                                        <td className="py-3 px-6 text-sm font-bold text-emerald-800 sticky left-0 bg-emerald-50 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                                            Total Receipts
                                        </td>
                                        {ledgerData.days.map(day => (
                                            <td key={`tot-rec-${day.dateStr}`} className="py-3 px-4 text-sm text-right font-bold text-emerald-700 border-l border-emerald-100">
                                                {fmt(ledgerData.dailyTotals[day.dateStr].receipts)}
                                            </td>
                                        ))}
                                        <td className="py-3 px-6 text-sm text-right font-black text-emerald-800 border-l border-emerald-200 bg-emerald-100/50">
                                            {fmt(ledgerData.days.reduce((sum, d) => sum + ledgerData.dailyTotals[d.dateStr].receipts, 0))}
                                        </td>
                                    </tr>

                                    {/* --- PAYMENTS SECTION --- */}
                                    <tr>
                                        <td colSpan={ledgerData.days.length + 2} className="py-2 px-6 text-xs font-black text-rose-700 bg-rose-100/50 uppercase tracking-widest border-b border-rose-200 mt-4">
                                            Payments / Outflows (-)
                                        </td>
                                    </tr>

                                    {Object.keys(ledgerData.paymentsByCategory).length === 0 ? (
                                        <tr><td colSpan={ledgerData.days.length + 2} className="py-3 px-6 text-sm text-slate-400 italic text-center">No payments recorded in this period.</td></tr>
                                    ) : (
                                        Object.entries(ledgerData.paymentsByCategory).map(([desc, daysMap]) => {
                                            const rowTotal = Object.values(daysMap).reduce((a, b) => a + b, 0);
                                            return (
                                                <tr key={desc} className="border-b border-slate-100 hover:bg-slate-50 transition-colors group">
                                                    <td className="py-3 px-6 text-sm font-medium text-slate-700 sticky left-0 bg-white group-hover:bg-slate-50 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">
                                                        {desc}
                                                    </td>
                                                    {ledgerData.days.map(day => (
                                                        <td key={`pay-${desc}-${day.dateStr}`} className="py-3 px-4 text-sm text-right text-rose-600 font-medium border-l border-slate-100">
                                                            {fmt(daysMap[day.dateStr])}
                                                        </td>
                                                    ))}
                                                    <td className="py-3 px-6 text-sm text-right font-bold text-rose-700 border-l border-slate-200 bg-slate-50">
                                                        {fmt(rowTotal)}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}

                                    {/* TOTAL PAYMENTS ROW */}
                                    <tr className="bg-rose-50/50 border-y border-rose-200">
                                        <td className="py-3 px-6 text-sm font-bold text-rose-800 sticky left-0 bg-rose-50 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                                            Total Payments
                                        </td>
                                        {ledgerData.days.map(day => (
                                            <td key={`tot-pay-${day.dateStr}`} className="py-3 px-4 text-sm text-right font-bold text-rose-700 border-l border-rose-100">
                                                {fmt(ledgerData.dailyTotals[day.dateStr].payments)}
                                            </td>
                                        ))}
                                        <td className="py-3 px-6 text-sm text-right font-black text-rose-800 border-l border-rose-200 bg-rose-100/50">
                                            {fmt(ledgerData.days.reduce((sum, d) => sum + ledgerData.dailyTotals[d.dateStr].payments, 0))}
                                        </td>
                                    </tr>

                                    {/* --- CLOSING BALANCE --- */}
                                    <tr className="bg-gradient-to-r from-cyan-100 to-blue-100 border-y-2 border-cyan-300">
                                        <td className="py-5 px-6 text-base font-black text-cyan-900 uppercase tracking-wider sticky left-0 bg-cyan-100 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.15)]">
                                            Closing Balance
                                        </td>
                                        {ledgerData.days.map(day => (
                                            <td key={`cb-${day.dateStr}`} className="py-5 px-4 text-base text-right font-black text-cyan-900 border-l border-cyan-200">
                                                {fmt(ledgerData.dailyTotals[day.dateStr].closing)}
                                            </td>
                                        ))}
                                        <td className="py-5 px-6 text-base text-right font-black text-cyan-900 border-l border-cyan-300 bg-cyan-200/50">
                                            {fmt(ledgerData.dailyTotals[ledgerData.days[ledgerData.days.length - 1].dateStr].closing)}
                                        </td>
                                    </tr>

                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
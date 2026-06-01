// src/Components/Purchases/B2BPurchaseReturnDashboard.jsx
import React, { useState, useEffect, useMemo } from 'react';

import { 
    CornerUpLeft, Plus, Search, CheckCircle, AlertCircle, X, FileText, FileSpreadsheet, 
    Eye, Download, Edit, Trash2, ChevronLeft, ChevronRight, ArrowUpDown, ChevronUp, 
    ChevronDown, RefreshCw, Building2, Settings  // ✅ Settings add karo
} from 'lucide-react';
import B2BPurchaseReturnSettings from './B2BPurchaseReturnSettings';


import { getB2BPurchases } from '../../services/B2BPurchaseService';
import { 
    getB2BPurchaseReturns, 
    saveB2BPurchaseReturn, 
    updateB2BPurchaseReturn, 
    deleteB2BPurchaseReturn 
} from '../../services/B2BPurchaseReturnService';
import { getAccounts, getJournals, deleteJournal } from '../../services/FinancialService';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function B2BPurchaseReturnDashboard() {
    const [showSettings, setShowSettings] = useState(false);
    const [returns, setReturns] = useState([]);
    const [purchases, setPurchases] = useState([]);
    const [accounts, setAccounts] = useState([]);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [viewReturn, setViewReturn] = useState(null);
    const [editingReturn, setEditingReturn] = useState(null);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [sortConfig, setSortConfig] = useState({ key: 'ReturnDate', direction: 'desc' });

    useEffect(() => {
        fetchAllData();
    }, []);

    const fetchAllData = async () => {
        await Promise.all([
            fetchReturns(),
            fetchPurchases(),
            fetchAccounts()
        ]);
    };

    const fetchReturns = async () => {
        try {
            const res = await getB2BPurchaseReturns();
            setReturns(res.data || []);
        } catch (error) { console.error("Failed to load B2B returns", error); }
    };

    const fetchPurchases = async () => {
        try {
            const res = await getB2BPurchases();
            setPurchases(res.data || []);
        } catch (error) { console.error("Failed to load B2B purchases", error); }
    };

    const fetchAccounts = async () => {
        try {
            const res = await getAccounts();
            if (res.data.success) setAccounts(res.data.data || []);
        } catch (error) { console.error("Failed to fetch accounts:", error); }
    };

    const handleRefresh = async () => {
        setIsRefreshing(true);
        await fetchAllData();
        setTimeout(() => setIsRefreshing(false), 500);
    };

    const totalValueReturned = returns.reduce((sum, r) => sum + (r.TotalRefundAmount || 0), 0);
    const totalReturns = returns.length;

    const handleSort = (key) => {
        let direction = 'asc';
        if (sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const sortedAndFilteredReturns = useMemo(() => {
        let filtered = returns.filter(r =>
            (r.ReturnNo || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (r.BillNo || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (r.Supplier || '').toLowerCase().includes(searchQuery.toLowerCase())
        );

        return filtered.sort((a, b) => {
            let aVal = a[sortConfig.key];
            let bVal = b[sortConfig.key];

            if (sortConfig.key === 'ReturnDate') {
                aVal = new Date(aVal || 0).getTime();
                bVal = new Date(bVal || 0).getTime();
            } else if (typeof aVal === 'string') {
                aVal = aVal.toLowerCase();
                bVal = bVal.toLowerCase();
            }

            if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
            if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
    }, [returns, searchQuery, sortConfig]);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    useEffect(() => {
        setCurrentPage(1);
    }, [sortedAndFilteredReturns.length]);

    const totalPages = Math.ceil(sortedAndFilteredReturns.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const paginatedReturns = sortedAndFilteredReturns.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (pageNumber) => setCurrentPage(pageNumber);

    const exportToExcel = () => {
        if (sortedAndFilteredReturns.length === 0) return alert("No data to export!");
        const dataToExport = sortedAndFilteredReturns.map(r => ({
            "Return No": r.ReturnNo,
            "Type": 'B2B',
            "Original Bill No": r.BillNo,
            "Supplier": r.Supplier,
            "Return Date": new Date(r.ReturnDate).toLocaleDateString(),
            "Reason": r.Reason || "N/A",
            "Refund Amount (Rs)": r.TotalRefundAmount
        }));

        const worksheet = XLSX.utils.json_to_sheet(dataToExport);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "B2B_CREDIT_NOTES");
        XLSX.writeFile(workbook, `B2B_Returns_${new Date().toLocaleDateString()}.xlsx`);
    };

    const exportToPDF = () => {
        if (sortedAndFilteredReturns.length === 0) return alert("No data to export!");

        const doc = new jsPDF('landscape');
        const pageWidth = doc.internal.pageSize.getWidth();
        const now = new Date();
        const dateString = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
        const headerColor = [59, 130, 246];

        doc.setFont("helvetica", "bold");
        doc.setFontSize(22);
        doc.setTextColor(headerColor[0], headerColor[1], headerColor[2]);
        doc.text("B2B CREDIT NOTE REPORT", pageWidth / 2, 22, { align: 'center' });

        doc.setFont("helvetica", "normal");
        doc.setFontSize(12);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated on: ${dateString}`, pageWidth / 2, 32, { align: 'center' });

        const tableData = sortedAndFilteredReturns.map(r => [
            r.ReturnNo, r.BillNo, r.Supplier,
            new Date(r.ReturnDate).toLocaleDateString(),
            r.Reason || '-',
            `Rs. ${r.TotalRefundAmount.toLocaleString('en-IN')}`
        ]);

        autoTable(doc, {
            startY: 45,
            head: [['Return No', 'Original Bill', 'Supplier', 'Date', 'Reason', 'Refund Amount']],
            body: tableData,
            theme: 'grid',
            headStyles: { fillColor: headerColor, textColor: [255, 255, 255], fontStyle: 'bold' },
            alternateRowStyles: { fillColor: [239, 246, 255] },
            styles: { fontSize: 10, cellPadding: 4, textColor: [0, 0, 0] },
            columnStyles: { 5: { halign: 'right', fontStyle: 'bold', textColor: headerColor } }
        });

        doc.save(`B2B_Returns_${new Date().toLocaleDateString()}.pdf`);
    };

    const downloadSingleReturnPDF = (ret) => {
        const doc = new jsPDF();
        const headerColor = [59, 130, 246];
        const secondaryColor = [191, 219, 254];

        doc.setFontSize(24);
        doc.setTextColor(headerColor[0], headerColor[1], headerColor[2]);
        doc.setFont("helvetica", "bold");
        doc.text("B2B CREDIT NOTE", 14, 22);
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.setFont("helvetica", "normal");
        doc.text("B2B Purchase Return Receipt", 14, 28);

        doc.setTextColor(150, 150, 150);
        doc.text("Return No", 140, 20);
        doc.setFontSize(14);
        doc.setTextColor(30, 41, 59);
        doc.setFont("helvetica", "bold");
        doc.text(ret.ReturnNo, 140, 26);

        doc.setDrawColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
        doc.setLineWidth(0.5);
        doc.line(14, 38, 196, 38);

        doc.setFontSize(10);
        doc.setTextColor(headerColor[0], headerColor[1], headerColor[2]);
        doc.text("SUPPLIER DETAILS", 14, 48);
        doc.setFontSize(12);
        doc.setTextColor(30, 41, 59);
        doc.text(ret.Supplier, 14, 55);

        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.setFont("helvetica", "normal");
        doc.text(`Original Bill: ${ret.BillNo}`, 14, 61);
        doc.text(`Reason: ${ret.Reason || 'N/A'}`, 14, 67);

        doc.setTextColor(headerColor[0], headerColor[1], headerColor[2]);
        doc.setFont("helvetica", "bold");
        doc.text("DATE", 140, 48);
        doc.setTextColor(30, 41, 59);
        doc.setFont("helvetica", "normal");
        doc.text(new Date(ret.ReturnDate).toLocaleDateString(), 140, 55);

        const tableData = (ret.Items || []).map(item => {
            const netAmount = (item.ReturnQuantity || 0) * (item.UnitPrice || 0);
            const discount = item.DiscountAmount || 0;
            const afterDiscount = netAmount - discount;
            return [
                item.ProductDescription || '',
                item.ReturnQuantity || 0,
                `Rs. ${(item.UnitPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                discount > 0 ? `Rs. ${discount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-',
                `Rs. ${afterDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                `Rs. ${(item.TaxAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                `Rs. ${(item.RefundAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
            ];
        });

        autoTable(doc, {
            startY: 75,
            head: [['Product', 'Qty', 'Unit Price', 'Discount', 'Net Amount', 'Tax', 'Total Refund']],
            body: tableData,
            theme: 'grid',
            headStyles: { fillColor: headerColor, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
            styles: { fontSize: 7, textColor: [50, 50, 50] },
            alternateRowStyles: { fillColor: [239, 246, 255] },
            columnStyles: {
                1: { halign: 'center' },
                2: { halign: 'right' },
                3: { halign: 'right' },
                4: { halign: 'right' },
                5: { halign: 'right' },
                6: { halign: 'right', fontStyle: 'bold', textColor: headerColor }
            }
        });

        const finalY = doc.lastAutoTable.finalY || 75;
        
        const totalNet = (ret.Items || []).reduce((sum, i) => sum + ((i.ReturnQuantity || 0) * (i.UnitPrice || 0)), 0);
        const totalDiscount = (ret.Items || []).reduce((sum, i) => sum + (i.DiscountAmount || 0), 0);
        const totalTax = (ret.Items || []).reduce((sum, i) => sum + (i.TaxAmount || 0), 0);

        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text("Gross Amount", 120, finalY + 10);
        doc.text(`Rs. ${totalNet.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, finalY + 10, { align: 'right' });
        
        if (totalDiscount > 0) {
            doc.text("Total Discount", 120, finalY + 16);
            doc.setTextColor(220, 38, 38);
            doc.text(`- Rs. ${totalDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, finalY + 16, { align: 'right' });
            doc.setTextColor(100, 100, 100);
        }
        
        doc.text("Total Tax", 120, finalY + (totalDiscount > 0 ? 22 : 16));
        doc.text(`+ Rs. ${totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, finalY + (totalDiscount > 0 ? 22 : 16), { align: 'right' });

        doc.setFontSize(12);
        doc.setTextColor(30, 41, 59);
        doc.setFont("helvetica", "bold");
        doc.text("Total Refund", 120, finalY + (totalDiscount > 0 ? 32 : 26));
        doc.setTextColor(headerColor[0], headerColor[1], headerColor[2]);
        doc.text(`Rs. ${(ret.TotalRefundAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, finalY + (totalDiscount > 0 ? 32 : 26), { align: 'right' });

        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.setFont("helvetica", "normal");
        doc.text("Generated by POS System", 105, 280, { align: 'center' });
        doc.save(`${ret.ReturnNo}_B2B_CreditNote.pdf`);
    };

    const handleDeleteReturn = async (returnNo) => {
        if (!window.confirm("Delete this return record? This action cannot be undone.")) return;
        try {
            await deleteB2BPurchaseReturn(returnNo);

            try {
                const journalRef = `B2B-PR-JRN-${returnNo}`;
                const journalsRes = await getJournals();
                const existingJournal = journalsRes.data?.data?.find(j =>
                    j.referenceNo === journalRef || j.ReferenceNo === journalRef
                );

                if (existingJournal) {
                    await deleteJournal(existingJournal.id || existingJournal.Id);
                }
            } catch (journalErr) {
                console.error("Failed to delete financial journal:", journalErr);
            }

            await fetchReturns();
            await fetchPurchases(); 
            alert("Return deleted successfully. Journal has been reversed.");
        } catch (error) {
            alert("Failed to delete return: " + (error.response?.data?.message || error.message));
        }
    };

    const handleEditReturn = (ret) => {
        setEditingReturn(ret);
        setIsFormOpen(true);
    };

    const handleFormSuccess = async () => {
        setIsFormOpen(false);
        setEditingReturn(null);
        await fetchReturns();
    };

    const origBillForView = viewReturn ? purchases.find(p => p.BillNo === viewReturn.BillNo) : null;

    const renderSortIcon = (columnKey) => {
        if (sortConfig.key !== columnKey) return <ArrowUpDown size={14} className="inline opacity-30 group-hover:opacity-100 transition-opacity ml-1" />;
        return sortConfig.direction === 'asc'
            ? <ChevronUp size={14} className="inline ml-1 text-blue-600" />
            : <ChevronDown size={14} className="inline ml-1 text-blue-600" />;
    };

    const themeColors = {
        gradient: 'from-blue-100 via-slate-50 to-indigo-100',
        blob1: 'bg-blue-300',
        blob2: 'bg-indigo-200',
        blob3: 'bg-blue-200',
        headerGradient: 'from-blue-500 to-indigo-600',
        headerText: 'B2B Credit',
        headerHighlight: 'from-blue-500 to-indigo-600',
        buttonGradient: 'from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700',
        shadow: 'shadow-blue-500/30',
        tableHeader: 'text-blue-900',
        tableHover: 'hover:bg-blue-50/40',
        iconBg: 'from-blue-600 to-indigo-400',
        returnNoColor: 'text-blue-600',
        refundColor: 'text-blue-600',
        borderColor: 'border-blue-200',
        focusRing: 'focus:ring-blue-400',
        searchIcon: 'text-blue-400',
        pdfBtn: 'text-blue-600 hover:text-white hover:border-blue-500 hover:bg-blue-500',
        pageActive: 'bg-gradient-to-tr from-blue-600 to-indigo-400 text-white shadow-md',
        modalBorder: 'border-blue-500',
        modalBadge: 'bg-blue-100 text-blue-700',
        totalRefundBg: 'bg-blue-50',
        totalRefundBorder: 'border-blue-100',
        totalRefundText: 'text-blue-600'
    };

    return (
        <div className={`min-h-full py-10 px-4 sm:px-6 lg:px-8 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] ${themeColors.gradient} relative overflow-hidden`}>

            <div className={`absolute top-0 left-0 w-96 h-96 ${themeColors.blob1} rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none`}></div>
            <div className={`absolute top-0 right-0 w-96 h-96 ${themeColors.blob2} rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none`}></div>
            <div className={`absolute -bottom-8 left-20 w-72 h-72 ${themeColors.blob3} rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000 pointer-events-none`}></div>

            {isFormOpen ? (
                <UnifiedB2BPurchaseReturnForm
                    existingReturn={editingReturn}
                    returnsList={returns}
                    purchaseType="b2b"
                    onClose={() => { setIsFormOpen(false); setEditingReturn(null); }}
                    onSuccess={handleFormSuccess}
                />
            ) : (
                <div className="max-w-7xl mx-auto relative z-10 space-y-8 animate-fade-in-up">

                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6">
                        <div>
                            <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight drop-shadow-sm">
                                {themeColors.headerText} <span className={`text-transparent bg-clip-text bg-gradient-to-r ${themeColors.headerHighlight}`}>Note</span>
                            </h1>
                            <p className="text-black font-bold mt-2 bg-white/40 inline-block px-3 py-1 rounded-lg backdrop-blur-sm border border-white/40 shadow-sm">
                                Manage B2B purchase returns and supplier credit notes.
                            </p>
                        </div>
                        <div className="flex gap-4">
                            <div className="bg-white/80 backdrop-blur-xl px-6 py-4 rounded-[1.5rem] border border-white shadow-sm flex items-center gap-4">
                                <div>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Total Returns</p>
                                    <p className="text-2xl font-black text-slate-800">{totalReturns}</p>
                                </div>
                            </div>
                            <div className="bg-white/80 backdrop-blur-xl px-6 py-4 rounded-[1.5rem] border border-white shadow-sm flex items-center gap-4">
                                <div>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Value Returned</p>
                                    <p className={`text-2xl font-black ${themeColors.refundColor}`}>Rs. {totalValueReturned.toLocaleString('en-IN')}</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col xl:flex-row justify-between items-center bg-white/80 backdrop-blur-xl p-3 pl-5 rounded-[2rem] shadow-xl shadow-slate-900/5 border border-white gap-4">
                        <div className="flex w-full xl:w-auto flex-1 items-center gap-3">
                            <div className="relative w-full xl:w-96 flex-1">
                                <Search className={`w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 ${themeColors.searchIcon}`} />
                                <input
                                    type="text"
                                    placeholder="Search by Return No, Bill No, or Supplier..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className={`w-full pl-11 pr-4 py-3.5 bg-white/50 border ${themeColors.borderColor} rounded-2xl outline-none ${themeColors.focusRing} font-bold text-slate-800 transition-all shadow-sm`}
                                />
                            </div>
                            <button
                                onClick={handleRefresh}
                                className={`flex-shrink-0 p-3.5 bg-white border border-slate-200 text-slate-500 hover:text-blue-600 hover:border-blue-300 hover:bg-blue-50 rounded-2xl transition-all shadow-sm ${isRefreshing ? 'opacity-50 pointer-events-none' : ''}`}
                                title="Refresh Data"
                            >
                                <RefreshCw size={22} className={isRefreshing ? 'animate-spin text-blue-500' : ''} />
                            </button>
                             <button onClick={() => setShowSettings(true)} className="flex-shrink-0 p-3.5 bg-white border border-slate-200 text-blue-600 hover:text-white hover:border-blue-500 hover:bg-blue-500 rounded-2xl transition-all shadow-sm" title="B2B Purchase Return Settings">
        <Settings size={22} />
    </button>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
                            <div className="flex gap-2 w-full sm:w-auto">
                                <button onClick={exportToPDF} className={`flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 ${themeColors.pdfBtn} px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm`} title="Export as PDF">
                                    <FileText size={20} /> <span className="sm:hidden">PDF</span>
                                </button>
                                <button onClick={exportToExcel} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-emerald-600 hover:text-white hover:border-emerald-500 hover:bg-emerald-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm" title="Export as Excel">
                                    <FileSpreadsheet size={20} /> <span className="sm:hidden">Excel</span>
                                </button>
                            </div>
                            <button onClick={() => setIsFormOpen(true)} className={`w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-r ${themeColors.buttonGradient} text-white px-8 py-3.5 rounded-2xl font-black hover:-translate-y-1 transition-all shadow-lg ${themeColors.shadow}`}>
                                <Plus size={22} strokeWidth={2.5} /> Create B2B Credit Note
                            </button>
                        </div>
                    </div>

                    <div className="relative group p-1 md:p-1.5 rounded-[2rem] md:rounded-[3rem] bg-gradient-to-br from-blue-400 via-indigo-500 to-blue-600 shadow-2xl">
                        <div className="bg-white/95 backdrop-blur-xl rounded-[1.8rem] md:rounded-[2.8rem] overflow-hidden border border-white/20">
                            <div className="overflow-x-auto custom-scrollbar">
                                <table className="w-full text-left border-separate border-spacing-y-4 px-8 py-4">
                                    <thead className={`${themeColors.tableHeader} uppercase text-[11px] font-black tracking-[0.15em]`}>
                                        <tr>
                                            <th className="p-3 whitespace-nowrap cursor-pointer group hover:bg-opacity-50 transition-colors rounded-l-lg" onClick={() => handleSort('ReturnNo')}>
                                                Return Details {renderSortIcon('ReturnNo')}
                                            </th>
                                            <th className="p-3 whitespace-nowrap cursor-pointer group hover:bg-opacity-50 transition-colors" onClick={() => handleSort('Supplier')}>
                                                Supplier {renderSortIcon('Supplier')}
                                            </th>
                                            <th className="p-3 whitespace-nowrap cursor-pointer group hover:bg-opacity-50 transition-colors" onClick={() => handleSort('BillNo')}>
                                                Original Bill No {renderSortIcon('BillNo')}
                                            </th>
                                            <th className="p-3 whitespace-nowrap cursor-pointer group hover:bg-opacity-50 transition-colors" onClick={() => handleSort('ReturnDate')}>
                                                Date {renderSortIcon('ReturnDate')}
                                            </th>
                                            <th className="p-3 text-right whitespace-nowrap cursor-pointer group hover:bg-opacity-50 transition-colors" onClick={() => handleSort('TotalRefundAmount')}>
                                                Refund Amount {renderSortIcon('TotalRefundAmount')}
                                            </th>
                                            <th className="p-3 text-center whitespace-nowrap">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {sortedAndFilteredReturns.length === 0 ? (
                                            <tr>
                                                <td colSpan="6" className="p-10 text-center font-bold text-slate-400 uppercase tracking-widest text-sm">
                                                    No B2B returns found.
                                                </td>
                                            </tr>
                                        ) : (
                                            paginatedReturns.map(r => (
                                                <tr key={r.ReturnNo} className={`group/row bg-white ${themeColors.tableHover} shadow-sm border border-slate-100 transition-all duration-300`}>
                                                    <td className="p-3 rounded-l-2xl">
                                                        <div className="flex items-center gap-3">
                                                            <div className={`h-10 w-10 rounded-xl bg-gradient-to-tr ${themeColors.iconBg} flex items-center justify-center text-white font-black shadow-md group-hover/row:scale-110 transition-transform shrink-0`}>
                                                                <CornerUpLeft size={18} />
                                                            </div>
                                                            <div>
                                                                <span className={`block text-xs font-bold ${themeColors.returnNoColor} font-mono tracking-tight mb-0.5`}>{r.ReturnNo}</span>
                                                                <span className="block font-extrabold text-black text-xs truncate w-32" title={r.Reason}>{r.Reason || "No Reason specified"}</span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="p-3 font-extrabold text-black text-sm">{r.Supplier}</td>
                                                    <td className="p-3 font-bold text-black text-sm">{r.BillNo}</td>
                                                    <td className="p-3 font-bold text-black text-xs">{new Date(r.ReturnDate).toLocaleDateString('en-GB')}</td>
                                                    <td className="p-3 text-right">
                                                        <div className={`text-sm font-black ${themeColors.refundColor} whitespace-nowrap`}>
                                                            Rs. {(r.TotalRefundAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                        </div>
                                                    </td>
                                                    <td className="p-3 rounded-r-2xl text-center">
                                                        <div className="flex justify-center gap-1.5">
                                                            <button onClick={() => setViewReturn(r)} title="View Return" className="p-2 bg-slate-50 text-slate-600 rounded-lg hover:bg-slate-600 hover:text-white transition-colors">
                                                                <Eye size={18} />
                                                            </button>
                                                            <button onClick={() => downloadSingleReturnPDF(r)} title="Download PDF" className="p-2 bg-blue-50 text-blue-600 hover:bg-blue-600 rounded-lg hover:text-white transition-colors">
                                                                <Download size={18} />
                                                            </button>
                                                            <button onClick={() => handleEditReturn(r)} title="Edit Return" className="p-2 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-600 hover:text-white transition-colors">
                                                                <Edit size={18} />
                                                            </button>
                                                            <button onClick={() => handleDeleteReturn(r.ReturnNo)} title="Delete Return" className="p-2 bg-red-50 text-red-500 rounded-lg hover:bg-red-600 hover:text-white transition-colors">
                                                                <Trash2 size={18} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {totalPages > 1 && (
                                <div className="flex flex-col sm:flex-row items-center justify-between px-8 py-4 border-t border-blue-50 bg-white/50 gap-4">
                                    <span className="text-sm text-slate-500 font-medium">
                                        Showing <span className="font-bold text-blue-700">{indexOfFirstItem + 1}</span> to <span className="font-bold text-blue-700">{Math.min(indexOfLastItem, sortedAndFilteredReturns.length)}</span> of <span className="font-bold text-blue-700">{sortedAndFilteredReturns.length}</span> entries
                                    </span>

                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => handlePageChange(currentPage - 1)}
                                            disabled={currentPage === 1}
                                            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                                        >
                                            <ChevronLeft size={20} />
                                        </button>

                                        <div className="hidden sm:flex gap-1">
                                            {Array.from({ length: totalPages }, (_, i) => i + 1).map(number => (
                                                <button
                                                    key={number}
                                                    onClick={() => handlePageChange(number)}
                                                    className={`w-10 h-10 rounded-xl text-sm font-bold transition-all ${currentPage === number ? themeColors.pageActive : 'text-slate-600 hover:bg-blue-50 hover:text-blue-600'}`}
                                                >
                                                    {number}
                                                </button>
                                            ))}
                                        </div>
                                        <span className="sm:hidden text-sm font-bold text-blue-700 px-2">
                                            Page {currentPage} / {totalPages}
                                        </span>

                                        <button
                                            onClick={() => handlePageChange(currentPage + 1)}
                                            disabled={currentPage === totalPages}
                                            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                                        >
                                            <ChevronRight size={20} />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* VIEW MODAL */}
            {viewReturn && !isFormOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/80 backdrop-blur-sm">
                    <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-y-auto custom-scrollbar animate-fade-in-up">

                        <div className="sticky top-0 right-0 p-4 flex justify-end bg-slate-50/90 backdrop-blur border-b border-slate-100 z-10 rounded-t-3xl">
                            <button onClick={() => setViewReturn(null)} className="p-2 bg-white text-slate-500 hover:text-blue-500 hover:bg-blue-50 rounded-xl border border-slate-200 transition shadow-sm">
                                <X size={24} />
                            </button>
                        </div>

                        <div className="p-6 sm:p-10 bg-white text-slate-800">
                            <div className="flex flex-col sm:flex-row justify-between items-start border-b-2 border-blue-500 pb-6 sm:pb-8 mb-6 sm:mb-8 gap-4 sm:gap-0">
                                <div>
                                    <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">B2B CREDIT NOTE</h1>
                                    <p className="font-bold tracking-widest text-xs sm:text-sm uppercase mt-1 text-blue-500">B2B Purchase Return Receipt</p>
                                </div>
                                <div className="sm:text-right">
                                    <p className="font-bold text-slate-500 uppercase text-xs tracking-wider mb-1">Return No</p>
                                    <p className="text-xl sm:text-2xl font-black text-blue-600">{viewReturn.ReturnNo}</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 sm:gap-12 mb-8 sm:mb-10">
                                <div>
                                    <p className="text-xs font-bold text-blue-400 uppercase tracking-widest mb-2 border-b border-blue-100 pb-1">Returned To</p>
                                    <h3 className="text-lg sm:text-xl font-bold text-slate-800">{viewReturn.Supplier}</h3>
                                    <p className="text-slate-500 text-sm mt-1 font-medium">Original Bill: <span className="font-bold text-slate-800">{viewReturn.BillNo}</span></p>
                                    <p className="text-slate-500 text-sm mt-1"><span className="font-medium">Reason:</span> {viewReturn.Reason || 'None specified'}</p>
                                </div>
                                <div className="sm:text-right">
                                    <p className="text-xs font-bold text-blue-400 uppercase tracking-widest mb-2 border-b border-blue-100 pb-1">Date</p>
                                    <p className="font-bold text-base">{new Date(viewReturn.ReturnDate).toLocaleDateString('en-GB')}</p>
                                </div>
                            </div>

                            <div className="overflow-x-auto custom-scrollbar pb-4 mb-6 sm:mb-10">
                                <table className="w-full text-left border-collapse min-w-[900px]">
                                    <thead>
                                        <tr className="bg-blue-50 text-blue-800 text-[11px] uppercase tracking-wider">
                                            <th className="p-3 font-black border-y-2 border-blue-200 rounded-l-lg">Product Description</th>
                                            <th className="p-3 font-black border-y-2 border-blue-200 text-center">Return Qty</th>
                                            <th className="p-3 font-black border-y-2 border-blue-200 text-right">Unit Price</th>
                                            <th className="p-3 font-black border-y-2 border-blue-200 text-right">Discount</th>
                                            <th className="p-3 font-black border-y-2 border-blue-200 text-right">Net Amount</th>
                                            <th className="p-3 font-black border-y-2 border-blue-200 text-right">Tax Amount</th>
                                            <th className="p-3 font-black border-y-2 border-blue-200 text-right rounded-r-lg">Total Refund</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {(viewReturn.Items || []).map((item, idx) => {
                                            const netAmount = (item.ReturnQuantity || 0) * (item.UnitPrice || 0);
                                            const discount = item.DiscountAmount || 0;
                                            const afterDiscount = netAmount - discount;
                                            return (
                                                <tr key={idx}>
                                                    <td className="p-4 py-4 font-bold text-slate-800">{item.ProductDescription}</td>
                                                    <td className="p-4 text-center font-medium bg-blue-50/30 text-blue-600">{item.ReturnQuantity}</td>
                                                    <td className="p-4 text-right font-medium">Rs. {(item.UnitPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                                    <td className="p-4 text-right font-medium text-rose-500">
                                                        {discount > 0 ? `- Rs. ${discount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                                                    </td>
                                                    <td className="p-4 text-right font-medium text-slate-600">Rs. {afterDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                                    <td className="p-4 text-right font-medium text-blue-400">+ Rs. {(item.TaxAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                                    <td className="p-4 text-right font-black text-blue-600">Rs. {(item.RefundAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            <div className="flex justify-end border-t-2 border-blue-100 pt-6">
                                <div className="w-full sm:w-80 space-y-3">
                                    {(() => {
                                        const totalNet = (viewReturn.Items || []).reduce((sum, i) => sum + ((i.ReturnQuantity || 0) * (i.UnitPrice || 0)), 0);
                                        const totalDiscount = (viewReturn.Items || []).reduce((sum, i) => sum + (i.DiscountAmount || 0), 0);
                                        const totalTax = (viewReturn.Items || []).reduce((sum, i) => sum + (i.TaxAmount || 0), 0);
                                        return (
                                            <>
                                                <div className="flex justify-between text-sm">
                                                    <span className="text-slate-600">Gross Amount:</span>
                                                    <span className="font-bold">Rs. {totalNet.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                </div>
                                                {totalDiscount > 0 && (
                                                    <div className="flex justify-between text-sm">
                                                        <span className="text-slate-600">Total Discount:</span>
                                                        <span className="text-rose-500 font-bold">- Rs. {totalDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                    </div>
                                                )}
                                                <div className="flex justify-between text-sm">
                                                    <span className="text-slate-600">Total Tax:</span>
                                                    <span className="font-bold">+ Rs. {totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                </div>
                                            </>
                                        );
                                    })()}
                                    <div className="flex justify-between text-2xl font-black text-slate-800 bg-blue-50 p-4 rounded-xl border border-blue-100">
                                        <span>Total Refund</span>
                                        <span className="text-blue-600">Rs. {(viewReturn.TotalRefundAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                    </div>
                                </div>
                            </div>

                            {origBillForView ? (
                                <div className="mt-8 bg-slate-50 border border-slate-200 rounded-3xl p-6 sm:p-8 animate-fade-in-up">
                                    <h3 className="text-sm font-black text-slate-600 uppercase tracking-widest mb-6 flex items-center gap-2">
                                        <FileText size={18} /> Original Bill Adjustment
                                    </h3>

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                                            <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">Original Gross</p>
                                            <p className="text-xl font-black text-slate-800">Rs. {(origBillForView.TotalAmount || 0).toLocaleString('en-IN')}</p>
                                        </div>
                                        <div className="bg-blue-50 border-blue-200 p-5 rounded-2xl border shadow-sm relative">
                                            <p className="text-[10px] uppercase font-bold text-blue-500 tracking-wider mb-1">Credit Note (Refund)</p>
                                            <p className="text-xl font-black text-blue-600">- Rs. {(viewReturn.TotalRefundAmount || 0).toLocaleString('en-IN')}</p>
                                        </div>
                                        <div className="bg-emerald-50 p-5 rounded-2xl border border-emerald-200 shadow-sm relative">
                                            <p className="text-[10px] uppercase font-bold text-emerald-600 tracking-wider mb-1">Adjusted Bill Total</p>
                                            <p className="text-xl font-black text-emerald-600">
                                                Rs. {((origBillForView.TotalAmount || 0) - (viewReturn.TotalRefundAmount || 0)).toLocaleString('en-IN')}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-4 text-center">
                                        <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-200 text-slate-600">
                                            Current Outstanding Due: Rs. {(((origBillForView.Remaining || 0) - (viewReturn.TotalRefundAmount || 0)) > 0
                                                ? (origBillForView.Remaining || 0) - (viewReturn.TotalRefundAmount || 0)
                                                : 0).toLocaleString('en-IN')}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <div className="mt-8 bg-blue-50/50 border-blue-200 border rounded-3xl p-6 text-center text-slate-500 text-sm flex items-center justify-center gap-2">
                                    <AlertCircle size={18} className="text-blue-400" /> The original purchase bill for this return has been deleted or archived.
                                </div>
                            )}

                        </div>
                    </div>
                </div>
            )}
              {showSettings && <B2BPurchaseReturnSettings onClose={() => setShowSettings(false)} />}
        </div>
    );
}

// ==========================================
// B2B PURCHASE RETURN FORM (Internal Component)
// ==========================================
function UnifiedB2BPurchaseReturnForm({ onClose, onSuccess, existingReturn, returnsList, purchaseType }) {
    const [returnNo] = useState(existingReturn ? existingReturn.ReturnNo : `B2B-PR-${Math.floor(Date.now() / 1000)}`);
    const [billNoInput, setBillNoInput] = useState(existingReturn ? existingReturn.BillNo : '');
    const [foundBill, setFoundBill] = useState(null);
    const [errorMsg, setErrorMsg] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [isVerifying, setIsVerifying] = useState(false);

    const [returnDate, setReturnDate] = useState(existingReturn ? new Date(existingReturn.ReturnDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
    const [reason, setReason] = useState(existingReturn ? existingReturn.Reason : '');
    const [returnItems, setReturnItems] = useState([]);

    useEffect(() => {
        if (existingReturn) {
            verifyBill();
        }
    }, [existingReturn]);

    const verifyBill = async () => {
        if (!billNoInput) return;
        setErrorMsg('');
        setIsVerifying(true);
        try {
            const { getB2BPurchases } = await import('../../services/B2BPurchaseService');
            
            const res = await getB2BPurchases();
            const bill = res.data.find(b => (b.BillNo || b.billNo)?.toLowerCase() === billNoInput.toLowerCase());

            if (bill) {
                const paymentStatus = bill.PaymentStatus || bill.paymentStatus;
                if (paymentStatus === 'Paid') {
                    alert("A credit note cannot be issued on fully paid bills.");
                    onClose();
                    return;
                }

                setFoundBill(bill);

                const pastReturnsForBill = returnsList.filter(r => r.BillNo === (bill.BillNo || bill.billNo) && r.ReturnNo !== returnNo);

                const previouslyReturned = {};
                pastReturnsForBill.forEach(ret => {
                    (ret.Items || ret.items || []).forEach(item => {
                        const desc = item.ProductDescription || item.productDescription;
                        previouslyReturned[desc] = (previouslyReturned[desc] || 0) + (item.ReturnQuantity || item.returnQuantity);
                    });
                });

                const mappedItems = (bill.Items || bill.items).map(item => {
                    const desc = item.Description || item.description;
                    const existingItem = existingReturn?.Items?.find(i => (i.ProductDescription || i.productDescription) === desc);

                    const pastReturnedQty = previouslyReturned[desc] || 0;
                    const originalQty = item.Quantity || item.quantity || 1;
                    const unreturnedBillQty = originalQty - pastReturnedQty;
                    const availableQty = unreturnedBillQty;

                    const origTaxRate = item.TaxRate || item.taxRate || 0;
                    const origTaxAmount = item.TaxAmount || item.taxAmount || 0;
                    const origUnitPrice = item.UnitPrice || item.unitPrice || 0;
                    const origDiscount = item.DiscountAmount || item.discountAmount || 0;

                    const unitTax = originalQty > 0 ? origTaxAmount / originalQty : 0;
                    const unitDiscount = originalQty > 0 ? origDiscount / originalQty : 0;

                    return {
                        ...item,
                          Description: desc,
        AccountId: item.AccountId || item.accountId,
        TaxAccountId: item.TaxAccountId || item.taxAccountId,  // NEW
        DiscountAccountId: item.DiscountAccountId || item.discountAccountId,  // NEW
        TaxRate: origTaxRate,
                        UnitTax: unitTax,
                        UnitDiscount: unitDiscount,
                        PurchasedQuantity: originalQty,
                        PreviouslyReturned: pastReturnedQty,
                        AvailableQuantity: availableQty,
                        UnitPrice: origUnitPrice,
                        DiscountAmount: existingItem ? (existingItem.DiscountAmount || 0) : 0,
                        ReturnQuantity: existingItem ? (existingItem.ReturnQuantity || 0) : 0,
                        NetAmount: existingItem ? ((existingItem.ReturnQuantity || 0) * origUnitPrice) : 0,
                        TaxAmount: existingItem ? (existingItem.TaxAmount || 0) : 0,
                        RefundAmount: existingItem ? (existingItem.RefundAmount || 0) : 0
                    };
                });

                setReturnItems(mappedItems);
            } else {
                setFoundBill(null);
                setErrorMsg('B2B Bill not found.');
            }
        } catch (error) {
            setErrorMsg('Error verifying bill.');
        } finally {
            setIsVerifying(false);
        }
    };

    const handleQtyChange = (index, value) => {
        const qty = parseFloat(value) || 0;
        const updated = [...returnItems];

        if (qty > updated[index].AvailableQuantity) {
            alert(`Cannot return more than available quantity (${updated[index].AvailableQuantity}).`);
            return;
        }

        const netAmount = qty * updated[index].UnitPrice;
        const discountAmount = qty * updated[index].UnitDiscount;
        const afterDiscount = netAmount - discountAmount;
        const taxAmount = qty * updated[index].UnitTax;
        const refundAmount = afterDiscount + taxAmount;

        updated[index].ReturnQuantity = qty;
        updated[index].DiscountAmount = discountAmount;
        updated[index].NetAmount = netAmount;
        updated[index].TaxAmount = taxAmount;
        updated[index].RefundAmount = refundAmount;

        setReturnItems(updated);
    };

    const calculateTotalNet = () => returnItems.reduce((sum, item) => sum + (item.NetAmount || 0), 0);
    const calculateTotalDiscount = () => returnItems.reduce((sum, item) => sum + (item.DiscountAmount || 0), 0);
    const calculateTotalTax = () => returnItems.reduce((sum, item) => sum + (item.TaxAmount || 0), 0);
    const calculateTotalRefund = () => returnItems.reduce((sum, item) => sum + (item.RefundAmount || 0), 0);

    const handleSave = async () => {
        if (!foundBill) return alert("Please verify a valid Bill No first.");
        if (!returnDate) return alert("Return Date is mandatory.");

        const itemsToReturn = returnItems.filter(i => i.ReturnQuantity > 0);
        if (itemsToReturn.length === 0) return alert("Please specify a return quantity for at least one item.");

        setIsSaving(true);

      const payload = {
        ReturnNo: returnNo,
        BillNo: foundBill.BillNo || foundBill.billNo,
        ReturnDate: returnDate,
        Supplier: foundBill.Supplier || foundBill.supplier,
        Reason: reason,
        TotalRefundAmount: calculateTotalRefund(),
        Items: itemsToReturn.map(i => ({
            ReturnNo: returnNo,
            ProductDescription: i.Description || "Unknown",
            ReturnQuantity: parseFloat(i.ReturnQuantity) || 0,
            UnitPrice: parseFloat(i.UnitPrice) || 0,
            DiscountAmount: parseFloat(i.DiscountAmount) || 0,
            DiscountAccountId: i.DiscountAccountId || i.discountAccountId || null,  // NEW
            TaxRate: parseFloat(i.TaxRate) || 0,
            TaxAmount: parseFloat(i.TaxAmount) || 0,
            RefundAmount: parseFloat(i.RefundAmount) || 0,
            AccountId: i.AccountId || 5000,
            TaxAccountId: i.TaxAccountId || i.taxAccountId || null  // NEW
        }))
        };

        try {
            const { saveB2BPurchaseReturn, updateB2BPurchaseReturn } = await import('../../services/B2BPurchaseReturnService');
            if (existingReturn) {
                await updateB2BPurchaseReturn(returnNo, payload);
            } else {
                await saveB2BPurchaseReturn(payload);
            }
            onSuccess();
        } catch (error) {
            const serverMessage = error.response?.data?.message || error.message;
            console.error("Save Error:", error.response?.data || error);
            alert(`Error saving return: ${serverMessage}`);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="max-w-[90rem] mx-auto bg-white rounded-[2.5rem] shadow-2xl border border-blue-100 overflow-hidden animate-fade-in-up relative z-10">
            <div className="bg-gradient-to-r from-blue-500 to-indigo-600 px-8 py-6 flex justify-between items-center text-white">
                <div>
                    <h2 className="text-2xl font-black flex items-center gap-2">
                        <Building2 size={24} />
                        {existingReturn ? 'Edit' : 'Create'} B2B Credit Note
                    </h2>
                    <p className="text-white/80 font-bold text-sm mt-1">Process B2B returns with automated adjustments.</p>
                </div>
                <button onClick={onClose} className="p-2 bg-white/20 hover:bg-white/40 rounded-full transition-colors"><X /></button>
            </div>

            <div className="p-8 space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Return No (Auto)</label>
                        <input type="text" value={returnNo} disabled className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-mono text-slate-500 font-bold" />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Original Bill No <span className="text-rose-500">*</span></label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={billNoInput}
                                onChange={(e) => setBillNoInput(e.target.value)}
                                placeholder="Enter B2B Bill No..."
                                className={`w-full p-3 rounded-xl border outline-none font-bold transition-colors ${foundBill ? 'border-emerald-400 bg-emerald-50 text-emerald-800 ring-4 ring-emerald-500/10' : errorMsg ? 'border-rose-400 bg-rose-50' : 'border-blue-200 focus:border-blue-500'}`}
                            />
                            <button
                                type="button"
                                onClick={verifyBill}
                                disabled={isVerifying}
                                className="px-4 py-3 bg-blue-500 text-white rounded-xl font-bold hover:bg-blue-600 disabled:opacity-50"
                            >
                                {isVerifying ? '...' : 'Verify'}
                            </button>
                        </div>
                        {foundBill && <p className="text-xs text-emerald-600 font-bold mt-2 flex items-center gap-1"><CheckCircle size={14} /> Valid Bill Found</p>}
                        {errorMsg && <p className="text-xs text-rose-500 font-bold mt-2 flex items-center gap-1"><AlertCircle size={14} /> {errorMsg}</p>}
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Supplier</label>
                        <input type="text" value={foundBill ? (foundBill.Supplier || foundBill.supplier) : ''} disabled className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-bold text-slate-700" placeholder="Auto-fills" />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Return Date <span className="text-rose-500">*</span></label>
                        <input type="date" value={returnDate} onChange={e => setReturnDate(e.target.value)} className="w-full bg-white border border-blue-200 p-3 rounded-xl font-bold focus:border-blue-500 outline-none" />
                    </div>
                </div>

                <div className="w-full">
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Reason for Return</label>
                    <input type="text" value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Damaged goods, incorrect items..." className="w-full bg-white border border-blue-200 p-3 rounded-xl font-bold focus:border-blue-500 outline-none" />
                </div>

                <div className={`border rounded-2xl overflow-hidden transition-all ${foundBill ? 'border-blue-200 shadow-lg' : 'border-slate-200 opacity-50 pointer-events-none'}`}>
                    <div className="bg-blue-50 px-4 py-3 border-b border-blue-200 flex justify-between items-center">
                        <h3 className="font-black text-blue-700">Select Items to Return</h3>
                        <span className="text-xs font-bold text-blue-700 bg-blue-100 px-3 py-1 rounded-full">
                            Available = Purchased - Previously Returned
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left bg-white min-w-[1100px]">
                            <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase tracking-wider">
                                <tr>
                                    <th className="p-4">Product</th>
                                    <th className="p-4 text-center">Purchased</th>
                                    <th className="p-4 text-center">Prev. Returned</th>
                                    <th className="p-4 text-center text-emerald-600 font-bold">Available</th>
                                    <th className="p-4 text-center bg-blue-100/50 text-blue-700 rounded-t-xl border-x border-t border-blue-200">Return Qty</th>
                                    <th className="p-4 text-right">Unit Price</th>
                                    <th className="p-4 text-right">Discount</th>
                                    <th className="p-4 text-right">Net Return</th>
                                    <th className="p-4 text-right text-blue-500">Tax</th>
                                    <th className="p-4 text-right">Total Refund</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {returnItems.map((item, idx) => {
                                    const afterDiscount = (item.NetAmount || 0) - (item.DiscountAmount || 0);
                                    return (
                                        <tr key={idx}>
                                            <td className="p-4 font-bold text-slate-800">{item.Description}</td>
                                            <td className="p-4 text-center text-slate-500 font-medium">{item.PurchasedQuantity}</td>
                                            <td className="p-4 text-center text-slate-500 font-medium">{item.PreviouslyReturned}</td>
                                            <td className="p-4 text-center text-emerald-600 font-bold bg-emerald-50/30">{item.AvailableQuantity}</td>

                                            <td className="p-4 bg-blue-50/30 border-x border-blue-200 flex justify-center">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    max={item.AvailableQuantity}
                                                    value={item.ReturnQuantity === 0 ? '' : item.ReturnQuantity}
                                                    onChange={(e) => handleQtyChange(idx, e.target.value)}
                                                    placeholder="0"
                                                    className="w-20 text-center p-2 border border-blue-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 font-black text-blue-700 bg-white"
                                                />
                                            </td>

                                            <td className="p-4 text-right text-slate-600 font-medium">Rs. {(item.UnitPrice || 0).toFixed(2)}</td>
                                            <td className="p-4 text-right text-rose-500 font-medium">
                                                {(item.DiscountAmount || 0) > 0 ? `- Rs. ${(item.DiscountAmount || 0).toFixed(2)}` : '-'}
                                            </td>
                                            <td className="p-4 text-right text-slate-800 font-bold">Rs. {afterDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            <td className="p-4 text-right text-blue-500 font-bold text-sm">
                                                <span className="block text-[9px] text-blue-300 uppercase leading-none mb-0.5">@{item.TaxRate}%</span>
                                                + Rs. {(item.TaxAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="p-4 text-right font-black text-blue-600 text-lg">Rs. {(item.RefundAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                        </tr>
                                    );
                                })}
                                {returnItems.length === 0 && (
                                    <tr><td colSpan="10" className="p-8 text-center text-slate-400 font-bold">Please verify a bill to load products.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="flex justify-end pt-4">
                    <div className="w-full max-w-md bg-slate-50 p-6 rounded-3xl border border-slate-200">
                        <div className="space-y-3 border-b border-slate-200 pb-4 mb-4">
                            <div className="flex justify-between items-center text-sm font-bold text-slate-600">
                                <span>Total Gross Return</span>
                                <span>Rs. {calculateTotalNet().toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between items-center text-sm font-bold text-rose-500">
                                <span>Total Discount</span>
                                <span>- Rs. {calculateTotalDiscount().toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between items-center text-sm font-bold text-blue-500">
                                <span>Total Tax (VAT/GST)</span>
                                <span>+ Rs. {calculateTotalTax().toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>

                        <div className="flex justify-between items-center text-2xl font-black text-slate-800 bg-white p-4 rounded-xl shadow-sm border border-slate-100">
                            <span>Total Refund</span>
                            <span className="text-blue-600">Rs. {calculateTotalRefund().toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>

                        <button
                            onClick={handleSave}
                            disabled={!foundBill || calculateTotalRefund() === 0 || isSaving}
                            className="w-full mt-6 bg-gradient-to-r from-blue-500 to-indigo-600 text-white py-4 rounded-xl font-black text-lg tracking-wide disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2 shadow-lg hover:shadow-xl transition-all"
                        >
                            {isSaving ? 'Processing...' : (existingReturn ? 'Update Return' : 'Confirm Return & Update Ledgers')}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
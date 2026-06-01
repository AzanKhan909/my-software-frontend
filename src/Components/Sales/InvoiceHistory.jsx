import React, { useState, useEffect, useMemo } from 'react';
import { getInvoices, deleteInvoice, getSaleReturns } from '../../services/InvoiceService';
import { 
    Search, FileSpreadsheet, FileText, Eye, Trash2, Download,
    RefreshCw, ArrowUpDown, ChevronUp, ChevronDown, 
    Receipt, X, Copy, Check, Undo2, ArrowRightLeft,
    Banknote, Coins, TrendingUp, RotateCcw, Clock
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const LiveClock = ({ format = 'full' }) => {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (format === 'timeOnly') {
    return <span>{time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>;
  }
  
  return <span>{time.toLocaleString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>;
};

export default function InvoiceHistory() {
    // --- STATE MANAGEMENT ---
    const [invoices, setInvoices] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    
    // Filters & Sorting
    const [searchQuery, setSearchQuery] = useState('');
    const [dateRange, setDateRange] = useState({ start: '', end: '' });
    const [sortConfig, setSortConfig] = useState({ key: 'invoiceDate', direction: 'desc' });

    // View Modal State
    const [selectedInvoice, setSelectedInvoice] = useState(null);
    const [isCopied, setIsCopied] = useState(false);

    // --- DATA FETCHING ---
    useEffect(() => {
        fetchHistory();
    }, []);

    const fetchHistory = async () => {
        try {
            setIsLoading(true);
            const invPromise = getInvoices().catch(() => ({ data: [] }));
            const retPromise = getSaleReturns().catch(() => ({ data: [] }));

            const [invResponse, retResponse] = await Promise.all([invPromise, retPromise]);
            
            const invoicesData = invResponse.data || [];
            const returnsData = retResponse.data || [];

            const mergedInvoices = invoicesData.map(inv => {
                const invNo = inv.invoiceNo || inv.InvoiceNo;
                const linkedReturns = returnsData.filter(r => (r.invoiceNo || r.InvoiceNo) === invNo);
                
                const totalRefundImpact = linkedReturns.reduce((sum, r) => sum + (r.totalRefundAmount ?? r.TotalRefundAmount ?? 0), 0);
                const originalTotal = inv.totalAmount ?? inv.TotalAmount ?? 0;
                
                const totalReturnsAmount = linkedReturns.reduce((sum, r) => {
                    const refundAmount = r.totalRefundAmount ?? r.TotalRefundAmount ?? 0;
                    return sum + (refundAmount > 0 ? refundAmount : 0);
                }, 0);
                
                const cashReceived = inv.cashReceived ?? inv.CashReceived ?? originalTotal;
                const adjustedTotal = originalTotal - totalRefundImpact;
                const changeGiven = inv.changeReturn ?? inv.ChangeReturn ?? inv.changeGiven ?? inv.ChangeGiven ?? 0;

                return { 
                    ...inv, 
                    linkedReturns, 
                    hasReturns: linkedReturns.length > 0,
                    adjustedTotal,
                    originalTotal,
                    cashReceived,
                    changeGiven,
                    totalReturnsAmount
                };
            });

            setInvoices(mergedInvoices);
        } catch (error) {
            console.error("Failed to fetch history", error);
            alert("Failed to fetch invoices. Check console for details.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleRefresh = () => {
        setIsRefreshing(true);
        setSearchQuery('');
        setDateRange({ start: '', end: '' });
        setSortConfig({ key: 'invoiceDate', direction: 'desc' });
        fetchHistory().then(() => setTimeout(() => setIsRefreshing(false), 500));
    };

   const handleDelete = async (invoiceNo) => {
    const invoice = invoices.find(inv => (inv.invoiceNo || inv.InvoiceNo) === invoiceNo);
    const hasLinkedReturns = invoice?.hasReturns;
    
    const confirmMessage = hasLinkedReturns 
        ? `Are you sure you want to delete invoice ${invoiceNo}?\n\n⚠️ This invoice has ${invoice.linkedReturns.length} linked return(s)/exchange(s) that will also be deleted.\n\nThis action will:\n- Delete all associated returns/exchanges\n- Restore original inventory stock\n- Revert all return-related inventory changes`
        : `Are you sure you want to delete invoice ${invoiceNo}? This will restore the inventory stock.`;
    
    if (window.confirm(confirmMessage)) {
        try {
            const response = await deleteInvoice(invoiceNo);
            alert(response.data?.message || "Invoice deleted successfully!");
            fetchHistory();
        } catch (error) {
            console.error("Failed to delete invoice", error);
            alert("Error deleting invoice. Check console for details.");
        }
    }
};

    const handleCopyInvoiceNo = (invoiceNo) => {
        navigator.clipboard.writeText(invoiceNo);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
    };

    // --- DATA PROCESSING (Filtering & Sorting) ---
    const filteredAndSortedInvoices = useMemo(() => {
        const query = searchQuery.toLowerCase();
        
        let filtered = invoices.filter(inv => {
            const invNo = (inv.invoiceNo || inv.InvoiceNo || '').toLowerCase();
            const cName = (inv.customerName || inv.CustomerName || 'Guest').toLowerCase();
            const invDate = new Date(inv.invoiceDate || inv.InvoiceDate);

            const matchesSearch = invNo.includes(query) || cName.includes(query);

            let matchesDate = true;
            if (dateRange.start) {
                matchesDate = matchesDate && invDate >= new Date(dateRange.start);
            }
            if (dateRange.end) {
                const endDate = new Date(dateRange.end);
                endDate.setHours(23, 59, 59, 999);
                matchesDate = matchesDate && invDate <= endDate;
            }

            return matchesSearch && matchesDate;
        });

        return filtered.sort((a, b) => {
            let aVal, bVal;

            if (sortConfig.key === 'totalAmount') {
                aVal = a.adjustedTotal;
                bVal = b.adjustedTotal;
            } else if (sortConfig.key === 'invoiceDate') {
                aVal = new Date(a.invoiceDate || a.InvoiceDate || 0).getTime();
                bVal = new Date(b.invoiceDate || b.InvoiceDate || 0).getTime();
            } else {
                aVal = a[sortConfig.key] || a[sortConfig.key.charAt(0).toUpperCase() + sortConfig.key.slice(1)];
                bVal = b[sortConfig.key] || b[sortConfig.key.charAt(0).toUpperCase() + sortConfig.key.slice(1)];
                if (typeof aVal === 'string') aVal = aVal.toLowerCase();
                if (typeof bVal === 'string') bVal = bVal.toLowerCase();
            }

            if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
            if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
    }, [invoices, searchQuery, dateRange, sortConfig]);

    // --- KPI METRICS ---
    const summary = useMemo(() => {
        const result = filteredAndSortedInvoices.reduce((acc, inv) => ({
            totalInvoices: acc.totalInvoices + 1,
            totalRevenue: acc.totalRevenue + inv.adjustedTotal,
            totalCashReceived: acc.totalCashReceived + (inv.cashReceived || 0),
            totalChangeGiven: acc.totalChangeGiven + (inv.changeGiven || 0),
            totalReturnsAmount: acc.totalReturnsAmount + (inv.totalReturnsAmount || 0),
            remainingCash: acc.remainingCash + ((inv.cashReceived || 0) - (inv.changeGiven || 0))
        }), { 
            totalInvoices: 0, 
            totalRevenue: 0, 
            totalCashReceived: 0,
            totalChangeGiven: 0,
            totalReturnsAmount: 0,
            remainingCash: 0
        });
        
        result.remainingCash = result.remainingCash - result.totalReturnsAmount;
        
        return result;
    }, [filteredAndSortedInvoices]);

    // --- SORT HANDLING ---
    const handleSort = (key) => {
        let direction = 'asc';
        if (sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const renderSortIcon = (columnKey) => {
        if (sortConfig.key !== columnKey) return <ArrowUpDown size={14} className="inline opacity-30 group-hover:opacity-100 transition-opacity ml-1" />;
        return sortConfig.direction === 'asc' 
            ? <ChevronUp size={14} className="inline ml-1 text-orange-500" />
            : <ChevronDown size={14} className="inline ml-1 text-orange-500" />;
    };

    // --- EXPORT FUNCTIONS ---
    const exportToExcel = () => {
        if (filteredAndSortedInvoices.length === 0) return alert("No data to export!");
        
        setTimeout(() => {
            const dataToExport = filteredAndSortedInvoices.map(inv => ({
                "Date": new Date(inv.invoiceDate || inv.InvoiceDate).toLocaleDateString(),
                "Invoice No": inv.invoiceNo || inv.InvoiceNo,
                "Customer Name": inv.customerName || inv.CustomerName || 'Guest',
                "Contact": inv.customerContact || inv.CustomerContact || 'N/A',
                "Cash Received (Rs)": inv.cashReceived || 0,
                "Change Return (Rs)": inv.changeGiven || 0,
                "Original Amount (Rs)": inv.originalTotal,
                "Returns (Rs)": inv.totalReturnsAmount || 0,
                "Adjusted Amount (Rs)": inv.adjustedTotal,
                "Has Adjustments": inv.hasReturns ? "Yes" : "No"
            }));
            
            const ws = XLSX.utils.json_to_sheet(dataToExport);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Invoices");
            XLSX.writeFile(wb, `Sales_Report_${new Date().toLocaleDateString()}.xlsx`);
        }, 0);
    };

    const exportToPDF = () => {
        if (filteredAndSortedInvoices.length === 0) return alert("No data to export!");
        
        setTimeout(() => {
            const doc = new jsPDF();
            
            doc.setFont("helvetica", "bold");
            doc.setFontSize(18);
            doc.setTextColor(244, 63, 94);
            doc.text("SALES INVOICE REPORT", 14, 20);
            
            doc.setFontSize(10);
            doc.setTextColor(100);
            const periodText = (dateRange.start && dateRange.end) 
                ? `Period: ${dateRange.start} to ${dateRange.end}` 
                : `Generated on: ${new Date().toLocaleDateString()}`;
            doc.text(periodText, 14, 28);

            const tableData = filteredAndSortedInvoices.map(inv => [
                new Date(inv.invoiceDate || inv.InvoiceDate).toLocaleDateString(),
                inv.invoiceNo || inv.InvoiceNo,
                inv.customerName || inv.CustomerName || 'Guest',
                `Rs. ${inv.adjustedTotal.toLocaleString('en-IN')}`
            ]);

            autoTable(doc, {
                startY: 35,
                head: [['Date', 'Invoice No', 'Customer Name', 'Net Amount']],
                body: tableData,
                theme: 'grid',
                headStyles: { fillColor: [244, 63, 94] }, 
                alternateRowStyles: { fillColor: [255, 241, 242] }, 
                foot: [['', '', 'TOTAL REVENUE:', `Rs. ${summary.totalRevenue.toLocaleString('en-IN')}`]],
                footStyles: { fillColor: [255, 228, 230], textColor: [15, 23, 42], fontStyle: 'bold' } 
            });
            doc.save(`Sales_Report_${new Date().toLocaleDateString()}.pdf`);
        }, 0);
    };

    const downloadSingleInvoicePDF = (inv) => {
        setTimeout(() => {
            const doc = new jsPDF();
            const invoiceNo = inv.invoiceNo || inv.InvoiceNo;
            const subTotal = inv.subTotalAmount ?? inv.SubTotalAmount ?? 0;
            const taxAmount = inv.taxAmount ?? inv.TaxAmount ?? 0;
            const discountAmount = inv.totalDiscountAmount ?? inv.TotalDiscountAmount ?? 0;
            const custName = inv.customerName || inv.CustomerName || 'Guest';
            const custContact = inv.customerContact || inv.CustomerContact || 'N/A';
            const invDate = new Date(inv.invoiceDate || inv.InvoiceDate).toLocaleDateString();
            const cashReceived = inv.cashReceived ?? 0;
            const changeGiven = inv.changeGiven ?? 0;

            doc.setFontSize(26);
            doc.setTextColor(244, 63, 94);
            doc.setFont("helvetica", "bold");
            doc.text("SALES INVOICE", 14, 22);
            
            doc.setFontSize(10);
            doc.setTextColor(100, 100, 100);
            doc.setFont("helvetica", "normal");
            doc.text("Dukes Tech Services POS", 14, 28);
            
            doc.setFontSize(10);
            doc.setTextColor(150, 150, 150);
            doc.text("Invoice No", 140, 20);
            doc.setFontSize(14);
            doc.setTextColor(30, 41, 59);
            doc.setFont("helvetica", "bold");
            doc.text(invoiceNo, 140, 26);
            
            doc.setFontSize(10);
            doc.setTextColor(100, 100, 100);
            doc.setFont("helvetica", "normal");
            doc.text(`Date: ${invDate}`, 140, 32);

            doc.setDrawColor(255, 228, 230);
            doc.setLineWidth(0.5);
            doc.line(14, 38, 196, 38);

            doc.setFontSize(10);
            doc.setTextColor(244, 63, 94);
            doc.setFont("helvetica", "bold");
            doc.text("BILL TO", 14, 48);
            
            doc.setFontSize(12);
            doc.setTextColor(30, 41, 59);
            doc.text(custName, 14, 55);
            
            doc.setFontSize(10);
            doc.setTextColor(100, 100, 100);
            doc.setFont("helvetica", "normal");
            doc.text(`Contact: ${custContact}`, 14, 61);

            const items = inv.items || inv.Items || [];
            const tableData = items.map((item, index) => [
                index + 1,
                item.productName || item.ProductName,
                item.quantity || item.Quantity,
                `Rs. ${(item.price ?? item.Price ?? 0).toFixed(2)}`,
                `Rs. ${(item.taxAmount ?? item.TaxAmount ?? 0).toFixed(2)}`,
                `Rs. ${(item.discount ?? item.Discount ?? 0).toFixed(2)}`,
                `Rs. ${(item.total ?? item.Total ?? 0).toFixed(2)}`
            ]);

            autoTable(doc, {
                startY: 70,
                head: [['#', 'Item Description', 'Qty', 'Unit Price', 'Tax', 'Disc.', 'Total']],
                body: tableData,
                theme: 'grid',
                headStyles: { fillColor: [244, 63, 94], textColor: [255, 255, 255], fontStyle: 'bold' },
                styles: { fontSize: 8, textColor: [50, 50, 50], cellPadding: 3 },
                alternateRowStyles: { fillColor: [255, 241, 242] },
                columnStyles: { 0: { halign: 'center', cellWidth: 8 }, 6: { halign: 'right', fontStyle: 'bold' } }
            });

            let currentY = doc.lastAutoTable.finalY + 10;
            
            doc.setFontSize(10);
            doc.setTextColor(100, 100, 100);
            doc.setFont("helvetica", "bold");
            doc.text("PAYMENT DETAILS", 14, currentY);
            
            currentY += 6;
            doc.setFontSize(10);
            doc.setTextColor(100, 100, 100);
            doc.setFont("helvetica", "normal");
            doc.text("Cash Received", 14, currentY);
            doc.setTextColor(30, 41, 59);
            doc.text(`Rs. ${cashReceived.toFixed(2)}`, 196, currentY, { align: 'right' });
            
            currentY += 6;
            doc.setTextColor(100, 100, 100);
            doc.text("Change Returned", 14, currentY);
            doc.setTextColor(239, 68, 68);
            doc.text(`Rs. ${changeGiven.toFixed(2)}`, 196, currentY, { align: 'right' });
            
            currentY += 10;
            doc.setDrawColor(255, 228, 230);
            doc.setLineWidth(0.5);
            doc.line(14, currentY, 196, currentY);
            
            currentY += 8;
            doc.setFontSize(10);
            doc.setTextColor(100, 100, 100);
            doc.setFont("helvetica", "normal");
            doc.text("Subtotal", 140, currentY);
            doc.setTextColor(30, 41, 59);
            doc.text(`Rs. ${subTotal.toFixed(2)}`, 196, currentY, { align: 'right' });
            
            currentY += 6;
            doc.setTextColor(100, 100, 100);
            doc.text("Total Tax", 140, currentY);
            doc.setTextColor(30, 41, 59);
            doc.text(`Rs. ${taxAmount.toFixed(2)}`, 196, currentY, { align: 'right' });

            currentY += 6;
            doc.setTextColor(100, 100, 100);
            doc.text("Total Discount", 140, currentY);
            doc.setTextColor(30, 41, 59);
            doc.text(`Rs. ${discountAmount.toFixed(2)}`, 196, currentY, { align: 'right' });

            currentY += 8;
            doc.setFontSize(12);
            doc.setFont("helvetica", "bold");
            doc.setTextColor(244, 63, 94);
            doc.text("ORIGINAL TOTAL", 140, currentY);
            doc.text(`Rs. ${inv.originalTotal.toFixed(2)}`, 196, currentY, { align: 'right' });

            if (inv.hasReturns) {
                currentY += 8;
                doc.setTextColor(249, 115, 22);
                doc.text("ADJUSTED TOTAL", 140, currentY);
                doc.text(`Rs. ${inv.adjustedTotal.toFixed(2)}`, 196, currentY, { align: 'right' });
                
                currentY += 6;
                doc.setFontSize(8);
                doc.setTextColor(150, 150, 150);
                doc.setFont("helvetica", "normal");
                doc.text("(Includes Returns/Exchanges)", 196, currentY, { align: 'right' });
            }

            doc.save(`${invoiceNo}.pdf`);
        }, 0);
    };

    // ==========================================
    // RENDER
    // ==========================================
    return (
        <div className="h-full font-['Inter',sans-serif] flex flex-col">
            <div className="flex-1 overflow-auto">
                <div className="min-h-full py-10 px-4 sm:px-6 lg:px-8 bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-rose-100 via-rose-50 to-orange-100 relative overflow-hidden">
                    
                    {/* Background Blobs */}
                    <div className="absolute top-0 left-0 w-96 h-96 bg-rose-300 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob pointer-events-none"></div>
                    <div className="absolute top-0 right-0 w-96 h-96 bg-orange-300 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-2000 pointer-events-none"></div>

                    {/* Clock */}
                    <div className="absolute top-0 right-0 hidden sm:flex items-center gap-2 font-bold text-sm bg-white/60 backdrop-blur-md px-5 py-2.5 rounded-bl-3xl border-b border-l border-white/50 shadow-sm z-20 text-rose-700">
                        <Clock size={16} />
                        <LiveClock format="full" />
                    </div>

                    <div className="max-w-7xl mx-auto relative z-10 space-y-8">
                        
                        {/* Header Area */}
                        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 mt-6 sm:mt-0">
                            <div>
                                <h1 className="text-4xl sm:text-5xl font-black text-black tracking-tight drop-shadow-sm flex items-center gap-3">
                                    <Receipt className="w-10 h-10 text-rose-600 hidden sm:block" />
                                    Sales <span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-500 to-orange-500">Invoices</span>
                                </h1>
                                <p className="text-black text-sm sm:text-base font-bold mt-2 bg-white/60 inline-block px-4 py-1.5 rounded-lg backdrop-blur-md border border-white/60 shadow-sm">
                                    Manage sales history, view transactions, and generate reports.
                                </p>
                            </div>
                            <div className="sm:hidden flex items-center gap-2 font-bold text-xs bg-white/60 backdrop-blur-md px-4 py-2 rounded-xl border border-white/50 shadow-sm w-full justify-center text-rose-700">
                                <Clock size={16} />
                                <LiveClock format="timeOnly" />
                            </div>
                        </div>

                        {/* Summary Counters (KPIs) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                            <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-rose-500/30 flex items-center gap-4 hover:shadow-xl transition-all duration-300">
                                <div className="p-4 bg-gradient-to-br from-rose-500 to-orange-500 text-white rounded-2xl shadow-inner"><Receipt className="w-8 h-8" /></div>
                                <div>
                                    <p className="text-xs font-bold text-black uppercase tracking-wider">Total Invoices</p>
                                    <p className="text-3xl font-black text-black">{summary.totalInvoices}</p>
                                </div>
                            </div>
                            <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-rose-500/30 flex items-center gap-4 hover:shadow-xl transition-all duration-300">
                                <div className="p-4 bg-gradient-to-br from-orange-400 to-rose-500 text-white rounded-2xl shadow-inner">
                                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08-.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-black uppercase tracking-wider">Total Revenue</p>
                                    <p className="text-3xl font-black text-rose-600">Rs. {summary.totalRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                                </div>
                            </div>
                            <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-rose-500/30 flex items-center gap-4 hover:shadow-xl transition-all duration-300">
                                <div className="p-4 bg-gradient-to-br from-green-500 to-emerald-600 text-white rounded-2xl shadow-inner">
                                    <Banknote className="w-8 h-8" />
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-black uppercase tracking-wider">Total Cash Received</p>
                                    <p className="text-3xl font-black text-green-600">Rs. {summary.totalCashReceived.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                                </div>
                            </div>
                            <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-rose-500/30 flex items-center gap-4 hover:shadow-xl transition-all duration-300">
                                <div className="p-4 bg-gradient-to-br from-red-500 to-rose-600 text-white rounded-2xl shadow-inner">
                                    <Coins className="w-8 h-8" />
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-black uppercase tracking-wider">Total Change Return</p>
                                    <p className="text-3xl font-black text-red-600">Rs. {summary.totalChangeGiven.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                                </div>
                            </div>
                            <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-rose-500/30 flex items-center gap-4 hover:shadow-xl transition-all duration-300">
                                <div className="p-4 bg-gradient-to-br from-amber-500 to-yellow-600 text-white rounded-2xl shadow-inner">
                                    <RotateCcw className="w-8 h-8" />
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-black uppercase tracking-wider">Total Returns</p>
                                    <p className="text-3xl font-black text-amber-600">Rs. {summary.totalReturnsAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                                </div>
                            </div>
                            <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-rose-500/30 flex items-center gap-4 hover:shadow-xl transition-all duration-300">
                                <div className="p-4 bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-2xl shadow-inner">
                                    <TrendingUp className="w-8 h-8" />
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-black uppercase tracking-wider">Remaining Cash</p>
                                    <p className="text-3xl font-black text-indigo-600">Rs. {summary.remainingCash.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                                </div>
                            </div>
                        </div>

                        {/* Toolbar */}
                        <div className="flex flex-col lg:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-xl p-3 pl-5 rounded-[2rem] shadow-rose-500/30 border border-white">
                            <div className="flex flex-col sm:flex-row gap-4 w-full flex-1">
                                <div className="relative w-full sm:w-80 flex-1">
                                    <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-rose-600" />
                                    <input 
                                        type="text" 
                                        placeholder="Search Invoice No or Customer..." 
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full pl-11 pr-4 py-3.5 bg-rose-50/30 border border-rose-200 rounded-2xl outline-none focus:ring-2 focus:ring-orange-500 text-black placeholder-slate-400 font-bold transition-all shadow-sm"
                                    />
                                </div>
                                
                                <div className="flex items-center gap-2">
                                    <div className="relative">
                                        <input type="date" value={dateRange.start} onChange={(e) => setDateRange({...dateRange, start: e.target.value})} className="pl-4 pr-4 py-3.5 bg-rose-50 border border-rose-200 rounded-2xl outline-none focus:ring-2 focus:ring-orange-500 text-rose-600 font-bold transition-all shadow-sm text-sm" />
                                    </div>
                                    <span className="text-slate-400 font-bold">to</span>
                                    <div className="relative">
                                        <input type="date" value={dateRange.end} onChange={(e) => setDateRange({...dateRange, end: e.target.value})} className="pl-4 pr-4 py-3.5 bg-rose-50 border border-rose-200 rounded-2xl outline-none focus:ring-2 focus:ring-orange-500 text-rose-600 font-bold transition-all shadow-sm text-sm" />
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-3 w-full lg:w-auto">
                                <button onClick={handleRefresh} className="p-3.5 bg-rose-50 border border-rose-200 text-rose-600 hover:text-white hover:border-rose-500 hover:bg-rose-500 rounded-2xl transition-all shadow-sm flex items-center justify-center">
                                    <RefreshCw size={20} className={isRefreshing ? 'animate-spin' : ''} />
                                </button>
                                <button onClick={exportToPDF} className="flex-1 lg:flex-none flex items-center justify-center gap-2 bg-rose-50 border border-rose-200 text-rose-600 hover:text-white hover:border-rose-600 hover:bg-rose-600 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm">
                                    <FileText size={20} /> PDF
                                </button>
                                <button onClick={exportToExcel} className="flex-1 lg:flex-none flex items-center justify-center gap-2 bg-rose-50 border border-rose-200 text-rose-600 hover:text-white hover:border-orange-500 hover:bg-orange-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm">
                                    <FileSpreadsheet size={20} /> Excel
                                </button>
                            </div>
                        </div>

                        {/* Data Table */}
                        <div className="relative group p-1 md:p-1.5 rounded-[2rem] md:rounded-[3rem] bg-gradient-to-br from-rose-500 to-orange-400 shadow-rose-500/30">
                            <div className="bg-white/95 backdrop-blur-xl rounded-[1.8rem] md:rounded-[2.8rem] overflow-hidden border border-white/20 p-2 md:p-6 min-h-[50vh]">
                                <div className="overflow-x-auto custom-scrollbar">
                                    <table className="w-full text-left border-separate border-spacing-y-4 min-w-[800px]">
                                        <thead className="text-black uppercase text-[13px] font-black tracking-[0.15em] px-4">
                                            <tr>
                                                <th className="p-3 pl-6 cursor-pointer group hover:bg-rose-50 transition-colors rounded-l-lg" onClick={() => handleSort('invoiceDate')}>
                                                    Date & Time {renderSortIcon('invoiceDate')}
                                                </th>
                                                <th className="p-3 cursor-pointer group hover:bg-rose-50 transition-colors" onClick={() => handleSort('invoiceNo')}>
                                                    Invoice No {renderSortIcon('invoiceNo')}
                                                </th>
                                                <th className="p-3 cursor-pointer group hover:bg-rose-50 transition-colors" onClick={() => handleSort('customerName')}>
                                                    Customer {renderSortIcon('customerName')}
                                                </th>
                                                <th className="p-3 text-right cursor-pointer group hover:bg-rose-50 transition-colors" onClick={() => handleSort('totalAmount')}>
                                                    Total Amount {renderSortIcon('totalAmount')}
                                                </th>
                                                <th className="p-3 text-center pr-6">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {isLoading ? (
                                                <tr><td colSpan="5" className="text-center py-12 text-slate-400 font-bold">Loading records...</td></tr>
                                            ) : filteredAndSortedInvoices.length === 0 ? (
                                                <tr><td colSpan="5" className="text-center py-12 text-rose-600 font-bold bg-rose-50/50 rounded-xl border border-dashed border-rose-200">No invoices match your criteria.</td></tr>
                                            ) : (
                                                filteredAndSortedInvoices.map((inv) => {
                                                    const invNo = inv.invoiceNo || inv.InvoiceNo || '---';
                                                    const cName = inv.customerName || inv.CustomerName || 'Guest';
                                                    const date = new Date(inv.invoiceDate || inv.InvoiceDate);
                                                    const time = inv.invoiceTime || inv.InvoiceTime; 
                                                    
                                                    return (
                                                        <tr key={inv.invoiceId || inv.InvoiceId} className={`bg-white hover:bg-rose-50/80 shadow-sm border ${inv.hasReturns ? 'border-orange-300 bg-orange-50/30' : 'border-rose-100'} transition-all duration-300 group/row`}>
                                                            <td className="p-4 pl-6 rounded-l-2xl font-bold text-black">
                                                                {date.toLocaleDateString('en-GB')}
                                                                {time && <span className="block text-xs font-medium text-black">{time}</span>}
                                                            </td>
                                                            <td className="p-4 font-black text-rose-600 text-base">
                                                                {invNo}
                                                                {inv.hasReturns && <span className="ml-2 inline-flex items-center gap-1 text-[10px] bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full"><Undo2 size={10}/> Adjusted</span>}
                                                            </td>
                                                            <td className="p-4 font-bold text-black">{cName}</td>
                                                            <td className="p-4 text-right">
                                                                <div className="flex flex-col items-end">
                                                                    <span className={`font-black text-lg ${inv.hasReturns ? 'text-orange-600' : 'text-orange-500'}`}>Rs. {inv.adjustedTotal.toLocaleString('en-IN')}</span>
                                                                    {inv.hasReturns && <span className="text-xs text-rose-400 line-through font-bold">Rs. {inv.originalTotal.toLocaleString('en-IN')}</span>}
                                                                </div>
                                                            </td>
                                                            
                                                            <td className="p-4 pr-6 rounded-r-2xl">
                                                                <div className="flex items-center justify-center gap-2">
                                                                    <button onClick={() => setSelectedInvoice(inv)} className="p-2 bg-rose-50 text-rose-600 hover:bg-rose-100 hover:text-rose-800 rounded-lg transition-colors border border-rose-100" title="View Details">
                                                                        <Eye size={18} />
                                                                    </button>
                                                                    <button onClick={() => downloadSingleInvoicePDF(inv)} className="p-2 bg-rose-50 text-rose-600 hover:bg-orange-100 hover:text-orange-700 rounded-lg transition-colors border border-rose-100" title="Download PDF">
                                                                        <Download size={18} />
                                                                    </button>
                                                                    <button onClick={() => handleDelete(invNo)} className="p-2 bg-rose-50 text-rose-600 hover:bg-red-100 hover:text-red-700 rounded-lg transition-colors border border-rose-100" title="Delete & Restore Stock">
                                                                        <Trash2 size={18} />
                                                                    </button>
                                                                </div>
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

                    </div>
                </div>
            </div>

            {/* View Invoice Modal - EXACT SAME PATTERN AS SalesReturnManagement */}
            {selectedInvoice && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/80 backdrop-blur-sm">
                    <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden animate-fade-in-up">
                        
                        {/* Modal Header */}
                        <div className="sticky top-0 p-4 flex justify-between items-center bg-slate-50/90 backdrop-blur border-b border-slate-100 z-10 rounded-t-3xl">
                            <h2 className="text-lg font-black text-slate-800 flex items-center gap-2">
                                <Receipt size={20} className="text-rose-500"/>
                                {selectedInvoice.invoiceNo || selectedInvoice.InvoiceNo}
                                <button 
                                    onClick={() => handleCopyInvoiceNo(selectedInvoice.invoiceNo || selectedInvoice.InvoiceNo)} 
                                    className="ml-2 p-1.5 hover:bg-rose-100 rounded-lg transition-colors flex items-center gap-1 text-sm font-bold text-slate-500 hover:text-rose-600"
                                    title="Copy Invoice No"
                                >
                                    {isCopied ? <Check size={16} className="text-green-500"/> : <Copy size={16} />}
                                </button>
                                {selectedInvoice.hasReturns && <span className="ml-2 text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded-lg uppercase tracking-wider font-black">Adjusted</span>}
                            </h2>
                            <button onClick={() => setSelectedInvoice(null)} className="p-2 bg-white text-slate-500 hover:text-red-500 hover:bg-red-50 rounded-xl border border-slate-200 transition shadow-sm">
                                <X size={24} />
                            </button>
                        </div>
                        
                        {/* Modal Body with scroll */}
                        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 sm:p-10 bg-white text-slate-800">
                            
                            {/* Invoice Header */}
                            <div className="flex flex-col sm:flex-row justify-between items-start border-b-2 border-rose-500 pb-6 sm:pb-8 mb-6 sm:mb-8 gap-4 sm:gap-0">
                                <div>
                                    <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">SALES INVOICE</h1>
                                    <div className="flex items-center gap-3 mt-1">
                                        <p className="text-rose-500 font-bold tracking-widest text-xs sm:text-sm uppercase">Invoice Record</p>
                                    </div>
                                </div>
                                <div className="sm:text-right flex flex-col items-start sm:items-end">
                                    <p className="font-bold text-slate-500 uppercase text-xs tracking-wider mb-1">Invoice No</p>
                                    <p className="text-xl sm:text-2xl font-black">{selectedInvoice.invoiceNo || selectedInvoice.InvoiceNo}</p>
                                </div>
                            </div>

                            {/* Customer & Date Details */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-12 mb-8 sm:mb-10">
                                <div>
                                    <p className="text-xs font-bold text-rose-400 uppercase tracking-widest mb-2 border-b border-rose-100 pb-1">Customer Details</p>
                                    <h3 className="text-lg sm:text-xl font-bold text-slate-800">{selectedInvoice.customerName || selectedInvoice.CustomerName || 'Guest'}</h3>
                                    <p className="text-slate-500 mt-1 font-medium">{selectedInvoice.customerContact || selectedInvoice.CustomerContact || 'N/A'}</p>
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-rose-400 uppercase tracking-widest mb-2 border-b border-rose-100 pb-1">Date</p>
                                    <h3 className="text-lg sm:text-xl font-bold text-slate-800">{new Date(selectedInvoice.invoiceDate || selectedInvoice.InvoiceDate).toLocaleDateString()}</h3>
                                    <p className="text-slate-500 mt-1 font-medium">{selectedInvoice.invoiceTime || selectedInvoice.InvoiceTime || ''}</p>
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-rose-400 uppercase tracking-widest mb-2 border-b border-rose-100 pb-1">Payment Info</p>
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2">
                                            <div className="p-2 bg-green-100 rounded-lg">
                                                <Banknote className="w-4 h-4 text-green-600" />
                                            </div>
                                            <div>
                                                <p className="text-xs text-slate-500">Cash Received</p>
                                                <p className="font-black text-green-600">Rs. {(selectedInvoice.cashReceived || 0).toLocaleString('en-IN')}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <div className="p-2 bg-red-100 rounded-lg">
                                                <Coins className="w-4 h-4 text-red-600" />
                                            </div>
                                            <div>
                                                <p className="text-xs text-slate-500">Change Return</p>
                                                <p className="font-black text-red-600">Rs. {(selectedInvoice.changeGiven || 0).toLocaleString('en-IN')}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Items Table */}
                            <div className="mb-8 sm:mb-10">
                                <h3 className="text-sm font-black text-rose-600 uppercase tracking-wider mb-3">Items Purchased</h3>
                                <div className="overflow-x-auto custom-scrollbar pb-4">
                                    <table className="w-full text-left border-collapse min-w-[800px]">
                                        <thead>
                                            <tr className="bg-rose-50 text-rose-800 text-xs uppercase tracking-wider">
                                                <th className="p-3 font-black border-y-2 border-rose-200 rounded-l-lg">Product</th>
                                                <th className="p-3 font-black border-y-2 border-rose-200 text-center">Qty</th>
                                                <th className="p-3 font-black border-y-2 border-rose-200 text-right">Unit Price</th>
                                                <th className="p-3 font-black border-y-2 border-rose-200 text-right">Tax</th>
                                                <th className="p-3 font-black border-y-2 border-rose-200 text-right">Discount</th>
                                                <th className="p-3 font-black border-y-2 border-rose-200 text-right rounded-r-lg">Total</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-rose-50">
                                            {(selectedInvoice.items || selectedInvoice.Items || []).map((item, idx) => (
                                                <tr key={idx}>
                                                    <td className="p-4 font-bold text-slate-800">{item.productName || item.ProductName}</td>
                                                    <td className="p-4 text-center font-medium">{item.quantity || item.Quantity}</td>
                                                    <td className="p-4 text-right font-medium">Rs. {(item.price ?? item.Price ?? 0).toLocaleString()}</td>
                                                    <td className="p-4 text-right font-medium text-slate-500">Rs. {(item.taxAmount ?? item.TaxAmount ?? 0).toLocaleString()}</td>
                                                    <td className="p-4 text-right font-medium text-emerald-500">Rs. {(item.discount ?? item.Discount ?? 0).toLocaleString()}</td>
                                                    <td className="p-4 text-right font-black text-rose-600">Rs. {(item.total ?? item.Total ?? 0).toLocaleString()}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* Returns & Exchanges Section */}
                            {selectedInvoice.hasReturns && (
                                <div className="mb-8 sm:mb-10">
                                    <h3 className="text-sm font-black text-orange-600 uppercase tracking-wider mb-3">Adjustments (Returns & Exchanges)</h3>
                                    
                                    {selectedInvoice.linkedReturns.map((ret, rIdx) => {
                                        const hasReturnedItems = ret.Items && ret.Items.length > 0;
                                        const hasExchangedItems = ret.ExchangeItems && ret.ExchangeItems.length > 0;
                                        const isRefund = ret.TotalRefundAmount >= 0;

                                        return (
                                            <div key={rIdx} className="mb-6 last:mb-0 bg-orange-50 p-4 rounded-xl border border-orange-200">
                                                <div className="flex justify-between items-center mb-3 pb-2 border-b border-orange-100">
                                                    <span className="font-bold text-slate-500 text-xs uppercase">Return Note: <span className="text-orange-600">{ret.ReturnNo}</span></span>
                                                    <span className="font-bold text-slate-500 text-xs">{new Date(ret.ReturnDate).toLocaleDateString()}</span>
                                                </div>

                                                {hasReturnedItems && (
                                                    <div className="mb-4">
                                                        <span className="text-xs font-black text-rose-500 uppercase tracking-widest flex items-center gap-1 mb-2"><Undo2 size={12}/> Returned to Store</span>
                                                        <div className="overflow-x-auto">
                                                            <table className="w-full text-left text-sm border border-rose-100 rounded-lg overflow-hidden">
                                                                <thead className="bg-rose-50 text-slate-500 text-[10px] uppercase font-bold">
                                                                    <tr><th className="p-2">Product</th><th className="p-2 text-center">Qty</th><th className="p-2 text-right">Value</th></tr>
                                                                </thead>
                                                                <tbody className="divide-y divide-rose-50 font-bold text-slate-700">
                                                                    {ret.Items.map(i => (
                                                                        <tr key={i.ItemId}>
                                                                            <td className="p-2">{i.ProductName}</td>
                                                                            <td className="p-2 text-center text-rose-600 bg-rose-50/30">{i.ReturnQuantity}</td>
                                                                            <td className="p-2 text-right">Rs. {i.RefundAmount.toFixed(2)}</td>
                                                                        </tr>
                                                                    ))}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    </div>
                                                )}

                                                {hasExchangedItems && (
                                                    <div className="mb-4">
                                                        <span className="text-xs font-black text-emerald-600 uppercase tracking-widest flex items-center gap-1 mb-2"><ArrowRightLeft size={12}/> Given to Customer</span>
                                                        <div className="overflow-x-auto">
                                                            <table className="w-full text-left text-sm border border-emerald-100 rounded-lg overflow-hidden">
                                                                <thead className="bg-emerald-50 text-slate-500 text-[10px] uppercase font-bold">
                                                                    <tr><th className="p-2">Product</th><th className="p-2 text-center">Qty</th><th className="p-2 text-right">Value</th></tr>
                                                                </thead>
                                                                <tbody className="divide-y divide-emerald-50 font-bold text-slate-700">
                                                                    {ret.ExchangeItems.map(i => {
                                                                        const val = (i.Price * i.Quantity) + i.TaxAmount - i.DiscountAmount;
                                                                        return (
                                                                            <tr key={i.ExchangeItemId}>
                                                                                <td className="p-2">{i.ProductName}</td>
                                                                                <td className="p-2 text-center text-emerald-600 bg-emerald-50/30">{i.Quantity}</td>
                                                                                <td className="p-2 text-right">Rs. {val.toFixed(2)}</td>
                                                                            </tr>
                                                                        )
                                                                    })}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    </div>
                                                )}

                                                <div className="flex justify-end pt-2 mt-2">
                                                    <div className={`px-4 py-2 rounded-lg font-black text-sm ${isRefund ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>
                                                        {isRefund ? 'Refund: ' : 'Collected: '} Rs. {Math.abs(ret.TotalRefundAmount).toFixed(2)}
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}

                            {/* Summary */}
                            <div className="flex flex-col lg:flex-row justify-between border-t-2 border-rose-100 pt-6 gap-8">
                                <div className="flex-1"></div>
                                <div className="w-full lg:w-80 space-y-3 shrink-0 bg-slate-50 p-6 rounded-2xl border border-slate-100 self-start">
                                    <div className="flex justify-between text-slate-500 font-bold text-sm">
                                        <span>Subtotal</span>
                                        <span>Rs. {(selectedInvoice.subTotalAmount ?? selectedInvoice.SubTotalAmount ?? 0).toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between text-slate-500 font-bold text-sm">
                                        <span>Total Tax</span>
                                        <span>Rs. {(selectedInvoice.taxAmount ?? selectedInvoice.TaxAmount ?? 0).toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between text-slate-500 font-bold text-sm">
                                        <span>Total Discount</span>
                                        <span className="text-emerald-500">Rs. {(selectedInvoice.totalDiscountAmount ?? selectedInvoice.TotalDiscountAmount ?? 0).toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between text-lg font-black text-slate-800 border-t-2 border-slate-200 pt-3">
                                        <span>Original Total</span>
                                        <span className="text-rose-600">Rs. {selectedInvoice.originalTotal.toLocaleString()}</span>
                                    </div>
                                    
                                    {selectedInvoice.hasReturns && (
                                        <>
                                            <div className="flex justify-between text-slate-500 font-bold text-sm">
                                                <span>Returns</span>
                                                <span className="text-amber-600">- Rs. {selectedInvoice.totalReturnsAmount.toLocaleString()}</span>
                                            </div>
                                            <div className="flex justify-between text-xl font-black text-slate-800 border-t-2 border-slate-200 pt-4 mt-4">
                                                <span>Adjusted Revenue</span>
                                                <span className="text-orange-600">Rs. {selectedInvoice.adjustedTotal.toLocaleString()}</span>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
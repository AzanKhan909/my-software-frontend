// src/components/B2BSaleReturn/B2BSaleReturnDashboard.jsx
import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
    RefreshCw, FileText, FileSpreadsheet, Plus, 
    Edit, Trash2, ChevronUp, ChevronDown, X,
    User, Receipt, Eye, Search, Download,
    Clock, RotateCcw, DollarSign, AlertCircle,
    ChevronLeft, ChevronRight, Copy, CheckCircle, Settings
} from 'lucide-react';
import { 
    getDashboardStats, getAllReturns, getReturnById,
    deleteReturn, completeReturn
} from '../../services/B2BSaleReturnService';
import B2BReturnForm from './B2BReturnForm';
import B2BReturnSettings from './B2BReturnSettings';

// Live Clock Component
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

const B2BSaleReturnDashboard = () => {
    const [showSettings, setShowSettings] = useState(false);
    const [stats, setStats] = useState({
        totalReturns: 0,
        totalRefunded: 0,
        totalGrossReturn: 0,
        pendingReturns: 0,
        currentDateTime: new Date().toISOString()
    });
    const [returns, setReturns] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showReturnForm, setShowReturnForm] = useState(false);
    const [editingReturn, setEditingReturn] = useState(null);
    const [viewReturn, setViewReturn] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isCopied, setIsCopied] = useState(false);
    
    const [sortField, setSortField] = useState('Id');
    const [sortDirection, setSortDirection] = useState('desc');
    
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    useEffect(() => {
        loadData();
        const timer = setInterval(() => {
            setStats(prev => ({ ...prev, currentDateTime: new Date().toISOString() }));
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        setCurrentPage(1);
    }, [returns.length, searchQuery]);

    const loadData = async () => {
        setIsRefreshing(true);
        setLoading(true);
        try {
            const [statsData, returnsData] = await Promise.all([
                getDashboardStats(),
                getAllReturns()
            ]);
            setStats(statsData);
            setReturns(Array.isArray(returnsData) ? returnsData : []);
        } catch (error) {
            console.error('Error loading data:', error);
            setReturns([]);
        } finally {
            setLoading(false);
            setIsRefreshing(false);
        }
    };

    const filteredReturns = useMemo(() => {
        const query = searchQuery.toLowerCase();
        return returns.filter(ret => 
            (ret.ReturnNumber || '').toLowerCase().includes(query) ||
            (ret.InvoiceNumber || '').toLowerCase().includes(query) ||
            (ret.CustomerName || '').toLowerCase().includes(query) ||
            (ret.ReturnStatus || '').toLowerCase().includes(query)
        );
    }, [returns, searchQuery]);

    const sortedReturns = [...filteredReturns].sort((a, b) => {
        let aVal = a[sortField];
        let bVal = b[sortField];
        
        if (sortField === 'ReturnDate') {
            aVal = aVal ? new Date(aVal).getTime() : 0;
            bVal = bVal ? new Date(bVal).getTime() : 0;
        }
        
        if (typeof aVal === 'string') {
            return sortDirection === 'asc' 
                ? (aVal || '').localeCompare(bVal || '')
                : (bVal || '').localeCompare(aVal || '');
        }
        
        aVal = aVal || 0;
        bVal = bVal || 0;
        return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
    });

    const totalPages = Math.ceil(sortedReturns.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentReturns = sortedReturns.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (pageNumber) => setCurrentPage(pageNumber);
    const handleCreateNew = () => { setEditingReturn(null); setShowReturnForm(true); };

    const handleEdit = async (returnItem) => {
        setLoading(true);
        try {
            const fullReturn = await getReturnById(returnItem.Id);
            setEditingReturn(fullReturn);
            setShowReturnForm(true);
        } catch (error) {
            console.error('Error fetching return for edit:', error);
            alert('Error loading return details');
        } finally {
            setLoading(false);
        }
    };

    const handleView = async (returnItem) => {
        setLoading(true);
        try {
            const fullReturn = await getReturnById(returnItem.Id);
            setViewReturn(fullReturn);
        } catch (error) {
            console.error('Error fetching return for view:', error);
            alert('Error loading return details');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this return record? This action cannot be undone.')) return;
        try {
            await deleteReturn(id);
            await loadData();
        } catch (error) {
            alert('Error deleting return record');
        }
    };

    const handleSaveReturn = async (returnData) => {
        setShowReturnForm(false);
        setEditingReturn(null);
        await loadData();
    };

    const handleSort = (field) => {
        if (sortField === field) {
            setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
        } else {
            setSortField(field);
            setSortDirection('asc');
        }
    };

    const SortIcon = ({ field }) => {
        if (sortField !== field) return null;
        return sortDirection === 'asc' 
            ? <ChevronUp size={14} className="text-orange-500" /> 
            : <ChevronDown size={14} className="text-orange-500" />;
    };

    const getStatusBadge = (status) => {
        const statusLower = (status || 'pending').toLowerCase();
        if (statusLower === 'completed') return 'bg-emerald-100 text-emerald-700 border-emerald-200';
        if (statusLower === 'cancelled') return 'bg-rose-100 text-rose-700 border-rose-200';
        return 'bg-orange-100 text-orange-700 border-orange-200';
    };

    // Download single return as PDF
    const downloadSinglePDF = (returnItem) => {
        const doc = new jsPDF();
        doc.setFontSize(22);
        doc.setTextColor(255, 140, 0);
        doc.setFont("helvetica", "bold");
        doc.text("RETURN NOTE", 14, 22);
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.setFont("helvetica", "normal");
        doc.text(`Return #: ${returnItem.ReturnNumber || 'N/A'}`, 14, 32);
        doc.text(`Invoice #: ${returnItem.InvoiceNumber || 'N/A'}`, 14, 39);
        doc.text(`Date: ${returnItem.ReturnDate ? new Date(returnItem.ReturnDate).toLocaleDateString() : 'N/A'}`, 14, 46);
        doc.text(`Customer: ${returnItem.CustomerName || 'N/A'}`, 14, 53);
        doc.text(`Phone: ${returnItem.PhoneNumber || 'N/A'}`, 14, 60);
        doc.text(`Reason: ${returnItem.ReturnReason || '-'}`, 14, 67);
        
        const tableData = (returnItem.Items || []).map(item => [
            item.Description || '-',
            item.ReturnQuantity || 0,
            `Rs. ${(item.UnitPrice || 0).toLocaleString()}`,
            `Rs. ${(item.TotalAmount || 0).toLocaleString()}`
        ]);
        
        autoTable(doc, {
            startY: 75,
            head: [['Item', 'Qty', 'Price', 'Total']],
            body: tableData,
            theme: 'grid',
            headStyles: { fillColor: [255, 140, 0], textColor: [255, 255, 255], fontStyle: 'bold' }
        });
        
        let finalY = doc.lastAutoTable.finalY + 10;
        doc.setFontSize(11);
        doc.text(`Gross Return: Rs. ${(returnItem.GrossReturnAmount || 0).toLocaleString()}`, 14, finalY);
        doc.text(`Refunded: Rs. ${(returnItem.RefundAmount || 0).toLocaleString()}`, 14, finalY + 7);
        doc.text(`Status: ${returnItem.ReturnStatus || 'Pending'}`, 14, finalY + 14);
        
        doc.save(`${returnItem.ReturnNumber || 'Return'}_Return.pdf`);
    };

    const exportToExcel = () => {
        if (!filteredReturns || filteredReturns.length === 0) {
            alert('No data to export!');
            return;
        }
        const exportData = filteredReturns.map(ret => ({
            'Return #': ret.ReturnNumber || '',
            'Invoice #': ret.InvoiceNumber || '',
            'Customer': ret.CustomerName || '',
            'Phone': ret.PhoneNumber || '',
            'Reason': ret.ReturnReason || '',
            'Gross Return': ret.GrossReturnAmount || 0,
            'Refund': ret.RefundAmount || 0,
            'Status': ret.ReturnStatus || 'Pending'
        }));
        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'B2B Returns');
        XLSX.writeFile(wb, `B2B_Returns_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const exportAllToPDF = () => {
        if (!filteredReturns || filteredReturns.length === 0) {
            alert('No data to export!');
            return;
        }
        const doc = new jsPDF('landscape');
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.setFontSize(22);
        doc.setTextColor(255, 140, 0);
        doc.text('B2B Sales Returns Report', pageWidth / 2, 20, { align: 'center' });
        doc.setFontSize(11);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth / 2, 30, { align: 'center' });
        const tableColumn = ['Return #', 'Invoice #', 'Customer', 'Phone', 'Gross Return', 'Refund', 'Status'];
        const tableRows = filteredReturns.map(ret => [
            ret.ReturnNumber || '',
            ret.InvoiceNumber || '',
            ret.CustomerName || '',
            ret.PhoneNumber || '',
            `Rs. ${(ret.GrossReturnAmount || 0).toLocaleString()}`,
            `Rs. ${(ret.RefundAmount || 0).toLocaleString()}`,
            ret.ReturnStatus || 'Pending'
        ]);
        autoTable(doc, {
            head: [tableColumn], body: tableRows, startY: 40, theme: 'grid',
            headStyles: { fillColor: [255, 140, 0], textColor: [255, 255, 255], fontStyle: 'bold' },
            alternateRowStyles: { fillColor: [255, 237, 213] }
        });
        doc.save(`B2B_Returns_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    const handleCopyReturnNo = (text) => {
        navigator.clipboard.writeText(text);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
    };

    return (
        <div className="h-full font-['Inter',sans-serif] flex flex-col">
            <div className="flex-1 overflow-auto">
                {showReturnForm ? (
                    <B2BReturnForm
                        returnItem={editingReturn}
                        onSave={handleSaveReturn}
                        onClose={() => { setShowReturnForm(false); setEditingReturn(null); }}
                    />
                ) : (
                    <div className="min-h-full py-10 px-4 sm:px-6 lg:px-8 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-orange-100 via-slate-50 to-amber-100 relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-96 h-96 bg-orange-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none"></div>
                        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none"></div>
                        <div className="absolute -bottom-8 left-20 w-72 h-72 bg-orange-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000 pointer-events-none"></div>

                        <div className="absolute top-0 right-0 hidden sm:flex items-center gap-2 text-orange-700 font-bold text-sm bg-white/60 backdrop-blur-md px-5 py-2.5 rounded-bl-3xl border-b border-l border-white/50 shadow-sm z-20">
                            <Clock size={16} />
                            <LiveClock format="full" />
                        </div>

                        <div className="max-w-7xl mx-auto relative z-10 space-y-8 animate-fade-in-up">
                            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 mt-6 sm:mt-0">
                                <div>
                                    <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight drop-shadow-sm">
                                        B2B Sale <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-amber-600">Returns</span>
                                    </h1>
                                    <p className="text-black text-sm sm:text-base font-bold mt-2 bg-white/40 inline-block px-3 py-1 rounded-lg backdrop-blur-sm border border-white/40">
                                        Process B2B sale returns, manage refunds, and track credit notes.
                                    </p>
                                </div>
                                <div className="sm:hidden flex items-center gap-2 text-orange-700 font-bold text-xs bg-white/60 backdrop-blur-md px-4 py-2 rounded-xl border border-white/50 shadow-sm w-full justify-center">
                                    <Clock size={16} />
                                    <LiveClock format="timeOnly" />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className="p-3.5 bg-gradient-to-br from-orange-400 to-amber-500 text-white rounded-2xl shadow-inner"><RotateCcw size={24} /></div>
                                    <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Returns</p><p className="text-2xl font-black text-slate-800">{stats.totalReturns || 0}</p></div>
                                </div>
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className="p-3.5 bg-gradient-to-br from-emerald-400 to-teal-500 text-white rounded-2xl shadow-inner"><DollarSign size={24} /></div>
                                    <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Gross Return</p><p className="text-2xl font-black text-slate-800">Rs. {(stats.totalGrossReturn || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p></div>
                                </div>
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className="p-3.5 bg-gradient-to-br from-purple-400 to-violet-500 text-white rounded-2xl shadow-inner"><DollarSign size={24} /></div>
                                    <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Refunded</p><p className="text-2xl font-black text-slate-800">Rs. {(stats.totalRefunded || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p></div>
                                </div>
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className="p-3.5 bg-gradient-to-br from-orange-500 to-red-400 text-white rounded-2xl shadow-inner"><AlertCircle size={24} /></div>
                                    <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pending Returns</p><p className="text-2xl font-black text-slate-800">{stats.pendingReturns || 0}</p></div>
                                </div>
                            </div>

                            <div className="flex flex-col xl:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-xl p-3 pl-5 rounded-[2rem] shadow-xl shadow-orange-900/5 border border-white">
                                <div className="relative w-full xl:w-96 flex-1">
                                    <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-orange-500" />
                                    <input type="text" placeholder="Search by Return #, Invoice #, Customer, or Status..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full pl-11 pr-4 py-3.5 bg-white/50 border border-orange-100 rounded-2xl outline-none focus:ring-2 focus:ring-orange-400 text-slate-800 placeholder-slate-400 font-bold transition-all shadow-sm" />
                                </div>
                                <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
                                    <div className="flex gap-2 w-full sm:w-auto">
                                        <button onClick={loadData} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-orange-600 hover:text-white hover:border-orange-500 hover:bg-orange-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-orange-500/20">
                                            <RefreshCw size={20} className={isRefreshing ? 'animate-spin' : ''} /> <span className="sm:hidden">Refresh</span>
                                        </button>
                                        <button onClick={() => setShowSettings(true)} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-orange-600 hover:text-white hover:border-orange-500 hover:bg-orange-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-orange-500/20" title="B2B Return Settings">
    <Settings size={20} /> <span className="sm:hidden">Settings</span>
</button>
                                        <button onClick={exportAllToPDF} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-rose-600 hover:text-white hover:border-rose-500 hover:bg-rose-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-rose-500/20">
                                            <FileText size={20} /> <span className="sm:hidden">PDF</span>
                                        </button>
                                        <button onClick={exportToExcel} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-emerald-600 hover:text-white hover:border-emerald-500 hover:bg-emerald-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-emerald-500/20">
                                            <FileSpreadsheet size={20} /> <span className="sm:hidden">Excel</span>
                                        </button>
                                    </div>
                                    <button onClick={handleCreateNew} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white px-8 py-3.5 rounded-2xl font-black shadow-lg shadow-orange-500/30 transform hover:-translate-y-1 transition-all duration-300">
                                        <Plus size={22} strokeWidth={2.5} /> Create Return
                                    </button>
                                </div>
                            </div>

                            <div className="relative group p-1 md:p-1.5 rounded-[2rem] md:rounded-[3rem] bg-gradient-to-br from-orange-400 via-amber-500 to-orange-600 shadow-2xl">
                                <div className="bg-white/95 backdrop-blur-xl rounded-[1.8rem] md:rounded-[2.8rem] overflow-hidden border border-white/20">
                                    <div className="hidden lg:block overflow-x-auto custom-scrollbar">
                                        <table className="w-full text-left border-separate border-spacing-y-4 px-8 py-4">
                                            <thead className="text-orange-700 uppercase text-[11px] font-black tracking-[0.15em]">
                                                <tr>
                                                    <th className="p-3 cursor-pointer hover:bg-orange-500/10 transition-colors" onClick={() => handleSort('ReturnNumber')}><div className="flex items-center gap-2">Return Info <SortIcon field="ReturnNumber" /></div></th>
                                                    <th className="p-3 cursor-pointer hover:bg-orange-500/10 transition-colors" onClick={() => handleSort('InvoiceNumber')}><div className="flex items-center gap-2">Invoice # <SortIcon field="InvoiceNumber" /></div></th>
                                                    <th className="p-3 cursor-pointer hover:bg-orange-500/10 transition-colors" onClick={() => handleSort('CustomerName')}><div className="flex items-center gap-2">Customer <SortIcon field="CustomerName" /></div></th>
                                                    <th className="p-3 text-right cursor-pointer hover:bg-orange-500/10 transition-colors" onClick={() => handleSort('RefundAmount')}><div className="flex items-center justify-end gap-2">Refund <SortIcon field="RefundAmount" /></div></th>
                                                    <th className="p-3 text-center">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {currentReturns.length === 0 ? (
                                                    <tr><td colSpan="5" className="p-20 text-center"><div className="inline-block p-8 rounded-full bg-orange-50 text-orange-300"><RotateCcw size={80} /></div><p className="text-black font-bold tracking-widest uppercase text-sm mt-4">No returns found</p></td></tr>
                                                ) : (
                                                    currentReturns.map((returnItem) => (
                                                        <tr key={returnItem.Id} className="group/row bg-white hover:bg-orange-50/40 shadow-sm border border-slate-100 transition-all duration-300">
                                                            <td className="p-3 rounded-l-2xl"><div className="flex items-center gap-3"><div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center text-white font-black shadow-md group-hover/row:scale-110 transition-transform shrink-0"><RotateCcw className="w-5 h-5" /></div><div><span className="block text-xs font-bold text-orange-600 font-mono tracking-tight mb-0.5">#{returnItem.ReturnNumber || 'N/A'}</span><span className="block font-extrabold text-black text-xs">{returnItem.Items?.length || 0} Items</span></div></div></td>
                                                            <td className="p-3"><span className="font-mono text-sm font-bold text-slate-700">{returnItem.InvoiceNumber || 'N/A'}</span></td>
                                                            <td className="p-3"><div className="space-y-0.5"><div className="flex items-center gap-1.5 font-extrabold text-black text-sm"><User className="w-4 h-4 text-orange-500 shrink-0"/> {returnItem.CustomerName || 'N/A'}</div><div className="text-xs text-black font-semibold ml-5.5">{returnItem.PhoneNumber || 'N/A'}</div></div></td>
                                                            <td className="p-3 text-right"><div className="text-sm font-black text-emerald-600 whitespace-nowrap">Rs. {(returnItem.RefundAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div></td>
                                                            <td className="p-3 rounded-r-2xl text-center"><div className="flex justify-center gap-1.5">
                                                                <button onClick={() => handleView(returnItem)} title="View Return" className="p-2 bg-slate-50 text-slate-600 rounded-lg hover:bg-slate-600 hover:text-white transition-colors"><Eye className="w-4 h-4"/></button>
                                                                <button onClick={() => downloadSinglePDF(returnItem)} title="Download PDF" className="p-2 bg-orange-50 text-orange-600 rounded-lg hover:bg-orange-600 hover:text-white transition-colors"><Download className="w-4 h-4"/></button>
                                                                <button onClick={() => handleEdit(returnItem)} title="Edit Return" className="p-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-600 hover:text-white transition-colors"><Edit className="w-4 h-4"/></button>
                                                                <button onClick={() => handleDelete(returnItem.Id)} title="Delete Return" className="p-2 bg-rose-50 text-rose-500 rounded-lg hover:bg-rose-600 hover:text-white transition-colors"><Trash2 className="w-4 h-4"/></button>
                                                            </div></td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Mobile View */}
                                    <div className="lg:hidden p-4 space-y-4">
                                        {currentReturns.length === 0 ? (
                                            <div className="p-20 text-center"><RotateCcw size={80} className="mx-auto text-orange-300 mb-4" /><p className="text-black font-bold">No returns found</p></div>
                                        ) : (
                                            currentReturns.map((returnItem) => (
                                                <div key={returnItem.Id} className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-lg space-y-4">
                                                    <div className="flex items-center gap-4 border-b border-slate-50 pb-4">
                                                        <div className="h-12 w-12 rounded-xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center text-white shadow-lg shrink-0"><RotateCcw className="w-6 h-6" /></div>
                                                        <div className="flex-1">
                                                            <span className="block text-xs font-bold text-orange-600 font-mono">#{returnItem.ReturnNumber || 'N/A'}</span>
                                                            <span className="text-xs text-slate-500">Inv: {returnItem.InvoiceNumber || 'N/A'}</span>
                                                            <h3 className="font-extrabold text-slate-800 text-base">{returnItem.CustomerName || 'N/A'}</h3>
                                                        </div>
                                                        <span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full font-black border ${getStatusBadge(returnItem.ReturnStatus)}`}>{returnItem.ReturnStatus || 'Pending'}</span>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-2 text-sm bg-slate-50 p-3 rounded-xl border border-slate-100">
                                                        <div className="space-y-1"><p className="text-[9px] uppercase font-black text-slate-400">Gross Return</p><p className="font-black text-slate-800">Rs. {(returnItem.GrossReturnAmount || 0).toLocaleString('en-IN')}</p></div>
                                                        <div className="space-y-1 text-right"><p className="text-[9px] uppercase font-black text-slate-400">Refund</p><p className="font-black text-emerald-600">Rs. {(returnItem.RefundAmount || 0).toLocaleString('en-IN')}</p></div>
                                                    </div>
                                                    <div className="grid grid-cols-4 gap-2 pt-3 border-t border-slate-50">
                                                        <button onClick={() => handleView(returnItem)} className="flex justify-center p-2.5 bg-slate-50 text-slate-600 rounded-xl hover:bg-slate-600 hover:text-white"><Eye className="w-5 h-5"/></button>
                                                        <button onClick={() => downloadSinglePDF(returnItem)} className="flex justify-center p-2.5 bg-orange-50 text-orange-600 rounded-xl hover:bg-orange-600 hover:text-white"><Download className="w-5 h-5"/></button>
                                                        <button onClick={() => handleEdit(returnItem)} className="flex justify-center p-2.5 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white"><Edit className="w-5 h-5"/></button>
                                                        <button onClick={() => handleDelete(returnItem.Id)} className="flex justify-center p-2.5 bg-rose-50 text-rose-500 rounded-xl hover:bg-rose-600 hover:text-white"><Trash2 className="w-5 h-5"/></button>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>

                                    {totalPages > 1 && (
                                        <div className="flex flex-col sm:flex-row items-center justify-between px-8 py-4 border-t border-orange-50 bg-white/50 gap-4">
                                            <span className="text-sm text-slate-500 font-medium">Showing <span className="font-bold text-orange-700">{indexOfFirstItem + 1}</span> to <span className="font-bold text-orange-700">{Math.min(indexOfLastItem, sortedReturns.length)}</span> of <span className="font-bold text-orange-700">{sortedReturns.length}</span> entries</span>
                                            <div className="flex items-center gap-2">
                                                <button onClick={() => handlePageChange(currentPage - 1)} disabled={currentPage === 1} className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-orange-50 hover:text-orange-600 hover:border-orange-200 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all"><ChevronLeft size={20} /></button>
                                                <div className="hidden sm:flex gap-1">{Array.from({ length: totalPages }, (_, i) => i + 1).map(number => (
                                                    <button key={number} onClick={() => handlePageChange(number)} className={`w-10 h-10 rounded-xl text-sm font-bold transition-all ${currentPage === number ? 'bg-gradient-to-tr from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/30' : 'text-slate-600 hover:bg-orange-50 hover:text-orange-600'}`}>{number}</button>
                                                ))}</div>
                                                <span className="sm:hidden text-sm font-bold text-orange-700 px-2">Page {currentPage} / {totalPages}</span>
                                                <button onClick={() => handlePageChange(currentPage + 1)} disabled={currentPage === totalPages} className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-orange-50 hover:text-orange-600 hover:border-orange-200 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all"><ChevronRight size={20} /></button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {viewReturn && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/80 backdrop-blur-sm">
                    <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-y-auto custom-scrollbar animate-fade-in-up">
                        <div className="sticky top-0 right-0 p-4 flex justify-between items-center bg-slate-50/90 backdrop-blur border-b border-slate-100 z-10 rounded-t-3xl">
                            <h2 className="text-xl font-black text-slate-800">Return Details</h2>
                            <button onClick={() => setViewReturn(null)} className="p-2 bg-white text-slate-500 hover:text-red-500 hover:bg-red-50 rounded-xl border border-slate-200 transition shadow-sm"><X size={24} /></button>
                        </div>
                        <div className="p-6 sm:p-10 bg-white text-slate-800">
                            <div className="flex flex-col sm:flex-row justify-between items-start border-b-2 border-orange-500 pb-6 mb-6 gap-4">
                                <div>
                                    <h1 className="text-3xl font-black text-slate-900">RETURN NOTE</h1>
                                    <p className="text-orange-600 font-bold text-sm uppercase">#{viewReturn.ReturnNumber || 'N/A'}</p>
                                </div>
                                <div className="sm:text-right">
                                    <p className="text-slate-500 text-sm">Invoice: <span className="font-bold">{viewReturn.InvoiceNumber || 'N/A'}</span></p>
                                    <p className="text-slate-500 text-sm">Date: {viewReturn.ReturnDate ? new Date(viewReturn.ReturnDate).toLocaleDateString() : 'N/A'}</p>
                                    <span className={`inline-block text-[10px] uppercase tracking-wider px-3 py-1 rounded-full font-black border mt-2 ${getStatusBadge(viewReturn.ReturnStatus)}`}>{viewReturn.ReturnStatus || 'Pending'}</span>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-6 mb-6">
                                <div>
                                    <p className="text-xs font-bold text-orange-600 uppercase mb-2">Customer</p>
                                    <p className="font-bold">{viewReturn.CustomerName || 'N/A'}</p>
                                    <p className="text-slate-500">{viewReturn.PhoneNumber || 'N/A'}</p>
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-orange-600 uppercase mb-2">Reason</p>
                                    <p>{viewReturn.ReturnReason || '-'}</p>
                                    <p className="text-slate-500 text-sm mt-1">Refund Method: {viewReturn.RefundMethod || '-'}</p>
                                </div>
                            </div>
                            <div className="overflow-x-auto mb-6">
                                <table className="w-full text-left">
                                    <thead className="bg-orange-50 text-orange-700 text-xs uppercase">
                                        <tr>
                                            <th className="p-3">Item</th>
                                            <th className="p-3 text-center">Qty</th>
                                            <th className="p-3 text-right">Price</th>
                                            <th className="p-3 text-right">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {viewReturn.Items?.map((item, idx) => (
                                            <tr key={idx}>
                                                <td className="p-3">{item.Description || 'N/A'}</td>
                                                <td className="p-3 text-center">{item.ReturnQuantity || 0}</td>
                                                <td className="p-3 text-right">Rs. {(item.UnitPrice || 0).toLocaleString()}</td>
                                                <td className="p-3 text-right font-bold">Rs. {(item.TotalAmount || 0).toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <div className="flex justify-end">
                                <div className="w-80 space-y-2 bg-slate-50 p-5 rounded-xl">
                                    <div className="flex justify-between">
                                        <span>Gross Return:</span>
                                        <span className="font-bold">Rs. {(viewReturn.GrossReturnAmount || 0).toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between text-emerald-600">
                                        <span>Refunded:</span>
                                        <span className="font-bold">- Rs. {(viewReturn.RefundAmount || 0).toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between border-t pt-2 text-lg font-black">
                                        <span>Adjusted:</span>
                                        <span>Rs. {((viewReturn.GrossReturnAmount || 0) - (viewReturn.RefundAmount || 0)).toLocaleString()}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {showSettings && <B2BReturnSettings onClose={() => setShowSettings(false)} />}
        </div>
    );
};

export default B2BSaleReturnDashboard;
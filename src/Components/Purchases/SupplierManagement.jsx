import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
    RefreshCw, FileText, FileSpreadsheet, Plus, 
    Edit, Trash2, ChevronUp, ChevronDown, X,
    User, Phone, Mail, MapPin, Building, Search,
    Clock, Users, DollarSign, AlertCircle, TrendingUp,
    ChevronLeft, ChevronRight, Eye, Save, ArrowLeft,
    RotateCcw, Download, Calendar, Receipt, CreditCard,
    Wallet, BadgeCheck, History, Target, Store, Truck
} from 'lucide-react';
import { 
    getAllSuppliers, getSupplierStats, getSupplierById,
    createSupplier, updateSupplier, deleteSupplier, getSupplierTransactions
} from '../../services/SupplierService';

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

const SupplierManagement = () => {
    const [supplierType, setSupplierType] = useState('Inventory'); // 'Inventory' or 'B2B'
    const [stats, setStats] = useState({
        totalSuppliers: 0,
        activeSuppliers: 0,
        totalOutstanding: 0,
        totalPurchases: 0,
        totalPaid: 0,
        inventoryCount: 0,
        b2bCount: 0
    });
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showSupplierForm, setShowSupplierForm] = useState(false);
    const [editingSupplier, setEditingSupplier] = useState(null);
    const [viewSupplier, setViewSupplier] = useState(null);
    const [supplierTransactions, setSupplierTransactions] = useState({ 
        transactions: [], 
        inventoryPurchases: [], 
        b2bPurchases: [], 
        returns: [] 
    });
    const [searchQuery, setSearchQuery] = useState('');
    const [isRefreshing, setIsRefreshing] = useState(false);
    
    const [sortField, setSortField] = useState('Name');
    const [sortDirection, setSortDirection] = useState('asc');
    
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    useEffect(() => {
        loadData();
    }, [supplierType]);

    useEffect(() => {
        setCurrentPage(1);
    }, [suppliers.length, searchQuery]);

    const loadData = async () => {
        setIsRefreshing(true);
        setLoading(true);
        try {
            const [statsData, suppliersData] = await Promise.all([
                getSupplierStats(supplierType),
                getAllSuppliers(supplierType)
            ]);
            setStats(statsData);
            setSuppliers(Array.isArray(suppliersData) ? suppliersData : []);
        } catch (error) {
            console.error('Error loading data:', error);
            setSuppliers([]);
        } finally {
            setLoading(false);
            setIsRefreshing(false);
        }
    };

    const filteredSuppliers = useMemo(() => {
        const query = searchQuery.toLowerCase();
        return suppliers.filter(supplier => 
            (supplier.Name || '').toLowerCase().includes(query) ||
            (supplier.Phone || '').toLowerCase().includes(query) ||
            (supplier.Email || '').toLowerCase().includes(query) ||
            (supplier.Company || '').toLowerCase().includes(query) ||
            (supplier.City || '').toLowerCase().includes(query)
        );
    }, [suppliers, searchQuery]);

    const sortedSuppliers = [...filteredSuppliers].sort((a, b) => {
        let aVal = a[sortField] || '';
        let bVal = b[sortField] || '';
        
        if (sortField === 'TotalPurchases' || sortField === 'OutstandingBalance' || sortField === 'TotalPaid') {
            aVal = aVal || 0;
            bVal = bVal || 0;
        }
        
        if (typeof aVal === 'string') {
            return sortDirection === 'asc' 
                ? aVal.localeCompare(bVal)
                : bVal.localeCompare(aVal);
        }
        
        return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
    });

    const totalPages = Math.ceil(sortedSuppliers.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentSuppliers = sortedSuppliers.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (pageNumber) => setCurrentPage(pageNumber);
    const handleCreateNew = () => { 
        setEditingSupplier(null); 
        setShowSupplierForm(true); 
    };

    const handleEdit = (supplier) => {
        setEditingSupplier(supplier);
        setShowSupplierForm(true);
    };

    const handleView = async (supplier) => {
        setLoading(true);
        try {
            const fullSupplier = await getSupplierById(supplier.Id);
            const transactions = await getSupplierTransactions(supplier.Id);
            setViewSupplier(fullSupplier);
            setSupplierTransactions(transactions);
        } catch (error) {
            console.error('Error fetching supplier details:', error);
            alert('Error loading supplier details');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this supplier? This action cannot be undone.')) return;
        try {
            await deleteSupplier(id);
            await loadData();
        } catch (error) {
            alert(error.response?.data?.message || 'Error deleting supplier');
        }
    };

    const handleSaveSupplier = async (supplierData) => {
        try {
            if (editingSupplier?.Id) {
                await updateSupplier(editingSupplier.Id, supplierData);
            } else {
                await createSupplier({ ...supplierData, SupplierType: supplierType });
            }
            setShowSupplierForm(false);
            setEditingSupplier(null);
            await loadData();
        } catch (error) {
            console.error('Error saving supplier:', error);
            alert('Error saving supplier: ' + (error.response?.data?.message || error.message));
        }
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
            ? <ChevronUp size={14} className="text-teal-500" /> 
            : <ChevronDown size={14} className="text-teal-500" />;
    };

    const getStatusBadge = (status) => {
        return status === 'Active' 
            ? 'bg-emerald-100 text-emerald-700 border-emerald-200' 
            : 'bg-slate-100 text-slate-700 border-slate-200';
    };

    const getSupplierTypeBadge = (type) => {
        return type === 'Inventory' 
            ? 'bg-cyan-100 text-cyan-700 border-cyan-200'
            : 'bg-indigo-100 text-indigo-700 border-indigo-200';
    };

    const exportToExcel = () => {
        if (!filteredSuppliers || filteredSuppliers.length === 0) {
            alert('No data to export!');
            return;
        }
        const exportData = filteredSuppliers.map(supplier => ({
            'Name': supplier.Name || '',
            'Phone': supplier.Phone || '',
            'Email': supplier.Email || '',
            'Company': supplier.Company || '',
            'City': supplier.City || '',
            'Type': supplier.SupplierType || supplierType,
            'Total Purchases': supplier.TotalPurchases || 0,
            'Total Paid': supplier.TotalPaid || 0,
            'Outstanding': supplier.OutstandingBalance || 0,
            'Invoices': supplier.InvoiceCount || 0,
            'Returns': supplier.ReturnCount || 0,
            'Status': supplier.Status || 'Active'
        }));
        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, `${supplierType} Suppliers`);
        XLSX.writeFile(wb, `${supplierType}_Suppliers_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const exportAllToPDF = () => {
        if (!filteredSuppliers || filteredSuppliers.length === 0) {
            alert('No data to export!');
            return;
        }
        const doc = new jsPDF('landscape');
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.setFontSize(22);
        doc.setTextColor(13, 148, 136);
        doc.text(`${supplierType} Suppliers Report`, pageWidth / 2, 20, { align: 'center' });
        doc.setFontSize(11);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth / 2, 30, { align: 'center' });
        const tableColumn = ['Name', 'Phone', 'Email', 'Company', 'Purchases', 'Paid', 'Outstanding', 'Status'];
        const tableRows = filteredSuppliers.map(supplier => [
            supplier.Name || '',
            supplier.Phone || '',
            supplier.Email || '',
            supplier.Company || '',
            `Rs. ${(supplier.TotalPurchases || 0).toLocaleString()}`,
            `Rs. ${(supplier.TotalPaid || 0).toLocaleString()}`,
            `Rs. ${(supplier.OutstandingBalance || 0).toLocaleString()}`,
            supplier.Status || 'Active'
        ]);
        autoTable(doc, {
            head: [tableColumn], body: tableRows, startY: 40, theme: 'grid',
            headStyles: { fillColor: [13, 148, 136], textColor: [255, 255, 255], fontStyle: 'bold' },
            alternateRowStyles: { fillColor: [240, 253, 250] }
        });
        doc.save(`${supplierType}_Suppliers_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    if (viewSupplier) {
        return (
            <SupplierDetailView
                supplier={viewSupplier}
                transactions={supplierTransactions}
                onBack={() => setViewSupplier(null)}
                onRefresh={async () => {
                    const fullSupplier = await getSupplierById(viewSupplier.Id);
                    const transactions = await getSupplierTransactions(viewSupplier.Id);
                    setViewSupplier(fullSupplier);
                    setSupplierTransactions(transactions);
                }}
            />
        );
    }

    // Determine gradient colors based on supplier type
    const gradientFrom = supplierType === 'Inventory' ? 'from-cyan-500' : 'from-indigo-500';
    const gradientTo = supplierType === 'Inventory' ? 'to-teal-600' : 'to-purple-600';
    const bgGradient = supplierType === 'Inventory' 
        ? 'from-cyan-100 via-teal-50 to-emerald-100' 
        : 'from-indigo-100 via-purple-50 to-blue-100';
    const textGradient = supplierType === 'Inventory' 
        ? 'from-cyan-600 to-teal-500' 
        : 'from-indigo-600 to-purple-500';
    const blobColor = supplierType === 'Inventory' ? 'bg-cyan-300' : 'bg-indigo-300';
    const blobColor2 = supplierType === 'Inventory' ? 'bg-teal-200' : 'bg-purple-200';
    const blobColor3 = supplierType === 'Inventory' ? 'bg-emerald-200' : 'bg-blue-200';
    const primaryColor = supplierType === 'Inventory' ? 'teal' : 'indigo';
    const primaryHex = supplierType === 'Inventory' ? '#0d9488' : '#4f46e5';

    return (
        <div className="h-full font-['Inter',sans-serif] flex flex-col">
            <div className="flex-1 overflow-auto">
                {showSupplierForm ? (
                    <SupplierForm
                        supplier={editingSupplier}
                        supplierType={supplierType}
                        onSave={handleSaveSupplier}
                        onClose={() => { setShowSupplierForm(false); setEditingSupplier(null); }}
                    />
                ) : (
                    <div className={`min-h-full py-10 px-4 sm:px-6 lg:px-8 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] ${bgGradient} relative overflow-hidden`}>
                        <div className={`absolute top-0 left-0 w-96 h-96 ${blobColor} rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none`}></div>
                        <div className={`absolute top-0 right-0 w-96 h-96 ${blobColor2} rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none`}></div>
                        <div className={`absolute -bottom-8 left-20 w-72 h-72 ${blobColor3} rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000 pointer-events-none`}></div>

                        <div className={`absolute top-0 right-0 hidden sm:flex items-center gap-2 text-${primaryColor}-700 font-bold text-sm bg-white/60 backdrop-blur-md px-5 py-2.5 rounded-bl-3xl border-b border-l border-white/50 shadow-sm z-20`}>
                            <Clock size={16} />
                            <LiveClock format="full" />
                        </div>

                        <div className="max-w-7xl mx-auto relative z-10 space-y-8 animate-fade-in-up">
                            {/* Header with Toggle */}
                            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 mt-6 sm:mt-0">
                                <div>
                                    <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight drop-shadow-sm flex items-center gap-3">
                                        <Store className={`w-10 h-10 text-${primaryColor}-600 hidden sm:block`} />
                                        <span className={`text-transparent bg-clip-text bg-gradient-to-r ${textGradient}`}>
                                            {supplierType}
                                        </span> Suppliers
                                    </h1>
                                    <p className="text-black text-sm sm:text-base font-bold mt-2 bg-white/40 inline-block px-3 py-1 rounded-lg backdrop-blur-sm border border-white/40">
                                        Manage your {supplierType.toLowerCase()} suppliers, track balances, and view transaction history.
                                    </p>
                                </div>
                                
                                {/* Toggle Switch */}
                                <div className="flex items-center gap-3 bg-white/80 backdrop-blur-xl p-1.5 rounded-2xl border border-white shadow-lg">
                                    <button
                                        onClick={() => setSupplierType('Inventory')}
                                        className={`px-6 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
                                            supplierType === 'Inventory'
                                                ? 'bg-gradient-to-r from-cyan-500 to-teal-600 text-white shadow-md shadow-cyan-500/30'
                                                : 'text-slate-600 hover:bg-cyan-50'
                                        }`}
                                    >
                                        <Store size={18} /> Inventory
                                    </button>
                                    <button
                                        onClick={() => setSupplierType('B2B')}
                                        className={`px-6 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
                                            supplierType === 'B2B'
                                                ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-md shadow-indigo-500/30'
                                                : 'text-slate-600 hover:bg-indigo-50'
                                        }`}
                                    >
                                        <Truck size={18} /> B2B
                                    </button>
                                </div>
                            </div>

                            <div className="sm:hidden flex items-center gap-2 text-teal-700 font-bold text-xs bg-white/60 backdrop-blur-md px-4 py-2 rounded-xl border border-white/50 shadow-sm w-full justify-center">
                                <Clock size={16} />
                                <LiveClock format="timeOnly" />
                            </div>

                            {/* Stats Cards */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-5">
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className={`p-3.5 bg-gradient-to-br ${gradientFrom} ${gradientTo} text-white rounded-2xl shadow-inner`}>
                                        <Users size={24} />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Suppliers</p>
                                        <p className="text-2xl font-black text-slate-800">{stats.totalSuppliers || 0}</p>
                                    </div>
                                </div>
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className="p-3.5 bg-gradient-to-br from-emerald-400 to-green-500 text-white rounded-2xl shadow-inner">
                                        <TrendingUp size={24} />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active Suppliers</p>
                                        <p className="text-2xl font-black text-slate-800">{stats.activeSuppliers || 0}</p>
                                    </div>
                                </div>
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className={`p-3.5 bg-gradient-to-br ${supplierType === 'Inventory' ? 'from-cyan-400 to-teal-500' : 'from-indigo-400 to-purple-500'} text-white rounded-2xl shadow-inner`}>
                                        <DollarSign size={24} />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Purchases</p>
                                        <p className="text-2xl font-black text-slate-800">
                                            Rs. {(stats.totalPurchases || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                                        </p>
                                    </div>
                                </div>
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className="p-3.5 bg-gradient-to-br from-green-400 to-emerald-500 text-white rounded-2xl shadow-inner">
                                        <DollarSign size={24} />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Paid</p>
                                        <p className="text-2xl font-black text-slate-800">
                                            Rs. {(stats.totalPaid || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                                        </p>
                                    </div>
                                </div>
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className="p-3.5 bg-gradient-to-br from-amber-400 to-orange-500 text-white rounded-2xl shadow-inner">
                                        <AlertCircle size={24} />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Outstanding</p>
                                        <p className="text-2xl font-black text-slate-800">
                                            Rs. {(stats.totalOutstanding || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Toolbar */}
                            <div className="flex flex-col xl:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-xl p-3 pl-5 rounded-[2rem] shadow-xl shadow-teal-900/5 border border-white">
                                <div className="relative w-full xl:w-96 flex-1">
                                    <Search className={`w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-${primaryColor}-500`} />
                                    <input 
                                        type="text" 
                                        placeholder="Search by Name, Phone, Email, Company, or City..." 
                                        value={searchQuery} 
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className={`w-full pl-11 pr-4 py-3.5 bg-white/50 border border-${primaryColor}-100 rounded-2xl outline-none focus:ring-2 focus:ring-${primaryColor}-400 text-slate-800 placeholder-slate-400 font-bold transition-all shadow-sm`} 
                                    />
                                </div>
                                <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
                                    <div className="flex gap-2 w-full sm:w-auto">
                                        <button 
                                            onClick={loadData} 
                                            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-${primaryColor}-600 hover:text-white hover:border-${primaryColor}-500 hover:bg-${primaryColor}-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-${primaryColor}-500/20`}
                                        >
                                            <RefreshCw size={20} className={isRefreshing ? 'animate-spin' : ''} /> 
                                            <span className="sm:hidden">Refresh</span>
                                        </button>
                                        <button 
                                            onClick={exportAllToPDF} 
                                            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-rose-600 hover:text-white hover:border-rose-500 hover:bg-rose-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-rose-500/20"
                                        >
                                            <FileText size={20} /> <span className="sm:hidden">PDF</span>
                                        </button>
                                        <button 
                                            onClick={exportToExcel} 
                                            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-emerald-600 hover:text-white hover:border-emerald-500 hover:bg-emerald-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-emerald-500/20"
                                        >
                                            <FileSpreadsheet size={20} /> <span className="sm:hidden">Excel</span>
                                        </button>
                                    </div>
                                    <button 
                                        onClick={handleCreateNew} 
                                        className={`w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-r ${gradientFrom} ${gradientTo} hover:from-${primaryColor}-600 hover:to-${primaryColor}-700 text-white px-8 py-3.5 rounded-2xl font-black shadow-lg shadow-${primaryColor}-500/30 transform hover:-translate-y-1 transition-all duration-300`}
                                    >
                                        <Plus size={22} strokeWidth={2.5} /> Add New Supplier
                                    </button>
                                </div>
                            </div>

                            {/* Table */}
                            <div className={`relative group p-1 md:p-1.5 rounded-[2rem] md:rounded-[3rem] bg-gradient-to-br ${supplierType === 'Inventory' ? 'from-cyan-400 via-teal-500 to-cyan-600' : 'from-indigo-400 via-purple-500 to-indigo-600'} shadow-2xl`}>
                                <div className="bg-white/95 backdrop-blur-xl rounded-[1.8rem] md:rounded-[2.8rem] overflow-hidden border border-white/20">
                                    <div className="hidden lg:block overflow-x-auto custom-scrollbar">
                                        <table className="w-full text-left border-separate border-spacing-y-4 px-8 py-4">
                                            <thead className={`text-${primaryColor}-700 uppercase text-[11px] font-black tracking-[0.15em]`}>
                                                <tr>
                                                    <th className="p-3 cursor-pointer hover:bg-teal-500/10 transition-colors" onClick={() => handleSort('Name')}>
                                                        <div className="flex items-center gap-2">Supplier <SortIcon field="Name" /></div>
                                                    </th>
                                                    <th className="p-3 cursor-pointer hover:bg-teal-500/10 transition-colors" onClick={() => handleSort('Phone')}>
                                                        <div className="flex items-center gap-2">Contact <SortIcon field="Phone" /></div>
                                                    </th>
                                                    <th className="p-3 cursor-pointer hover:bg-teal-500/10 transition-colors" onClick={() => handleSort('Company')}>
                                                        <div className="flex items-center gap-2">Company <SortIcon field="Company" /></div>
                                                    </th>
                                                    <th className="p-3 text-right cursor-pointer hover:bg-teal-500/10 transition-colors" onClick={() => handleSort('TotalPurchases')}>
                                                        <div className="flex items-center justify-end gap-2">Purchases <SortIcon field="TotalPurchases" /></div>
                                                    </th>
                                                    <th className="p-3 text-right cursor-pointer hover:bg-teal-500/10 transition-colors" onClick={() => handleSort('TotalPaid')}>
                                                        <div className="flex items-center justify-end gap-2">Paid <SortIcon field="TotalPaid" /></div>
                                                    </th>
                                                    <th className="p-3 text-right cursor-pointer hover:bg-teal-500/10 transition-colors" onClick={() => handleSort('OutstandingBalance')}>
                                                        <div className="flex items-center justify-end gap-2">Outstanding <SortIcon field="OutstandingBalance" /></div>
                                                    </th>
                                                    <th className="p-3 text-center cursor-pointer hover:bg-teal-500/10 transition-colors" onClick={() => handleSort('Status')}>
                                                        <div className="flex items-center justify-center gap-2">Status <SortIcon field="Status" /></div>
                                                    </th>
                                                    <th className="p-3 text-center">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {currentSuppliers.length === 0 ? (
                                                    <tr>
                                                        <td colSpan="8" className="p-20 text-center">
                                                            <div className={`inline-block p-8 rounded-full bg-${primaryColor}-50 text-${primaryColor}-300`}>
                                                                <Store size={80} />
                                                            </div>
                                                            <p className="text-black font-bold tracking-widest uppercase text-sm mt-4">
                                                                No {supplierType.toLowerCase()} suppliers found
                                                            </p>
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    currentSuppliers.map((supplier) => (
                                                        <tr key={supplier.Id} className="group/row bg-white hover:bg-teal-50/40 shadow-sm border border-slate-100 transition-all duration-300">
                                                            <td className="p-3 rounded-l-2xl">
                                                                <div className="flex items-center gap-3">
                                                                    <div className={`h-10 w-10 rounded-xl bg-gradient-to-tr ${gradientFrom} ${gradientTo} flex items-center justify-center text-white font-black shadow-md group-hover/row:scale-110 transition-transform shrink-0`}>
                                                                        <Store className="w-5 h-5" />
                                                                    </div>
                                                                    <div>
                                                                        <button 
                                                                            onClick={() => handleView(supplier)}
                                                                            className={`block text-sm font-extrabold text-black hover:text-${primaryColor}-600 hover:underline transition-colors text-left`}
                                                                        >
                                                                            {supplier.Name}
                                                                        </button>
                                                                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${getSupplierTypeBadge(supplier.SupplierType)}`}>
                                                                            {supplier.SupplierType}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="p-3">
                                                                <div className="space-y-0.5">
                                                                    <div className="flex items-center gap-1.5 text-sm text-slate-700">
                                                                        <Phone size={14} className={`text-${primaryColor}-500`}/> {supplier.Phone}
                                                                    </div>
                                                                    {supplier.Email && (
                                                                        <div className="flex items-center gap-1.5 text-xs text-slate-500">
                                                                            <Mail size={12} /> {supplier.Email}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className="p-3">
                                                                <div className="flex items-center gap-1.5 text-sm text-slate-700">
                                                                    <Building size={14} className={`text-${primaryColor}-500`} />
                                                                    <span>{supplier.Company || '-'}</span>
                                                                </div>
                                                            </td>
                                                            <td className="p-3 text-right">
                                                                <div className="text-sm font-bold text-slate-800">
                                                                    Rs. {(supplier.TotalPurchases || 0).toLocaleString('en-IN')}
                                                                </div>
                                                                <div className="text-[10px] text-slate-400">{supplier.InvoiceCount || 0} invoices</div>
                                                            </td>
                                                            <td className="p-3 text-right">
                                                                <div className="text-sm font-bold text-emerald-600">
                                                                    Rs. {(supplier.TotalPaid || 0).toLocaleString('en-IN')}
                                                                </div>
                                                            </td>
                                                            <td className="p-3 text-right">
                                                                <div className={`text-sm font-bold ${(supplier.OutstandingBalance || 0) > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                                                    Rs. {(supplier.OutstandingBalance || 0).toLocaleString('en-IN')}
                                                                </div>
                                                                {supplier.ReturnCount > 0 && (
                                                                    <div className="text-[10px] text-orange-500">{supplier.ReturnCount} returns</div>
                                                                )}
                                                            </td>
                                                            <td className="p-3 text-center">
                                                                <span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full font-black inline-block shadow-sm whitespace-nowrap border ${getStatusBadge(supplier.Status)}`}>
                                                                    {supplier.Status || 'Active'}
                                                                </span>
                                                            </td>
                                                            <td className="p-3 rounded-r-2xl text-center">
                                                                <div className="flex justify-center gap-1.5">
                                                                    <button onClick={() => handleView(supplier)} title="View Supplier" className="p-2 bg-slate-50 text-slate-600 rounded-lg hover:bg-slate-600 hover:text-white transition-colors">
                                                                        <Eye className="w-4 h-4"/>
                                                                    </button>
                                                                    <button onClick={() => handleEdit(supplier)} title="Edit Supplier" className={`p-2 bg-${primaryColor}-50 text-${primaryColor}-600 rounded-lg hover:bg-${primaryColor}-600 hover:text-white transition-colors`}>
                                                                        <Edit className="w-4 h-4"/>
                                                                    </button>
                                                                    <button onClick={() => handleDelete(supplier.Id)} title="Delete Supplier" className="p-2 bg-rose-50 text-rose-500 rounded-lg hover:bg-rose-600 hover:text-white transition-colors">
                                                                        <Trash2 className="w-4 h-4"/>
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Mobile View */}
                                    <div className="lg:hidden p-4 space-y-4">
                                        {currentSuppliers.length === 0 ? (
                                            <div className="p-20 text-center">
                                                <Store size={80} className={`mx-auto text-${primaryColor}-300 mb-4`} />
                                                <p className="text-black font-bold">No {supplierType.toLowerCase()} suppliers found</p>
                                            </div>
                                        ) : (
                                            currentSuppliers.map((supplier) => (
                                                <div key={supplier.Id} className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-lg space-y-4">
                                                    <div className="flex items-center gap-4 border-b border-slate-50 pb-4">
                                                        <div className={`h-12 w-12 rounded-xl bg-gradient-to-tr ${gradientFrom} ${gradientTo} flex items-center justify-center text-white shadow-lg shrink-0`}>
                                                            <Store className="w-6 h-6" />
                                                        </div>
                                                        <div className="flex-1">
                                                            <button 
                                                                onClick={() => handleView(supplier)}
                                                                className={`font-extrabold text-slate-800 text-base hover:text-${primaryColor}-600 hover:underline text-left`}
                                                            >
                                                                {supplier.Name}
                                                            </button>
                                                            <p className="text-xs text-slate-500">{supplier.Phone}</p>
                                                        </div>
                                                        <span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full font-black border ${getStatusBadge(supplier.Status)}`}>
                                                            {supplier.Status}
                                                        </span>
                                                    </div>
                                                    <div className="grid grid-cols-3 gap-2 text-sm bg-slate-50 p-3 rounded-xl border border-slate-100">
                                                        <div className="space-y-1">
                                                            <p className="text-[9px] uppercase font-black text-slate-400">Purchases</p>
                                                            <p className="font-black text-slate-800">Rs. {(supplier.TotalPurchases || 0).toLocaleString('en-IN')}</p>
                                                        </div>
                                                        <div className="space-y-1 text-center border-x border-slate-200">
                                                            <p className="text-[9px] uppercase font-black text-slate-400">Paid</p>
                                                            <p className="font-black text-emerald-600">Rs. {(supplier.TotalPaid || 0).toLocaleString('en-IN')}</p>
                                                        </div>
                                                        <div className="space-y-1 text-right">
                                                            <p className="text-[9px] uppercase font-black text-slate-400">Outstanding</p>
                                                            <p className={`font-black ${(supplier.OutstandingBalance || 0) > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                                                Rs. {(supplier.OutstandingBalance || 0).toLocaleString('en-IN')}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-50">
                                                        <button onClick={() => handleView(supplier)} className="flex justify-center p-2.5 bg-slate-50 text-slate-600 rounded-xl hover:bg-slate-600 hover:text-white">
                                                            <Eye className="w-5 h-5"/>
                                                        </button>
                                                        <button onClick={() => handleEdit(supplier)} className={`flex justify-center p-2.5 bg-${primaryColor}-50 text-${primaryColor}-600 rounded-xl hover:bg-${primaryColor}-600 hover:text-white`}>
                                                            <Edit className="w-5 h-5"/>
                                                        </button>
                                                        <button onClick={() => handleDelete(supplier.Id)} className="flex justify-center p-2.5 bg-rose-50 text-rose-500 rounded-xl hover:bg-rose-600 hover:text-white">
                                                            <Trash2 className="w-5 h-5"/>
                                                        </button>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>

                                    {totalPages > 1 && (
                                        <div className="flex flex-col sm:flex-row items-center justify-between px-8 py-4 border-t border-teal-50 bg-white/50 gap-4">
                                            <span className="text-sm text-slate-500 font-medium">
                                                Showing <span className={`font-bold text-${primaryColor}-700`}>{indexOfFirstItem + 1}</span> to <span className={`font-bold text-${primaryColor}-700`}>{Math.min(indexOfLastItem, sortedSuppliers.length)}</span> of <span className={`font-bold text-${primaryColor}-700`}>{sortedSuppliers.length}</span> entries
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <button 
                                                    onClick={() => handlePageChange(currentPage - 1)} 
                                                    disabled={currentPage === 1} 
                                                    className={`p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-${primaryColor}-50 hover:text-${primaryColor}-600 hover:border-${primaryColor}-200 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all`}
                                                >
                                                    <ChevronLeft size={20} />
                                                </button>
                                                <div className="hidden sm:flex gap-1">
                                                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(number => (
                                                        <button 
                                                            key={number} 
                                                            onClick={() => handlePageChange(number)} 
                                                            className={`w-10 h-10 rounded-xl text-sm font-bold transition-all ${
                                                                currentPage === number 
                                                                    ? `bg-gradient-to-tr ${gradientFrom} ${gradientTo} text-white shadow-md shadow-${primaryColor}-500/30` 
                                                                    : `text-slate-600 hover:bg-${primaryColor}-50 hover:text-${primaryColor}-600`
                                                            }`}
                                                        >
                                                            {number}
                                                        </button>
                                                    ))}
                                                </div>
                                                <span className={`sm:hidden text-sm font-bold text-${primaryColor}-700 px-2`}>Page {currentPage} / {totalPages}</span>
                                                <button 
                                                    onClick={() => handlePageChange(currentPage + 1)} 
                                                    disabled={currentPage === totalPages} 
                                                    className={`p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-${primaryColor}-50 hover:text-${primaryColor}-600 hover:border-${primaryColor}-200 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all`}
                                                >
                                                    <ChevronRight size={20} />
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

// ==========================================
// SUPPLIER DETAIL VIEW
// ==========================================
const SupplierDetailView = ({ supplier, transactions, onBack, onRefresh }) => {
    const [transactionSearchQuery, setTransactionSearchQuery] = useState('');
    const [transactionSortField, setTransactionSortField] = useState('Date');
    const [transactionSortDirection, setTransactionSortDirection] = useState('desc');
    const [isRefreshing, setIsRefreshing] = useState(false);

    const handleRefresh = async () => {
        setIsRefreshing(true);
        await onRefresh();
        setIsRefreshing(false);
    };

    const handleTransactionSort = (field) => {
        if (transactionSortField === field) {
            setTransactionSortDirection(transactionSortDirection === 'asc' ? 'desc' : 'asc');
        } else {
            setTransactionSortField(field);
            setTransactionSortDirection('asc');
        }
    };

    const TransactionSortIcon = ({ field }) => {
        if (transactionSortField !== field) return null;
        return transactionSortDirection === 'asc' 
            ? <ChevronUp size={14} className="text-teal-500" /> 
            : <ChevronDown size={14} className="text-teal-500" />;
    };

    const filteredTransactions = useMemo(() => {
        const query = transactionSearchQuery.toLowerCase();
        return (transactions.transactions || []).filter(t => 
            (t.Number || '').toLowerCase().includes(query) ||
            (t.Type || '').toLowerCase().includes(query) ||
            (t.Status || '').toLowerCase().includes(query)
        );
    }, [transactions.transactions, transactionSearchQuery]);

    const sortedTransactions = [...filteredTransactions].sort((a, b) => {
        let aVal = a[transactionSortField] || '';
        let bVal = b[transactionSortField] || '';
        
        if (transactionSortField === 'Date') {
            aVal = new Date(aVal).getTime();
            bVal = new Date(bVal).getTime();
        }
        if (transactionSortField === 'Amount' || transactionSortField === 'Paid' || transactionSortField === 'Balance') {
            aVal = aVal || 0;
            bVal = bVal || 0;
        }
        
        if (typeof aVal === 'string') {
            return transactionSortDirection === 'asc' 
                ? aVal.localeCompare(bVal)
                : bVal.localeCompare(aVal);
        }
        
        return transactionSortDirection === 'asc' ? aVal - bVal : bVal - aVal;
    });

    const exportTransactionsToPDF = () => {
        if (!filteredTransactions || filteredTransactions.length === 0) {
            alert('No data to export!');
            return;
        }
        const doc = new jsPDF('landscape');
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.setFontSize(22);
        doc.setTextColor(13, 148, 136);
        doc.text(`${supplier.Name} - Transaction History`, pageWidth / 2, 20, { align: 'center' });
        doc.setFontSize(11);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth / 2, 30, { align: 'center' });
        const tableColumn = ['Type', 'Number', 'Date', 'Amount', 'Paid', 'Balance', 'Status'];
        const tableRows = filteredTransactions.map(t => [
            t.Type || '',
            t.Number || '',
            new Date(t.Date).toLocaleDateString(),
            `Rs. ${(t.Amount || 0).toLocaleString()}`,
            `Rs. ${(t.Paid || 0).toLocaleString()}`,
            `Rs. ${(t.Balance || 0).toLocaleString()}`,
            t.Status || 'Pending'
        ]);
        autoTable(doc, {
            head: [tableColumn], body: tableRows, startY: 40, theme: 'grid',
            headStyles: { fillColor: [13, 148, 136], textColor: [255, 255, 255], fontStyle: 'bold' },
            alternateRowStyles: { fillColor: [240, 253, 250] }
        });
        doc.save(`${supplier.Name}_Transactions_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    const exportTransactionsToExcel = () => {
        if (!filteredTransactions || filteredTransactions.length === 0) {
            alert('No data to export!');
            return;
        }
        const exportData = filteredTransactions.map(t => ({
            'Type': t.Type || '',
            'Number': t.Number || '',
            'Date': new Date(t.Date).toLocaleDateString(),
            'Amount': t.Amount || 0,
            'Paid': t.Paid || 0,
            'Balance': t.Balance || 0,
            'Status': t.Status || 'Pending'
        }));
        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Transactions');
        XLSX.writeFile(wb, `${supplier.Name}_Transactions_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const getStatusBadge = (status) => {
        return status === 'Active' 
            ? 'bg-emerald-100 text-emerald-700 border-emerald-200' 
            : 'bg-slate-100 text-slate-700 border-slate-200';
    };

    const getTransactionTypeBadge = (type) => {
        if (type?.includes('Inventory')) return 'bg-cyan-100 text-cyan-700 border-cyan-200';
        if (type?.includes('B2B')) return 'bg-indigo-100 text-indigo-700 border-indigo-200';
        if (type?.includes('Return')) return 'bg-orange-100 text-orange-700 border-orange-200';
        return 'bg-slate-100 text-slate-700 border-slate-200';
    };

    const getTransactionStatusBadge = (status) => {
        if (status === 'Paid') return 'bg-emerald-100 text-emerald-700 border-emerald-200';
        if (status === 'Partial') return 'bg-amber-100 text-amber-700 border-amber-200';
        if (status === 'Returned') return 'bg-orange-100 text-orange-700 border-orange-200';
        return 'bg-slate-100 text-slate-700 border-slate-200';
    };

    const isInventory = supplier.SupplierType === 'Inventory';
    const primaryColor = isInventory ? 'teal' : 'indigo';
    const gradientFrom = isInventory ? 'from-cyan-600' : 'from-indigo-600';
    const gradientVia = isInventory ? 'via-teal-600' : 'via-purple-600';
    const gradientTo = isInventory ? 'to-teal-700' : 'to-indigo-700';

    return (
        <div className="h-full font-['Inter',sans-serif] flex flex-col">
            <div className="flex-1 overflow-auto">
                <div className={`min-h-full py-8 px-4 sm:px-6 lg:px-8 bg-gradient-to-br ${isInventory ? 'from-teal-50 via-white to-cyan-50' : 'from-indigo-50 via-white to-purple-50'} relative overflow-hidden`}>
                    <div className={`absolute top-0 left-0 w-96 h-96 ${isInventory ? 'bg-teal-200' : 'bg-indigo-200'} rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none`}></div>
                    <div className={`absolute top-0 right-0 w-96 h-96 ${isInventory ? 'bg-cyan-200' : 'bg-purple-200'} rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none`}></div>
                    <div className={`absolute -bottom-8 left-20 w-72 h-72 ${isInventory ? 'bg-emerald-300' : 'bg-blue-300'} rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-4000 pointer-events-none`}></div>

                    <div className="max-w-7xl mx-auto relative z-10 space-y-6 animate-fade-in-up">
                        {/* Back Button & Actions */}
                        <div className="flex justify-between items-center">
                            <button 
                                onClick={onBack}
                                className={`flex items-center gap-2 px-4 py-2.5 bg-white/80 backdrop-blur-sm border border-${primaryColor}-200 text-${primaryColor}-700 font-bold rounded-xl hover:bg-${primaryColor}-50 hover:border-${primaryColor}-300 shadow-sm transition-all`}
                            >
                                <ArrowLeft size={18} /> Back to Supplier List
                            </button>
                            <button 
                                onClick={handleRefresh}
                                className={`p-2.5 bg-white/80 backdrop-blur-sm border border-${primaryColor}-200 text-${primaryColor}-600 rounded-xl hover:bg-${primaryColor}-50 transition-all shadow-sm`}
                                title="Refresh"
                            >
                                <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
                            </button>
                        </div>

                        {/* Supplier Profile Header Card */}
                        <div className={`bg-gradient-to-r ${gradientFrom} ${gradientVia} ${gradientTo} rounded-[2.5rem] p-6 sm:p-8 shadow-xl shadow-${primaryColor}-500/20`}>
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                                <div className="flex items-center gap-5">
                                    <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-white shadow-lg">
                                        <Store size={40} className="sm:w-12 sm:h-12" />
                                    </div>
                                    <div>
                                        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">{supplier.Name}</h1>
                                        <div className="flex flex-wrap items-center gap-3 mt-2">
                                            <span className="flex items-center gap-1.5 text-teal-100 text-sm"><Phone size={14} /> {supplier.Phone}</span>
                                            {supplier.Email && <span className="flex items-center gap-1.5 text-teal-100 text-sm"><Mail size={14} /> {supplier.Email}</span>}
                                            {supplier.City && <span className="flex items-center gap-1.5 text-teal-100 text-sm"><MapPin size={14} /> {supplier.City}</span>}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className={`text-xs uppercase tracking-wider px-3 py-1.5 rounded-full font-black border backdrop-blur-sm ${isInventory ? 'bg-cyan-500/20 text-cyan-100 border-cyan-400/30' : 'bg-indigo-500/20 text-indigo-100 border-indigo-400/30'}`}>
                                        {supplier.SupplierType}
                                    </span>
                                    <span className={`text-xs uppercase tracking-wider px-4 py-2 rounded-full font-black border backdrop-blur-sm ${supplier.Status === 'Active' ? 'bg-emerald-500/20 text-emerald-100 border-emerald-400/30' : 'bg-slate-500/20 text-slate-200 border-slate-400/30'}`}>
                                        {supplier.Status || 'Active'}
                                    </span>
                                </div>
                            </div>
                            
                            {(supplier.Company || supplier.Address) && (
                                <div className="mt-6 pt-5 border-t border-white/20 grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {supplier.Company && (
                                        <div className="flex items-start gap-3">
                                            <Building size={18} className="text-teal-200 shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-teal-200 text-xs uppercase tracking-wider">Company</p>
                                                <p className="text-white font-medium">{supplier.Company}</p>
                                            </div>
                                        </div>
                                    )}
                                    {supplier.Address && (
                                        <div className="flex items-start gap-3">
                                            <MapPin size={18} className="text-teal-200 shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-teal-200 text-xs uppercase tracking-wider">Address</p>
                                                <p className="text-white font-medium">{supplier.Address}</p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Financial Stats Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-5 border border-teal-100 shadow-lg hover:shadow-xl transition-all">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className={`p-2.5 bg-gradient-to-br ${gradientFrom} ${gradientTo} rounded-xl text-white shadow-md`}>
                                        <Target size={20} />
                                    </div>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Purchases</span>
                                </div>
                                <p className="text-2xl font-black text-slate-800">Rs. {(supplier.TotalPurchases || 0).toLocaleString('en-IN')}</p>
                                <p className="text-xs text-slate-400 mt-1">{supplier.InvoiceCount || 0} invoices</p>
                            </div>
                            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-5 border border-emerald-100 shadow-lg hover:shadow-xl transition-all">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2.5 bg-gradient-to-br from-emerald-500 to-green-500 rounded-xl text-white shadow-md">
                                        <Wallet size={20} />
                                    </div>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Paid</span>
                                </div>
                                <p className="text-2xl font-black text-emerald-600">Rs. {(supplier.TotalPaid || 0).toLocaleString('en-IN')}</p>
                            </div>
                            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-5 border border-amber-100 shadow-lg hover:shadow-xl transition-all">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2.5 bg-gradient-to-br from-amber-500 to-orange-500 rounded-xl text-white shadow-md">
                                        <AlertCircle size={20} />
                                    </div>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Outstanding</span>
                                </div>
                                <p className={`text-2xl font-black ${(supplier.OutstandingBalance || 0) > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                    Rs. {(supplier.OutstandingBalance || 0).toLocaleString('en-IN')}
                                </p>
                            </div>
                            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-5 border border-orange-100 shadow-lg hover:shadow-xl transition-all">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2.5 bg-gradient-to-br from-orange-500 to-red-500 rounded-xl text-white shadow-md">
                                        <History size={20} />
                                    </div>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Returns</span>
                                </div>
                                <p className="text-2xl font-black text-slate-800">{supplier.ReturnCount || 0}</p>
                                <p className="text-xs text-slate-400 mt-1">return transactions</p>
                            </div>
                        </div>

                        {/* Transaction Summary Bar */}
                        <div className={`bg-white/80 backdrop-blur-sm rounded-2xl p-4 border border-${primaryColor}-100 flex flex-wrap items-center justify-between gap-4`}>
                            <div className="flex items-center gap-6">
                                <div className="flex items-center gap-2">
                                    <Receipt size={18} className={`text-${primaryColor}-500`} />
                                    <span className="text-sm text-slate-600">Last Transaction:</span>
                                    <span className="font-bold text-slate-800">
                                        {supplier.LastTransactionDate ? new Date(supplier.LastTransactionDate).toLocaleDateString('en-GB') : 'No transactions'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <BadgeCheck size={18} className="text-emerald-500" />
                                    <span className="text-sm text-slate-600">Member Since:</span>
                                    <span className="font-bold text-slate-800">
                                        {supplier.CreatedAt ? new Date(supplier.CreatedAt).toLocaleDateString('en-GB') : '-'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Transactions Table Section */}
                        <div className="space-y-4">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                <h3 className={`text-lg font-black text-slate-800 uppercase tracking-wider flex items-center gap-2`}>
                                    <Receipt size={20} className={`text-${primaryColor}-600`} />
                                    Transaction History
                                </h3>
                                <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                                    <div className="relative w-full sm:w-64">
                                        <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-${primaryColor}-400`} />
                                        <input 
                                            type="text" 
                                            placeholder="Search transactions..." 
                                            value={transactionSearchQuery}
                                            onChange={(e) => setTransactionSearchQuery(e.target.value)}
                                            className={`w-full pl-9 pr-4 py-2.5 bg-white border border-${primaryColor}-200 rounded-xl outline-none focus:ring-2 focus:ring-${primaryColor}-400 text-sm shadow-sm`}
                                        />
                                    </div>
                                    <div className="flex gap-2">
                                        <button onClick={exportTransactionsToPDF} className="flex items-center gap-1.5 bg-white border border-slate-200 text-rose-600 hover:bg-rose-50 px-4 py-2.5 rounded-xl text-sm font-bold transition-all shadow-sm">
                                            <FileText size={16} /> PDF
                                        </button>
                                        <button onClick={exportTransactionsToExcel} className="flex items-center gap-1.5 bg-white border border-slate-200 text-emerald-600 hover:bg-emerald-50 px-4 py-2.5 rounded-xl text-sm font-bold transition-all shadow-sm">
                                            <FileSpreadsheet size={16} /> Excel
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className={`relative group p-1 rounded-[2rem] bg-gradient-to-br ${isInventory ? 'from-cyan-400 via-teal-500 to-teal-600' : 'from-indigo-400 via-purple-500 to-indigo-600'} shadow-xl`}>
                                <div className="bg-white/95 backdrop-blur-xl rounded-[1.8rem] overflow-hidden border border-white/20">
                                    <div className="overflow-x-auto custom-scrollbar">
                                        <table className="w-full text-left border-separate border-spacing-y-3 px-6 py-4">
                                            <thead className={`text-${primaryColor}-700 uppercase text-[11px] font-black tracking-[0.15em]`}>
                                                <tr>
                                                    <th className="p-3 cursor-pointer hover:bg-teal-50 transition-colors rounded-l-xl" onClick={() => handleTransactionSort('Type')}>
                                                        <div className="flex items-center gap-2">Type <TransactionSortIcon field="Type" /></div>
                                                    </th>
                                                    <th className="p-3 cursor-pointer hover:bg-teal-50 transition-colors" onClick={() => handleTransactionSort('Number')}>
                                                        <div className="flex items-center gap-2">Number <TransactionSortIcon field="Number" /></div>
                                                    </th>
                                                    <th className="p-3 cursor-pointer hover:bg-teal-50 transition-colors" onClick={() => handleTransactionSort('Date')}>
                                                        <div className="flex items-center gap-2">Date <TransactionSortIcon field="Date" /></div>
                                                    </th>
                                                    <th className="p-3 text-right cursor-pointer hover:bg-teal-50 transition-colors" onClick={() => handleTransactionSort('Amount')}>
                                                        <div className="flex items-center justify-end gap-2">Amount <TransactionSortIcon field="Amount" /></div>
                                                    </th>
                                                    <th className="p-3 text-right cursor-pointer hover:bg-teal-50 transition-colors" onClick={() => handleTransactionSort('Paid')}>
                                                        <div className="flex items-center justify-end gap-2">Paid <TransactionSortIcon field="Paid" /></div>
                                                    </th>
                                                    <th className="p-3 text-right cursor-pointer hover:bg-teal-50 transition-colors" onClick={() => handleTransactionSort('Balance')}>
                                                        <div className="flex items-center justify-end gap-2">Balance <TransactionSortIcon field="Balance" /></div>
                                                    </th>
                                                    <th className="p-3 text-center cursor-pointer hover:bg-teal-50 transition-colors rounded-r-xl" onClick={() => handleTransactionSort('Status')}>
                                                        <div className="flex items-center justify-center gap-2">Status <TransactionSortIcon field="Status" /></div>
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {sortedTransactions.length === 0 ? (
                                                    <tr>
                                                        <td colSpan="7" className="p-12 text-center">
                                                            <Receipt size={48} className={`mx-auto mb-3 text-${primaryColor}-200`} />
                                                            <p className="text-slate-500 font-medium">No transactions found for this supplier</p>
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    sortedTransactions.map((t, idx) => (
                                                        <tr key={idx} className="bg-white hover:bg-teal-50/40 shadow-sm border border-slate-100 transition-all duration-300">
                                                            <td className="p-3 rounded-l-xl">
                                                                <span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full font-black inline-block shadow-sm whitespace-nowrap border ${getTransactionTypeBadge(t.Type)}`}>
                                                                    {t.Type}
                                                                </span>
                                                            </td>
                                                            <td className="p-3">
                                                                <span className="font-mono text-sm font-bold text-slate-700">{t.Number}</span>
                                                            </td>
                                                            <td className="p-3 text-sm text-slate-600">
                                                                <div className="flex items-center gap-1.5">
                                                                    <Calendar size={14} className={`text-${primaryColor}-400`} />
                                                                    {new Date(t.Date).toLocaleDateString('en-GB')}
                                                                </div>
                                                            </td>
                                                            <td className="p-3 text-right font-medium text-slate-800">Rs. {t.Amount.toLocaleString()}</td>
                                                            <td className="p-3 text-right font-medium text-emerald-600">Rs. {t.Paid.toLocaleString()}</td>
                                                            <td className="p-3 text-right font-medium text-rose-600">Rs. {t.Balance.toLocaleString()}</td>
                                                            <td className="p-3 text-center rounded-r-xl">
                                                                <span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full font-black inline-block shadow-sm whitespace-nowrap border ${getTransactionStatusBadge(t.Status)}`}>
                                                                    {t.Status}
                                                                </span>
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
                    </div>
                </div>
            </div>
        </div>
    );
};

// ==========================================
// SUPPLIER FORM COMPONENT
// ==========================================
const SupplierForm = ({ supplier, supplierType, onSave, onClose }) => {
    const [formData, setFormData] = useState({
        Name: supplier?.Name || '',
        Phone: supplier?.Phone || '',
        Email: supplier?.Email || '',
        Address: supplier?.Address || '',
        City: supplier?.City || '',
        Company: supplier?.Company || '',
        SupplierType: supplier?.SupplierType || supplierType,
        Status: supplier?.Status || 'Active'
    });

    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!formData.Name || !formData.Phone) {
            alert('Name and Phone are required!');
            return;
        }
        
        if (formData.Phone.length !== 11) {
            alert('Phone number must be exactly 11 digits!');
            return;
        }
        
        setIsSubmitting(true);
        try {
            await onSave(formData);
        } finally {
            setIsSubmitting(false);
        }
    };

    const isInventory = formData.SupplierType === 'Inventory';
    const primaryColor = isInventory ? 'teal' : 'indigo';
    const gradientFrom = isInventory ? 'from-cyan-500' : 'from-indigo-500';
    const gradientTo = isInventory ? 'to-teal-600' : 'to-purple-600';

    const inputClasses = `w-full px-4 py-3 bg-white border border-${primaryColor}-200 rounded-xl outline-none focus:ring-2 focus:ring-${primaryColor}-400 focus:border-${primaryColor}-400 text-slate-800 font-medium transition-all shadow-sm`;
    const labelClasses = `block text-xs font-bold text-${primaryColor}-700 uppercase tracking-wider mb-1.5 ml-1`;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm font-['Inter',sans-serif]">
            <div className={`bg-white rounded-[2.5rem] w-full max-w-3xl max-h-[90vh] overflow-hidden shadow-2xl border border-${primaryColor}-200`}>
                <div className={`bg-gradient-to-r ${gradientFrom} ${gradientTo} px-8 py-5 flex justify-between items-center`}>
                    <div>
                        <h2 className="text-2xl font-black text-white flex items-center gap-3">
                            <Store size={28} />
                            {supplier ? 'Edit Supplier' : 'Add New Supplier'}
                        </h2>
                        <p className="text-teal-50 text-sm font-medium mt-0.5 ml-11">
                            {supplier ? 'Update supplier information' : `Add a new ${supplierType.toLowerCase()} supplier`}
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2.5 hover:bg-white/20 rounded-xl transition-colors">
                        <X size={24} className="text-white" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-8 overflow-y-auto max-h-[calc(90vh-100px)] bg-gradient-to-b from-white to-teal-50/30">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
                        <div>
                            <label className={labelClasses}>Name <span className="text-rose-500">*</span></label>
                            <div className="relative">
                                <User size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 text-${primaryColor}-500`} />
                                <input type="text" value={formData.Name} onChange={(e) => setFormData({...formData, Name: e.target.value})} placeholder="Supplier name" required className={`${inputClasses} pl-12`} />
                            </div>
                        </div>
                        <div>
                            <label className={labelClasses}>Phone <span className="text-rose-500">*</span> (11 digits)</label>
                            <div className="relative">
                                <Phone size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 text-${primaryColor}-500`} />
                                <input type="tel" value={formData.Phone} onChange={(e) => { const val = e.target.value.replace(/\D/g, '').slice(0, 11); setFormData({...formData, Phone: val}); }} placeholder="03XXXXXXXXX" required maxLength={11} className={`${inputClasses} pl-12`} />
                            </div>
                        </div>
                        <div>
                            <label className={labelClasses}>Email</label>
                            <div className="relative">
                                <Mail size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 text-${primaryColor}-500`} />
                                <input type="email" value={formData.Email} onChange={(e) => setFormData({...formData, Email: e.target.value})} placeholder="supplier@example.com" className={`${inputClasses} pl-12`} />
                            </div>
                        </div>
                        <div>
                            <label className={labelClasses}>City</label>
                            <div className="relative">
                                <MapPin size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 text-${primaryColor}-500`} />
                                <input type="text" value={formData.City} onChange={(e) => setFormData({...formData, City: e.target.value})} placeholder="City" className={`${inputClasses} pl-12`} />
                            </div>
                        </div>
                        <div>
                            <label className={labelClasses}>Company</label>
                            <div className="relative">
                                <Building size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 text-${primaryColor}-500`} />
                                <input type="text" value={formData.Company} onChange={(e) => setFormData({...formData, Company: e.target.value})} placeholder="Company name" className={`${inputClasses} pl-12`} />
                            </div>
                        </div>
                        <div>
                            <label className={labelClasses}>Supplier Type</label>
                            <select 
                                value={formData.SupplierType} 
                                onChange={(e) => setFormData({...formData, SupplierType: e.target.value})} 
                                className={inputClasses}
                                disabled={!!supplier}
                            >
                                <option value="Inventory">Inventory</option>
                                <option value="B2B">B2B</option>
                            </select>
                        </div>
                        <div>
                            <label className={labelClasses}>Status</label>
                            <select value={formData.Status} onChange={(e) => setFormData({...formData, Status: e.target.value})} className={inputClasses}>
                                <option value="Active">Active</option>
                                <option value="Inactive">Inactive</option>
                            </select>
                        </div>
                        <div className="md:col-span-2">
                            <label className={labelClasses}>Address</label>
                            <div className="relative">
                                <MapPin size={18} className={`absolute left-4 top-4 text-${primaryColor}-500`} />
                                <textarea value={formData.Address} onChange={(e) => setFormData({...formData, Address: e.target.value})} placeholder="Full address" rows={2} className={`${inputClasses} pl-12`} />
                            </div>
                        </div>
                    </div>

                    <div className={`flex justify-end gap-4 mt-6 pt-4 border-t-2 border-${primaryColor}-100`}>
                        <button type="button" onClick={onClose} className="px-8 py-3.5 bg-white border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-all shadow-sm">Cancel</button>
                        <button type="submit" disabled={isSubmitting} className={`px-8 py-3.5 bg-gradient-to-r ${gradientFrom} ${gradientTo} text-white font-black rounded-xl hover:from-${primaryColor}-600 hover:to-${primaryColor}-700 shadow-lg shadow-${primaryColor}-500/30 transition-all flex items-center gap-3 disabled:opacity-50`}>
                            <Save size={20} /> {supplier ? 'Update Supplier' : 'Save Supplier'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default SupplierManagement;
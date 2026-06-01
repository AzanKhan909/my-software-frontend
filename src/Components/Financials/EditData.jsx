//EditData.jsx
import React, { useState, useMemo } from 'react';
import { PlusCircle, Download, UploadCloud, Search, Calendar, Edit, Trash2, X, RefreshCw, ArrowUpDown, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Clock, Database } from 'lucide-react';
import { addBankReconciliation, updateBankReconciliation, deleteBankReconciliation, uploadBankReconciliationExcel, downloadBankReconTemplate } from '../../services/FinancialService';

// Pagination Component
const Pagination = ({ totalLength, itemsPerPage, currentPage, setCurrentPage }) => {
    const totalPages = Math.ceil(totalLength / itemsPerPage);
    if (totalPages <= 1) return null;
    
    return (
      <div className="flex items-center justify-between px-6 py-4 bg-white border-t border-blue-100">
          <span className="text-sm font-medium text-slate-600">
            Showing <span className="font-semibold text-slate-900">{((currentPage - 1) * itemsPerPage) + 1}</span> to{' '}
            <span className="font-semibold text-slate-900">{Math.min(currentPage * itemsPerPage, totalLength)}</span> of{' '}
            <span className="font-semibold text-slate-900">{totalLength}</span> records
          </span>
          <div className="flex items-center gap-2">
              <button 
                onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} 
                disabled={currentPage === 1} 
                className="p-2 rounded-lg hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
              >
                <ChevronLeft size={18}/>
              </button>
              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`w-8 h-8 rounded-lg text-sm font-medium transition-all duration-200 ${
                      currentPage === page 
                        ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/30' 
                        : 'text-slate-600 hover:bg-blue-50'
                    }`}
                  >
                    {page}
                  </button>
                ))}
              </div>
              <button 
                onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} 
                disabled={currentPage === totalPages} 
                className="p-2 rounded-lg hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
              >
                <ChevronRight size={18}/>
              </button>
          </div>
      </div>
    );
};

export default function EditData({ selectedBank, records, isLoading, setIsLoading, fetchData }) {
    const [searchQuery, setSearchQuery] = useState('');
    const [startDate, setStartDate] = useState(''); 
    const [endDate, setEndDate] = useState('');     
    const [currentPage, setCurrentPage] = useState(1);
    const [sortConfig, setSortConfig] = useState({ key: 'TransactionDate', direction: 'desc' });
    const itemsPerPage = 50;

    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false); 
    const [editingRecord, setEditingRecord] = useState(null);
    const [isUploading, setIsUploading] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    
    const defaultRecord = { TransactionDate: new Date().toISOString().split('T')[0], Description: '', Debit: "", Credit: "" };
    const [newRecord, setNewRecord] = useState(defaultRecord);

    // Calculate stats
    const totalDebit = records.reduce((sum, r) => sum + (parseFloat(r.Debit) || 0), 0);
    const totalCredit = records.reduce((sum, r) => sum + (parseFloat(r.Credit) || 0), 0);

    const handleRefresh = async () => {
        setIsRefreshing(true);
        await fetchData();
        setIsRefreshing(false);
    };

    const handleSort = (key) => { 
        let direction = 'asc'; 
        if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc'; 
        setSortConfig({ key, direction }); 
    };

    const handleAddRecord = async (e) => { 
        e.preventDefault(); 
        setIsLoading(true); 
        try { 
            const bankId = selectedBank?.id || selectedBank?.Id;
            await addBankReconciliation({ ...newRecord, bankAccountId: bankId }); 
            setIsAddModalOpen(false); 
            setNewRecord(defaultRecord); 
            fetchData(); 
        } catch (error) { 
            alert("Failed to create record."); 
        } finally { 
            setIsLoading(false); 
        } 
    };

    const handleUpdateRecord = async (e) => { 
        e.preventDefault(); 
        setIsLoading(true); 
        try { 
            await updateBankReconciliation(editingRecord.Id || editingRecord.id, editingRecord); 
            setIsEditModalOpen(false); 
            fetchData(); 
        } catch (error) { 
            alert("Failed to update record."); 
        } finally { 
            setIsLoading(false); 
        } 
    };

    const handleDelete = async (id) => { 
        if (window.confirm("Are you sure you want to delete this record?")) { 
            try { 
                await deleteBankReconciliation(id); 
                fetchData(); 
            } catch (error) { 
                alert("Failed to delete record."); 
            } 
        } 
    };

    const handleFileUpload = async (e) => { 
        const file = e.target.files[0]; 
        if (!file) return; 
        
        const bankId = selectedBank?.id || selectedBank?.Id;
        if (!bankId) {
            alert("Error: No bank selected.");
            return;
        }

        setIsUploading(true); 
        try { 
            const res = await uploadBankReconciliationExcel(bankId, file); 
            if (res.data.success) { 
                alert(res.data.message); 
                fetchData(); 
            } 
        } catch (error) { 
            alert("File upload failed."); 
        } finally { 
            setIsUploading(false); 
            e.target.value = null; 
        } 
    };

    const sortedAndFilteredRecords = useMemo(() => {
        let filtered = records.filter(r => {
            const matchesSearch = (r.Description || '').toLowerCase().includes(searchQuery.toLowerCase()) || (r.TransactionDate || '').includes(searchQuery);
            const recordDate = new Date(r.TransactionDate);
            const isAfterStart = startDate ? recordDate >= new Date(startDate) : true;
            const isBeforeEnd = endDate ? recordDate <= new Date(endDate) : true;
            return matchesSearch && isAfterStart && isBeforeEnd;
        });

        if (sortConfig.key) {
            filtered.sort((a, b) => {
                let aValue = a[sortConfig.key]; let bValue = b[sortConfig.key];
                if (typeof aValue === 'string') aValue = aValue.toLowerCase();
                if (typeof bValue === 'string') bValue = bValue.toLowerCase();
                if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
                if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
                return 0;
            });
        }
        return filtered;
    }, [records, searchQuery, startDate, endDate, sortConfig]);

    const paginatedRecords = sortedAndFilteredRecords.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    const getSortIcon = (key) => {
        if (sortConfig.key !== key) return <ArrowUpDown size={16} className="text-slate-400" />;
        return sortConfig.direction === 'asc' ? <ChevronUp size={16} className="text-blue-600" /> : <ChevronDown size={16} className="text-blue-600" />;
    };

    return (
        <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl shadow-lg border border-blue-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-blue-50/50">
                    <div className="flex items-center justify-between mb-3">
                        <div className="p-2.5 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl shadow-lg shadow-blue-500/30">
                            <Database size={20} className="text-white" />
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full border border-blue-200">Records</span>
                    </div>
                    <p className="text-sm font-medium text-slate-600">Total Records</p>
                    <p className="text-xl font-bold text-slate-900">{records.length}</p>
                </div>
                <div className="bg-white rounded-2xl shadow-lg border border-blue-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-blue-50/50">
                    <div className="flex items-center justify-between mb-3">
                        <div className="p-2.5 bg-gradient-to-br from-red-500 to-rose-600 rounded-xl shadow-lg shadow-red-500/30">
                            <ChevronDown size={20} className="text-white" />
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 bg-red-50 text-red-700 rounded-full border border-red-200">Debit</span>
                    </div>
                    <p className="text-sm font-medium text-slate-600">Total Debits</p>
                    <p className="text-xl font-bold text-slate-900">{totalDebit.toLocaleString('en-IN', {minimumFractionDigits: 2})}</p>
                </div>
                <div className="bg-white rounded-2xl shadow-lg border border-blue-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-blue-50/50">
                    <div className="flex items-center justify-between mb-3">
                        <div className="p-2.5 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl shadow-lg shadow-emerald-500/30">
                            <ChevronUp size={20} className="text-white" />
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">Credit</span>
                    </div>
                    <p className="text-sm font-medium text-slate-600">Total Credits</p>
                    <p className="text-xl font-bold text-slate-900">{totalCredit.toLocaleString('en-IN', {minimumFractionDigits: 2})}</p>
                </div>
            </div>

            {/* Search and Actions Bar */}
            <div className="bg-white rounded-2xl shadow-lg border border-blue-100 p-4">
                <div className="flex flex-col lg:flex-row gap-4">
                    <div className="flex-1 relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-400" size={20} />
                        <input 
                            type="text" 
                            placeholder="Search by description or date..." 
                            value={searchQuery} 
                            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }} 
                            className="w-full pl-12 pr-4 py-3 bg-blue-50/50 border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-sm placeholder-blue-300"
                        />
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <div className="flex items-center gap-2 bg-blue-50/50 border border-blue-200 rounded-xl px-3">
                            <Calendar className="w-4 h-4 text-blue-400"/>
                            <input 
                                type="date" 
                                value={startDate} 
                                onChange={(e) => { setStartDate(e.target.value); setCurrentPage(1); }} 
                                className="bg-transparent text-sm font-medium text-blue-700 outline-none cursor-pointer" 
                            />
                            <span className="text-blue-300">-</span>
                            <input 
                                type="date" 
                                value={endDate} 
                                onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }} 
                                className="bg-transparent text-sm font-medium text-blue-700 outline-none cursor-pointer" 
                            />
                        </div>
                        <button 
                            onClick={handleRefresh}
                            className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-xl hover:bg-blue-100 transition-colors"
                        >
                            <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
                            Refresh
                        </button>
                        <button 
                            onClick={async () => { 
                                try { 
                                    const response = await downloadBankReconTemplate(); 
                                    const url = window.URL.createObjectURL(new Blob([response.data])); 
                                    const link = document.createElement('a'); 
                                    link.href = url; 
                                    link.setAttribute('download', 'BankReconciliationTemplate.xlsx'); 
                                    document.body.appendChild(link); 
                                    link.click(); 
                                    link.remove(); 
                                } catch(e) { alert("Download failed");} 
                            }} 
                            className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-xl hover:bg-indigo-100 transition-colors"
                        >
                            <Download size={18} />
                            Template
                        </button>
                        <div className="relative">
                            <button className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition-colors">
                                <UploadCloud size={18} />
                                {isUploading ? 'Uploading...' : 'Import Excel'}
                            </button>
                            <input 
                                type="file" 
                                accept=".xlsx, .xls" 
                                onChange={handleFileUpload} 
                                disabled={isUploading} 
                                className="absolute left-0 top-0 opacity-0 cursor-pointer h-full w-full" 
                            />
                        </div>
                        <button 
                            onClick={() => setIsAddModalOpen(true)} 
                            className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-white bg-gradient-to-r from-blue-500 to-indigo-600 rounded-xl hover:from-blue-600 hover:to-indigo-700 transition-all shadow-lg shadow-blue-500/30"
                        >
                            <PlusCircle size={18} />
                            Add Record
                        </button>
                    </div>
                </div>
            </div>

            {/* Main Table */}
            <div className="bg-white rounded-2xl shadow-lg border border-blue-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-blue-100">
                                <th 
                                    className="text-left py-4 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider cursor-pointer hover:text-blue-900 transition-colors"
                                    onClick={() => handleSort('TransactionDate')}
                                >
                                    <div className="flex items-center gap-2">
                                        Date {getSortIcon('TransactionDate')}
                                    </div>
                                </th>
                                <th 
                                    className="text-left py-4 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider cursor-pointer hover:text-blue-900 transition-colors"
                                    onClick={() => handleSort('Description')}
                                >
                                    <div className="flex items-center gap-2">
                                        Description {getSortIcon('Description')}
                                    </div>
                                </th>
                                <th 
                                    className="text-right py-4 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider cursor-pointer hover:text-blue-900 transition-colors"
                                    onClick={() => handleSort('Debit')}
                                >
                                    <div className="flex items-center justify-end gap-2">
                                        Debit (Rs) {getSortIcon('Debit')}
                                    </div>
                                </th>
                                <th 
                                    className="text-right py-4 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider cursor-pointer hover:text-blue-900 transition-colors"
                                    onClick={() => handleSort('Credit')}
                                >
                                    <div className="flex items-center justify-end gap-2">
                                        Credit (Rs) {getSortIcon('Credit')}
                                    </div>
                                </th>
                                <th className="text-center py-4 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-blue-50">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center">
                                        <RefreshCw className="animate-spin mx-auto mb-3 text-blue-400" size={32}/>
                                        <p className="text-slate-500 font-medium">Loading records...</p>
                                    </td>
                                </tr>
                            ) : paginatedRecords.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center">
                                        <div className="p-4 bg-blue-50 rounded-full inline-flex mb-4">
                                            <Database size={48} className="text-blue-300" />
                                        </div>
                                        <p className="text-slate-500 font-medium">No records found</p>
                                        <p className="text-sm text-slate-400 mt-1">Try adjusting your search or date filters</p>
                                    </td>
                                </tr>
                            ) : (
                                paginatedRecords.map((row) => (
                                    <tr key={row.Id || row.id} className="hover:bg-blue-50/50 transition-colors group border-b border-blue-50">
                                        <td className="py-4 px-6 text-sm font-medium text-slate-700">
                                            {new Date(row.TransactionDate).toLocaleDateString()}
                                        </td>
                                        <td className="py-4 px-6 text-sm font-medium text-slate-900 group-hover:text-blue-700">
                                            {row.Description}
                                        </td>
                                        <td className="py-4 px-6 text-sm text-right font-medium text-red-600">
                                            {row.Debit > 0 ? row.Debit.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-'}
                                        </td>
                                        <td className="py-4 px-6 text-sm text-right font-medium text-emerald-600">
                                            {row.Credit > 0 ? row.Credit.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-'}
                                        </td>
                                        <td className="py-4 px-6">
                                            <div className="flex items-center justify-center gap-2">
                                                <button 
                                                    onClick={() => { 
                                                        setEditingRecord({...row, TransactionDate: new Date(row.TransactionDate).toISOString().split('T')[0]}); 
                                                        setIsEditModalOpen(true); 
                                                    }} 
                                                    className="p-2 rounded-lg text-blue-400 hover:text-blue-600 hover:bg-blue-50 border border-transparent hover:border-blue-200 transition-all"
                                                    title="Edit"
                                                >
                                                    <Edit size={16}/>
                                                </button>
                                                <button 
                                                    onClick={() => handleDelete(row.Id || row.id)} 
                                                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition-all"
                                                    title="Delete"
                                                >
                                                    <Trash2 size={16}/>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                        {sortedAndFilteredRecords.length > 0 && (
                            <tfoot>
                                <tr className="bg-blue-50/50 border-t-2 border-blue-200">
                                    <td colSpan="2" className="py-4 px-6 text-sm font-bold text-blue-900 uppercase tracking-wider">
                                        Total
                                    </td>
                                    <td className="py-4 px-6 text-sm text-right font-bold text-blue-900">
                                        {sortedAndFilteredRecords.reduce((sum, r) => sum + (parseFloat(r.Debit) || 0), 0).toLocaleString('en-IN', {minimumFractionDigits: 2})}
                                    </td>
                                    <td className="py-4 px-6 text-sm text-right font-bold text-blue-900">
                                        {sortedAndFilteredRecords.reduce((sum, r) => sum + (parseFloat(r.Credit) || 0), 0).toLocaleString('en-IN', {minimumFractionDigits: 2})}
                                    </td>
                                    <td></td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
                <Pagination 
                    totalLength={sortedAndFilteredRecords.length} 
                    itemsPerPage={itemsPerPage} 
                    currentPage={currentPage} 
                    setCurrentPage={setCurrentPage} 
                />
            </div>

            {/* Add Record Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-blue-200">
                        <div className="flex items-center justify-between p-6 border-b border-blue-200 bg-gradient-to-r from-blue-500 to-indigo-600">
                            <h2 className="text-xl font-bold text-white flex items-center gap-3">
                                <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                                    <PlusCircle size={20} className="text-white" />
                                </div>
                                Add Record
                            </h2>
                            <button 
                                onClick={() => setIsAddModalOpen(false)} 
                                className="p-2 text-blue-100 hover:text-white transition-colors rounded-xl hover:bg-white/10"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleAddRecord} className="p-6 space-y-5">
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Transaction Date</label>
                                <input 
                                    type="date" 
                                    required 
                                    value={newRecord.TransactionDate} 
                                    onChange={(e) => setNewRecord({...newRecord, TransactionDate: e.target.value})} 
                                    className="w-full bg-blue-50/50 border border-blue-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Description</label>
                                <input 
                                    type="text" 
                                    required 
                                    value={newRecord.Description} 
                                    onChange={(e) => setNewRecord({...newRecord, Description: e.target.value})} 
                                    className="w-full bg-blue-50/50 border border-blue-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Debit (Rs)</label>
                                    <input 
                                        type="number" 
                                        step="0.01" 
                                        min="0" 
                                        value={newRecord.Debit} 
                                        onChange={(e) => setNewRecord({...newRecord, Debit: parseFloat(e.target.value) || 0, Credit: 0})} 
                                        className="w-full bg-blue-50/50 border border-blue-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Credit (Rs)</label>
                                    <input 
                                        type="number" 
                                        step="0.01" 
                                        min="0" 
                                        value={newRecord.Credit} 
                                        onChange={(e) => setNewRecord({...newRecord, Credit: parseFloat(e.target.value) || 0, Debit: 0})} 
                                        className="w-full bg-blue-50/50 border border-blue-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                                    />
                                </div>
                            </div>
                            <div className="pt-2">
                                <button 
                                    type="submit" 
                                    disabled={isLoading} 
                                    className="w-full py-3 text-sm font-medium text-white bg-gradient-to-r from-blue-500 to-indigo-600 rounded-xl hover:from-blue-600 hover:to-indigo-700 transition-all shadow-lg shadow-blue-500/30 disabled:opacity-50"
                                >
                                    {isLoading ? 'Saving...' : 'Save Record'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Record Modal */}
            {isEditModalOpen && editingRecord && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-blue-200">
                        <div className="flex items-center justify-between p-6 border-b border-blue-200 bg-gradient-to-r from-blue-500 to-indigo-600">
                            <h2 className="text-xl font-bold text-white flex items-center gap-3">
                                <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                                    <Edit size={20} className="text-white" />
                                </div>
                                Edit Record
                            </h2>
                            <button 
                                onClick={() => setIsEditModalOpen(false)} 
                                className="p-2 text-blue-100 hover:text-white transition-colors rounded-xl hover:bg-white/10"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleUpdateRecord} className="p-6 space-y-5">
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Transaction Date</label>
                                <input 
                                    type="date" 
                                    required 
                                    value={editingRecord.TransactionDate} 
                                    onChange={(e) => setEditingRecord({...editingRecord, TransactionDate: e.target.value})} 
                                    className="w-full bg-blue-50/50 border border-blue-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Description</label>
                                <input 
                                    type="text" 
                                    required 
                                    value={editingRecord.Description} 
                                    onChange={(e) => setEditingRecord({...editingRecord, Description: e.target.value})} 
                                    className="w-full bg-blue-50/50 border border-blue-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Debit (Rs)</label>
                                    <input 
                                        type="number" 
                                        step="0.01" 
                                        min="0" 
                                        value={editingRecord.Debit} 
                                        onChange={(e) => setEditingRecord({...editingRecord, Debit: parseFloat(e.target.value) || 0, Credit: 0})} 
                                        className="w-full bg-blue-50/50 border border-blue-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Credit (Rs)</label>
                                    <input 
                                        type="number" 
                                        step="0.01" 
                                        min="0" 
                                        value={editingRecord.Credit} 
                                        onChange={(e) => setEditingRecord({...editingRecord, Credit: parseFloat(e.target.value) || 0, Debit: 0})} 
                                        className="w-full bg-blue-50/50 border border-blue-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                                    />
                                </div>
                            </div>
                            <div className="pt-2">
                                <button 
                                    type="submit" 
                                    disabled={isLoading} 
                                    className="w-full py-3 text-sm font-medium text-white bg-gradient-to-r from-blue-500 to-indigo-600 rounded-xl hover:from-blue-600 hover:to-indigo-700 transition-all shadow-lg shadow-blue-500/30 disabled:opacity-50"
                                >
                                    {isLoading ? 'Updating...' : 'Update Record'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
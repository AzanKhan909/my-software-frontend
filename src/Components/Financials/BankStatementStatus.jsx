//BankStatementStatus.jsx
// src/components/BankReconciliation/BankStatementStatus.jsx
import React, { useState, useMemo } from 'react';
import { Search, Calendar, RefreshCw, Check, Undo2, ArrowUpDown, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Clock, Database } from 'lucide-react';
import { reverseBankReconciliation } from '../../services/FinancialService';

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

// Pagination Component
const Pagination = ({ totalLength, itemsPerPage, currentPage, setCurrentPage }) => {
    const totalPages = Math.ceil(totalLength / itemsPerPage);
    if (totalPages <= 1) return null;
    
    return (
      <div className="flex items-center justify-between px-6 py-4 bg-white border-t border-rose-100">
          <span className="text-sm font-medium text-slate-600">
            Showing <span className="font-semibold text-slate-900">{((currentPage - 1) * itemsPerPage) + 1}</span> to{' '}
            <span className="font-semibold text-slate-900">{Math.min(currentPage * itemsPerPage, totalLength)}</span> of{' '}
            <span className="font-semibold text-slate-900">{totalLength}</span> records
          </span>
          <div className="flex items-center gap-2">
              <button 
                onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} 
                disabled={currentPage === 1} 
                className="p-2 rounded-lg hover:bg-rose-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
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
                        ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow-lg shadow-rose-500/30' 
                        : 'text-slate-600 hover:bg-rose-50'
                    }`}
                  >
                    {page}
                  </button>
                ))}
              </div>
              <button 
                onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} 
                disabled={currentPage === totalPages} 
                className="p-2 rounded-lg hover:bg-rose-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
              >
                <ChevronRight size={18}/>
              </button>
          </div>
      </div>
    );
};

export default function BankStatementStatus({ records, physicallyMatchedTxIds, isLoading, setIsLoading, fetchData }) {
    const queryParams = new URLSearchParams(window.location.search);
    const initialSearch = queryParams.get('search') || '';

    const [searchQuery, setSearchQuery] = useState(initialSearch);
    const [startDate, setStartDate] = useState(''); 
    const [endDate, setEndDate] = useState('');     
    const [currentPage, setCurrentPage] = useState(1);
    const [sortConfig, setSortConfig] = useState({ key: 'TransactionDate', direction: 'desc' });
    const itemsPerPage = 50;
    const [isRefreshing, setIsRefreshing] = useState(false);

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

    const handleReverseReconcile = async (id) => { 
        if (window.confirm("Are you sure you want to reverse this reconciliation?")) { 
            setIsLoading(true); 
            try { 
                const res = await reverseBankReconciliation(id); 
                if(res.data.success) fetchData(); 
            } catch (error) { 
                alert("Failed to reverse."); 
            } finally { 
                setIsLoading(false); 
            } 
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

    // Calculate stats
    const totalRecords = records.length;
    const reconciledCount = records.filter(r => r.IsReconciled).length;
    const unreconciledCount = records.filter(r => !r.IsReconciled).length;
    const totalDebit = sortedAndFilteredRecords.reduce((sum, r) => sum + (parseFloat(r.Debit) || 0), 0);
    const totalCredit = sortedAndFilteredRecords.reduce((sum, r) => sum + (parseFloat(r.Credit) || 0), 0);

    const getSortIcon = (key) => {
        if (sortConfig.key !== key) return <ArrowUpDown size={16} className="text-slate-400" />;
        return sortConfig.direction === 'asc' ? <ChevronUp size={16} className="text-rose-600" /> : <ChevronDown size={16} className="text-rose-600" />;
    };

    return (
        <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl shadow-lg border border-rose-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-rose-50/50">
                    <div className="flex items-center justify-between mb-3">
                        <div className="p-2.5 bg-gradient-to-br from-rose-500 to-rose-600 rounded-xl shadow-lg shadow-rose-500/30">
                            <Database size={20} className="text-white" />
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 bg-rose-50 text-rose-700 rounded-full border border-rose-200">Total</span>
                    </div>
                    <p className="text-sm font-medium text-slate-600">Total Records</p>
                    <p className="text-xl font-bold text-slate-900">{totalRecords}</p>
                </div>
                <div className="bg-white rounded-2xl shadow-lg border border-rose-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-rose-50/50">
                    <div className="flex items-center justify-between mb-3">
                        <div className="p-2.5 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl shadow-lg shadow-emerald-500/30">
                            <Check size={20} className="text-white" />
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">Done</span>
                    </div>
                    <p className="text-sm font-medium text-slate-600">Reconciled</p>
                    <p className="text-xl font-bold text-slate-900">{reconciledCount}</p>
                </div>
                <div className="bg-white rounded-2xl shadow-lg border border-rose-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-rose-50/50">
                    <div className="flex items-center justify-between mb-3">
                        <div className="p-2.5 bg-gradient-to-br from-amber-500 to-orange-500 rounded-xl shadow-lg shadow-amber-500/30">
                            <Clock size={20} className="text-white" />
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 bg-amber-50 text-amber-700 rounded-full border border-amber-200">Pending</span>
                    </div>
                    <p className="text-sm font-medium text-slate-600">Unreconciled</p>
                    <p className="text-xl font-bold text-slate-900">{unreconciledCount}</p>
                </div>
                <div className="bg-white rounded-2xl shadow-lg border border-rose-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-rose-50/50">
                    <div className="flex items-center justify-between mb-3">
                        <div className="p-2.5 bg-gradient-to-br from-rose-500 to-orange-500 rounded-xl shadow-lg shadow-rose-500/30">
                            <Check size={20} className="text-white" />
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 bg-rose-50 text-rose-700 rounded-full border border-rose-200">Matched</span>
                    </div>
                    <p className="text-sm font-medium text-slate-600">Physically Matched</p>
                    <p className="text-xl font-bold text-slate-900">{physicallyMatchedTxIds.length}</p>
                </div>
            </div>

            {/* Search and Actions Bar */}
            <div className="bg-white rounded-2xl shadow-lg border border-rose-100 p-4">
                <div className="flex flex-col lg:flex-row gap-4">
                    <div className="flex-1 relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-rose-400" size={20} />
                        <input 
                            type="text" 
                            placeholder="Search by description or date..." 
                            value={searchQuery} 
                            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }} 
                            className="w-full pl-12 pr-4 py-3 bg-rose-50/50 border border-rose-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-transparent transition-all text-sm placeholder-rose-300"
                        />
                    </div>
                    <div className="flex gap-3">
                        <div className="flex items-center gap-2 bg-rose-50/50 border border-rose-200 rounded-xl px-3">
                            <Calendar className="w-4 h-4 text-rose-400"/>
                            <input 
                                type="date" 
                                value={startDate} 
                                onChange={(e) => { setStartDate(e.target.value); setCurrentPage(1); }} 
                                className="bg-transparent text-sm font-medium text-rose-700 outline-none cursor-pointer" 
                            />
                            <span className="text-rose-300">-</span>
                            <input 
                                type="date" 
                                value={endDate} 
                                onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }} 
                                className="bg-transparent text-sm font-medium text-rose-700 outline-none cursor-pointer" 
                            />
                        </div>
                        <button 
                            onClick={handleRefresh}
                            className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl hover:bg-rose-100 transition-colors"
                        >
                            <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
                            Refresh
                        </button>
                    </div>
                </div>
            </div>

            {/* Main Table */}
            <div className="bg-white rounded-2xl shadow-lg border border-rose-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="bg-gradient-to-r from-rose-50 to-orange-50 border-b border-rose-100">
                                <th 
                                    className="text-left py-4 px-6 text-xs font-semibold text-rose-700 uppercase tracking-wider cursor-pointer hover:text-rose-900 transition-colors"
                                    onClick={() => handleSort('TransactionDate')}
                                >
                                    <div className="flex items-center gap-2">
                                        Date {getSortIcon('TransactionDate')}
                                    </div>
                                </th>
                                <th 
                                    className="text-left py-4 px-6 text-xs font-semibold text-rose-700 uppercase tracking-wider cursor-pointer hover:text-rose-900 transition-colors"
                                    onClick={() => handleSort('Description')}
                                >
                                    <div className="flex items-center gap-2">
                                        Description {getSortIcon('Description')}
                                    </div>
                                </th>
                                <th 
                                    className="text-right py-4 px-6 text-xs font-semibold text-rose-700 uppercase tracking-wider cursor-pointer hover:text-rose-900 transition-colors"
                                    onClick={() => handleSort('Debit')}
                                >
                                    <div className="flex items-center justify-end gap-2">
                                        Debit (Rs) {getSortIcon('Debit')}
                                    </div>
                                </th>
                                <th 
                                    className="text-right py-4 px-6 text-xs font-semibold text-rose-700 uppercase tracking-wider cursor-pointer hover:text-rose-900 transition-colors"
                                    onClick={() => handleSort('Credit')}
                                >
                                    <div className="flex items-center justify-end gap-2">
                                        Credit (Rs) {getSortIcon('Credit')}
                                    </div>
                                </th>
                                <th 
                                    className="text-center py-4 px-6 text-xs font-semibold text-rose-700 uppercase tracking-wider cursor-pointer hover:text-rose-900 transition-colors"
                                    onClick={() => handleSort('IsReconciled')}
                                >
                                    <div className="flex items-center justify-center gap-2">
                                        Status {getSortIcon('IsReconciled')}
                                    </div>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-rose-50">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center">
                                        <RefreshCw className="animate-spin mx-auto mb-3 text-rose-400" size={32}/>
                                        <p className="text-slate-500 font-medium">Loading records...</p>
                                    </td>
                                </tr>
                            ) : paginatedRecords.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center">
                                        <div className="p-4 bg-rose-50 rounded-full inline-flex mb-4">
                                            <Database size={48} className="text-rose-300" />
                                        </div>
                                        <p className="text-slate-500 font-medium">No records found</p>
                                        <p className="text-sm text-slate-400 mt-1">Try adjusting your search or date filters</p>
                                    </td>
                                </tr>
                            ) : (
                                paginatedRecords.map((row) => (
                                    <tr key={row.Id} className="hover:bg-rose-50/50 transition-colors group border-b border-rose-50">
                                        <td className="py-4 px-6 text-sm font-medium text-slate-700">
                                            {new Date(row.TransactionDate).toLocaleDateString()}
                                        </td>
                                        <td className="py-4 px-6">
                                            <div className="flex items-center gap-2">
                                                {physicallyMatchedTxIds.includes(row.Id) && (
                                                    <span 
                                                        title="Matched with Physical Bank" 
                                                        className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-rose-100 text-rose-600 border border-rose-200"
                                                    >
                                                        <Check size={12} className="stroke-[3]"/>
                                                    </span>
                                                )}
                                                <span className="text-sm font-medium text-slate-900 group-hover:text-rose-700">{row.Description}</span>
                                            </div>
                                        </td>
                                        <td className="py-4 px-6 text-sm text-right font-medium text-red-600">
                                            {row.Debit > 0 ? row.Debit.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-'}
                                        </td>
                                        <td className="py-4 px-6 text-sm text-right font-medium text-emerald-600">
                                            {row.Credit > 0 ? row.Credit.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-'}
                                        </td>
                                        <td className="py-4 px-6 text-center">
                                            {row.IsReconciled ? (
                                                <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-full p-1">
                                                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 rounded-full">
                                                        <Check size={14} className="stroke-[3]"/>
                                                        Reconciled
                                                    </span>
                                                    <button 
                                                        onClick={() => handleReverseReconcile(row.Id)} 
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-500 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                                                        title="Undo this reconciliation"
                                                    >
                                                        <Undo2 size={14} className="stroke-[2.5]"/>
                                                        Undo
                                                    </button>
                                                </div>
                                            ) : (
                                                <span className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-rose-500 bg-rose-50 border border-rose-200 rounded-full">
                                                    Unreconciled
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                        {sortedAndFilteredRecords.length > 0 && (
                            <tfoot>
                                <tr className="bg-rose-50/50 border-t-2 border-rose-200">
                                    <td colSpan="2" className="py-4 px-6 text-sm font-bold text-rose-900 uppercase tracking-wider">
                                        Total
                                    </td>
                                    <td className="py-4 px-6 text-sm text-right font-bold text-rose-900">
                                        {totalDebit.toLocaleString('en-IN', {minimumFractionDigits: 2})}
                                    </td>
                                    <td className="py-4 px-6 text-sm text-right font-bold text-rose-900">
                                        {totalCredit.toLocaleString('en-IN', {minimumFractionDigits: 2})}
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
        </div>
    );
}
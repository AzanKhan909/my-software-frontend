//ActualBankMatch.jsx
import React, { useState, useEffect } from 'react';
import { CheckSquare, PlusCircle, Activity, Edit, RefreshCw, CheckCircle, X, ArrowLeft, Trash2, Calendar, Check, History, Clock, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { saveBankMatchDraft, finalizeBankMatch, deleteBankMatchDraft, getBankMatchDrafts } from '../../services/FinancialService';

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

export default function ActualBankMatch({ selectedBank, unreconciledTransactions, physicallyMatchedTxIds, isLoading, setIsLoading, fetchData, setActiveTab }) {
    const [actualMatchConfig, setActualMatchConfig] = useState({ id: null, startDate: '', endDate: '', closingBalance: '', isFinalized: false });
    const [draftsList, setDraftsList] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 50;
    
    // View Management
    const [isActualMatchStarted, setIsActualMatchStarted] = useState(false);
    const [isMatchSetupModalOpen, setIsMatchSetupModalOpen] = useState(false); 
    const [actualMatchSelections, setActualMatchSelections] = useState([]);
    const [isRefreshing, setIsRefreshing] = useState(false);

    const handleRefresh = async () => {
        setIsRefreshing(true);
        await fetchDrafts();
        setIsRefreshing(false);
    };

    const fetchDrafts = async () => {
        const bankId = selectedBank?.id || selectedBank?.Id;
        if (!bankId) return;

        try {
            const response = await getBankMatchDrafts(bankId);
            if (response.data && response.data.success) {
                setDraftsList(response.data.data || []);
            }
        } catch (error) {
            console.error("Failed to fetch drafts", error);
        }
    };

    useEffect(() => {
        if (selectedBank) {
            fetchDrafts();
        }
    }, [selectedBank]);

    const handleCreateNew = () => {
        setActualMatchConfig({ id: null, startDate: '', endDate: '', closingBalance: '', isFinalized: false });
        setActualMatchSelections([]);
        setIsMatchSetupModalOpen(true);
    };

    const handleResumeDraft = (session) => {
        setActualMatchConfig({
            id: session.id,
            startDate: session.startDate || '',
            endDate: session.endDate || '',
            closingBalance: session.closingBalance || '',
            isFinalized: session.isFinalized || false
        });
        setActualMatchSelections(session.draftIds || []);
        setIsActualMatchStarted(true);
    };

    const handleDeleteDraft = async (sessionId, isFinalized) => {
        const warning = isFinalized 
            ? "WARNING: Deleting this completed session will UN-VERIFY all transactions tied to it. Are you sure?"
            : "Are you sure you want to delete this saved draft?";
            
        if (!window.confirm(warning)) return;
        
        setIsLoading(true);
        try {
            await deleteBankMatchDraft(sessionId);
            await fetchDrafts(); 
            if (isFinalized) await fetchData();
        } catch (error) {
            alert("Failed to delete session.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleSaveDraft = async () => {
        setIsLoading(true);
        try {
            const bankId = selectedBank?.id || selectedBank?.Id;
            await saveBankMatchDraft({
                id: actualMatchConfig.id,
                bankAccountId: bankId,
                startDate: actualMatchConfig.startDate,
                endDate: actualMatchConfig.endDate,
                closingBalance: parseFloat(actualMatchConfig.closingBalance) || 0,
                draftIds: actualMatchSelections
            });
            setIsActualMatchStarted(false);
            await fetchDrafts(); 
            alert("Draft Saved Successfully!");
        } catch (error) {
            alert("Failed to save draft.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleFinalizeMatch = async () => {
        setIsLoading(true);
        try {
            const bankId = selectedBank?.id || selectedBank?.Id;
            await finalizeBankMatch({
                draftId: actualMatchConfig.id, 
                bankAccountId: bankId,
                startDate: actualMatchConfig.startDate,
                endDate: actualMatchConfig.endDate,
                closingBalance: parseFloat(actualMatchConfig.closingBalance) || 0,
                matchedIds: actualMatchSelections
            });
            
            setIsActualMatchStarted(false);
            await fetchData(); 
            await fetchDrafts();
            setActiveTab('status'); 
            alert("Physical Match Verified Successfully!");
        } catch (error) {
            alert("Failed to finalize match.");
        } finally {
            setIsLoading(false);
        }
    };

    // Stats calculations
    const completedSessions = draftsList.filter(s => s.isFinalized).length;
    const draftSessions = draftsList.filter(s => !s.isFinalized).length;
    const totalMatchedEntries = draftsList.reduce((sum, s) => sum + (s.draftIds?.length || 0), 0);

    // --- VIEW 1: DASHBOARD ---
    if (!isActualMatchStarted) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
                {/* Top Navigation Bar */}
                <div className="bg-gradient-to-r from-indigo-500 to-purple-600 shadow-lg sticky top-0 z-40">
                    <div className="max-w-7xl mx-auto px-6">
                        <div className="flex items-center justify-between h-16">
                            <div className="flex items-center gap-4">
                                <h1 className="text-xl font-bold text-white flex items-center gap-3">
                                    <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                                        <CheckSquare size={20} className="text-white" />
                                    </div>
                                    Bank Match Dashboard
                                </h1>
                            </div>
                            <div className="flex items-center gap-3 text-indigo-100">
                                <Clock size={18} />
                                <LiveClock format="full" />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="max-w-7xl mx-auto px-6 py-8">
                    {/* Stats Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
                        <div className="bg-white rounded-2xl shadow-lg border border-indigo-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-indigo-50/50">
                            <div className="flex items-center justify-between mb-3">
                                <div className="p-2.5 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl shadow-lg shadow-indigo-500/30">
                                    <History size={20} className="text-white" />
                                </div>
                                <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200">Sessions</span>
                            </div>
                            <p className="text-sm font-medium text-slate-600">Total Sessions</p>
                            <p className="text-xl font-bold text-slate-900">{draftsList.length}</p>
                        </div>
                        <div className="bg-white rounded-2xl shadow-lg border border-indigo-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-indigo-50/50">
                            <div className="flex items-center justify-between mb-3">
                                <div className="p-2.5 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl shadow-lg shadow-emerald-500/30">
                                    <CheckCircle size={20} className="text-white" />
                                </div>
                                <span className="text-xs font-semibold px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">Completed</span>
                            </div>
                            <p className="text-sm font-medium text-slate-600">Completed</p>
                            <p className="text-xl font-bold text-slate-900">{completedSessions}</p>
                        </div>
                        <div className="bg-white rounded-2xl shadow-lg border border-indigo-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-indigo-50/50">
                            <div className="flex items-center justify-between mb-3">
                                <div className="p-2.5 bg-gradient-to-br from-amber-500 to-orange-500 rounded-xl shadow-lg shadow-amber-500/30">
                                    <Edit size={20} className="text-white" />
                                </div>
                                <span className="text-xs font-semibold px-2.5 py-1 bg-amber-50 text-amber-700 rounded-full border border-amber-200">Drafts</span>
                            </div>
                            <p className="text-sm font-medium text-slate-600">Drafts</p>
                            <p className="text-xl font-bold text-slate-900">{draftSessions}</p>
                        </div>
                        <div className="bg-white rounded-2xl shadow-lg border border-indigo-100 p-5 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-indigo-50/50">
                            <div className="flex items-center justify-between mb-3">
                                <div className="p-2.5 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg shadow-blue-500/30">
                                    <Activity size={20} className="text-white" />
                                </div>
                                <span className="text-xs font-semibold px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full border border-blue-200">Verified</span>
                            </div>
                            <p className="text-sm font-medium text-slate-600">Total Verified</p>
                            <p className="text-xl font-bold text-slate-900">{physicallyMatchedTxIds.length}</p>
                        </div>
                    </div>

                    {/* Actions Bar */}
                    <div className="bg-white rounded-2xl shadow-lg border border-indigo-100 p-4 mb-6">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-sm text-indigo-600">
                                <History size={16} />
                                <span>{draftsList.length} Total Sessions</span>
                            </div>
                            <div className="flex gap-3">
                                <button 
                                    onClick={handleRefresh}
                                    className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-xl hover:bg-indigo-100 transition-colors"
                                >
                                    <RefreshCw size={16} className={isRefreshing ? 'animate-spin' : ''} />
                                    Refresh
                                </button>
                                <button 
                                    onClick={handleCreateNew} 
                                    className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl hover:from-indigo-600 hover:to-purple-700 transition-all shadow-lg shadow-indigo-500/30"
                                >
                                    <PlusCircle size={16} />
                                    Create New Match
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Sessions List */}
                    <div className="bg-white rounded-2xl shadow-lg border border-indigo-100 overflow-hidden">
                        <div className="px-6 py-6 border-b border-indigo-100 bg-gradient-to-r from-indigo-50 to-purple-50">
                            <h2 className="text-lg font-bold text-slate-900">Match Sessions History</h2>
                        </div>
                        
                        <div className="p-6">
                            {draftsList.length > 0 ? (
                                <div className="space-y-3">
                                    {draftsList.map((session) => (
                                        <div key={session.id} className="flex items-center justify-between p-5 rounded-xl border border-indigo-100 hover:border-indigo-200 hover:bg-indigo-50/30 transition-all">
                                            <div className="flex items-center gap-4">
                                                <div className={`p-3 rounded-xl shadow-lg ${
                                                    session.isFinalized ? 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/30' : 'bg-gradient-to-br from-amber-500 to-orange-500 shadow-amber-500/30'
                                                }`}>
                                                    {session.isFinalized ? 
                                                        <CheckCircle size={20} className="text-white" /> : 
                                                        <Calendar size={20} className="text-white" />
                                                    }
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-3 mb-1">
                                                        <p className="font-semibold text-slate-900">
                                                            {new Date(session.startDate).toLocaleDateString('en-GB')} - {new Date(session.endDate).toLocaleDateString('en-GB')}
                                                        </p>
                                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                                                            session.isFinalized 
                                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                                                                : 'bg-amber-50 text-amber-700 border-amber-200'
                                                        }`}>
                                                            {session.isFinalized ? 'Completed' : 'Draft'}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-4 text-sm text-slate-500">
                                                        <span>Target: <span className="font-semibold text-indigo-700">Rs. {parseFloat(session.closingBalance).toLocaleString('en-IN', {minimumFractionDigits: 2})}</span></span>
                                                        <span className="text-indigo-200">|</span>
                                                        <span>{session.draftIds?.length || 0} Entries</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button 
                                                    onClick={() => handleResumeDraft(session)} 
                                                    className="px-4 py-2 text-sm font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-xl hover:bg-indigo-100 transition-colors"
                                                >
                                                    {session.isFinalized ? 'View' : 'Resume'}
                                                </button>
                                                <button 
                                                    onClick={() => handleDeleteDraft(session.id, session.isFinalized)} 
                                                    disabled={isLoading} 
                                                    className="p-2 text-indigo-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                                                >
                                                    <Trash2 size={16}/>
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-12">
                                    <div className="p-4 bg-indigo-50 rounded-full inline-flex mb-4">
                                        <CheckSquare size={48} className="text-indigo-300" />
                                    </div>
                                    <p className="text-slate-500 font-medium">No Active Sessions</p>
                                    <p className="text-sm text-slate-400 mt-1">Sessions you save or reconcile will appear here.</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Setup Modal */}
                {isMatchSetupModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-indigo-200">
                            <div className="flex items-center justify-between p-6 border-b border-indigo-200 bg-gradient-to-r from-indigo-500 to-purple-600">
                                <h2 className="text-xl font-bold text-white flex items-center gap-3">
                                    <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                                        <CheckSquare size={20} className="text-white" />
                                    </div>
                                    New Bank Match
                                </h2>
                                <button 
                                    onClick={() => setIsMatchSetupModalOpen(false)} 
                                    className="p-2 text-indigo-100 hover:text-white transition-colors rounded-xl hover:bg-white/10"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                            <form onSubmit={(e) => { 
                                e.preventDefault(); 
                                setIsActualMatchStarted(true); 
                                setActualMatchSelections(physicallyMatchedTxIds); 
                                setIsMatchSetupModalOpen(false);
                            }} className="p-6 space-y-5">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">Start Date</label>
                                        <input 
                                            type="date" 
                                            required 
                                            value={actualMatchConfig.startDate} 
                                            onChange={e => setActualMatchConfig({...actualMatchConfig, startDate: e.target.value})} 
                                            className="w-full bg-indigo-50/50 border border-indigo-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all" 
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">End Date</label>
                                        <input 
                                            type="date" 
                                            required 
                                            value={actualMatchConfig.endDate} 
                                            onChange={e => setActualMatchConfig({...actualMatchConfig, endDate: e.target.value})} 
                                            className="w-full bg-indigo-50/50 border border-indigo-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all" 
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">Target Closing Balance</label>
                                    <div className="relative">
                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-400 font-medium">Rs.</span>
                                        <input 
                                            type="number" 
                                            step="0.01" 
                                            required 
                                            value={actualMatchConfig.closingBalance} 
                                            onChange={e => setActualMatchConfig({...actualMatchConfig, closingBalance: e.target.value})} 
                                            className="w-full bg-indigo-50/50 border border-indigo-200 rounded-xl pl-12 pr-4 py-3 font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all" 
                                            placeholder="0.00" 
                                        />
                                    </div>
                                </div>
                                <button 
                                    type="submit" 
                                    className="w-full py-3 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl hover:from-indigo-600 hover:to-purple-700 transition-all shadow-lg shadow-indigo-500/30"
                                >
                                    Start Matching Workspace
                                </button>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // --- VIEW 2: ACTIVE FULL-SCREEN MATCHING WORKSPACE ---
    const sDate = new Date(actualMatchConfig.startDate).setHours(0,0,0,0);
    const eDate = new Date(actualMatchConfig.endDate).setHours(23,59,59,999);
    
    let matchableRecords = unreconciledTransactions.filter(r => {
        const txDate = new Date(r.TransactionDate).getTime();
        return txDate >= sDate && txDate <= eDate;
    });

    if (searchQuery) {
        const q = searchQuery.toLowerCase();
        matchableRecords = matchableRecords.filter(r => 
            (r.Description || '').toLowerCase().includes(q)
        );
    }

    const paginatedRecords = matchableRecords.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
    const totalPages = Math.ceil(matchableRecords.length / itemsPerPage);

    const clearedAmount = matchableRecords
        .filter(r => actualMatchSelections.includes(r.Id || r.id))
        .reduce((sum, r) => sum + (r.Credit || 0) - (r.Debit || 0), 0);
    
    const closingBalanceNum = parseFloat(actualMatchConfig.closingBalance) || 0;
    const diffAmount = closingBalanceNum - clearedAmount;

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 flex flex-col">
            {/* Top Navigation Bar */}
            <div className="bg-gradient-to-r from-indigo-500 to-purple-600 shadow-lg sticky top-0 z-40">
                <div className="max-w-7xl mx-auto px-6">
                    <div className="flex items-center justify-between h-16">
                        <div className="flex items-center gap-4">
                            <button 
                                onClick={() => setIsActualMatchStarted(false)}
                                className="flex items-center gap-2 text-indigo-100 hover:text-white transition-colors"
                            >
                                <ArrowLeft size={20} />
                                <span className="text-sm font-medium">Back to Dashboard</span>
                            </button>
                            <div className="w-px h-6 bg-indigo-400/30"></div>
                            <h1 className="text-xl font-bold text-white flex items-center gap-3">
                                <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                                    <CheckSquare size={20} className="text-white" />
                                </div>
                                Bank Match Workspace
                            </h1>
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                                actualMatchConfig.isFinalized ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-indigo-100 text-indigo-700 border-indigo-200'
                            }`}>
                                {actualMatchConfig.isFinalized ? 'Completed Session' : (actualMatchConfig.id ? 'Draft' : 'New')}
                            </span>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2 text-sm text-indigo-100">
                                <Calendar size={16} />
                                <span>{new Date(actualMatchConfig.startDate).toLocaleDateString('en-GB')} - {new Date(actualMatchConfig.endDate).toLocaleDateString('en-GB')}</span>
                            </div>
                            <Clock size={18} className="text-indigo-200" />
                            <LiveClock format="timeOnly" />
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex-1 max-w-7xl mx-auto px-6 py-6 w-full">
                {/* Search Bar */}
                <div className="bg-white rounded-2xl shadow-lg border border-indigo-100 p-4 mb-6">
                    <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-400" size={20} />
                        <input 
                            type="text" 
                            placeholder="Search transactions by description..." 
                            value={searchQuery} 
                            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }} 
                            className="w-full pl-12 pr-4 py-3 bg-indigo-50/50 border border-indigo-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all text-sm placeholder-indigo-300"
                        />
                    </div>
                </div>

                {/* Transactions Table */}
                <div className="bg-white rounded-2xl shadow-lg border border-indigo-100 overflow-hidden mb-6">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="bg-gradient-to-r from-indigo-50 to-purple-50 border-b border-indigo-100">
                                    <th className="text-left py-4 px-6 text-xs font-semibold text-indigo-700 uppercase tracking-wider">Date</th>
                                    <th className="text-left py-4 px-6 text-xs font-semibold text-indigo-700 uppercase tracking-wider">Description</th>
                                    <th className="text-right py-4 px-6 text-xs font-semibold text-indigo-700 uppercase tracking-wider">Debit (Rs)</th>
                                    <th className="text-right py-4 px-6 text-xs font-semibold text-indigo-700 uppercase tracking-wider">Credit (Rs)</th>
                                    <th className="text-center py-4 px-6 text-xs font-semibold text-indigo-700 uppercase tracking-wider">Verified</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-indigo-50">
                                {paginatedRecords.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="py-12 text-center">
                                            <div className="p-4 bg-indigo-50 rounded-full inline-flex mb-4">
                                                <Search size={48} className="text-indigo-300" />
                                            </div>
                                            <p className="text-slate-500 font-medium">No transactions found</p>
                                            <p className="text-sm text-slate-400 mt-1">No transactions match your criteria for this period</p>
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedRecords.map(r => {
                                        const recordId = r.Id || r.id;
                                        const isChecked = actualMatchSelections.includes(recordId);
                                        return (
                                            <tr key={recordId} className={`hover:bg-indigo-50/50 transition-colors border-b border-indigo-50 ${isChecked ? 'bg-indigo-50/50' : ''}`}>
                                                <td className="py-4 px-6 text-sm font-medium text-slate-700">
                                                    {new Date(r.TransactionDate).toLocaleDateString('en-GB')}
                                                </td>
                                                <td className="py-4 px-6 text-sm font-medium text-slate-900 group-hover:text-indigo-700">
                                                    {r.Description}
                                                </td>
                                                <td className="py-4 px-6 text-sm text-right font-medium text-red-600">
                                                    {r.Debit > 0 ? r.Debit.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-'}
                                                </td>
                                                <td className="py-4 px-6 text-sm text-right font-medium text-emerald-600">
                                                    {r.Credit > 0 ? r.Credit.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-'}
                                                </td>
                                                <td className="py-4 px-6 text-center">
                                                    <label className="relative inline-flex items-center justify-center cursor-pointer">
                                                        <input 
                                                            type="checkbox" 
                                                            checked={isChecked} 
                                                            onChange={() => {
                                                                setActualMatchSelections(prev => prev.includes(recordId) ? prev.filter(id => id !== recordId) : [...prev, recordId]);
                                                            }}
                                                            className="sr-only peer"
                                                        />
                                                        <div className={`w-8 h-8 rounded-lg border-2 transition-all flex items-center justify-center ${
                                                            isChecked 
                                                                ? 'bg-gradient-to-r from-indigo-500 to-purple-600 border-indigo-500 shadow-lg shadow-indigo-500/30' 
                                                                : 'border-indigo-200 bg-white hover:border-indigo-400'
                                                        }`}>
                                                            <Check size={18} className={`text-white transition-transform ${isChecked ? 'scale-100' : 'scale-0'}`} strokeWidth={3}/>
                                                        </div>
                                                    </label>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="flex items-center justify-between px-6 py-4 bg-white border-t border-indigo-100">
                            <span className="text-sm font-medium text-slate-600">
                                Showing <span className="font-semibold text-slate-900">{((currentPage - 1) * itemsPerPage) + 1}</span> to{' '}
                                <span className="font-semibold text-slate-900">{Math.min(currentPage * itemsPerPage, matchableRecords.length)}</span> of{' '}
                                <span className="font-semibold text-slate-900">{matchableRecords.length}</span> transactions
                            </span>
                            <div className="flex items-center gap-2">
                                <button 
                                    onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} 
                                    disabled={currentPage === 1} 
                                    className="p-2 rounded-lg hover:bg-indigo-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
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
                                                    ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/30' 
                                                    : 'text-slate-600 hover:bg-indigo-50'
                                            }`}
                                        >
                                            {page}
                                        </button>
                                    ))}
                                </div>
                                <button 
                                    onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} 
                                    disabled={currentPage === totalPages} 
                                    className="p-2 rounded-lg hover:bg-indigo-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                                >
                                    <ChevronRight size={18}/>
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Bottom Stats and Actions */}
                <div className="bg-white rounded-2xl shadow-lg border border-indigo-100 p-6">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                        <div className="bg-indigo-50/50 rounded-xl p-4 border border-indigo-200">
                            <label className="text-xs font-semibold text-indigo-600 uppercase tracking-wider mb-2 block">Target Balance</label>
                            <div className="flex items-center gap-1">
                                <span className="font-bold text-lg text-indigo-400">Rs.</span>
                                <input 
                                    type="number" 
                                    step="0.01"
                                    value={actualMatchConfig.closingBalance} 
                                    onChange={e => setActualMatchConfig({...actualMatchConfig, closingBalance: e.target.value})}
                                    className="bg-transparent font-bold text-lg text-indigo-900 outline-none w-full"
                                />
                            </div>
                        </div>
                        <div className="bg-indigo-50/50 rounded-xl p-4 border border-indigo-200">
                            <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wider mb-2">Cleared Amount</p>
                            <p className="font-bold text-lg text-indigo-600">Rs. {clearedAmount.toLocaleString('en-IN', {minimumFractionDigits: 2})}</p>
                        </div>
                        <div className={`rounded-xl p-4 border ${
                            diffAmount === 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'
                        }`}>
                            <p className={`text-xs font-semibold uppercase tracking-wider mb-2 ${
                                diffAmount === 0 ? 'text-emerald-600' : 'text-red-600'
                            }`}>Difference</p>
                            <p className={`font-bold text-lg ${
                                diffAmount === 0 ? 'text-emerald-600' : 'text-red-600'
                            }`}>Rs. {Math.abs(diffAmount).toLocaleString('en-IN', {minimumFractionDigits: 2})}</p>
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-3">
                        <button 
                            onClick={handleSaveDraft} 
                            className="px-6 py-3 text-sm font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-xl hover:bg-indigo-100 transition-colors disabled:opacity-50" 
                            disabled={isLoading}
                        >
                            {isLoading ? 'Saving...' : 'Save as Draft'}
                        </button>
                        <button 
                            disabled={diffAmount !== 0 || isLoading}
                            onClick={handleFinalizeMatch} 
                            className={`px-6 py-3 text-sm font-medium rounded-xl transition-all shadow-lg disabled:cursor-not-allowed ${
                                diffAmount === 0 
                                    ? 'text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-emerald-500/30' 
                                    : 'text-slate-400 bg-slate-100 border border-slate-200'
                            }`}
                        >
                            {isLoading ? 'Finalizing...' : actualMatchConfig.isFinalized ? 'Update Match' : 'Finalize Match'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
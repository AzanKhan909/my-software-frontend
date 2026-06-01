//Chart of Accounts.jsx
import React, { useState, useMemo } from 'react';
import { ListTree, AlertCircle, Plus, Search, Edit, Trash2, FileDown, X, List, Clock, RefreshCw, ArrowUpDown, ArrowUp, ArrowDown, ArrowLeft, TrendingUp, TrendingDown, Wallet } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Header, Pagination } from './SharedComponents';

// ==================== EMBEDDED UTILITIES ====================

// Account Rules Function
const getAccountRules = (codeNum) => {
    if (isNaN(codeNum) || codeNum < 0) return { statement: 'Unknown', primary: 'DR', secondary: 'CR', label: 'Invalid' };
    if (codeNum >= 0 && codeNum <= 1999) return { statement: 'Balance Sheet', primary: 'DR', secondary: 'CR', label: 'Assets (1st: DR, 2nd: CR)' };
    if (codeNum >= 2000 && codeNum <= 3999) return { statement: 'Balance Sheet', primary: 'CR', secondary: 'DR', label: 'Liabilities/Equity (1st: CR, 2nd: DR)' };
    if (codeNum >= 4000 && codeNum <= 4999) return { statement: 'Profit & Loss', primary: 'CR', secondary: 'DR', label: 'Income/Revenue (1st: CR, 2nd: DR)' };
    if (codeNum >= 5000 && codeNum <= 9999) return { statement: 'Profit & Loss', primary: 'DR', secondary: 'CR', label: 'Expenses (1st: DR, 2nd: CR)' };
    return { statement: 'Unknown', primary: 'DR', secondary: 'CR', label: 'Out of Range' };
};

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

// ==================== MAIN COMPONENT ====================

export default function ChartOfAccounts({ accounts, journalsList, isLoading, currentTime, setActiveView, refreshActiveData, handleOpenModal, handleDeleteAccount }) {
  const itemsPerPage = 50;
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: 'code', direction: 'asc' });

  const todayString = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  // Filter accounts
  const filteredAccounts = useMemo(() => {
    return (accounts || []).filter(acc => {
      const q = searchQuery.toLowerCase();
      return (acc.name || acc.Name || '').toLowerCase().includes(q) || 
             (acc.code || acc.Code || '').toString().includes(q);
    });
  }, [accounts, searchQuery]);

  // Sort accounts
  const sortedAccounts = useMemo(() => {
    const sortableAccounts = [...filteredAccounts];
    if (sortConfig.key) {
      sortableAccounts.sort((a, b) => {
        let aValue = a[sortConfig.key] || a[sortConfig.key.charAt(0).toUpperCase() + sortConfig.key.slice(1)] || '';
        let bValue = b[sortConfig.key] || b[sortConfig.key.charAt(0).toUpperCase() + sortConfig.key.slice(1)] || '';
        
        if (['code', 'debit', 'credit'].includes(sortConfig.key)) {
          aValue = parseFloat(aValue) || 0;
          bValue = parseFloat(bValue) || 0;
        } else {
          aValue = String(aValue).toLowerCase();
          bValue = String(bValue).toLowerCase();
        }
        
        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return sortableAccounts;
  }, [filteredAccounts, sortConfig]);

  const paginatedReport = sortedAccounts.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
    setCurrentPage(1);
  };

  const getSortIcon = (key) => {
    if (sortConfig.key !== key) return <ArrowUpDown size={16} className="text-slate-400" />;
    return sortConfig.direction === 'asc' ? <ArrowUp size={16} className="text-blue-600" /> : <ArrowDown size={16} className="text-blue-600" />;
  };

  // Stats calculation
  const stats = useMemo(() => {
    const totalAccounts = filteredAccounts.length;
    const totalDebitAccounts = filteredAccounts.filter(a => {
      const d = parseFloat(a.debit ?? a.Debit ?? 0);
      const c = parseFloat(a.credit ?? a.Credit ?? 0);
      return d > 0;
    }).length;
    const totalCreditAccounts = filteredAccounts.filter(a => {
      const c = parseFloat(a.credit ?? a.Credit ?? 0);
      return c > 0;
    }).length;
    const totalDebitBalance = filteredAccounts.reduce((sum, a) => sum + parseFloat(a.debit ?? a.Debit ?? 0), 0);
    const totalCreditBalance = filteredAccounts.reduce((sum, a) => sum + parseFloat(a.credit ?? a.Credit ?? 0), 0);
    
    return { totalAccounts, totalDebitAccounts, totalCreditAccounts, totalDebitBalance, totalCreditBalance };
  }, [filteredAccounts]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    
    try {
      if (refreshActiveData && typeof refreshActiveData === 'function') {
        await refreshActiveData();
      }
      
      setTimeout(() => {
        window.location.reload();
      }, 800);
      
    } catch (error) {
      console.error('Refresh failed:', error);
      window.location.reload();
    }
  };

  // Breakdown logic
  const getAccountBreakdown = (accountCode) => {
      const transactions = [];
      let totalGrossDr = 0;
      let totalGrossCr = 0;

      (journalsList || []).forEach(journal => {
          (journal.lines || journal.Lines || []).forEach(line => {
              const accId = line.accountId || line.AccountId;
              const accData = accounts.find(a => a.id === accId || a.Id === accId);
              const currentCode = accData ? (accData.code || accData.Code) : accId;

              if (currentCode === accountCode) {
                  const dr = parseFloat(line.debit || line.Debit || 0);
                  const cr = parseFloat(line.credit || line.Credit || 0);
                  
                  transactions.push({
                      date: new Date(journal.date || journal.Date),
                      reference: journal.referenceNo || journal.ReferenceNo,
                      narration: journal.narration || journal.Narration,
                      description: line.description || line.Description,
                      debit: dr,
                      credit: cr
                  });

                  totalGrossDr += dr;
                  totalGrossCr += cr;
              }
          });
      });

      transactions.sort((a, b) => a.date - b.date);

      let netBalance = 0;
      let netType = '';
      if (totalGrossDr > totalGrossCr) { 
        netBalance = totalGrossDr - totalGrossCr; 
        netType = 'Dr'; 
      } else if (totalGrossCr > totalGrossDr) { 
        netBalance = totalGrossCr - totalGrossDr; 
        netType = 'Cr'; 
      } else { 
        netBalance = 0; 
        netType = '-'; 
      }

      return { transactions, totalGrossDr, totalGrossCr, netBalance, netType };
  };

  const generateLedgerPDF = (breakdown, accountCode, accountName) => {
    try {
        const doc = new jsPDF();
        doc.setFontSize(18); 
        doc.setFont("helvetica", "bold"); 
        doc.text("Account Ledger", 14, 22);
        doc.setFontSize(12); 
        doc.setFont("helvetica", "bold"); 
        doc.text(`Account: ${accountCode} - ${accountName}`, 14, 30);
        doc.setFontSize(10); 
        doc.setFont("helvetica", "normal"); 
        doc.text(`Generated on: ${todayString}`, 14, 36);

        const tableColumn = ["Date", "Ref / Source", "Narration / Description", "Debit (Rs)", "Credit (Rs)"];
        const tableRows = [];

        breakdown.transactions.forEach(txn => {
            const descriptionText = txn.description && txn.description !== txn.narration ? 
              `${txn.narration}\n${txn.description}` : txn.narration;
            tableRows.push([
                txn.date.toLocaleDateString(), 
                txn.reference, 
                descriptionText,
                txn.debit > 0 ? txn.debit.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-',
                txn.credit > 0 ? txn.credit.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-'
            ]);
        });

        tableRows.push([
            { content: 'GROSS TOTALS', colSpan: 3, styles: { fontStyle: 'bold', halign: 'right' } },
            { content: breakdown.totalGrossDr.toLocaleString('en-IN', {minimumFractionDigits: 2}), styles: { fontStyle: 'bold', halign: 'right' } },
            { content: breakdown.totalGrossCr.toLocaleString('en-IN', {minimumFractionDigits: 2}), styles: { fontStyle: 'bold', halign: 'right' } }
        ]);
        
        tableRows.push([
            { content: `ENDING NET BALANCE (${breakdown.netType})`, colSpan: 3, styles: { fontStyle: 'bold', halign: 'right', fillColor: [219, 234, 254] } },
            { content: breakdown.netBalance > 0 ? breakdown.netBalance.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '0.00', colSpan: 2, styles: { fontStyle: 'bold', halign: 'center', fillColor: [219, 234, 254] } }
        ]);

        autoTable(doc, { 
          startY: 44, 
          head: [tableColumn], 
          body: tableRows, 
          theme: 'grid', 
          headStyles: { fillColor: [59, 130, 246] }, 
          styles: { fontSize: 9, cellPadding: 3 }, 
          columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' } } 
        });
        doc.save(`Ledger_${accountCode}_${todayString.replace(/ /g, '_')}.pdf`);
    } catch (error) { 
      alert("Failed to generate Ledger PDF."); 
    }
  };

  let selectedBreakdown = null;
  if (selectedAccount) selectedBreakdown = getAccountBreakdown(selectedAccount.code || selectedAccount.Code);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      {/* Top Navigation Bar */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 shadow-lg sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => setActiveView('dashboard')}
                className="flex items-center gap-2 text-blue-100 hover:text-white transition-colors"
              >
                <ArrowLeft size={20} />
                <span className="text-sm font-medium">Dashboard</span>
              </button>
              <div className="w-px h-6 bg-blue-400/30"></div>
              <h1 className="text-xl font-bold text-white flex items-center gap-3">
                <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                  <ListTree size={20} className="text-white" />
                </div>
                Chart of Accounts
              </h1>
            </div>
            <div className="flex items-center gap-3 text-blue-100">
              <Clock size={18} />
              <LiveClock format="full" />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {/* Total Accounts Card */}
          <div className="bg-white rounded-2xl shadow-lg border border-blue-100 p-6 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-blue-50/50">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl shadow-lg shadow-blue-500/30">
                <Wallet size={24} className="text-white" />
              </div>
              <span className="text-xs font-semibold px-3 py-1 bg-blue-50 text-blue-700 rounded-full border border-blue-200">Total</span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-600">Total Accounts</p>
              <p className="text-2xl font-bold text-slate-900">{stats.totalAccounts}</p>
            </div>
          </div>

          {/* Debit Accounts Card */}
          <div className="bg-white rounded-2xl shadow-lg border border-blue-100 p-6 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-blue-50/50">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg shadow-blue-500/30">
                <TrendingUp size={24} className="text-white" />
              </div>
              <span className="text-xs font-semibold px-3 py-1 bg-blue-50 text-blue-700 rounded-full border border-blue-200">Debit</span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-600">Debit Accounts</p>
              <p className="text-2xl font-bold text-slate-900">{stats.totalDebitAccounts}</p>
            </div>
          </div>

          {/* Credit Accounts Card */}
          <div className="bg-white rounded-2xl shadow-lg border border-blue-100 p-6 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-blue-50/50">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl shadow-lg shadow-indigo-500/30">
                <TrendingDown size={24} className="text-white" />
              </div>
              <span className="text-xs font-semibold px-3 py-1 bg-blue-50 text-blue-700 rounded-full border border-blue-200">Credit</span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-600">Credit Accounts</p>
              <p className="text-2xl font-bold text-slate-900">{stats.totalCreditAccounts}</p>
            </div>
          </div>

          {/* Net Balance Card */}
          <div className="bg-white rounded-2xl shadow-lg border border-blue-100 p-6 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-blue-50/50">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl shadow-lg shadow-amber-500/30">
                <AlertCircle size={24} className="text-white" />
              </div>
              <span className="text-xs font-semibold px-3 py-1 bg-amber-50 text-amber-700 rounded-full border border-amber-200">Balance</span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-600">Net Balance</p>
              <p className="text-2xl font-bold text-slate-900">
                Rs. {(stats.totalDebitBalance - stats.totalCreditBalance).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </p>
            </div>
          </div>
        </div>

        {/* Search and Actions Bar - REMOVED IMPORT BUTTON */}
        <div className="bg-white rounded-2xl shadow-lg border border-blue-100 p-4 mb-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-400" size={20} />
              <input 
                type="text" 
                placeholder="Search accounts by name or code..." 
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                className="w-full pl-12 pr-4 py-3 bg-blue-50/50 border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-sm placeholder-blue-300"
              />
            </div>
            <div className="flex gap-3">
              {/* Refresh Button */}
              <button 
                onClick={handleRefresh}
                disabled={isRefreshing}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ${
                  isRefreshing 
                    ? 'text-blue-400 bg-blue-100 border border-blue-200 cursor-wait'
                    : 'text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 hover:shadow-md'
                }`}
              >
                <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
                {isRefreshing ? 'Refreshing...' : 'Refresh'}
              </button>
              <button 
                onClick={() => handleOpenModal()} 
                className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-white bg-gradient-to-r from-blue-500 to-indigo-600 rounded-xl hover:from-blue-600 hover:to-indigo-700 transition-all shadow-lg shadow-blue-500/30"
              >
                <Plus size={18} />
                Add Account
              </button>
            </div>
          </div>
        </div>

        {/* Main Table */}
        <div className="bg-white rounded-2xl shadow-lg border border-blue-100 overflow-hidden">
          {/* Table Header */}
          <div className="px-6 py-6 border-b border-blue-100 bg-gradient-to-r from-blue-50 to-indigo-50">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">DUKES TECH SERVICES</h2>
                <p className="text-sm text-blue-600 mt-1">
                  Chart of Accounts as at {todayString}
                </p>
              </div>
              <div className="flex items-center gap-2 text-sm text-blue-600">
                <Wallet size={16} />
                <span>{filteredAccounts.length} accounts</span>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-blue-100">
                  <th 
                    className="text-left py-4 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider cursor-pointer hover:text-blue-900 transition-colors"
                    onClick={() => handleSort('code')}
                  >
                    <div className="flex items-center gap-2">
                      Code {getSortIcon('code')}
                    </div>
                  </th>
                  <th 
                    className="text-left py-4 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider cursor-pointer hover:text-blue-900 transition-colors"
                    onClick={() => handleSort('name')}
                  >
                    <div className="flex items-center gap-2">
                      Account Name {getSortIcon('name')}
                    </div>
                  </th>
                  <th 
                    className="text-left py-4 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider cursor-pointer hover:text-blue-900 transition-colors"
                    onClick={() => handleSort('category')}
                  >
                    <div className="flex items-center gap-2">
                      Category {getSortIcon('category')}
                    </div>
                  </th>
                  <th 
                    className="text-right py-4 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider cursor-pointer hover:text-blue-900 transition-colors"
                    onClick={() => handleSort('debit')}
                  >
                    <div className="flex items-center justify-end gap-2">
                      Debit (Rs) {getSortIcon('debit')}
                    </div>
                  </th>
                  <th 
                    className="text-right py-4 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider cursor-pointer hover:text-blue-900 transition-colors"
                    onClick={() => handleSort('credit')}
                  >
                    <div className="flex items-center justify-end gap-2">
                      Credit (Rs) {getSortIcon('credit')}
                    </div>
                  </th>
                  <th className="text-center py-4 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-50">
                {paginatedReport.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center">
                      <div className="p-4 bg-blue-50 rounded-full inline-flex mb-4">
                        <ListTree size={48} className="text-blue-300" />
                      </div>
                      <p className="text-slate-500 font-medium">No accounts found</p>
                      <p className="text-sm text-slate-400 mt-1">Try adjusting your search criteria</p>
                    </td>
                  </tr>
                ) : (
                  paginatedReport.map((acc, idx) => {
                    const debitVal = parseFloat(acc.debit ?? acc.Debit ?? 0);
                    const creditVal = parseFloat(acc.credit ?? acc.Credit ?? 0);
                    
                    return (
                      <tr 
                        key={idx} 
                        onClick={() => setSelectedAccount(acc)} 
                        className="hover:bg-blue-50/50 transition-colors cursor-pointer group border-b border-blue-50"
                      >
                        <td className="py-4 px-6 text-sm font-mono font-medium text-blue-700 group-hover:text-blue-900">
                          {(acc.code || acc.Code || 0).toString().padStart(4, '0')}
                        </td>
                        <td className="py-4 px-6 text-sm font-medium text-slate-900 group-hover:text-blue-700">
                          {acc.name || acc.Name}
                        </td>
                        <td className="py-4 px-6">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 group-hover:bg-blue-100">
                            {acc.category || acc.Category}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-sm text-right font-medium text-emerald-600">
                          {debitVal === 0 && creditVal > 0 ? 
                            <span className="text-slate-300">-</span> : 
                            debitVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })
                          }
                        </td>
                        <td className="py-4 px-6 text-sm text-right font-medium text-red-600">
                          {creditVal === 0 && debitVal > 0 ? 
                            <span className="text-slate-300">-</span> : 
                            creditVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })
                          }
                        </td>
                        <td className="py-4 px-6 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button 
                              onClick={(e) => { e.stopPropagation(); handleOpenModal(acc); }} 
                              className="p-2 rounded-lg text-blue-400 hover:text-blue-600 hover:bg-blue-50 border border-transparent hover:border-blue-200 transition-all"
                              title="Edit Account"
                            >
                              <Edit size={16}/>
                            </button>
                            <button 
                              onClick={(e) => { e.stopPropagation(); handleDeleteAccount(acc); }} 
                              className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition-all"
                              title="Delete Account"
                            >
                              <Trash2 size={16}/>
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          <Pagination 
            totalLength={sortedAccounts.length} 
            itemsPerPage={itemsPerPage} 
            currentPage={currentPage} 
            setCurrentPage={setCurrentPage} 
          />
        </div>
      </div>

      {/* Account Breakdown Modal */}
      {selectedAccount && selectedBreakdown && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col border border-blue-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-blue-200 bg-gradient-to-r from-blue-500 to-indigo-600">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-3">
                  <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                    <List size={20} className="text-white" />
                  </div>
                  Account Ledger
                </h2>
                <p className="text-sm text-blue-100 mt-1">
                  {selectedAccount.code || selectedAccount.Code} - {selectedAccount.name || selectedAccount.Name}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => generateLedgerPDF(selectedBreakdown, selectedAccount.code || selectedAccount.Code, selectedAccount.name || selectedAccount.Name)}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-700 bg-white rounded-xl hover:bg-blue-50 transition-all shadow-lg"
                >
                  <FileDown size={16} />
                  Export PDF
                </button>
                <button 
                  onClick={() => setSelectedAccount(null)}
                  className="p-2 text-blue-100 hover:text-white transition-colors rounded-xl hover:bg-white/10"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto">
              <table className="w-full">
                <thead className="sticky top-0 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-blue-200">
                  <tr>
                    <th className="text-left py-3 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider">Date</th>
                    <th className="text-left py-3 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider">Reference</th>
                    <th className="text-left py-3 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider">Description</th>
                    <th className="text-right py-3 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider">Debit (Rs)</th>
                    <th className="text-right py-3 px-6 text-xs font-semibold text-blue-700 uppercase tracking-wider">Credit (Rs)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-50">
                  {selectedBreakdown.transactions.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-12 text-center text-slate-500">
                        No transactions found for this account
                      </td>
                    </tr>
                  ) : (
                    selectedBreakdown.transactions.map((txn, idx) => (
                      <tr key={idx} className="hover:bg-blue-50/50 transition-colors border-b border-blue-50">
                        <td className="py-3 px-6 text-sm text-slate-600">
                          {txn.date.toLocaleDateString()}
                        </td>
                        <td className="py-3 px-6">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-blue-50 text-blue-700 border border-blue-200">
                            {txn.reference}
                          </span>
                        </td>
                        <td className="py-3 px-6">
                          <p className="text-sm font-medium text-slate-900">{txn.narration}</p>
                          {txn.description && txn.description !== txn.narration && (
                            <p className="text-xs text-slate-500 mt-0.5">{txn.description}</p>
                          )}
                        </td>
                        <td className="py-3 px-6 text-sm text-right font-medium text-emerald-600">
                          {txn.debit > 0 ? txn.debit.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-'}
                        </td>
                        <td className="py-3 px-6 text-sm text-right font-medium text-red-600">
                          {txn.credit > 0 ? txn.credit.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-blue-50/50 border-t-2 border-blue-200">
                    <td colSpan="3" className="py-3 px-6 text-sm font-bold text-blue-900 text-right">
                      Gross Totals
                    </td>
                    <td className="py-3 px-6 text-sm text-right font-bold text-blue-900">
                      {selectedBreakdown.totalGrossDr.toLocaleString('en-IN', {minimumFractionDigits: 2})}
                    </td>
                    <td className="py-3 px-6 text-sm text-right font-bold text-blue-900">
                      {selectedBreakdown.totalGrossCr.toLocaleString('en-IN', {minimumFractionDigits: 2})}
                    </td>
                  </tr>
                  <tr className="bg-gradient-to-r from-blue-500 to-indigo-600">
                    <td colSpan="3" className="py-3 px-6 text-sm font-bold text-white text-right">
                      Net Balance ({selectedBreakdown.netType})
                    </td>
                    <td colSpan="2" className="py-3 px-6 text-sm text-center font-bold text-white">
                      {selectedBreakdown.netBalance > 0 
                        ? selectedBreakdown.netBalance.toLocaleString('en-IN', {minimumFractionDigits: 2}) 
                        : '0.00'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

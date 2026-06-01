//TrialBalnce.jsx
import React, { useState, useMemo } from 'react';
import { Scale, Check, AlertCircle, Search, FileDown, X, List, FileSpreadsheet, ArrowLeft, Clock, RefreshCw, ArrowUpDown, ArrowUp, ArrowDown, Calendar, TrendingUp, TrendingDown, Wallet } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Pagination } from './SharedComponents'; // Import from SharedComponents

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

export default function TrialBalance({ trialBalance, accounts, journalsList, isLoading, currentTime, setActiveView, refreshActiveData }) {
  const itemsPerPage = 50;
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [sortConfig, setSortConfig] = useState({ key: 'code', direction: 'asc' });
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const handleRefresh = async () => {
    setIsRefreshing(true);
    
    try {
      // First try to call refreshActiveData if it exists
      if (refreshActiveData && typeof refreshActiveData === 'function') {
        await refreshActiveData();
      }
      
      // Show spinning animation briefly then reload
      setTimeout(() => {
        window.location.reload();
      }, 800); // Brief delay to show the spinning animation
      
    } catch (error) {
      console.error('Refresh failed:', error);
      // If refreshActiveData fails, still reload the page
      window.location.reload();
    }
  };

  const getNetTrialBalanceAccounts = () => {
      const tbAccountsRaw = trialBalance?.accounts || trialBalance?.Accounts || [];
      
      // Filter by date range for transactions
      let filteredJournalsList = journalsList || [];
      if (startDate || endDate) {
        const start = startDate ? new Date(startDate) : null;
        if (start) start.setHours(0, 0, 0, 0);
        const end = endDate ? new Date(endDate) : null;
        if (end) end.setHours(23, 59, 59, 999);
        
        filteredJournalsList = filteredJournalsList.filter(j => {
          const jDate = new Date(j.date || j.Date);
          const matchesStart = start ? jDate >= start : true;
          const matchesEnd = end ? jDate <= end : true;
          return matchesStart && matchesEnd;
        });
      }
      
      // Calculate aggregated balances from filtered journals
      const accountBalances = {};
      
      accounts.forEach(acc => {
        const code = parseInt(acc.code || acc.Code);
        accountBalances[code] = {
          code: code,
          name: acc.name || acc.Name,
          type: acc.category || acc.Category || 'Uncategorized',
          grossDebit: 0,
          grossCredit: 0
        };
      });
      
      filteredJournalsList.forEach(journal => {
        (journal.lines || journal.Lines || []).forEach(line => {
          const accId = line.accountId || line.AccountId;
          const accData = accounts.find(a => a.id === accId || a.Id === accId);
          if (accData) {
            const code = parseInt(accData.code || accData.Code);
            if (accountBalances[code]) {
              accountBalances[code].grossDebit += parseFloat(line.debit || line.Debit || 0);
              accountBalances[code].grossCredit += parseFloat(line.credit || line.Credit || 0);
            }
          }
        });
      });
      
      return Object.values(accountBalances).map(acc => {
        let netDebit = 0;
        let netCredit = 0;
        
        if (acc.grossDebit > acc.grossCredit) {
          netDebit = acc.grossDebit - acc.grossCredit;
        } else if (acc.grossCredit > acc.grossDebit) {
          netCredit = acc.grossCredit - acc.grossDebit;
        }
        
        return {
          code: acc.code,
          name: acc.name,
          type: acc.type,
          debit: netDebit,
          credit: netCredit
        };
      }).filter(a => a.debit !== 0 || a.credit !== 0);
  };

  let enrichedAccounts = getNetTrialBalanceAccounts();

  if (searchQuery) {
      const q = searchQuery.toLowerCase();
      enrichedAccounts = enrichedAccounts.filter(a => 
        a.name.toLowerCase().includes(q) || 
        a.code.toString().includes(q) || 
        a.type.toLowerCase().includes(q)
      );
  }

  // Sort accounts
  const sortedAccounts = useMemo(() => {
    const sortableAccounts = [...enrichedAccounts];
    if (sortConfig.key) {
      sortableAccounts.sort((a, b) => {
        let aValue = a[sortConfig.key];
        let bValue = b[sortConfig.key];
        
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
  }, [enrichedAccounts, sortConfig]);

  // Sort handler
  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
    setCurrentPage(1);
  };

  // Sort icon helper
  const getSortIcon = (key) => {
    if (sortConfig.key !== key) return <ArrowUpDown size={16} className="text-slate-400" />;
    return sortConfig.direction === 'asc' ? <ArrowUp size={16} className="text-indigo-600" /> : <ArrowDown size={16} className="text-indigo-600" />;
  };

  const totalDr = sortedAccounts.reduce((sum, acc) => sum + acc.debit, 0);
  const totalCr = sortedAccounts.reduce((sum, acc) => sum + acc.credit, 0);
  const isBalanced = Math.abs(totalDr - totalCr) < 0.01;

  const paginatedData = sortedAccounts.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const todayString = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  const exportToExcel = () => {
      const wsData = sortedAccounts.map(acc => ({
          'Account Code': acc.code,
          'Account': acc.name,
          'Account Type': acc.type,
          'Debit - Net (Rs)': acc.debit > 0 ? acc.debit : 0,
          'Credit - Net (Rs)': acc.credit > 0 ? acc.credit : 0
      }));
      
      wsData.push({
          'Account Code': '',
          'Account': 'TOTALS',
          'Account Type': '',
          'Debit - Net (Rs)': totalDr,
          'Credit - Net (Rs)': totalCr
      });

      const ws = XLSX.utils.json_to_sheet(wsData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Trial Balance");
      XLSX.writeFile(wb, `Trial_Balance_${todayString.replace(/ /g, '_')}.xlsx`);
  };

  const generateTrialBalancePDF = () => {
    try {
        const doc = new jsPDF();
        doc.setFontSize(18); doc.setFont("helvetica", "bold"); doc.text("Trial Balance", 14, 22);
        doc.setFontSize(12); doc.setFont("helvetica", "bold"); doc.text("DUKES TECH SERVICES", 14, 30);
        doc.setFontSize(10); doc.setFont("helvetica", "normal");
        doc.text(`As at ${todayString}`, 14, 36);

        const tableColumn = ["ACCOUNT CODE", "ACCOUNT", "ACCOUNT TYPE", "DEBIT - NET (Rs)", "CREDIT - NET (Rs)"];
        const tableRows = [];
        let runningDr = 0, runningCr = 0;

        sortedAccounts.forEach(acc => {
            runningDr += acc.debit; runningCr += acc.credit;
            tableRows.push([ acc.code.toString(), acc.name, acc.type, acc.debit > 0 ? acc.debit.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-', acc.credit > 0 ? acc.credit.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-' ]);
        });

        tableRows.push([
            { content: 'Total', colSpan: 3, styles: { fontStyle: 'bold', halign: 'left' } },
            { content: runningDr.toLocaleString('en-IN', {minimumFractionDigits: 2}), styles: { fontStyle: 'bold', halign: 'right' } },
            { content: runningCr.toLocaleString('en-IN', {minimumFractionDigits: 2}), styles: { fontStyle: 'bold', halign: 'right' } }
        ]);

        autoTable(doc, {
            startY: 44, head: [tableColumn], body: tableRows, theme: 'plain', styles: { fontSize: 9, cellPadding: 4 },
            headStyles: { fontStyle: 'bold', textColor: [99, 102, 241], borderBottomWidth: 0.5, borderBottomColor: [99, 102, 241] },
            columnStyles: { 0: { halign: 'left' }, 1: { halign: 'left' }, 2: { halign: 'left' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
            willDrawCell: function(data) {
                if (data.row.index === tableRows.length - 1) {
                    doc.setDrawColor(99, 102, 241); doc.setLineWidth(0.5);
                    doc.line(data.cell.x, data.cell.y, data.cell.x + data.cell.width, data.cell.y);
                }
            }
        });
        doc.save(`Trial_Balance_${todayString.replace(/ /g, '_')}.pdf`);
    } catch (error) { alert("Failed to generate Trial Balance PDF."); }
  };

  const getAccountBreakdown = (accountCode) => {
      const transactions = [];
      let totalGrossDr = 0;
      let totalGrossCr = 0;

      // Apply date filter to breakdown
      let filteredJournalsList = journalsList || [];
      if (startDate || endDate) {
        const start = startDate ? new Date(startDate) : null;
        if (start) start.setHours(0, 0, 0, 0);
        const end = endDate ? new Date(endDate) : null;
        if (end) end.setHours(23, 59, 59, 999);
        
        filteredJournalsList = filteredJournalsList.filter(j => {
          const jDate = new Date(j.date || j.Date);
          const matchesStart = start ? jDate >= start : true;
          const matchesEnd = end ? jDate <= end : true;
          return matchesStart && matchesEnd;
        });
      }

      filteredJournalsList.forEach(journal => {
          (journal.lines || journal.Lines || []).forEach(line => {
              const accId = line.accountId || line.AccountId;
              const accData = accounts.find(a => a.id === accId || a.Id === accId);
              const currentCode = accData ? (accData.code || accData.Code) : accId;

              if (parseInt(currentCode) === parseInt(accountCode)) {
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
        doc.setFontSize(18); doc.setFont("helvetica", "bold");
        doc.text("Account Ledger", 14, 22);
        
        doc.setFontSize(12); doc.setFont("helvetica", "bold");
        doc.text(`Account: ${accountCode} - ${accountName}`, 14, 30);
        
        doc.setFontSize(10); doc.setFont("helvetica", "normal");
        doc.text(`Generated on: ${todayString}`, 14, 36);

        const tableColumn = ["Date", "Ref / Source", "Narration / Description", "Debit (Rs)", "Credit (Rs)"];
        const tableRows = [];

        breakdown.transactions.forEach(txn => {
            const descriptionText = txn.description && txn.description !== txn.narration ? `${txn.narration}\n${txn.description}` : txn.narration;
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
            { content: `ENDING NET BALANCE (${breakdown.netType})`, colSpan: 3, styles: { fontStyle: 'bold', halign: 'right', fillColor: [224, 231, 255] } },
            { content: breakdown.netBalance > 0 ? breakdown.netBalance.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '0.00', colSpan: 2, styles: { fontStyle: 'bold', halign: 'center', fillColor: [224, 231, 255] } }
        ]);

        autoTable(doc, {
            startY: 44, head: [tableColumn], body: tableRows, theme: 'grid',
            headStyles: { fillColor: [99, 102, 241] },
            styles: { fontSize: 9, cellPadding: 3 },
            columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' } }
        });

        doc.save(`Ledger_${accountCode}_${todayString.replace(/ /g, '_')}.pdf`);
    } catch (error) {
        alert("Failed to generate Ledger PDF.");
    }
  };

  let selectedBreakdown = null;
  if (selectedAccount) {
      selectedBreakdown = getAccountBreakdown(selectedAccount.code);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
      {/* Top Navigation Bar */}
      <div className="bg-gradient-to-r from-indigo-500 to-purple-600 shadow-lg sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => setActiveView('dashboard')}
                className="flex items-center gap-2 text-indigo-100 hover:text-white transition-colors"
              >
                <ArrowLeft size={20} />
                <span className="text-sm font-medium">Dashboard</span>
              </button>
              <div className="w-px h-6 bg-indigo-400/30"></div>
              <h1 className="text-xl font-bold text-white flex items-center gap-3">
                <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                  <Scale size={20} className="text-white" />
                </div>
                Trial Balance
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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Total Debits Card */}
          <div className="bg-white rounded-2xl shadow-lg border border-indigo-100 p-6 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-indigo-50/50">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl shadow-lg shadow-indigo-500/30">
                <TrendingUp size={24} className="text-white" />
              </div>
              <span className="text-xs font-semibold px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200">Debit</span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-600">Total Debits</p>
              <p className="text-2xl font-bold text-slate-900">{totalDr.toLocaleString('en-IN', {minimumFractionDigits: 2})}</p>
            </div>
          </div>

          {/* Total Credits Card */}
          <div className="bg-white rounded-2xl shadow-lg border border-indigo-100 p-6 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-indigo-50/50">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl shadow-lg shadow-indigo-500/30">
                <TrendingDown size={24} className="text-white" />
              </div>
              <span className="text-xs font-semibold px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200">Credit</span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-600">Total Credits</p>
              <p className="text-2xl font-bold text-slate-900">{totalCr.toLocaleString('en-IN', {minimumFractionDigits: 2})}</p>
            </div>
          </div>

          {/* Balance Status Card */}
          <div className={`bg-white rounded-2xl shadow-lg border p-6 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-indigo-50/50 ${
            isBalanced ? 'border-emerald-200' : 'border-red-200'
          }`}>
            <div className="flex items-center justify-between mb-4">
              <div className={`p-3 rounded-xl shadow-lg ${
                isBalanced ? 'bg-gradient-to-br from-emerald-400 to-emerald-500 shadow-emerald-500/30' : 'bg-gradient-to-br from-red-500 to-rose-600 shadow-red-500/30'
              }`}>
                {isBalanced ? (
                  <Check size={24} className="text-white" />
                ) : (
                  <AlertCircle size={24} className="text-white" />
                )}
              </div>
              <span className={`text-xs font-semibold px-3 py-1 rounded-full border ${
                isBalanced 
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                  : 'bg-red-50 text-red-700 border-red-200'
              }`}>
                Status
              </span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-600">Balance Status</p>
              <p className={`text-2xl font-bold ${
                isBalanced ? 'text-emerald-600' : 'text-red-600'
              }`}>
                {isBalanced ? 'Balanced' : 'Discrepancy'}
              </p>
              {!isBalanced && (
                <p className="text-sm text-red-500">
                  Difference: {Math.abs(totalDr - totalCr).toLocaleString('en-IN', {minimumFractionDigits: 2})}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Search and Actions Bar */}
        <div className="bg-white rounded-2xl shadow-lg border border-indigo-100 p-4 mb-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-400" size={20} />
              <input 
                type="text" 
                placeholder="Search accounts by code, name, or type..." 
                value={searchQuery} 
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }} 
                className="w-full pl-12 pr-4 py-3 bg-indigo-50/50 border border-indigo-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all text-sm placeholder-indigo-300"
              />
            </div>
            <div className="flex gap-3">
              {/* Date Range Filter */}
              <div className="flex items-center gap-2 bg-indigo-50/50 border border-indigo-200 rounded-xl px-3">
                <Calendar className="w-4 h-4 text-indigo-400"/>
                <input 
                  type="date" 
                  value={startDate} 
                  onChange={e => { setStartDate(e.target.value); setCurrentPage(1); }} 
                  className="bg-transparent text-sm font-medium text-indigo-700 outline-none cursor-pointer" 
                  title="Start Date"
                />
                <span className="text-indigo-300">-</span>
                <input 
                  type="date" 
                  value={endDate} 
                  onChange={e => { setEndDate(e.target.value); setCurrentPage(1); }} 
                  className="bg-transparent text-sm font-medium text-indigo-700 outline-none cursor-pointer" 
                  title="End Date"
                />
                {(startDate || endDate) && (
                  <button 
                    onClick={() => { setStartDate(''); setEndDate(''); setCurrentPage(1); }}
                    className="text-indigo-400 hover:text-red-500 transition-colors p-1"
                    title="Clear date filter"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              
              {/* Refresh Button - COMPLETELY RELOADS THE PAGE */}
              <button 
                onClick={handleRefresh}
                disabled={isRefreshing}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ${
                  isRefreshing 
                    ? 'text-indigo-400 bg-indigo-100 border border-indigo-200 cursor-wait'
                    : 'text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 hover:shadow-md'
                }`}
              >
                <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
                {isRefreshing ? 'Refreshing...' : 'Refresh'}
              </button>
              
              <button 
                onClick={exportToExcel}
                className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-white bg-gradient-to-r from-emerald-500 to-emerald-600 rounded-xl hover:from-emerald-600 hover:to-emerald-700 transition-all shadow-lg shadow-emerald-500/30"
              >
                <FileSpreadsheet size={18} />
                Export Excel
              </button>
              <button 
                onClick={generateTrialBalancePDF}
                className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl hover:from-indigo-600 hover:to-purple-700 transition-all shadow-lg shadow-indigo-500/30"
              >
                <FileDown size={18} />
                Export PDF
              </button>
            </div>
          </div>
        </div>

        {/* Main Table */}
        <div className="bg-white rounded-2xl shadow-lg border border-indigo-100 overflow-hidden">
          {/* Table Header */}
          <div className="px-6 py-6 border-b border-indigo-100 bg-gradient-to-r from-indigo-50 to-purple-50">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">DUKES TECH SERVICES</h2>
                <p className="text-sm text-indigo-600 mt-1">
                  Trial Balance {startDate && endDate ? `from ${new Date(startDate).toLocaleDateString()} to ${new Date(endDate).toLocaleDateString()}` : `as at ${todayString}`}
                </p>
              </div>
              <div className="flex items-center gap-2 text-sm text-indigo-600">
                <Wallet size={16} />
                <span>{sortedAccounts.length} accounts</span>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gradient-to-r from-indigo-50 to-purple-50 border-b border-indigo-100">
                  <th 
                    className="text-left py-4 px-6 text-xs font-semibold text-indigo-700 uppercase tracking-wider cursor-pointer hover:text-indigo-900 transition-colors"
                    onClick={() => handleSort('code')}
                  >
                    <div className="flex items-center gap-2">
                      Code {getSortIcon('code')}
                    </div>
                  </th>
                  <th 
                    className="text-left py-4 px-6 text-xs font-semibold text-indigo-700 uppercase tracking-wider cursor-pointer hover:text-indigo-900 transition-colors"
                    onClick={() => handleSort('name')}
                  >
                    <div className="flex items-center gap-2">
                      Account Name {getSortIcon('name')}
                    </div>
                  </th>
                  <th 
                    className="text-left py-4 px-6 text-xs font-semibold text-indigo-700 uppercase tracking-wider cursor-pointer hover:text-indigo-900 transition-colors"
                    onClick={() => handleSort('type')}
                  >
                    <div className="flex items-center gap-2">
                      Type {getSortIcon('type')}
                    </div>
                  </th>
                  <th 
                    className="text-right py-4 px-6 text-xs font-semibold text-indigo-700 uppercase tracking-wider cursor-pointer hover:text-indigo-900 transition-colors"
                    onClick={() => handleSort('debit')}
                  >
                    <div className="flex items-center justify-end gap-2">
                      Debit (Rs) {getSortIcon('debit')}
                    </div>
                  </th>
                  <th 
                    className="text-right py-4 px-6 text-xs font-semibold text-indigo-700 uppercase tracking-wider cursor-pointer hover:text-indigo-900 transition-colors"
                    onClick={() => handleSort('credit')}
                  >
                    <div className="flex items-center justify-end gap-2">
                      Credit (Rs) {getSortIcon('credit')}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-indigo-50">
                {paginatedData.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-12 text-center">
                      <div className="p-4 bg-indigo-50 rounded-full inline-flex mb-4">
                        <Scale size={48} className="text-indigo-300" />
                      </div>
                      <p className="text-slate-500 font-medium">No accounts found</p>
                      <p className="text-sm text-slate-400 mt-1">Try adjusting your search or date filters</p>
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((acc, idx) => (
                    <tr 
                      key={idx} 
                      onClick={() => setSelectedAccount(acc)} 
                      className="hover:bg-indigo-50/50 transition-colors cursor-pointer group border-b border-indigo-50"
                    >
                      <td className="py-4 px-6 text-sm font-mono font-medium text-indigo-700 group-hover:text-indigo-900">
                        {acc.code.toString().padStart(4, '0')}
                      </td>
                      <td className="py-4 px-6 text-sm font-medium text-slate-900 group-hover:text-indigo-700">
                        {acc.name}
                      </td>
                      <td className="py-4 px-6">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 group-hover:bg-indigo-100">
                          {acc.type}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-sm text-right font-medium text-emerald-600">
                        {acc.debit > 0 ? acc.debit.toLocaleString('en-IN', {minimumFractionDigits: 2}) : <span className="text-slate-300">-</span>}
                      </td>
                      <td className="py-4 px-6 text-sm text-right font-medium text-red-600">
                        {acc.credit > 0 ? acc.credit.toLocaleString('en-IN', {minimumFractionDigits: 2}) : <span className="text-slate-300">-</span>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {sortedAccounts.length > 0 && (
                <tfoot>
                  <tr className="bg-indigo-50/50 border-t-2 border-indigo-200">
                    <td colSpan="3" className="py-4 px-6 text-sm font-bold text-indigo-900 uppercase tracking-wider">
                      Total
                    </td>
                    <td className="py-4 px-6 text-sm text-right font-bold text-indigo-900">
                      {totalDr.toLocaleString('en-IN', {minimumFractionDigits: 2})}
                    </td>
                    <td className="py-4 px-6 text-sm text-right font-bold text-indigo-900">
                      {totalCr.toLocaleString('en-IN', {minimumFractionDigits: 2})}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Using imported Pagination component */}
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
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col border border-indigo-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-indigo-200 bg-gradient-to-r from-indigo-500 to-purple-600">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-3">
                  <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                    <List size={20} className="text-white" />
                  </div>
                  Account Ledger
                </h2>
                <p className="text-sm text-indigo-100 mt-1">
                  {selectedAccount.code.toString().padStart(4, '0')} - {selectedAccount.name}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => generateLedgerPDF(selectedBreakdown, selectedAccount.code, selectedAccount.name)}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-indigo-700 bg-white rounded-xl hover:bg-indigo-50 transition-all shadow-lg"
                >
                  <FileDown size={16} />
                  Export PDF
                </button>
                <button 
                  onClick={() => setSelectedAccount(null)}
                  className="p-2 text-indigo-100 hover:text-white transition-colors rounded-xl hover:bg-white/10"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto">
              <table className="w-full">
                <thead className="sticky top-0 bg-gradient-to-r from-indigo-50 to-purple-50 border-b border-indigo-200">
                  <tr>
                    <th className="text-left py-3 px-6 text-xs font-semibold text-indigo-700 uppercase tracking-wider">Date</th>
                    <th className="text-left py-3 px-6 text-xs font-semibold text-indigo-700 uppercase tracking-wider">Reference</th>
                    <th className="text-left py-3 px-6 text-xs font-semibold text-indigo-700 uppercase tracking-wider">Description</th>
                    <th className="text-right py-3 px-6 text-xs font-semibold text-indigo-700 uppercase tracking-wider">Debit (Rs)</th>
                    <th className="text-right py-3 px-6 text-xs font-semibold text-indigo-700 uppercase tracking-wider">Credit (Rs)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-indigo-50">
                  {selectedBreakdown.transactions.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-12 text-center text-slate-500">
                        No transactions found for this account
                      </td>
                    </tr>
                  ) : (
                    selectedBreakdown.transactions.map((txn, idx) => (
                      <tr key={idx} className="hover:bg-indigo-50/50 transition-colors border-b border-indigo-50">
                        <td className="py-3 px-6 text-sm text-slate-600">
                          {txn.date.toLocaleDateString()}
                        </td>
                        <td className="py-3 px-6">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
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
                  <tr className="bg-indigo-50/50 border-t-2 border-indigo-200">
                    <td colSpan="3" className="py-3 px-6 text-sm font-bold text-indigo-900 text-right">
                      Gross Totals
                    </td>
                    <td className="py-3 px-6 text-sm text-right font-bold text-indigo-900">
                      {selectedBreakdown.totalGrossDr.toLocaleString('en-IN', {minimumFractionDigits: 2})}
                    </td>
                    <td className="py-3 px-6 text-sm text-right font-bold text-indigo-900">
                      {selectedBreakdown.totalGrossCr.toLocaleString('en-IN', {minimumFractionDigits: 2})}
                    </td>
                  </tr>
                  <tr className="bg-gradient-to-r from-indigo-500 to-purple-600">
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
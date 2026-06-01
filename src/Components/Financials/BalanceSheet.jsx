// BalanceSheet.jsx
import React, { useState, useMemo } from 'react';
import { 
  TrendingUp, TrendingDown, Plus, Search, Edit, Trash2, FileDown, 
  X, List, Clock, RefreshCw, ArrowLeft, ArrowUpDown, 
  ArrowUp, ArrowDown, Wallet, FileText, FileSpreadsheet, Building2,
  CreditCard, Briefcase
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Pagination } from './SharedComponents';

// Live Clock Component (same as in ProfitLoss)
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

export default function BalanceSheet({ bsData, accounts, journalsList, isLoading, currentTime, setActiveView, refreshActiveData, handleOpenModal, handleDeleteAccount, pnlData }) {
  const itemsPerPage = 50;
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [sortConfig, setSortConfig] = useState({ key: 'code', direction: 'asc' });
  
  const todayString = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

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

  // Calculate P&L net profit/loss (Ref#F) from pnlData prop
 // Calculate P&L net profit/loss (Ref#F) from pnlData prop
const pnlNetResult = useMemo(() => {
  // Debug: log what we're receiving
  console.log('BalanceSheet pnlData:', pnlData);
  
  if (!pnlData || pnlData.length === 0) {
    console.log('No P&L data available');
    return 0;
  }
  
  let turnoverNet = 0;
  let cosNet = 0;
  let sdNet = 0;
  let ohNet = 0;

  pnlData.forEach(g => {
    (g.accounts || g.Accounts || []).forEach(a => {
      const code = parseInt(a.code || a.Code, 10);
      let displayCategory = "Other Accounts";
      
      if (code >= 4000 && code <= 4999) displayCategory = "Turnover";
      else if (code >= 5000 && code <= 5999) displayCategory = "Cost of Sales";
      else if (code >= 6000 && code <= 6999) displayCategory = "Selling & Distribution";
      else if (code >= 7000 && code <= 9999) displayCategory = "Overheads";

      const dr = parseFloat(a.debit ?? a.Debit ?? 0);
      const cr = parseFloat(a.credit ?? a.Credit ?? 0);
      
      let netAmount = 0;
      if (displayCategory === "Turnover") {
        netAmount = cr - dr;
      } else {
        netAmount = dr - cr;
      }

      if (displayCategory === "Turnover") turnoverNet += netAmount;
      else if (displayCategory === "Cost of Sales") cosNet += netAmount;
      else if (displayCategory === "Selling & Distribution") sdNet += netAmount;
      else if (displayCategory === "Overheads") ohNet += netAmount;
    });
  });

  const grossProfit = turnoverNet - cosNet - sdNet;
  const netProfit = grossProfit - ohNet;
  
  console.log('Calculated P&L Result:', {
    turnover: turnoverNet,
    cos: cosNet,
    sd: sdNet,
    overheads: ohNet,
    grossProfit: grossProfit,
    netProfit: netProfit
  });
  
  return netProfit;
}, [pnlData]);

  // Build flat data & assign BALANCE SHEET categories based on Nominal Code
  let flatData = [];
  (bsData || []).forEach(g => {
      (g.accounts || g.Accounts || []).forEach(a => {
        const code = parseInt(a.code || a.Code, 10);
        let displayCategory = "Other Accounts";
        
        // Updated category mapping for Balance Sheet (0-3999 series)
        if (code >= 0 && code <= 999) displayCategory = "Fixed Assets";
        else if (code >= 1000 && code <= 1999) displayCategory = "Current Assets";
        else if (code >= 2000 && code <= 2299) displayCategory = "Current Liabilities";
        else if (code >= 2300 && code <= 2999) displayCategory = "Long Term Liabilities";
        else if (code >= 3000 && code <= 3999) displayCategory = "Share Capital & Reserves";
        else if (code >= 4000) displayCategory = "Revenue/Expense (P&L)";

        const dr = parseFloat(a.debit ?? a.Debit ?? 0);
        const cr = parseFloat(a.credit ?? a.Credit ?? 0);
        
        let netAmount = 0;
        // For Balance Sheet: Assets = Debit - Credit, Liabilities/Equity = Credit - Debit
        if (displayCategory === "Fixed Assets" || displayCategory === "Current Assets") {
            netAmount = dr - cr;
        } else {
            netAmount = cr - dr;
        }

        flatData.push({ ...a, displayCategory, netAmount, rawDebit: dr, rawCredit: cr });
      });
  });

  // Filter out zero balance accounts for cleaner view
  flatData = flatData.filter(a => Math.abs(a.netAmount) > 0.001);

  if (searchQuery) {
      const q = searchQuery.toLowerCase();
      flatData = flatData.filter(a => (a.name || a.Name || '').toLowerCase().includes(q) || (a.code || a.Code || '').toString().includes(q));
  }

  const sortedAccounts = useMemo(() => {
    const sortableAccounts = [...flatData];
    if (sortConfig.key) {
      sortableAccounts.sort((a, b) => {
        let aValue = a[sortConfig.key] || a[sortConfig.key.charAt(0).toUpperCase() + sortConfig.key.slice(1)] || '';
        let bValue = b[sortConfig.key] || b[sortConfig.key.charAt(0).toUpperCase() + sortConfig.key.slice(1)] || '';
        
        if (['code', 'netAmount'].includes(sortConfig.key)) {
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
  }, [flatData, sortConfig]);

  const { reportRows, totalAssets, totalLiabilities, totalEquity, isBalanced, difference } = useMemo(() => {
    const rows = [];
    const categoriesOrder = ["Fixed Assets", "Current Assets", "Current Liabilities", "Long Term Liabilities", "Share Capital & Reserves"];
    
    let fixedAssetsTotal = 0;
    let currentAssetsTotal = 0;
    let currentLiabilitiesTotal = 0;
    let longTermLiabilitiesTotal = 0;
    let shareCapitalTotal = 0;

    let netCurrentAssets = 0;
    let totalAssetsLessCurrentLiabilities = 0;
    let netAssets = 0;

    categoriesOrder.forEach(cat => {
      const accountsInCat = sortedAccounts.filter(a => a.displayCategory === cat);
      
      // For Share Capital & Reserves category, add P&L result before the accounts
      if (cat === "Share Capital & Reserves") {
        rows.push({ isHeader: true, title: cat, id: `header-${cat}` });
        
        // Add P&L Net Profit/Loss (Ref#F) as a special row BEFORE the accounts
        if (Math.abs(pnlNetResult) > 0.001) {
          const isProfit = pnlNetResult >= 0;
          rows.push({
            isPnLResult: true,
            title: `${isProfit ? 'Net Profit' : 'Net Loss'} for the period (REF #F from P&L)`,
            netAmount: pnlNetResult,
            id: "row-pnl-result"
          });
          // Add P&L result to share capital total
          shareCapitalTotal += pnlNetResult;
        }
        
        let catNetTotal = 0;
        accountsInCat.forEach(acc => {
          catNetTotal += acc.netAmount;
          rows.push({ isAccount: true, data: acc, id: `acc-${acc.code || acc.Code}` });
        });
        
        // Total includes both accounts and P&L result
        const totalWithPnL = catNetTotal + (Math.abs(pnlNetResult) > 0.001 ? pnlNetResult : 0);
        
        rows.push({ 
          isSubtotal: true, 
          category: cat,
          title: `${cat} Total (REF #N)`, 
          netAmount: totalWithPnL,
          id: `subtotal-${cat}` 
        });
        
        shareCapitalTotal = totalWithPnL; // Update for final calculations
        return; // Skip the rest of the loop for this category
      }
      
      if (accountsInCat.length > 0) {
        rows.push({ isHeader: true, title: cat, id: `header-${cat}` });
        
        let catNetTotal = 0;
        accountsInCat.forEach(acc => {
          catNetTotal += acc.netAmount;
          rows.push({ isAccount: true, data: acc, id: `acc-${acc.code || acc.Code}` });
        });
        
        // Store category totals
        if (cat === "Fixed Assets") fixedAssetsTotal = catNetTotal;
        else if (cat === "Current Assets") currentAssetsTotal = catNetTotal;
        else if (cat === "Current Liabilities") currentLiabilitiesTotal = catNetTotal;
        else if (cat === "Long Term Liabilities") longTermLiabilitiesTotal = catNetTotal;
        
        let refLabel = "";
        if (cat === "Fixed Assets") refLabel = "(REF #G)";
        else if (cat === "Current Assets") refLabel = "(REF #H)";
        else if (cat === "Current Liabilities") refLabel = "(REF #I)";
        else if (cat === "Long Term Liabilities") refLabel = "(REF #L)";

        rows.push({ 
          isSubtotal: true, 
          category: cat,
          title: `${cat} Total ${refLabel}`.trim(), 
          netAmount: catNetTotal,
          id: `subtotal-${cat}` 
        });

        // Add special rows after Current Liabilities Total
        if (cat === "Current Liabilities") {
          netCurrentAssets = currentAssetsTotal - currentLiabilitiesTotal;
          totalAssetsLessCurrentLiabilities = fixedAssetsTotal + netCurrentAssets;
          
          rows.push({
            isCalculated: true,
            title: `REF #J = REF #H - REF #I = Net Current Assets`,
            netAmount: netCurrentAssets,
            id: "row-net-current-assets"
          });
          
          rows.push({
            isCalculated: true,
            title: `REF #K = REF #G + REF #J = TOTAL Assets less Current Liabilities`,
            netAmount: totalAssetsLessCurrentLiabilities,
            id: "row-total-assets-less-current-liabilities"
          });
        }

        // Add special row after Long Term Liabilities Total
        if (cat === "Long Term Liabilities") {
          netAssets = totalAssetsLessCurrentLiabilities - longTermLiabilitiesTotal;
          
          rows.push({
            isCalculated: true,
            title: `REF #M = REF #K - REF #L = NET ASSETS`,
            netAmount: netAssets,
            id: "row-net-assets"
          });
        }
      }
    });

    const calculatedTotalAssets = fixedAssetsTotal + currentAssetsTotal;
    const calculatedTotalLiabilities = currentLiabilitiesTotal + longTermLiabilitiesTotal;
    const calculatedTotalEquity = shareCapitalTotal; // This now includes P&L result
    const calculatedDifference = calculatedTotalAssets - (calculatedTotalLiabilities + calculatedTotalEquity);
    const isBalancedFlag = Math.abs(calculatedDifference) < 0.01;

    return { 
      reportRows: rows, 
      totalAssets: calculatedTotalAssets,
      totalLiabilities: calculatedTotalLiabilities,
      totalEquity: calculatedTotalEquity,
      isBalanced: isBalancedFlag,
      difference: calculatedDifference
    };
  }, [sortedAccounts, pnlNetResult]);

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
    setSortConfig({ key, direction });
    setCurrentPage(1);
  };

  const getSortIcon = (key) => {
    if (sortConfig.key !== key) return <ArrowUpDown size={16} className="text-slate-400" />;
    return sortConfig.direction === 'asc' ? <ArrowUp size={16} className="text-emerald-600" /> : <ArrowDown size={16} className="text-emerald-600" />;
  };

  // GLOBAL FORMATTER: No 'Rs' symbol, wraps negatives in round brackets
  const formatNumber = (val) => {
    const num = parseFloat(val) || 0;
    if (Math.abs(num) < 0.001) return '-';
    if (num < 0) return `(${Math.abs(num).toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})})`;
    return num.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  };
  
  const paginatedReport = reportRows.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // ================= EXPORTS FOR BALANCE SHEET (PDF & EXCEL) =================
  const exportBalanceSheetPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16); doc.setFont("helvetica", "bold"); doc.text("DUKES TECH SERVICES", 14, 20);
    doc.setFontSize(12); doc.text(`Balance Sheet as at ${todayString}`, 14, 28);

    const head = [["Account Code", "Account Name", "Net Amount (Rs)"]];
    const body = [];

    reportRows.forEach(row => {
      if (row.isHeader) {
        body.push([{ content: row.title, colSpan: 3, styles: { fontStyle: 'bold', fillColor: [209, 250, 229], textColor: [6, 78, 59] } }]);
      } else if (row.isSubtotal) {
        body.push([
          { content: row.title, colSpan: 2, styles: { fontStyle: 'bold', halign: 'right' } },
          { content: formatNumber(row.netAmount), styles: { fontStyle: 'bold', halign: 'right' } }
        ]);
      } else if (row.isCalculated || row.isPnLResult) {
        const isPnL = row.isPnLResult;
        body.push([
          { content: row.title, colSpan: 2, styles: { fontStyle: 'bold', halign: 'right', fillColor: isPnL ? [255, 243, 205] : [219, 234, 254], textColor: isPnL ? [146, 100, 0] : [30, 58, 138] } },
          { content: formatNumber(row.netAmount), styles: { fontStyle: 'bold', halign: 'right', fillColor: isPnL ? [255, 243, 205] : [219, 234, 254], textColor: isPnL ? [146, 100, 0] : [30, 58, 138] } }
        ]);
      } else if (row.isAccount) {
        body.push([
          (row.data.code || row.data.Code).toString().padStart(4, '0'),
          row.data.name || row.data.Name,
          formatNumber(row.data.netAmount)
        ]);
      }
    });

    autoTable(doc, { startY: 35, head, body, theme: 'grid', styles: { fontSize: 9 }, columnStyles: { 2: { halign: 'right' } } });
    doc.save(`Balance_Sheet_${todayString.replace(/ /g, '_')}.pdf`);
  };

  const exportBalanceSheetExcel = () => {
    try {
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet([]);

      ws['!cols'] = [{ wch: 18 }, { wch: 50 }, { wch: 25 }];
      
      const addRow = (rowData) => { XLSX.utils.sheet_add_aoa(ws, [rowData], { origin: -1 }); };

      addRow([{ v: "DUKES TECH SERVICES", s: { font: { bold: true, sz: 14 } } }]);
      addRow([{ v: `Balance Sheet as at ${todayString}`, s: { font: { bold: true, sz: 12 } } }]);
      addRow([]);
      
      addRow([
        { v: "Account Code", s: { font: { bold: true } } },
        { v: "Account Name", s: { font: { bold: true } } },
        { v: "Net Amount (Rs)", s: { font: { bold: true }, alignment: { horizontal: 'right' } } }
      ]);

      const accountingFormat = '#,##0.00_);(#,##0.00)';

      reportRows.forEach(row => {
        if (row.isHeader) {
          addRow([{ v: row.title, s: { font: { bold: true } } }, {v:""}, {v:""}]);
        } else if (row.isSubtotal) {
          addRow([
            {v: ""}, 
            { v: row.title, s: { font: { bold: true }, alignment: { horizontal: 'right' } } }, 
            { v: row.netAmount, t: 'n', z: accountingFormat, s: { font: { bold: true } } }
          ]);
        } else if (row.isCalculated || row.isPnLResult) {
          addRow([
            {v: ""}, 
            { v: row.title, s: { font: { bold: true }, alignment: { horizontal: 'right' } } }, 
            { v: row.netAmount, t: 'n', z: accountingFormat, s: { font: { bold: true } } }
          ]);
        } else if (row.isAccount) {
          addRow([
            { v: (row.data.code || row.data.Code).toString().padStart(4, '0') },
            { v: `  ${row.data.name || row.data.Name}` },
            { v: row.data.netAmount, t: 'n', z: accountingFormat }
          ]);
        }
      });

      XLSX.utils.book_append_sheet(wb, ws, "Balance Sheet");
      XLSX.writeFile(wb, `Balance_Sheet_${todayString.replace(/ /g, '_')}.xlsx`);
    } catch (error) {
      console.error("Excel Export Error:", error);
      alert("Failed to generate Excel file.");
    }
  };

  // ================= LEDGER LOGIC =================
  const getAccountBreakdown = (accountCode) => {
      const transactions = [];
      let totalGrossDr = 0; let totalGrossCr = 0;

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
                      debit: dr, credit: cr
                  });
                  totalGrossDr += dr; totalGrossCr += cr;
              }
          });
      });

      transactions.sort((a, b) => a.date - b.date);
      let netBalance = 0; let netType = '';
      if (totalGrossDr > totalGrossCr) { netBalance = totalGrossDr - totalGrossCr; netType = 'Dr'; } 
      else if (totalGrossCr > totalGrossDr) { netBalance = totalGrossCr - totalGrossDr; netType = 'Cr'; } 
      else { netBalance = 0; netType = '-'; }

      return { transactions, totalGrossDr, totalGrossCr, netBalance, netType };
  };

  const generateLedgerPDF = (breakdown, accountCode, accountName) => {
    try {
        const doc = new jsPDF();
        doc.setFontSize(18); doc.setFont("helvetica", "bold"); doc.text("Account Ledger", 14, 22);
        doc.setFontSize(12); doc.setFont("helvetica", "bold"); doc.text(`Account: ${accountCode} - ${accountName}`, 14, 30);
        doc.setFontSize(10); doc.setFont("helvetica", "normal"); doc.text(`Generated on: ${todayString}`, 14, 36);

        const tableColumn = ["Date", "Ref / Source", "Narration / Description", "Debit (Rs)", "Credit (Rs)"];
        const tableRows = [];

        breakdown.transactions.forEach(txn => {
            const descriptionText = txn.description && txn.description !== txn.narration ? `${txn.narration}\n${txn.description}` : txn.narration;
            tableRows.push([
                txn.date.toLocaleDateString(), txn.reference, descriptionText,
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
            { content: `ENDING NET BALANCE (${breakdown.netType})`, colSpan: 3, styles: { fontStyle: 'bold', halign: 'right', fillColor: [255, 228, 230] } },
            { content: breakdown.netBalance > 0 ? breakdown.netBalance.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '0.00', colSpan: 2, styles: { fontStyle: 'bold', halign: 'center', fillColor: [255, 228, 230] } }
        ]);

        autoTable(doc, { startY: 44, head: [tableColumn], body: tableRows, theme: 'grid', headStyles: { fillColor: [16, 185, 129] }, styles: { fontSize: 9, cellPadding: 3 }, columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' } } });
        doc.save(`Ledger_${accountCode}_${todayString.replace(/ /g, '_')}.pdf`);
    } catch (error) { alert("Failed to generate Ledger PDF."); }
  };

  let selectedBreakdown = null;
  if (selectedAccount) selectedBreakdown = getAccountBreakdown(selectedAccount.code || selectedAccount.Code);

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-teal-50">
      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 shadow-lg sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button onClick={() => setActiveView('dashboard')} className="flex items-center gap-2 text-emerald-100 hover:text-white transition-colors">
                <ArrowLeft size={20} />
                <span className="text-sm font-medium">Dashboard</span>
              </button>
              <div className="w-px h-6 bg-emerald-400/30"></div>
              <h1 className="text-xl font-bold text-white flex items-center gap-3">
                <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                  <Building2 size={20} className="text-white" />
                </div>
                Balance Sheet
              </h1>
            </div>
            <div className="flex items-center gap-3 text-emerald-100">
              <Clock size={18} />
              <LiveClock format="full" />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Dashboard Top Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-2xl shadow-lg border border-emerald-100 p-6 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-emerald-50/50">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-xl shadow-lg shadow-emerald-500/30">
                <Building2 size={24} className="text-white" />
              </div>
              <span className="text-xs font-semibold px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">Assets</span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-600">Total Assets</p>
              <p className="text-2xl font-bold text-emerald-700">{formatNumber(totalAssets)}</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-lg border border-amber-100 p-6 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-amber-50/50">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-gradient-to-br from-amber-500 to-orange-500 rounded-xl shadow-lg shadow-amber-500/30">
                <CreditCard size={24} className="text-white" />
              </div>
              <span className="text-xs font-semibold px-3 py-1 bg-amber-50 text-amber-700 rounded-full border border-amber-200">Liabilities</span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-600">Total Liabilities</p>
              <p className="text-2xl font-bold text-amber-700">{formatNumber(totalLiabilities)}</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-lg border border-emerald-100 p-6 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-emerald-50/50">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-xl shadow-lg shadow-emerald-500/30">
                <Briefcase size={24} className="text-white" />
              </div>
              <span className="text-xs font-semibold px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">Equity</span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-600">Total Equity</p>
              <p className="text-2xl font-bold text-emerald-700">{formatNumber(totalEquity)}</p>
            </div>
          </div>
        </div>

        {/* Balance Check Alert */}
        {!isBalanced && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3">
            <div className="p-2 bg-red-100 rounded-lg">
              <TrendingDown size={20} className="text-red-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-red-800">Balance Sheet is out of balance!</p>
              <p className="text-xs text-red-600 mt-0.5">Difference: {formatNumber(difference)}. Please check your account balances.</p>
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-lg border border-emerald-100 p-4 mb-6">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-400" size={20} />
              <input 
                type="text" 
                placeholder="Search accounts by name or code..." 
                value={searchQuery} 
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }} 
                className="w-full pl-12 pr-4 py-3 bg-emerald-50/50 border border-emerald-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-sm placeholder-emerald-300"
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <button onClick={exportBalanceSheetPDF} className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-red-700 bg-white border border-red-200 rounded-xl hover:bg-red-50 hover:shadow-md transition-all">
                <FileText size={18} className="text-red-600" /> PDF
              </button>
              <button onClick={exportBalanceSheetExcel} className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-emerald-700 bg-white border border-emerald-200 rounded-xl hover:bg-emerald-50 hover:shadow-md transition-all">
                <FileSpreadsheet size={18} className="text-emerald-600" /> Excel
              </button>
              <button 
                onClick={handleRefresh}
                disabled={isRefreshing}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ${isRefreshing ? 'text-emerald-400 bg-emerald-100 border border-emerald-200 cursor-wait' : 'text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 hover:shadow-md'}`}
              >
                <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
                {isRefreshing ? 'Refreshing...' : 'Refresh'}
              </button>
              <button onClick={() => handleOpenModal()} className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-white bg-gradient-to-r from-emerald-500 to-teal-500 rounded-xl hover:from-emerald-600 hover:to-teal-600 transition-all shadow-lg shadow-emerald-500/30">
                <Plus size={18} />
                Add Account
              </button>
            </div>
          </div>
        </div>

        {flatData.length > 0 && (
          <div className="mb-4 flex items-center gap-2 text-sm text-slate-500 bg-white rounded-xl px-4 py-2 border border-slate-200 shadow-sm w-fit">
            <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
            <span>Showing <span className="font-semibold text-slate-700">{flatData.length}</span> active balance sheet accounts</span>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-lg border border-emerald-100 overflow-hidden">
          <div className="px-6 py-6 border-b border-emerald-100 bg-gradient-to-r from-emerald-50 to-teal-50">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">DUKES TECH SERVICES</h2>
                <p className="text-sm text-emerald-600 mt-1">Balance Sheet as at {todayString}</p>
              </div>
              <div className="flex items-center gap-2 text-sm text-emerald-600">
                <Wallet size={16} />
                <span>{flatData.length} entries</span>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-emerald-100">
                  <th className="text-left py-4 px-6 text-xs font-semibold text-emerald-700 uppercase tracking-wider cursor-pointer hover:text-emerald-900 transition-colors" onClick={() => handleSort('code')}>
                    <div className="flex items-center gap-2">Code {getSortIcon('code')}</div>
                  </th>
                  <th className="text-left py-4 px-6 text-xs font-semibold text-emerald-700 uppercase tracking-wider cursor-pointer hover:text-emerald-900 transition-colors" onClick={() => handleSort('name')}>
                    <div className="flex items-center gap-2">Account Name {getSortIcon('name')}</div>
                  </th>
                  <th className="text-left py-4 px-6 text-xs font-semibold text-emerald-700 uppercase tracking-wider cursor-pointer hover:text-emerald-900 transition-colors" onClick={() => handleSort('displayCategory')}>
                    <div className="flex items-center gap-2">Category {getSortIcon('displayCategory')}</div>
                  </th>
                  <th className="text-right py-4 px-6 text-xs font-semibold text-emerald-700 uppercase tracking-wider cursor-pointer hover:text-emerald-900 transition-colors" onClick={() => handleSort('netAmount')}>
                    <div className="flex items-center justify-end gap-2">Net Amount (Rs) {getSortIcon('netAmount')}</div>
                  </th>
                  <th className="text-center py-4 px-6 text-xs font-semibold text-emerald-700 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-50">
                {paginatedReport.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-12 text-center">
                      <div className="p-4 bg-emerald-50 rounded-full inline-flex mb-4">
                        <Building2 size={48} className="text-emerald-300" />
                      </div>
                      <p className="text-slate-500 font-medium">No entries found</p>
                      <p className="text-sm text-slate-400 mt-1">Try adjusting your search criteria</p>
                    </td>
                  </tr>
                ) : (
                  paginatedReport.map((row) => {
                    if (row.isHeader) {
                      return (
                        <tr key={row.id} className="bg-emerald-50/80 border-b border-emerald-200">
                          <td colSpan="5" className="py-3 px-6 text-sm font-bold uppercase tracking-wider text-emerald-900">
                            {row.title}
                          </td>
                        </tr>
                      );
                    }
                    
                    if (row.isPnLResult) {
                      const isProfit = row.netAmount >= 0;
                      return (
                        <tr key={row.id} className={`${isProfit ? 'bg-emerald-50/30' : 'bg-red-50/30'} border-b border-amber-200`}>
                          <td colSpan="3" className="py-4 px-6 text-sm font-semibold text-right uppercase tracking-wider text-amber-800">
                            {row.title}
                          </td>
                          <td className={`py-4 px-6 text-sm text-right font-bold ${isProfit ? 'text-emerald-700' : 'text-red-700'}`}>
                            {formatNumber(row.netAmount)}
                          </td>
                          <td></td>
                        </tr>
                      );
                    }
                    
                    if (row.isSubtotal) {
                      return (
                        <tr key={row.id} className="bg-emerald-50/30 border-t border-emerald-200">
                          <td colSpan="3" className="py-4 px-6 text-sm font-bold text-right uppercase tracking-wider text-emerald-800">
                            {row.title}
                          </td>
                          <td className="py-4 px-6 text-sm text-right font-bold text-emerald-900">
                            {formatNumber(row.netAmount)}
                          </td>
                          <td></td>
                        </tr>
                      );
                    }

                    if (row.isCalculated) {
                      return (
                        <tr key={row.id} className="bg-blue-50/50 border-t border-blue-200">
                          <td colSpan="3" className="py-4 px-6 text-sm font-bold text-right uppercase tracking-wider text-blue-800">
                            {row.title}
                          </td>
                          <td className="py-4 px-6 text-sm text-right font-bold text-blue-900">
                            {formatNumber(row.netAmount)}
                          </td>
                          <td></td>
                        </tr>
                      );
                    }
                    
                    const acc = row.data;
                    return (
                      <tr key={row.id} onClick={() => setSelectedAccount(acc)} className="hover:bg-emerald-50/50 transition-colors cursor-pointer group border-b border-emerald-50">
                        <td className="py-4 px-6 text-sm font-mono font-medium text-emerald-700 group-hover:text-emerald-900">
                          {(acc.code || acc.Code || 0).toString().padStart(4, '0')}
                        </td>
                        <td className="py-4 px-6 text-sm font-medium text-slate-900 group-hover:text-emerald-700">
                          {acc.name || acc.Name}
                        </td>
                        <td className="py-4 px-6">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border shadow-sm bg-white text-emerald-700 border-emerald-200">
                            {acc.displayCategory}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-sm text-right font-medium text-emerald-700">
                          {formatNumber(acc.netAmount)}
                        </td>
                        <td className="py-4 px-6 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button onClick={(e) => { e.stopPropagation(); handleOpenModal(acc); }} className="p-2 rounded-lg transition-all border border-transparent text-emerald-400 hover:text-emerald-600 hover:bg-emerald-50 hover:border-emerald-200" title="Edit Account">
                              <Edit size={16}/>
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); handleDeleteAccount(acc); }} className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition-all" title="Delete Account">
                              <Trash2 size={16}/>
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

          <Pagination 
            totalLength={reportRows.length} 
            itemsPerPage={itemsPerPage} 
            currentPage={currentPage} 
            setCurrentPage={setCurrentPage} 
          />
        </div>
      </div>

      {/* Account Ledger Modal */}
      {selectedAccount && selectedBreakdown && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col border border-emerald-200">
            <div className="flex items-center justify-between p-6 border-b border-emerald-200 bg-gradient-to-r from-emerald-600 to-teal-600">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-3">
                  <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                    <List size={20} className="text-white" />
                  </div>
                  Account Ledger
                </h2>
                <p className="text-sm text-emerald-100 mt-1">
                  {selectedAccount.code || selectedAccount.Code} - {selectedAccount.name || selectedAccount.Name}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => generateLedgerPDF(selectedBreakdown, selectedAccount.code || selectedAccount.Code, selectedAccount.name || selectedAccount.Name)} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-emerald-700 bg-white rounded-xl hover:bg-emerald-50 transition-all shadow-lg">
                  <FileDown size={16} />
                  Export PDF
                </button>
                <button onClick={() => setSelectedAccount(null)} className="p-2 text-emerald-100 hover:text-white transition-colors rounded-xl hover:bg-white/10">
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              <table className="w-full">
                <thead className="sticky top-0 bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-emerald-200">
                  <tr>
                    <th className="text-left py-3 px-6 text-xs font-semibold text-emerald-700 uppercase tracking-wider">Date</th>
                    <th className="text-left py-3 px-6 text-xs font-semibold text-emerald-700 uppercase tracking-wider">Reference</th>
                    <th className="text-left py-3 px-6 text-xs font-semibold text-emerald-700 uppercase tracking-wider">Description</th>
                    <th className="text-right py-3 px-6 text-xs font-semibold text-emerald-700 uppercase tracking-wider">Debit (Rs)</th>
                    <th className="text-right py-3 px-6 text-xs font-semibold text-emerald-700 uppercase tracking-wider">Credit (Rs)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-50">
                  {selectedBreakdown.transactions.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-12 text-center text-slate-500">
                        No transactions found for this account
                      </td>
                    </tr>
                  ) : (
                    selectedBreakdown.transactions.map((txn, idx) => (
                      <tr key={idx} className="hover:bg-emerald-50/50 transition-colors border-b border-emerald-50">
                        <td className="py-3 px-6 text-sm text-slate-600">
                          {txn.date.toLocaleDateString()}
                        </td>
                        <td className="py-3 px-6">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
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
                  <tr className="bg-emerald-50/50 border-t-2 border-emerald-200">
                    <td colSpan="3" className="py-3 px-6 text-sm font-bold text-emerald-900 text-right">
                      Gross Totals
                    </td>
                    <td className="py-3 px-6 text-sm text-right font-bold text-emerald-900">
                      {selectedBreakdown.totalGrossDr.toLocaleString('en-IN', {minimumFractionDigits: 2})}
                    </td>
                    <td className="py-3 px-6 text-sm text-right font-bold text-emerald-900">
                      {selectedBreakdown.totalGrossCr.toLocaleString('en-IN', {minimumFractionDigits: 2})}
                    </td>
                  </tr>
                  <tr className="bg-gradient-to-r from-emerald-600 to-teal-600">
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
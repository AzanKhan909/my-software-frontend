// Profitloss.jsx
import React, { useState, useMemo } from 'react';
import { 
  TrendingUp, TrendingDown, Plus, Search, Edit, Trash2, FileDown, 
  X, List, Clock, RefreshCw, ArrowLeft, ArrowUpDown, 
  ArrowUp, ArrowDown, Wallet, FileText, FileSpreadsheet 
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Pagination } from './SharedComponents';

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

export default function ProfitLoss({ pnlData, accounts, journalsList, isLoading, currentTime, setActiveView, refreshActiveData, handleOpenModal, handleDeleteAccount }) {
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

  // Build flat data & assign standard categories based on Nominal Code
  let flatData = [];
  (pnlData || []).forEach(g => {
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

        flatData.push({ ...a, displayCategory, netAmount, rawDebit: dr, rawCredit: cr });
      });
  });

  flatData = flatData.filter(a => a.rawDebit !== 0 || a.rawCredit !== 0);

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

  const { reportRows, grossProfit, netProfit, isProfit, totalRevenue, totalExpenses, gpPercent, npPercent } = useMemo(() => {
    const rows = [];
    const categoriesOrder = ["Turnover", "Cost of Sales", "Selling & Distribution", "Overheads", "Other Accounts"];
    
    let turnoverNet = 0; let cosNet = 0; let sdNet = 0; let ohNet = 0;

    sortedAccounts.forEach(a => {
      if (a.displayCategory === "Turnover") turnoverNet += a.netAmount;
      else if (a.displayCategory === "Cost of Sales") cosNet += a.netAmount;
      else if (a.displayCategory === "Selling & Distribution") sdNet += a.netAmount;
      else if (a.displayCategory === "Overheads") ohNet += a.netAmount;
    });

    const calcGrossProfit = turnoverNet - cosNet - sdNet;
    const calcNetProfit = calcGrossProfit - ohNet;
    const calcTotalExpenses = cosNet + sdNet + ohNet;

    const calculatedGpPercent = turnoverNet !== 0 ? (calcGrossProfit / turnoverNet) * 100 : 0;
    const calculatedNpPercent = turnoverNet !== 0 ? (calcNetProfit / turnoverNet) * 100 : 0;

    categoriesOrder.forEach(cat => {
      if (cat === "Overheads") {
        rows.push({
          isGP: true,
          title: "GROSS PROFIT (REF #D = REF #A - REF #B - REF #C)",
          gpValue: calcGrossProfit,
          gpPercent: calculatedGpPercent,
          id: "row-gross-profit"
        });
      }

      const accountsInCat = sortedAccounts.filter(a => a.displayCategory === cat);
      if (accountsInCat.length > 0) {
        rows.push({ isHeader: true, title: cat, id: `header-${cat}` });
        
        let catNetTotal = 0;
        accountsInCat.forEach(acc => {
          catNetTotal += acc.netAmount;
          rows.push({ isAccount: true, data: acc, id: `acc-${acc.code || acc.Code}` });
        });
        
        let refLabel = "";
        if (cat === "Turnover") refLabel = "(REF #A)";
        else if (cat === "Cost of Sales") refLabel = "(REF #B)";
        else if (cat === "Selling & Distribution") refLabel = "(REF #C)";
        else if (cat === "Overheads") refLabel = "(REF #E)";

        rows.push({ 
          isSubtotal: true, 
          category: cat,
          title: `${cat} Total ${refLabel}`.trim(), 
          netAmount: catNetTotal,
          id: `subtotal-${cat}` 
        });
      }
    });

    return { 
      reportRows: rows, 
      grossProfit: calcGrossProfit, 
      netProfit: calcNetProfit, 
      isProfit: calcNetProfit >= 0,
      totalRevenue: turnoverNet,
      totalExpenses: calcTotalExpenses,
      gpPercent: calculatedGpPercent,
      npPercent: calculatedNpPercent
    };
  }, [sortedAccounts]);

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
    setSortConfig({ key, direction });
    setCurrentPage(1);
  };

  const getSortIcon = (key) => {
    if (sortConfig.key !== key) return <ArrowUpDown size={16} className="text-slate-400" />;
    return sortConfig.direction === 'asc' ? <ArrowUp size={16} className="text-rose-600" /> : <ArrowDown size={16} className="text-rose-600" />;
  };

  // GLOBAL FORMATTER: No 'Rs' symbol, wraps negatives in round brackets
  const formatNumber = (val) => {
    const num = parseFloat(val) || 0;
    if (Math.abs(num) < 0.001) return '-'; // handles 0
    if (num < 0) return `(${Math.abs(num).toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})})`;
    return num.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  };
  
  const paginatedReport = reportRows.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // ================= EXPORTS FOR P&L (PDF & EXCEL) =================
  const exportPnLPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16); doc.setFont("helvetica", "bold"); doc.text("DUKES TECH SERVICES", 14, 20);
    doc.setFontSize(12); doc.text(`Profit & Loss Statement - ${todayString}`, 14, 28);

    const head = [["Account Code", "Account Name", "Net Amount (Rs)"]];
    const body = [];

    reportRows.forEach(row => {
      if (row.isHeader) {
        body.push([{ content: row.title, colSpan: 3, styles: { fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [15, 23, 42] } }]);
      } else if (row.isSubtotal) {
        body.push([
          { content: row.title, colSpan: 2, styles: { fontStyle: 'bold', halign: 'right' } },
          { content: formatNumber(row.netAmount), styles: { fontStyle: 'bold', halign: 'right' } }
        ]);
      } else if (row.isGP) {
        body.push([
          { content: row.title, colSpan: 2, styles: { fontStyle: 'bold', halign: 'right', fillColor: [219, 234, 254], textColor: [30, 58, 138] } },
          { content: formatNumber(row.gpValue), styles: { fontStyle: 'bold', halign: 'right', fillColor: [219, 234, 254], textColor: [30, 58, 138] } }
        ]);
        // GP Percentage strictly on a new line in PDF
        body.push([
          { content: `GP % (REF#D / REF#A * 100) = ${row.gpPercent.toFixed(2)}%`, colSpan: 3, styles: { fontStyle: 'bold', halign: 'right', fillColor: [239, 246, 255], textColor: [30, 58, 138] } }
        ]);
      } else if (row.isAccount) {
        body.push([
          (row.data.code || row.data.Code).toString().padStart(4, '0'),
          row.data.name || row.data.Name,
          formatNumber(row.data.netAmount)
        ]);
      }
    });

    let netTitle = `NET ${isProfit ? 'PROFIT' : 'LOSS'} (REF #F = REF #D - REF #E)`;
    body.push([{ content: netTitle, colSpan: 2, styles: { fontStyle: 'bold', halign: 'right', fillColor: isProfit ? [209, 250, 229] : [254, 226, 226] } },
      { content: formatNumber(netProfit), styles: { fontStyle: 'bold', halign: 'right', fillColor: isProfit ? [209, 250, 229] : [254, 226, 226] } }
    ]);
    
    // Net Percentage strictly on a new line in PDF
    let npTitle = `${isProfit ? 'Net Profit %' : 'Net Loss %'} (REF#F / REF#A * 100) = ${Math.abs(npPercent).toFixed(2)}%`;
    body.push([
      { content: npTitle, colSpan: 3, styles: { fontStyle: 'bold', halign: 'right', fillColor: isProfit ? [236, 253, 245] : [254, 242, 242] } }
    ]);

    autoTable(doc, { startY: 35, head, body, theme: 'grid', styles: { fontSize: 9 }, columnStyles: { 2: { halign: 'right' } } });
    doc.save(`Profit_Loss_Statement_${todayString.replace(/ /g, '_')}.pdf`);
  };

  const exportPnLExcel = () => {
    try {
      // Create empty workbook and worksheet
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet([]);

      // Set nice column widths for professional look
      ws['!cols'] = [{ wch: 18 }, { wch: 50 }, { wch: 25 }];
      
      const addRow = (rowData) => { XLSX.utils.sheet_add_aoa(ws, [rowData], { origin: -1 }); };

      // Header Section
      addRow([{ v: "DUKES TECH SERVICES", s: { font: { bold: true, sz: 14 } } }]);
      addRow([{ v: `Profit & Loss Statement as at ${todayString}`, s: { font: { bold: true, sz: 12 } } }]);
      addRow([]);
      
      // Table Headers
      addRow([
        { v: "Account Code", s: { font: { bold: true } } },
        { v: "Account Name", s: { font: { bold: true } } },
        { v: "Net Amount (Rs)", s: { font: { bold: true }, alignment: { horizontal: 'right' } } }
      ]);

      // Excel Number format standard for Accounting (brackets for negatives)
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
        } else if (row.isGP) {
          addRow([
            {v: ""}, 
            { v: row.title, s: { font: { bold: true }, alignment: { horizontal: 'right' } } }, 
            { v: row.gpValue, t: 'n', z: accountingFormat, s: { font: { bold: true } } }
          ]);
          // Next line for GP %
          addRow([
            {v: ""}, 
            { v: `GP % (REF#D / REF#A * 100) = ${row.gpPercent.toFixed(2)}%`, s: { font: { bold: true, italic: true }, alignment: { horizontal: 'right' } } }, 
            {v: ""}
          ]);
        } else if (row.isAccount) {
          addRow([
            { v: (row.data.code || row.data.Code).toString().padStart(4, '0') },
            { v: `  ${row.data.name || row.data.Name}` }, // Slight indent for account names
            { v: row.data.netAmount, t: 'n', z: accountingFormat }
          ]);
        }
      });

      addRow([]); // Empty spacer row

      // Net Profit Rows
      let netTitle = `NET ${isProfit ? 'PROFIT' : 'LOSS'} (REF #F = REF #D - REF #E)`;
      addRow([
        {v: ""}, 
        { v: netTitle, s: { font: { bold: true }, alignment: { horizontal: 'right' } } }, 
        { v: netProfit, t: 'n', z: accountingFormat, s: { font: { bold: true } } }
      ]);

      // Next line for Net %
      let npTitle = `${isProfit ? 'Net Profit %' : 'Net Loss %'} (REF#F / REF#A * 100) = ${Math.abs(npPercent).toFixed(2)}%`;
      addRow([
        {v: ""}, 
        { v: npTitle, s: { font: { bold: true, italic: true }, alignment: { horizontal: 'right' } } }, 
        {v: ""}
      ]);

      XLSX.utils.book_append_sheet(wb, ws, "Profit & Loss");
      XLSX.writeFile(wb, `Profit_Loss_Statement_${todayString.replace(/ /g, '_')}.xlsx`);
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

        autoTable(doc, { startY: 44, head: [tableColumn], body: tableRows, theme: 'grid', headStyles: { fillColor: [244, 63, 94] }, styles: { fontSize: 9, cellPadding: 3 }, columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' } } });
        doc.save(`Ledger_${accountCode}_${todayString.replace(/ /g, '_')}.pdf`);
    } catch (error) { alert("Failed to generate Ledger PDF."); }
  };

  let selectedBreakdown = null;
  if (selectedAccount) selectedBreakdown = getAccountBreakdown(selectedAccount.code || selectedAccount.Code);

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-white to-orange-50">
      <div className="bg-gradient-to-r from-rose-500 to-orange-500 shadow-lg sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button onClick={() => setActiveView('dashboard')} className="flex items-center gap-2 text-rose-100 hover:text-white transition-colors">
                <ArrowLeft size={20} />
                <span className="text-sm font-medium">Dashboard</span>
              </button>
              <div className="w-px h-6 bg-rose-400/30"></div>
              <h1 className="text-xl font-bold text-white flex items-center gap-3">
                <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                  <TrendingUp size={20} className="text-white" />
                </div>
                Profit & Loss
              </h1>
            </div>
            <div className="flex items-center gap-3 text-rose-100">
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
                <TrendingUp size={24} className="text-white" />
              </div>
              <span className="text-xs font-semibold px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">Revenue</span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-600">Total Revenue</p>
              <p className="text-2xl font-bold text-emerald-700">Rs. {totalRevenue.toLocaleString('en-IN', {minimumFractionDigits: 2})}</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-lg border border-rose-100 p-6 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-rose-50/50">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-gradient-to-br from-rose-500 to-orange-500 rounded-xl shadow-lg shadow-rose-500/30">
                <TrendingDown size={24} className="text-white" />
              </div>
              <span className="text-xs font-semibold px-3 py-1 bg-rose-50 text-rose-700 rounded-full border border-rose-200">Expenses</span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-600">Total Expenses</p>
              <p className="text-2xl font-bold text-rose-700">Rs. {totalExpenses.toLocaleString('en-IN', {minimumFractionDigits: 2})}</p>
            </div>
          </div>

          <div className={`bg-white rounded-2xl shadow-lg border p-6 hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white to-slate-50/50 ${isProfit ? 'border-emerald-200' : 'border-red-200'}`}>
            <div className="flex items-center justify-between mb-4">
              <div className={`p-3 rounded-xl shadow-lg ${isProfit ? 'bg-gradient-to-br from-emerald-400 to-emerald-500 shadow-emerald-500/30' : 'bg-gradient-to-br from-red-500 to-rose-600 shadow-red-500/30'}`}>
                <Wallet size={24} className={`text-white`} />
              </div>
              <span className={`text-xs font-semibold px-3 py-1 rounded-full border ${isProfit ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
                {isProfit ? 'Profit' : 'Loss'}
              </span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-600">Net Result</p>
              <div className="flex items-baseline gap-2">
                {/* Applied formatNumber to top dashboard card to respect bracket styling natively */}
                <p className={`text-2xl font-bold ${isProfit ? 'text-emerald-600' : 'text-red-600'}`}>
                  {formatNumber(netProfit)}
                </p>
                <span className={`text-sm font-bold ${isProfit ? 'text-emerald-500' : 'text-red-500'}`}>
                  ({Math.abs(npPercent).toFixed(2)}%)
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg border border-rose-100 p-4 mb-6">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-rose-400" size={20} />
              <input 
                type="text" 
                placeholder="Search accounts by name or code..." 
                value={searchQuery} 
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }} 
                className="w-full pl-12 pr-4 py-3 bg-rose-50/50 border border-rose-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-transparent transition-all text-sm placeholder-rose-300"
              />
            </div>
            <div className="flex flex-wrap gap-3">
              <button onClick={exportPnLPDF} className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-rose-700 bg-white border border-rose-200 rounded-xl hover:bg-rose-50 hover:shadow-md transition-all">
                <FileText size={18} className="text-rose-600" /> PDF
              </button>
              <button onClick={exportPnLExcel} className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-emerald-700 bg-white border border-emerald-200 rounded-xl hover:bg-emerald-50 hover:shadow-md transition-all">
                <FileSpreadsheet size={18} className="text-emerald-600" /> Excel
              </button>
              <button 
                onClick={handleRefresh}
                disabled={isRefreshing}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ${isRefreshing ? 'text-rose-400 bg-rose-100 border border-rose-200 cursor-wait' : 'text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 hover:shadow-md'}`}
              >
                <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
                {isRefreshing ? 'Refreshing...' : 'Refresh'}
              </button>
              <button onClick={() => handleOpenModal()} className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-white bg-gradient-to-r from-rose-500 to-orange-500 rounded-xl hover:from-rose-600 hover:to-orange-600 transition-all shadow-lg shadow-rose-500/30">
                <Plus size={18} />
                Add Account
              </button>
            </div>
          </div>
        </div>

        {flatData.length > 0 && (
          <div className="mb-4 flex items-center gap-2 text-sm text-slate-500 bg-white rounded-xl px-4 py-2 border border-slate-200 shadow-sm w-fit">
            <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
            <span>Showing <span className="font-semibold text-slate-700">{flatData.length}</span> active accounts with transactions</span>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-lg border border-rose-100 overflow-hidden">
          <div className="px-6 py-6 border-b border-rose-100 bg-gradient-to-r from-rose-50 to-orange-50">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">DUKES TECH SERVICES</h2>
                <p className="text-sm text-rose-600 mt-1">Profit & Loss Statement as at {todayString}</p>
              </div>
              <div className="flex items-center gap-2 text-sm text-rose-600">
                <Wallet size={16} />
                <span>{flatData.length} entries</span>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gradient-to-r from-rose-50 to-orange-50 border-b border-rose-100">
                  <th className="text-left py-4 px-6 text-xs font-semibold text-rose-700 uppercase tracking-wider cursor-pointer hover:text-rose-900 transition-colors" onClick={() => handleSort('code')}>
                    <div className="flex items-center gap-2">Code {getSortIcon('code')}</div>
                  </th>
                  <th className="text-left py-4 px-6 text-xs font-semibold text-rose-700 uppercase tracking-wider cursor-pointer hover:text-rose-900 transition-colors" onClick={() => handleSort('name')}>
                    <div className="flex items-center gap-2">Account Name {getSortIcon('name')}</div>
                  </th>
                  <th className="text-left py-4 px-6 text-xs font-semibold text-rose-700 uppercase tracking-wider cursor-pointer hover:text-rose-900 transition-colors" onClick={() => handleSort('displayCategory')}>
                    <div className="flex items-center gap-2">Category {getSortIcon('displayCategory')}</div>
                  </th>
                  <th className="text-right py-4 px-6 text-xs font-semibold text-rose-700 uppercase tracking-wider cursor-pointer hover:text-rose-900 transition-colors" onClick={() => handleSort('netAmount')}>
                    <div className="flex items-center justify-end gap-2">Net Amount (Rs) {getSortIcon('netAmount')}</div>
                  </th>
                  <th className="text-center py-4 px-6 text-xs font-semibold text-rose-700 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-50">
                {paginatedReport.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-12 text-center">
                      <div className="p-4 bg-rose-50 rounded-full inline-flex mb-4">
                        <TrendingUp size={48} className="text-rose-300" />
                      </div>
                      <p className="text-slate-500 font-medium">No entries found</p>
                      <p className="text-sm text-slate-400 mt-1">Try adjusting your search criteria</p>
                    </td>
                  </tr>
                ) : (
                  paginatedReport.map((row) => {
                    if (row.isHeader) {
                      const isTurnover = row.title === 'Turnover';
                      return (
                        <tr key={row.id} className={`${isTurnover ? 'bg-blue-100 border-blue-200' : 'bg-slate-50 border-slate-200'} border-b`}>
                          <td colSpan="5" className={`py-3 px-6 text-sm font-bold uppercase tracking-wider ${isTurnover ? 'text-blue-900' : 'text-slate-800'}`}>
                            {row.title}
                          </td>
                        </tr>
                      );
                    }
                    
                    if (row.isSubtotal) {
                      const isTurnover = row.category === 'Turnover';
                      return (
                        <tr key={row.id} className={`${isTurnover ? 'bg-blue-50 border-blue-300' : 'bg-slate-50/50 border-slate-200'} border-t`}>
                          <td colSpan="3" className={`py-4 px-6 text-sm font-bold text-right uppercase tracking-wider ${isTurnover ? 'text-blue-900' : 'text-slate-700'}`}>
                            {row.title}
                          </td>
                          <td className={`py-4 px-6 text-sm text-right font-bold ${isTurnover ? 'text-blue-900' : 'text-slate-800'}`}>
                            {formatNumber(row.netAmount)}
                          </td>
                          <td></td>
                        </tr>
                      );
                    }

                    if (row.isGP) {
                      return (
                        <tr key={row.id} className="bg-blue-100 border-y-2 border-blue-300">
                          <td colSpan="3" className="py-4 px-6 text-right">
                            <div className="text-sm font-bold text-blue-900 uppercase tracking-wider">
                                {row.title}
                            </div>
                            {/* GP Percentage on next line */}
                            <div className="text-sm font-bold text-blue-700 mt-1">
                                GP % (REF#D / REF#A * 100) = {row.gpPercent.toFixed(2)}%
                            </div>
                          </td>
                          <td className="py-4 px-6 text-sm text-right font-bold text-blue-900 align-top">
                            {formatNumber(row.gpValue)}
                          </td>
                          <td></td>
                        </tr>
                      );
                    }
                    
                    const acc = row.data;
                    const isTurnover = acc.displayCategory === 'Turnover';

                    return (
                      <tr key={row.id} onClick={() => setSelectedAccount(acc)} className={`${isTurnover ? 'hover:bg-blue-50/50 border-blue-50' : 'hover:bg-rose-50/50 border-rose-50'} transition-colors cursor-pointer group border-b`}>
                        <td className={`py-4 px-6 text-sm font-mono font-medium ${isTurnover ? 'text-blue-700 group-hover:text-blue-900' : 'text-rose-700 group-hover:text-rose-900'}`}>
                          {(acc.code || acc.Code || 0).toString().padStart(4, '0')}
                        </td>
                        <td className={`py-4 px-6 text-sm font-medium text-slate-900 ${isTurnover ? 'group-hover:text-blue-700' : 'group-hover:text-rose-700'}`}>
                          {acc.name || acc.Name}
                        </td>
                        <td className="py-4 px-6">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border shadow-sm ${isTurnover ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-white text-rose-700 border-rose-200'}`}>
                            {acc.displayCategory}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-sm text-right font-medium text-emerald-700">
                          {formatNumber(acc.netAmount)}
                        </td>
                        <td className="py-4 px-6 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button onClick={(e) => { e.stopPropagation(); handleOpenModal(acc); }} className={`p-2 rounded-lg transition-all border border-transparent ${isTurnover ? 'text-blue-400 hover:text-blue-600 hover:bg-blue-50 hover:border-blue-200' : 'text-rose-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200'}`} title="Edit Account">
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
              {flatData.length > 0 && (
                <tfoot>
                  <tr className={`${isProfit ? 'bg-emerald-100' : 'bg-red-100'} border-t-4 ${isProfit ? 'border-emerald-300' : 'border-red-300'}`}>
                    <td colSpan="3" className={`py-4 px-6 text-right`}>
                      <div className={`text-base font-bold uppercase tracking-wider ${isProfit ? 'text-emerald-900' : 'text-red-900'}`}>
                        Net {isProfit ? 'Profit' : 'Loss'} (REF #F = REF #D - REF #E)
                      </div>
                      {/* Net Profit/Loss % on next line */}
                      <div className={`text-sm mt-1 font-bold ${isProfit ? 'text-emerald-700' : 'text-red-700'}`}>
                        {isProfit ? 'Net Profit %' : 'Net Loss %'} (REF#F / REF#A * 100) = {Math.abs(npPercent).toFixed(2)}%
                      </div>
                    </td>
                    <td className={`py-4 px-6 text-base text-right font-bold align-top ${isProfit ? 'text-emerald-700' : 'text-red-700'}`}>
                      {formatNumber(netProfit)}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              )}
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

      {selectedAccount && selectedBreakdown && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col border border-rose-200">
            <div className="flex items-center justify-between p-6 border-b border-rose-200 bg-gradient-to-r from-rose-500 to-orange-500">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-3">
                  <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                    <List size={20} className="text-white" />
                  </div>
                  Account Ledger
                </h2>
                <p className="text-sm text-rose-100 mt-1">
                  {selectedAccount.code || selectedAccount.Code} - {selectedAccount.name || selectedAccount.Name}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => generateLedgerPDF(selectedBreakdown, selectedAccount.code || selectedAccount.Code, selectedAccount.name || selectedAccount.Name)} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-rose-700 bg-white rounded-xl hover:bg-rose-50 transition-all shadow-lg">
                  <FileDown size={16} />
                  Export PDF
                </button>
                <button onClick={() => setSelectedAccount(null)} className="p-2 text-rose-100 hover:text-white transition-colors rounded-xl hover:bg-white/10">
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              <table className="w-full">
                <thead className="sticky top-0 bg-gradient-to-r from-rose-50 to-orange-50 border-b border-rose-200">
                  <tr>
                    <th className="text-left py-3 px-6 text-xs font-semibold text-rose-700 uppercase tracking-wider">Date</th>
                    <th className="text-left py-3 px-6 text-xs font-semibold text-rose-700 uppercase tracking-wider">Reference</th>
                    <th className="text-left py-3 px-6 text-xs font-semibold text-rose-700 uppercase tracking-wider">Description</th>
                    <th className="text-right py-3 px-6 text-xs font-semibold text-rose-700 uppercase tracking-wider">Debit (Rs)</th>
                    <th className="text-right py-3 px-6 text-xs font-semibold text-rose-700 uppercase tracking-wider">Credit (Rs)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rose-50">
                  {selectedBreakdown.transactions.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-12 text-center text-slate-500">
                        No transactions found for this account
                      </td>
                    </tr>
                  ) : (
                    selectedBreakdown.transactions.map((txn, idx) => (
                      <tr key={idx} className="hover:bg-rose-50/50 transition-colors border-b border-rose-50">
                        <td className="py-3 px-6 text-sm text-slate-600">
                          {txn.date.toLocaleDateString()}
                        </td>
                        <td className="py-3 px-6">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-rose-50 text-rose-700 border border-rose-200">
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
                  <tr className="bg-rose-50/50 border-t-2 border-rose-200">
                    <td colSpan="3" className="py-3 px-6 text-sm font-bold text-rose-900 text-right">
                      Gross Totals
                    </td>
                    <td className="py-3 px-6 text-sm text-right font-bold text-rose-900">
                      {selectedBreakdown.totalGrossDr.toLocaleString('en-IN', {minimumFractionDigits: 2})}
                    </td>
                    <td className="py-3 px-6 text-sm text-right font-bold text-rose-900">
                      {selectedBreakdown.totalGrossCr.toLocaleString('en-IN', {minimumFractionDigits: 2})}
                    </td>
                  </tr>
                  <tr className="bg-gradient-to-r from-rose-500 to-orange-500">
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
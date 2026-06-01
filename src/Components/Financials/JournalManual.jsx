// src/components/JournalManual.jsx
import React, { useState } from 'react';
import { 
  Edit3, Plus, Search, ChevronDown, ChevronRight, Eye, Edit, Trash2, 
  FileDown, PlusCircle, MinusCircle, AlertCircle, CheckCircle, RefreshCw, 
  Save, X, ChevronUp, Calendar, Clock, ArrowLeft, Tag, Info
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { postJournal, updateJournal, deleteJournal } from '../../services/FinancialService';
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

// ==================== JOURNAL TYPE DEFINITIONS ====================

const JOURNAL_TYPES = [
  { 
    type: 'BP', 
    label: 'Bank Payment', 
    fullForm: 'Bank Payment',
    description: 'Payment made from bank account to supplier/vendor/expense',
    color: 'bg-blue-100 text-blue-700 border-blue-200',
    dotColor: 'bg-blue-500',
    icon: '💳'
  },
  { 
    type: 'BR', 
    label: 'Bank Receipt', 
    fullForm: 'Bank Receipt',
    description: 'Money received into bank account from customer/income',
    color: 'bg-green-100 text-green-700 border-green-200',
    dotColor: 'bg-green-500',
    icon: '💰'
  },
  { 
    type: 'B2BP', 
    label: 'B2B Purchase', 
    fullForm: 'Business to Business Purchase',
    description: 'Purchase from supplier without inventory (services/overheads)',
    color: 'bg-purple-100 text-purple-700 border-purple-200',
    dotColor: 'bg-purple-500',
    icon: '🏭'
  },
  { 
    type: 'PI', 
    label: 'Purchase Invoice', 
    fullForm: 'Purchase Invoice (Inventory)',
    description: 'Purchase of inventory/stock items from supplier',
    color: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    dotColor: 'bg-indigo-500',
    icon: '📦'
  },
  { 
    type: 'B2BS', 
    label: 'B2B Sale', 
    fullForm: 'Business to Business Sale',
    description: 'Sale of goods/services to another business on credit',
    color: 'bg-amber-100 text-amber-700 border-amber-200',
    dotColor: 'bg-amber-500',
    icon: '🤝'
  },
  { 
    type: 'SAL', 
    label: 'Sale', 
    fullForm: 'Sale / Revenue',
    description: 'Revenue from sale of goods or services',
    color: 'bg-orange-100 text-orange-700 border-orange-200',
    dotColor: 'bg-orange-500',
    icon: '🛒'
  },
  { 
    type: 'PR', 
    label: 'Purchase Return', 
    fullForm: 'Purchase Return / Credit Note',
    description: 'Return of goods to supplier or credit note received',
    color: 'bg-red-100 text-red-700 border-red-200',
    dotColor: 'bg-red-500',
    icon: '↩️'
  },
  { 
    type: 'BKJ', 
    label: 'Bank Journal', 
    fullForm: 'Bank Journal Entry',
    description: 'Bank-related journal entry (unclear type)',
    color: 'bg-cyan-100 text-cyan-700 border-cyan-200',
    dotColor: 'bg-cyan-500',
    icon: '🏦'
  },
  { 
    type: 'JRN', 
    label: 'General Journal', 
    fullForm: 'General Journal Entry',
    description: 'Standard double-entry journal for adjustments/other entries',
    color: 'bg-slate-100 text-slate-700 border-slate-200',
    dotColor: 'bg-slate-500',
    icon: '📝'
  }
];

// Get a specific journal type definition
const getJournalTypeDef = (typeCode) => {
  return JOURNAL_TYPES.find(jt => jt.type === typeCode) || JOURNAL_TYPES[JOURNAL_TYPES.length - 1];
};

// ==================== JOURNAL TYPE DETECTION (FINAL WORKING VERSION) ====================

const detectJournalType = (journal, accounts) => {
    if (!journal) return getJournalTypeDef('JRN');
    
    const ref = (journal.referenceNo || journal.ReferenceNo || '').toUpperCase();
    const narration = (journal.narration || journal.Narration || '').toLowerCase();
    const lines = journal.lines || journal.Lines || [];
    
    // ===== STEP 1: Detect by Reference Number Pattern (MOST RELIABLE) =====
    
    // B2B Purchase Return
    if (ref.startsWith('B2B-PR-') || ref.includes('B2B-PR')) {
        return getJournalTypeDef('PR');
    }
    
    // POS Return
    if (ref.startsWith('RET-')) {
        return getJournalTypeDef('PR');
    }
    
    // Generic Purchase Return
    if (ref.startsWith('PR-')) {
        return getJournalTypeDef('PR');
    }
    
    // B2B Sale
    if (ref.startsWith('B2B-INV-')) {
        return getJournalTypeDef('B2BS');
    }
    
    // B2B Purchase
    if (ref.startsWith('B2B-') && !ref.includes('-PR-') && !ref.includes('-INV-')) {
        return getJournalTypeDef('B2BP');
    }
    
    // Purchase Invoice (Inventory)
    if (ref.startsWith('BILL-')) {
        return getJournalTypeDef('PI');
    }
    
    // POS Sale
    if (ref.startsWith('INV-')) {
        return getJournalTypeDef('SAL');
    }
    
    // Bank Payment
    if (ref.startsWith('PAY-') || ref.startsWith('BP-')) {
        return getJournalTypeDef('BP');
    }
    
    // Bank Receipt
    if (ref.startsWith('REC-') || ref.startsWith('BR-')) {
        return getJournalTypeDef('BR');
    }
    
    // General Journal
    if (ref.startsWith('JRN-')) {
        return getJournalTypeDef('JRN');
    }
    
    // ===== STEP 2: If no reference pattern matched, try narration patterns =====
    
    if (narration.includes('b2b purchase return') || narration.includes('purchase return for bill')) {
        return getJournalTypeDef('PR');
    }
    
    if (narration.includes('pos return')) {
        return getJournalTypeDef('PR');
    }
    
    if (narration.includes('b2b sale') || narration.includes('b2b invoice')) {
        return getJournalTypeDef('B2BS');
    }
    
    if (narration.includes('b2b purchase')) {
        return getJournalTypeDef('B2BP');
    }
    
    if (narration.includes('pos sale')) {
        return getJournalTypeDef('SAL');
    }
    
    if (narration.includes('return') || narration.includes('credit note')) {
        return getJournalTypeDef('PR');
    }
    
    // ===== STEP 3: Try account code analysis if accounts data is available =====
    
    if (accounts && accounts.length > 0 && lines.length > 0) {
        const accountCodes = lines.map(line => {
            const accId = line.accountId || line.AccountId;
            if (!accId) return null;
            
            const accData = accounts.find(a => {
                const aId = a.id || a.Id || a.ID;
                return aId === accId || aId === parseInt(accId);
            });
            
            if (!accData) return null;
            
            const code = accData.code || accData.Code;
            if (code !== null && code !== undefined) {
                const parsedCode = parseInt(code, 10);
                return isNaN(parsedCode) ? null : parsedCode;
            }
            return null;
        }).filter(code => code !== null && !isNaN(code));
        
        if (accountCodes.length > 0) {
            const hasBankAccount = accountCodes.some(code => code >= 1200 && code <= 1299);
            const hasAccountsPayable = accountCodes.some(code => code >= 2100 && code <= 2199);
            const hasAccountsReceivable = accountCodes.some(code => code >= 2200 && code <= 2299);
            const hasSalesRevenue = accountCodes.some(code => code >= 4000 && code <= 4199);
            const hasPurchaseExpense = accountCodes.some(code => code >= 5000 && code <= 5099);
            const hasInventoryAccount = accountCodes.some(code => code >= 1300 && code <= 1399);
            
            // Bank Payment
            if (hasBankAccount && (hasPurchaseExpense || hasAccountsPayable)) {
                return getJournalTypeDef('BP');
            }
            
            // Bank Receipt
            if (hasBankAccount && (hasSalesRevenue || hasAccountsReceivable)) {
                return getJournalTypeDef('BR');
            }
            
            // B2B Purchase
            if (hasAccountsPayable && hasPurchaseExpense && !hasInventoryAccount) {
                return getJournalTypeDef('B2BP');
            }
            
            // Purchase Invoice
            if (hasAccountsPayable && hasInventoryAccount && hasPurchaseExpense) {
                return getJournalTypeDef('PI');
            }
            
            // B2B Sale
            if (hasAccountsReceivable && hasSalesRevenue) {
                return getJournalTypeDef('B2BS');
            }
            
            // Sale
            if (hasSalesRevenue) {
                return getJournalTypeDef('SAL');
            }
            
            // Bank Journal
            if (hasBankAccount) {
                return getJournalTypeDef('BKJ');
            }
        }
    }
    
    // ===== DEFAULT =====
    return getJournalTypeDef('JRN');
};

// ==================== TYPE LEGEND PANEL COMPONENT ====================

const TypeLegendPanel = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose}></div>
      
      {/* Panel */}
      <div className="relative z-10 w-full max-w-md bg-white shadow-2xl h-full overflow-y-auto animate-[slideInRight_0.3s_ease-out]">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-amber-500 to-orange-500 p-6 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
              <Tag size={24} className="text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Journal Type Codes</h2>
              <p className="text-amber-100 text-sm">Reference guide for all journal types</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-amber-100 hover:text-white transition-colors rounded-xl hover:bg-white/10"
          >
            <X size={20} />
          </button>
        </div>

        {/* Legend Items */}
        <div className="p-4 space-y-3">
          {JOURNAL_TYPES.map((item) => (
            <div 
              key={item.type}
              className={`p-4 rounded-xl border ${item.color} transition-all hover:shadow-md`}
            >
              <div className="flex items-start gap-3">
                {/* Color Dot & Code */}
                <div className="flex items-center gap-2 min-w-[70px]">
                  <div className={`w-3 h-3 rounded-full ${item.dotColor} shadow-sm`}></div>
                  <span className="text-base font-black uppercase tracking-wider">{item.type}</span>
                </div>
                
                {/* Details */}
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">{item.icon}</span>
                    <h3 className="font-bold text-sm">{item.fullForm}</h3>
                  </div>
                  <p className="text-xs opacity-80 mt-1">{item.description}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Color Summary */}
        <div className="p-4 border-t border-slate-200">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Color Reference</h3>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center gap-2 p-2 rounded-lg bg-blue-50">
              <div className="w-3 h-3 rounded-full bg-blue-500"></div>
              <span className="text-xs font-semibold text-blue-700">Blue = Bank</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg bg-purple-50">
              <div className="w-3 h-3 rounded-full bg-purple-500"></div>
              <span className="text-xs font-semibold text-purple-700">Purple = B2B Purch</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg bg-indigo-50">
              <div className="w-3 h-3 rounded-full bg-indigo-500"></div>
              <span className="text-xs font-semibold text-indigo-700">Indigo = Inv Purch</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-50">
              <div className="w-3 h-3 rounded-full bg-amber-500"></div>
              <span className="text-xs font-semibold text-amber-700">Amber = Sales</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg bg-red-50">
              <div className="w-3 h-3 rounded-full bg-red-500"></div>
              <span className="text-xs font-semibold text-red-700">Red = Returns</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg bg-green-50">
              <div className="w-3 h-3 rounded-full bg-green-500"></div>
              <span className="text-xs font-semibold text-green-700">Green = Receipts</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg bg-cyan-50">
              <div className="w-3 h-3 rounded-full bg-cyan-500"></div>
              <span className="text-xs font-semibold text-cyan-700">Cyan = Bank Jrnl</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-50">
              <div className="w-3 h-3 rounded-full bg-slate-500"></div>
              <span className="text-xs font-semibold text-slate-700">Slate = General</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==================== MAIN COMPONENT ====================

export default function JournalManual({ journalsList, accounts, isLoading, setIsLoading, currentTime, setActiveView, refreshActiveData }) {
  const itemsPerPage = 50;
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'date', direction: 'desc' });
  const [isCreatingJournal, setIsCreatingJournal] = useState(false);
  const [viewingJournal, setViewingJournal] = useState(null); 
  const [expandedRows, setExpandedRows] = useState({});
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isTypeLegendOpen, setIsTypeLegendOpen] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshActiveData();
    setIsRefreshing(false);
  };

  const getInitialJournalState = () => ({
      id: null,
      date: new Date().toISOString().split('T')[0],
      referenceNo: `JRN-${Date.now().toString().slice(-6)}`,
      narration: '',
      lines: [
          { accountDisplay: '', accountCode: '', debit: '', credit: '', description: '' },
          { accountDisplay: '', accountCode: '', debit: '', credit: '', description: '' }
      ]
  });
  const [journalData, setJournalData] = useState(getInitialJournalState());

  const handleJournalHeaderChange = (field, value) => setJournalData({ ...journalData, [field]: value });
  
  const handleJournalLineChange = (index, field, value) => {
      const updatedLines = [...journalData.lines];
      updatedLines[index][field] = value;
      if (field === 'debit' && value !== '' && parseFloat(value) > 0) updatedLines[index]['credit'] = '';
      if (field === 'credit' && value !== '' && parseFloat(value) > 0) updatedLines[index]['debit'] = '';
      setJournalData({ ...journalData, lines: updatedLines });
  };

  const addJournalLine = () => setJournalData({ ...journalData, lines: [...journalData.lines, { accountDisplay: '', accountCode: '', debit: '', credit: '', description: '' }] });
  
  const removeJournalLine = (index) => {
      if (journalData.lines.length <= 2) return alert("A journal must have at least 2 lines.");
      const updatedLines = journalData.lines.filter((_, i) => i !== index);
      setJournalData({ ...journalData, lines: updatedLines });
  };

  const handlePostJournal = async (e) => {
      e.preventDefault();
      const totalDebit = journalData.lines.reduce((sum, line) => sum + (parseFloat(line.debit) || 0), 0);
      const totalCredit = journalData.lines.reduce((sum, line) => sum + (parseFloat(line.credit) || 0), 0);

      if (totalDebit === 0 || totalCredit === 0) return alert("Total Debits and Credits must be greater than zero.");
      if (totalDebit !== totalCredit) return alert(`Unbalanced Journal! Debits: ${totalDebit} | Credits: ${totalCredit}`);
      
      const validLines = journalData.lines.filter(l => l.accountCode && (parseFloat(l.debit) > 0 || parseFloat(l.credit) > 0));
      if (validLines.length < 2) return alert("Please select an account and valid amount for at least two lines.");

      setIsLoading(true);
      try {
          const payload = {
              date: new Date(journalData.date).toISOString(), referenceNo: journalData.referenceNo, narration: journalData.narration,
              lines: validLines.map(l => ({ accountId: parseInt(l.accountCode), debit: parseFloat(l.debit) || 0, credit: parseFloat(l.credit) || 0, description: l.description || journalData.narration }))
          };

          if (journalData.id) {
              await updateJournal(journalData.id, payload);
              alert("Journal updated successfully!");
          } else {
              await postJournal(payload);
              alert("Journal posted successfully!");
          }
          setIsCreatingJournal(false); 
          refreshActiveData(); 
      } catch (error) { 
          alert(error.response?.data?.message || "Failed to post journal."); 
      } 
      finally { setIsLoading(false); }
  };
  
  const handleEditJournal = (journal) => {
      const mappedLines = (journal.lines || journal.Lines || []).map(line => {
          const accId = line.accountId || line.AccountId;
          const accData = accounts.find(a => a.id === accId || a.Id === accId);
          return {
              accountDisplay: accData ? `${accData.code || accData.Code} - ${accData.name || accData.Name}` : '',
              accountCode: accData ? (accData.code || accData.Code) : '',
              debit: line.debit || line.Debit || '', credit: line.credit || line.Credit || '', description: line.description || line.Description || ''
          };
      });
      while(mappedLines.length < 2) mappedLines.push({ accountDisplay: '', accountCode: '', debit: '', credit: '', description: '' });

      setJournalData({ id: journal.id || journal.Id, date: new Date(journal.date || journal.Date).toISOString().split('T')[0], referenceNo: journal.referenceNo || journal.ReferenceNo, narration: journal.narration || journal.Narration, lines: mappedLines });
      setIsCreatingJournal(true);
  };
  
  const handleDeleteJournal = async (journal) => {
      const ref = journal.referenceNo || journal.ReferenceNo;
      const id = journal.id || journal.Id;
      
      if (window.confirm(`Are you sure you want to permanently delete Journal ${ref}?`)) {
          try {
              await deleteJournal(id);
              alert("Journal deleted successfully!");
              refreshActiveData();
          } catch (error) {
              alert(error.response?.data?.message || "Failed to delete journal.");
          }
      }
  };

  const generateJournalPDF = (journal) => {
      try {
          const doc = new jsPDF();
          const journalType = detectJournalType(journal, accounts);
          
          doc.setFontSize(20); doc.text("Journal Entry", 14, 22);
          doc.setFontSize(11);
          doc.text(`Type: ${journalType.type} - ${journalType.fullForm}`, 14, 28);
          doc.text(`Reference No: ${journal.referenceNo || journal.ReferenceNo}`, 14, 34);
          doc.text(`Date: ${new Date(journal.date || journal.Date).toLocaleDateString()}`, 14, 40);
          doc.text(`Narration: ${journal.narration || journal.Narration}`, 14, 46);

          const tableColumn = ["Account", "Description", "Debit (Rs)", "Credit (Rs)"];
          const tableRows = [];
          let totalDr = 0, totalCr = 0;

          const lines = journal.lines || journal.Lines || [];
          lines.forEach(line => {
              const accId = line.accountId || line.AccountId;
              const accData = accounts.find(a => (a.id === accId || a.Id === accId));
              const dr = parseFloat(line.debit || line.Debit || 0), cr = parseFloat(line.credit || line.Credit || 0);
              totalDr += dr; totalCr += cr;

              tableRows.push([
                  accData ? `${accData.code || accData.Code} - ${accData.name || accData.Name}` : `Account ID: ${accId}`,
                  line.description || line.Description || '-',
                  dr > 0 ? dr.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-',
                  cr > 0 ? cr.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-'
              ]);
          });

          tableRows.push([
              { content: 'TOTALS', colSpan: 2, styles: { fontStyle: 'bold', halign: 'right' } },
              { content: totalDr.toLocaleString('en-IN', {minimumFractionDigits: 2}), styles: { fontStyle: 'bold' } },
              { content: totalCr.toLocaleString('en-IN', {minimumFractionDigits: 2}), styles: { fontStyle: 'bold' } }
          ]);

          autoTable(doc, { startY: 54, head: [tableColumn], body: tableRows, theme: 'grid', headStyles: { fillColor: [245, 158, 11] } });
          doc.save(`${journal.referenceNo || journal.ReferenceNo}.pdf`);
      } catch (error) { alert("Failed to generate PDF."); }
  };

  const getDisplayNarration = (journal) => {
      const narration = journal.narration || journal.Narration || '';
      
      let bankDesc = journal.bankStatementDescription || journal.BankStatementDescription || 
                     journal.originalDescription || journal.OriginalDescription || 
                     journal.bankDescription || journal.BankDescription;

      if (!bankDesc && (journal.lines || journal.Lines)) {
          const linesArray = journal.lines || journal.Lines;
          const bankLine = linesArray.find(l => l.bankStatementDescription || l.BankStatementDescription || l.originalDescription || l.OriginalDescription);
          if (bankLine) {
              bankDesc = bankLine.bankStatementDescription || bankLine.BankStatementDescription || bankLine.originalDescription || bankLine.OriginalDescription;
          }
      }

      if (bankDesc) {
          return (
              <div className="flex flex-col gap-1.5 items-start">
                  <span className="font-semibold text-slate-800">{narration}</span>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest bg-amber-50 text-amber-700 px-2.5 py-1 rounded-md border border-amber-200">
                      <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></span>
                      Bank: {bankDesc}
                  </span>
              </div>
          );
      }
      return <span className="font-semibold text-slate-800">{narration}</span>;
  };

  const handleSort = (key) => {
      let direction = 'asc';
      if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
      setSortConfig({ key, direction });
  };

  if (isCreatingJournal) {
      const currentTotalDebit = journalData.lines.reduce((sum, line) => sum + (parseFloat(line.debit) || 0), 0);
      const currentTotalCredit = journalData.lines.reduce((sum, line) => sum + (parseFloat(line.credit) || 0), 0);
      const isBalanced = currentTotalDebit === currentTotalCredit && currentTotalDebit > 0;

      return (
          <div className="min-h-screen bg-gradient-to-br from-amber-50 via-white to-orange-50">
              {/* Top Navigation Bar */}
              <div className="bg-gradient-to-r from-amber-500 to-orange-500 shadow-lg sticky top-0 z-40">
                <div className="max-w-7xl mx-auto px-6">
                  <div className="flex items-center justify-between h-16">
                    <div className="flex items-center gap-4">
                      <button 
                        onClick={() => setIsCreatingJournal(false)}
                        className="flex items-center gap-2 text-amber-100 hover:text-white transition-colors"
                      >
                        <ArrowLeft size={20} />
                        <span className="text-sm font-medium">Back to Journals</span>
                      </button>
                      <div className="w-px h-6 bg-amber-400/30"></div>
                      <h1 className="text-xl font-bold text-white flex items-center gap-3">
                        <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                          {journalData.id ? <Edit size={20} className="text-white" /> : <PlusCircle size={20} className="text-white" />}
                        </div>
                        {journalData.id ? "Edit Journal" : "Create Journal"}
                      </h1>
                    </div>
                    <div className="flex items-center gap-3 text-amber-100">
                      <Clock size={18} />
                      <LiveClock format="full" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="max-w-7xl mx-auto px-6 py-8">
                <datalist id="accountsList">
                    {accounts.map(acc => ( <option key={`dl-${acc.code || acc.Code}`} value={`${(acc.code || acc.Code).toString().padStart(4, '0')} - ${acc.name || acc.Name}`} /> ))}
                </datalist>

                <div className="bg-white rounded-2xl shadow-lg border border-amber-100 p-8">
                    <form onSubmit={handlePostJournal} className="space-y-8">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 bg-amber-50/50 p-6 rounded-2xl border border-amber-200">
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Date</label>
                                <input type="date" required value={journalData.date} onChange={(e) => handleJournalHeaderChange('date', e.target.value)} className="w-full bg-white border border-amber-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-amber-500 outline-none text-slate-800 transition-all" />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Reference No.</label>
                                <input type="text" required value={journalData.referenceNo} onChange={(e) => handleJournalHeaderChange('referenceNo', e.target.value)} placeholder="Ref-001" className="w-full bg-white border border-amber-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-amber-500 outline-none text-slate-800 transition-all" />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Narration</label>
                                <input type="text" required value={journalData.narration} onChange={(e) => handleJournalHeaderChange('narration', e.target.value)} placeholder="Journal narrative..." className="w-full bg-white border border-amber-200 rounded-xl px-4 py-3 font-medium focus:ring-2 focus:ring-amber-500 outline-none text-slate-800 transition-all" />
                            </div>
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-6">
                                <h3 className="text-lg font-bold text-slate-900">Transaction Lines</h3>
                                <button type="button" onClick={addJournalLine} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-xl hover:bg-amber-100 transition-colors">
                                    <PlusCircle size={18}/> Add Line
                                </button>
                            </div>
                            
                            <div className="border border-amber-200 rounded-2xl overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full">
                                        <thead>
                                            <tr className="bg-gradient-to-r from-amber-50 to-orange-50 border-b border-amber-200">
                                                <th className="text-left py-4 px-6 text-xs font-semibold text-amber-700 uppercase tracking-wider">Account</th>
                                                <th className="text-left py-4 px-6 text-xs font-semibold text-amber-700 uppercase tracking-wider">Description</th>
                                                <th className="text-right py-4 px-6 text-xs font-semibold text-amber-700 uppercase tracking-wider">Debit (Rs)</th>
                                                <th className="text-right py-4 px-6 text-xs font-semibold text-amber-700 uppercase tracking-wider">Credit (Rs)</th>
                                                <th className="text-center py-4 px-6 text-xs font-semibold text-amber-700 uppercase tracking-wider w-20"></th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-amber-50">
                                            {journalData.lines.map((line, index) => (
                                                <tr key={index} className="hover:bg-amber-50/50 transition-colors">
                                                    <td className="p-4">
                                                        <input type="text" list="accountsList" required placeholder="Type code or name..." value={line.accountDisplay || ''} 
                                                            onChange={(e) => {
                                                                const val = e.target.value; const match = val.match(/^(\d+)/); const extractedCode = match ? match[1] : '';
                                                                handleJournalLineChange(index, 'accountDisplay', val); handleJournalLineChange(index, 'accountCode', extractedCode);
                                                            }} 
                                                            className="w-full bg-white border border-amber-200 rounded-lg px-4 py-2.5 font-medium focus:ring-2 focus:ring-amber-500 outline-none text-slate-700 text-sm transition-all"
                                                        />
                                                    </td>
                                                    <td className="p-4">
                                                        <input type="text" placeholder="Line description..." value={line.description} onChange={(e) => handleJournalLineChange(index, 'description', e.target.value)} className="w-full bg-white border border-amber-200 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all" />
                                                    </td>
                                                    <td className="p-4">
                                                        <input type="number" step="0.01" min="0" placeholder="0.00" value={line.debit} disabled={parseFloat(line.credit) > 0} onChange={(e) => handleJournalLineChange(index, 'debit', e.target.value)} className={`w-full bg-white border border-amber-200 rounded-lg px-4 py-2.5 text-sm text-right font-medium focus:ring-2 focus:ring-amber-500 outline-none transition-all ${parseFloat(line.credit) > 0 ? 'opacity-30 bg-amber-50' : 'text-emerald-600'}`} />
                                                    </td>
                                                    <td className="p-4">
                                                        <input type="number" step="0.01" min="0" placeholder="0.00" value={line.credit} disabled={parseFloat(line.debit) > 0} onChange={(e) => handleJournalLineChange(index, 'credit', e.target.value)} className={`w-full bg-white border border-amber-200 rounded-lg px-4 py-2.5 text-sm text-right font-medium focus:ring-2 focus:ring-amber-500 outline-none transition-all ${parseFloat(line.debit) > 0 ? 'opacity-30 bg-amber-50' : 'text-red-600'}`} />
                                                    </td>
                                                    <td className="p-4 text-center">
                                                        <button type="button" onClick={() => removeJournalLine(index)} className="text-amber-400 hover:text-red-500 transition-colors p-2 hover:bg-red-50 rounded-lg"><MinusCircle size={18}/></button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                        <tfoot>
                                            <tr className="bg-amber-50/50 border-t-2 border-amber-200 font-medium">
                                                <td colSpan="2" className="py-4 px-6 text-right text-sm font-semibold text-amber-700 uppercase tracking-wider">Totals</td>
                                                <td className={`py-4 px-6 text-right text-sm font-bold ${isBalanced ? 'text-emerald-600' : 'text-slate-900'}`}>{currentTotalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                                <td className={`py-4 px-6 text-right text-sm font-bold ${isBalanced ? 'text-red-600' : 'text-slate-900'}`}>{currentTotalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                                <td></td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            </div>
                        </div>
                        
                        <div className="flex items-center justify-between border-t border-amber-200 pt-6">
                            <div>
                                {!isBalanced && (currentTotalDebit > 0 || currentTotalCredit > 0) && (
                                    <p className="text-red-500 font-medium text-sm flex items-center gap-2 bg-red-50 py-2 px-4 rounded-lg"><AlertCircle size={18}/> Debits and Credits must balance to post.</p>
                                )}
                                {isBalanced && (
                                    <p className="text-emerald-600 font-medium text-sm flex items-center gap-2 bg-emerald-50 py-2 px-4 rounded-lg"><CheckCircle size={18}/> Journal is balanced and ready.</p>
                                )}
                            </div>
                            <button type="submit" disabled={isLoading || !isBalanced} className="flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-gradient-to-r from-amber-500 to-orange-500 rounded-xl hover:from-amber-600 hover:to-orange-600 transition-all shadow-lg shadow-amber-500/30 disabled:opacity-50 disabled:cursor-not-allowed">
                                {isLoading ? <RefreshCw className="animate-spin" size={18}/> : <Save size={18}/>}
                                {journalData.id ? 'Save Edits' : 'Post Journal'}
                            </button>
                        </div>
                    </form>
                </div>
              </div>
          </div>
      );
  }

  // --- GROUPING LOGIC ---
  const mainJournals = [];
  const childJournals = [];

  (journalsList || []).forEach(j => {
      const ref = (j.referenceNo || j.ReferenceNo || '').toUpperCase();
      const narration = (j.narration || j.Narration || '').toLowerCase();
      
      const isPayment = ref.startsWith('PAY-');
      const isReturn = ref.startsWith('PR-') || narration.includes('return');
      
      if ((isPayment || isReturn) && !ref.startsWith('BILL-') && !ref.startsWith('INV-')) {
          childJournals.push(j);
      } else {
          mainJournals.push({ ...j, children: [] });
      }
  });

  childJournals.forEach(child => {
      const childRef = (child.referenceNo || child.ReferenceNo || '').toUpperCase();
      const childNarration = (child.narration || child.Narration || '').toUpperCase();
      
      const parent = mainJournals.find(p => {
          const pRef = (p.referenceNo || p.ReferenceNo || '').toUpperCase();
          if (!pRef || (!pRef.startsWith('BILL-') && !pRef.startsWith('INV-'))) return false;
          
          const matchByRef = childRef.includes(pRef + '-') || childRef.endsWith(pRef) || childRef === pRef;
          const matchByNarration = childNarration.includes(pRef + ' ') || childNarration.endsWith(pRef) || childNarration.includes(pRef + '-');
          
          return matchByRef || matchByNarration;
      });

      if (parent) {
          parent.children.push(child);
      } else {
          mainJournals.push({ ...child, children: [] });
      }
  });

  let processedJournals = mainJournals.filter(j => {
      const matchesSearch = (j.referenceNo || j.ReferenceNo || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
                            (j.narration || j.Narration || '').toLowerCase().includes(searchQuery.toLowerCase());
      
      const jDate = new Date(j.date || j.Date);
      const start = startDate ? new Date(startDate) : null;
      if (start) start.setHours(0, 0, 0, 0);
      const end = endDate ? new Date(endDate) : null;
      if (end) end.setHours(23, 59, 59, 999);

      const matchesStart = start ? jDate >= start : true;
      const matchesEnd = end ? jDate <= end : true;

      return matchesSearch && matchesStart && matchesEnd;
  });

  processedJournals.sort((a, b) => {
      let valA, valB;
      if (sortConfig.key === 'date') {
          valA = new Date(a.date || a.Date).getTime();
          valB = new Date(b.date || b.Date).getTime();
      } else if (sortConfig.key === 'referenceNo') {
          valA = (a.referenceNo || a.ReferenceNo || '').toLowerCase();
          valB = (b.referenceNo || b.ReferenceNo || '').toLowerCase();
      } else if (sortConfig.key === 'narration') {
          valA = (a.narration || a.Narration || '').toLowerCase();
          valB = (b.narration || b.Narration || '').toLowerCase();
      }

      if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
  });

  const paginatedJournals = processedJournals.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const toggleRow = (ref) => setExpandedRows(prev => ({...prev, [ref]: !prev[ref]}));

  return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 via-white to-orange-50">
          {/* Top Navigation Bar */}
          <div className="bg-gradient-to-r from-amber-500 to-orange-500 shadow-lg sticky top-0 z-40">
            <div className="max-w-7xl mx-auto px-6">
              <div className="flex items-center justify-between h-16">
                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => setActiveView('dashboard')}
                    className="flex items-center gap-2 text-amber-100 hover:text-white transition-colors"
                  >
                    <ArrowLeft size={20} />
                    <span className="text-sm font-medium">Dashboard</span>
                  </button>
                  <div className="w-px h-6 bg-amber-400/30"></div>
                  <h1 className="text-xl font-bold text-white flex items-center gap-3">
                    <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                      <Edit3 size={20} className="text-white" />
                    </div>
                    Journal Entries
                  </h1>
                </div>
                <div className="flex items-center gap-3">
                  {/* Type Codes Legend Button */}
                  <button 
                    onClick={() => setIsTypeLegendOpen(true)}
                    className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-amber-100 hover:text-white bg-white/10 hover:bg-white/20 rounded-xl transition-colors border border-white/20"
                    title="View Journal Type Codes"
                  >
                    <Tag size={16} />
                    <span className="hidden sm:inline">Type Codes</span>
                  </button>
                  <Clock size={18} className="text-amber-100" />
                  <LiveClock format="full" />
                </div>
              </div>
            </div>
          </div>

          <div className="max-w-7xl mx-auto px-6 py-8">
            {/* Search and Actions Bar */}
            <div className="bg-white rounded-2xl shadow-lg border border-amber-100 p-4 mb-6">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-amber-400" size={20} />
                  <input 
                    type="text" 
                    placeholder="Search journals by reference or narration..." 
                    value={searchQuery} 
                    onChange={(e) => {setSearchQuery(e.target.value); setCurrentPage(1);}} 
                    className="w-full pl-12 pr-4 py-3 bg-amber-50/50 border border-amber-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all text-sm placeholder-amber-300"
                  />
                </div>
                <div className="flex gap-3">
                  <div className="flex items-center gap-2 bg-amber-50/50 border border-amber-200 rounded-xl px-3">
                    <Calendar className="w-4 h-4 text-amber-400"/>
                    <input 
                      type="date" 
                      value={startDate} 
                      onChange={e => { setStartDate(e.target.value); setCurrentPage(1); }} 
                      className="bg-transparent text-sm font-medium text-amber-700 outline-none cursor-pointer" 
                    />
                    <span className="text-amber-300">-</span>
                    <input 
                      type="date" 
                      value={endDate} 
                      onChange={e => { setEndDate(e.target.value); setCurrentPage(1); }} 
                      className="bg-transparent text-sm font-medium text-amber-700 outline-none cursor-pointer" 
                    />
                  </div>
                  <button 
                    onClick={handleRefresh}
                    className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-xl hover:bg-amber-100 transition-colors"
                  >
                    <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
                    Refresh
                  </button>
                  <button 
                    onClick={() => { setJournalData(getInitialJournalState()); setIsCreatingJournal(true); }} 
                    className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-white bg-gradient-to-r from-amber-500 to-orange-500 rounded-xl hover:from-amber-600 hover:to-orange-600 transition-all shadow-lg shadow-amber-500/30"
                  >
                    <Plus size={18} />
                    Create Journal
                  </button>
                </div>
              </div>
            </div>

            {/* Main Table */}
            <div className="bg-white rounded-2xl shadow-lg border border-amber-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gradient-to-r from-amber-50 to-orange-50 border-b border-amber-100">
                      <th 
                        className="text-left py-4 px-6 text-xs font-semibold text-amber-700 uppercase tracking-wider cursor-pointer hover:text-amber-900 transition-colors"
                        onClick={() => handleSort('date')}
                      >
                        <div className="flex items-center gap-2">
                          Date
                          {sortConfig.key === 'date' && (
                            sortConfig.direction === 'asc' ? <ChevronUp size={16} className="text-amber-600" /> : <ChevronDown size={16} className="text-amber-600" />
                          )}
                        </div>
                      </th>
                      {/* Type Column */}
                      <th className="text-left py-4 px-6 text-xs font-semibold text-amber-700 uppercase tracking-wider">
                        Type
                      </th>
                      <th 
                        className="text-left py-4 px-6 text-xs font-semibold text-amber-700 uppercase tracking-wider cursor-pointer hover:text-amber-900 transition-colors"
                        onClick={() => handleSort('referenceNo')}
                      >
                        <div className="flex items-center gap-2">
                          Reference No
                          {sortConfig.key === 'referenceNo' && (
                            sortConfig.direction === 'asc' ? <ChevronUp size={16} className="text-amber-600" /> : <ChevronDown size={16} className="text-amber-600" />
                          )}
                        </div>
                      </th>
                      <th 
                        className="text-left py-4 px-6 text-xs font-semibold text-amber-700 uppercase tracking-wider cursor-pointer hover:text-amber-900 transition-colors"
                        onClick={() => handleSort('narration')}
                      >
                        <div className="flex items-center gap-2">
                          Narration
                          {sortConfig.key === 'narration' && (
                            sortConfig.direction === 'asc' ? <ChevronUp size={16} className="text-amber-600" /> : <ChevronDown size={16} className="text-amber-600" />
                          )}
                        </div>
                      </th>
                      <th className="text-center py-4 px-6 text-xs font-semibold text-amber-700 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-50">
                    {paginatedJournals.map((journal, idx) => {
                      const ref = journal.referenceNo || journal.ReferenceNo;
                      const hasChildren = journal.children && journal.children.length > 0;
                      const isExpanded = expandedRows[ref];
                      const journalType = detectJournalType(journal, accounts);

                      return(
                        <React.Fragment key={ref || idx}>
                          <tr className="hover:bg-amber-50/50 transition-colors group">
                            <td className="py-4 px-6">
                              <div className="flex items-center gap-3">
                                {hasChildren ? (
                                  <button onClick={() => toggleRow(ref)} className="text-amber-400 hover:text-amber-600 transition-colors">
                                    {isExpanded ? <ChevronDown size={18}/> : <ChevronRight size={18}/>}
                                  </button>
                                ) : <div className="w-[18px]" />}
                                <span className="text-sm font-medium text-slate-700">{new Date(journal.date || journal.Date).toLocaleDateString()}</span>
                              </div>
                            </td>
                            {/* Type Badge with tooltip */}
                            <td className="py-4 px-6">
                              <span 
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${journalType.color} cursor-help`}
                                title={`${journalType.type}: ${journalType.fullForm} - ${journalType.description}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${journalType.dotColor}`}></span>
                                {journalType.type}
                              </span>
                            </td>
                            <td className="py-4 px-6">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-amber-50 text-amber-700 border border-amber-200 group-hover:bg-amber-100">
                                {ref}
                              </span>
                            </td>
                            <td className="py-4 px-6">
                              {getDisplayNarration(journal)}
                            </td>
                            <td className="py-4 px-6">
                              <div className="flex items-center justify-center gap-2">
                                <button onClick={() => setViewingJournal(journal)} className="p-2 rounded-lg text-amber-400 hover:text-blue-600 hover:bg-blue-50 border border-transparent hover:border-blue-200 transition-all" title="View">
                                  <Eye size={16}/>
                                </button>
                                <button onClick={() => handleEditJournal(journal)} className="p-2 rounded-lg text-amber-400 hover:text-amber-600 hover:bg-amber-50 border border-transparent hover:border-amber-200 transition-all" title="Edit">
                                  <Edit size={16}/>
                                </button>
                                <button onClick={() => handleDeleteJournal(journal)} className="p-2 rounded-lg text-amber-400 hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition-all" title="Delete">
                                  <Trash2 size={16}/>
                                </button>
                                <button onClick={() => generateJournalPDF(journal)} className="p-2 rounded-lg text-amber-400 hover:text-emerald-600 hover:bg-emerald-50 border border-transparent hover:border-emerald-200 transition-all" title="Download PDF">
                                  <FileDown size={16}/>
                                </button>
                              </div>
                            </td>
                          </tr>
                          
                          {isExpanded && journal.children.map((child, cIdx) => {
                              const childRef = child.referenceNo || child.ReferenceNo;
                              const isChildReturn = childRef.startsWith('PR-') || (child.narration || child.Narration || '').toLowerCase().includes('return');
                              const childType = detectJournalType(child, accounts);

                              return (
                                  <tr key={childRef} className={`bg-amber-50/30 border-l-4 ${isChildReturn ? 'border-l-red-300' : 'border-l-amber-300'}`}>
                                      <td className="py-3 px-6 pl-14 text-sm text-slate-500">{new Date(child.date || child.Date).toLocaleDateString()}</td>
                                      {/* Child Type */}
                                      <td className="py-3 px-6">
                                        <span 
                                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider border ${childType.color} cursor-help`}
                                          title={`${childType.type}: ${childType.fullForm} - ${childType.description}`}
                                        >
                                          <span className={`w-1.5 h-1.5 rounded-full ${childType.dotColor}`}></span>
                                          {childType.type}
                                        </span>
                                      </td>
                                      <td className="py-3 px-6">
                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-mono font-medium ${
                                          isChildReturn ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-amber-100 text-amber-700 border border-amber-200'
                                        }`}>
                                            ↳ {childRef}
                                        </span>
                                      </td>
                                      <td className="py-3 px-6">
                                          {getDisplayNarration(child)}
                                      </td>
                                      <td className="py-3 px-6">
                                        <div className="flex items-center justify-center gap-2">
                                          <button onClick={() => setViewingJournal(child)} className="p-1.5 rounded text-amber-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"><Eye size={14}/></button>
                                          <button onClick={() => generateJournalPDF(child)} className="p-1.5 rounded text-amber-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"><FileDown size={14}/></button>
                                        </div>
                                      </td>
                                  </tr>
                              )
                          })}
                        </React.Fragment>
                      )
                    })}
                    
                    {processedJournals.length === 0 && (
                        <tr>
                            <td colSpan="5" className="py-12 text-center">
                              <div className="p-4 bg-amber-50 rounded-full inline-flex mb-4">
                                <Edit3 size={48} className="text-amber-300" />
                              </div>
                              <p className="text-slate-500 font-medium">No journals found</p>
                              <p className="text-sm text-slate-400 mt-1">Try adjusting your search or date filters</p>
                            </td>
                        </tr>
                    )}
                  </tbody>
                </table>
              </div>
              
              <Pagination 
                totalLength={processedJournals.length} 
                itemsPerPage={itemsPerPage} 
                currentPage={currentPage} 
                setCurrentPage={setCurrentPage} 
              />
            </div>
          </div>

          {/* View Journal Modal */}
          {viewingJournal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col border border-amber-200">
                    <div className="flex items-center justify-between p-6 border-b border-amber-200 bg-gradient-to-r from-amber-500 to-orange-500">
                        <div>
                            <h2 className="text-xl font-bold text-white flex items-center gap-3">
                                <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                                  <Eye size={20} className="text-white" />
                                </div>
                                View Journal
                            </h2>
                            <div className="flex items-center gap-2 mt-1">
                              <p className="text-sm text-amber-100">{viewingJournal.referenceNo || viewingJournal.ReferenceNo}</p>
                              {(() => {
                                const viewType = detectJournalType(viewingJournal, accounts);
                                return (
                                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider border bg-white/20 text-white border-white/30">
                                    <span className={`w-1.5 h-1.5 rounded-full ${viewType.dotColor}`}></span>
                                    {viewType.type} - {viewType.fullForm}
                                  </span>
                                );
                              })()}
                            </div>
                        </div>
                        <button onClick={() => setViewingJournal(null)} className="p-2 text-amber-100 hover:text-white transition-colors rounded-xl hover:bg-white/10">
                          <X size={20} />
                        </button>
                    </div>

                    <div className="p-6 overflow-y-auto">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 bg-amber-50/50 p-4 rounded-xl border border-amber-200">
                            <div>
                                <p className="text-xs font-semibold text-amber-600 uppercase tracking-wider mb-1">Date</p>
                                <p className="font-medium text-slate-900">{new Date(viewingJournal.date || viewingJournal.Date).toLocaleDateString()}</p>
                            </div>
                            <div>
                                <p className="text-xs font-semibold text-amber-600 uppercase tracking-wider mb-1">Narration</p>
                                <div>{getDisplayNarration(viewingJournal)}</div>
                            </div>
                        </div>

                        <div className="border border-amber-200 rounded-xl overflow-hidden">
                            <table className="w-full">
                                <thead>
                                    <tr className="bg-gradient-to-r from-amber-50 to-orange-50 border-b border-amber-200">
                                        <th className="text-left py-3 px-4 text-xs font-semibold text-amber-700 uppercase tracking-wider">Account</th>
                                        <th className="text-left py-3 px-4 text-xs font-semibold text-amber-700 uppercase tracking-wider">Description</th>
                                        <th className="text-right py-3 px-4 text-xs font-semibold text-amber-700 uppercase tracking-wider">Debit (Rs)</th>
                                        <th className="text-right py-3 px-4 text-xs font-semibold text-amber-700 uppercase tracking-wider">Credit (Rs)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-amber-50">
                                    {(viewingJournal.lines || viewingJournal.Lines || []).map((line, idx) => {
                                        const accId = line.accountId || line.AccountId;
                                        const accData = accounts.find(a => (a.id === accId || a.Id === accId));
                                        const dr = parseFloat(line.debit || line.Debit || 0);
                                        const cr = parseFloat(line.credit || line.Credit || 0);

                                        return (
                                            <tr key={idx} className="hover:bg-amber-50/50 transition-colors">
                                                <td className="py-3 px-4 text-sm font-medium text-slate-900">{accData ? `${accData.code || accData.Code} - ${accData.name || accData.Name}` : `ID: ${accId}`}</td>
                                                <td className="py-3 px-4 text-sm text-slate-600">{line.description || line.Description || '-'}</td>
                                                <td className="py-3 px-4 text-sm text-right font-medium text-emerald-600">{dr > 0 ? dr.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-'}</td>
                                                <td className="py-3 px-4 text-sm text-right font-medium text-red-600">{cr > 0 ? cr.toLocaleString('en-IN', {minimumFractionDigits: 2}) : '-'}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-gradient-to-r from-amber-500 to-orange-500">
                                        <td colSpan="2" className="py-3 px-4 text-sm font-bold text-white text-right">Total Balanced</td>
                                        <td className="py-3 px-4 text-sm text-right font-bold text-white">{(viewingJournal.lines || viewingJournal.Lines || []).reduce((sum, l) => sum + parseFloat(l.debit || l.Debit || 0), 0).toLocaleString('en-IN', {minimumFractionDigits: 2})}</td>
                                        <td className="py-3 px-4 text-sm text-right font-bold text-white">{(viewingJournal.lines || viewingJournal.Lines || []).reduce((sum, l) => sum + parseFloat(l.credit || l.Credit || 0), 0).toLocaleString('en-IN', {minimumFractionDigits: 2})}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>

                    <div className="p-6 border-t border-amber-200 flex justify-end">
                        <button onClick={() => setViewingJournal(null)} className="px-6 py-2.5 text-sm font-medium text-amber-700 bg-white border border-amber-200 rounded-xl hover:bg-amber-50 transition-colors">Close</button>
                    </div>
                </div>
            </div>
          )}

          {/* Type Legend Side Panel */}
          <TypeLegendPanel 
            isOpen={isTypeLegendOpen} 
            onClose={() => setIsTypeLegendOpen(false)} 
          />
      </div>
  );
}
import React, { useState, useEffect } from 'react';
import { Scale, TrendingUp, Building, ArrowRightLeft, ListTree, Edit3, X, AlertCircle, CheckCircle, FileSpreadsheet } from 'lucide-react';

import ChartOfAccounts from './ChartOfAccounts';
import TrialBalance from './TrialBalance';
import ProfitLoss from './ProfitLoss';
import BalanceSheet from './BalanceSheet';
import Cashflow from './Cashflow';
import JournalManual from './JournalManual';
import BankReconciliation from './BankReconciliation'; // NEW IMPORT

import { THEMES, getAccountRules } from './SharedComponents';
import { getAccounts, addAccount, updateAccount, deleteAccount, getTrialBalance, getProfitAndLoss, getBalanceSheet, getJournals } from '../../services/FinancialService';

// 1. Updated DashboardCard: Changed <button> to <a>, added href and id support
const DashboardCard = ({ title, desc, icon, color, id, onClick }) => {
  const colorMap = {
    blue: 'from-blue-500 to-indigo-600 shadow-blue-500/30 text-blue-600 bg-blue-50',
    indigo: 'from-indigo-500 to-purple-600 shadow-indigo-500/30 text-indigo-600 bg-indigo-50',
    rose: 'from-rose-500 to-orange-500 shadow-rose-500/30 text-rose-600 bg-rose-50',
    emerald: 'from-emerald-500 to-teal-600 shadow-emerald-500/30 text-emerald-600 bg-emerald-50',
    cyan: 'from-cyan-400 to-blue-500 shadow-cyan-500/30 text-cyan-600 bg-cyan-50',
    amber: 'from-amber-500 to-orange-500 shadow-amber-500/30 text-amber-600 bg-amber-50',
    purple: 'from-purple-500 to-pink-600 shadow-purple-500/30 text-purple-600 bg-purple-50', 
  };
  const bgGradient = colorMap[color].split(' ')[0] + ' ' + colorMap[color].split(' ')[1];
  const textColor = colorMap[color].split(' ')[3];
  const iconBg = colorMap[color].split(' ')[4];

  return (
    <a 
      href={`?menu=financials&view=${id}`} 
      onClick={(e) => onClick(e, id)} 
      className="cursor-pointer group relative bg-white/80 backdrop-blur-xl p-8 rounded-3xl border border-white/60 shadow-lg hover:shadow-2xl hover:-translate-y-2 transition-all duration-500 text-left overflow-hidden h-full flex flex-col justify-start no-underline"
    >
      <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl ${bgGradient} opacity-0 rounded-bl-full -mr-8 -mt-8 transition-all duration-700 group-hover:scale-[2.5] group-hover:opacity-10`}></div>
      <div className={`h-16 w-16 bg-gradient-to-br ${bgGradient} text-white rounded-2xl flex items-center justify-center mb-6 shadow-lg relative z-10 transition-transform duration-500 group-hover:rotate-6 group-hover:scale-110`}>
        {icon}
      </div>
      <h3 className="text-2xl font-black text-slate-800 mb-2 relative z-10 tracking-tight">{title}</h3>
      <p className="text-slate-500 font-medium relative z-10 leading-relaxed text-sm">{desc}</p>
      <div className={`absolute bottom-8 right-8 ${iconBg} ${textColor} p-3 rounded-full opacity-0 translate-y-4 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-500`}>
        <ArrowRightLeft size={20} />
      </div>
    </a>
  );
};

export default function Financials() {
  // 2. Read 'view' parameter from URL on load
  const queryParams = new URLSearchParams(window.location.search);
  const initialView = queryParams.get('view') || 'dashboard';

  const [activeView, setActiveView] = useState(initialView);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  const [accounts, setAccounts] = useState([]);
  const [journalsList, setJournalsList] = useState([]);
  const [trialBalance, setTrialBalance] = useState({ accounts: [], totalDebit: 0, totalCredit: 0 });
  const [pnlData, setPnlData] = useState([]);
  const [bsData, setBsData] = useState([]);

  // Shared Account Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [formData, setFormData] = useState({ code: '', name: '', category: '', dr_cr: 'DR' });

  // 3. Keep app in sync if the user presses browser Back/Forward buttons
  useEffect(() => {
      const handlePopState = () => {
          const params = new URLSearchParams(window.location.search);
          setActiveView(params.get('view') || 'dashboard');
      };
      window.addEventListener('popstate', handlePopState);
      return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (accounts.length === 0) fetchAccountsData();
    
    // Always fetch fresh journals for any view that needs the drill-down breakdown!
    if (activeView === 'coa') {
        fetchAccountsData();
        fetchJournalsList();
    }
    if (activeView === 'tb') {
        fetchTrialBalanceData();
        fetchJournalsList(); 
    }
    if (activeView === 'pnl') {
        fetchPnLData();
        fetchJournalsList();
    }
    if (activeView === 'bs') {
        fetchBalanceSheetData();
        fetchPnLData();
        fetchJournalsList();
    }
    if (activeView === 'journal') {
        fetchJournalsList();
    }
  }, [activeView]);

  const fetchAccountsData = async () => { /* ... (Unchanged) ... */
    setIsLoading(true);
    try {
      const res = await getAccounts();
      if (res.data.success) setAccounts(res.data.data);
    } catch (error) { console.error("Error fetching COA:", error); }
    finally { setIsLoading(false); }
  };

  const fetchJournalsList = async () => { /* ... (Unchanged) ... */
      setIsLoading(true);
      try {
          const res = await getJournals();
          if (res.data.success) setJournalsList(res.data.data);
      } catch (error) { console.error("Error fetching Journals:", error); }
      finally { setIsLoading(false); }
  };

  const fetchTrialBalanceData = async () => { /* ... (Unchanged) ... */
    setIsLoading(true);
    try {
      const res = await getTrialBalance();
      if (res.data.success) setTrialBalance(res.data.data);
    } catch (error) { console.error("Error fetching TB:", error); }
    finally { setIsLoading(false); }
  };

  const fetchPnLData = async () => { /* ... (Unchanged) ... */
    setIsLoading(true);
    try {
      const res = await getProfitAndLoss();
      if (res.data.success) setPnlData(res.data.data);
    } catch (error) { console.error("Error fetching P&L:", error); }
    finally { setIsLoading(false); }
  };

  const fetchBalanceSheetData = async () => { /* ... (Unchanged) ... */
    setIsLoading(true);
    try {
      const res = await getBalanceSheet();
      if (res.data.success) setBsData(res.data.data);
    } catch (error) { console.error("Error fetching BS:", error); }
    finally { setIsLoading(false); }
  };

  const refreshActiveData = () => { /* ... (Unchanged) ... */
    fetchAccountsData();
    if (activeView === 'pnl') fetchPnLData();
    if (activeView === 'bs') fetchBalanceSheetData();
    if (activeView === 'tb') fetchTrialBalanceData();
    if (activeView === 'journal') fetchJournalsList();
  };

  const handleOpenModal = (account = null) => { /* ... (Unchanged) ... */
    if (account) {
      let fullAcc = account;
      if (!fullAcc.id && !fullAcc.Id) {
          const found = accounts.find(a => (a.code || a.Code) === (account.code || account.Code));
          if (found) fullAcc = found;
      }
      const rules = getAccountRules(parseInt(fullAcc.code || fullAcc.Code));
      setEditingAccount(fullAcc);
      setFormData({ 
        code: fullAcc.code || fullAcc.Code, 
        name: fullAcc.name || fullAcc.Name, 
        category: fullAcc.category || fullAcc.Category,
        dr_cr: fullAcc.dr_cr || rules.primary
      });
    } else {
      setEditingAccount(null);
      setFormData({ code: '', name: '', category: '', dr_cr: 'DR' });
    }
    setIsModalOpen(true);
  };

  const handleCodeChange = (e) => { /* ... (Unchanged) ... */
      const val = e.target.value;
      const codeNum = parseInt(val);
      let updatedData = { ...formData, code: val };
      if (!isNaN(codeNum)) {
          const rules = getAccountRules(codeNum);
          updatedData.dr_cr = rules.primary; 
      }
      setFormData(updatedData);
  };

  const handleSaveAccount = async (e) => { /* ... (Unchanged) ... */
    e.preventDefault();
    const codeNum = parseInt(formData.code);
    if (isNaN(codeNum) || codeNum < 0 || codeNum > 9999) return alert("Account Code must be between 0 and 9999.");

    const existingId = editingAccount ? (editingAccount.id || editingAccount.Id) : null;
    const isDuplicateCode = accounts.some(a => (a.code == codeNum || a.Code == codeNum) && a.id !== existingId && a.Id !== existingId);
    const isDuplicateName = accounts.some(a => (a.name || a.Name || '').toLowerCase() === formData.name.toLowerCase() && a.id !== existingId && a.Id !== existingId);

    if (isDuplicateCode) return alert(`Error: Account Code ${codeNum} already exists!`);
    if (isDuplicateName) return alert(`Error: Account Name "${formData.name}" already exists!`);

    const rules = getAccountRules(codeNum);

    setIsLoading(true);
    try {
      const payload = { code: codeNum, name: formData.name, category: formData.category, dr_cr: formData.dr_cr, statement: rules.statement };
      if (editingAccount) await updateAccount(existingId, payload);
      else await addAccount(payload);
      setIsModalOpen(false);
      refreshActiveData(); 
    } catch (error) {
      alert(error.response?.data?.message || "Error 400: Action rejected by server.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteAccount = async (account) => { /* ... (Unchanged) ... */
    let id = account.id || account.Id;
    if (!id) {
        const found = accounts.find(a => (a.code || a.Code) === (account.code || account.Code));
        if (found) id = found.id || found.Id;
    }
    if (!id) return alert("Error: Sync failed. Refresh and try again.");

    if (window.confirm(`Are you sure you want to delete "${account.name || account.Name}"?`)) {
      try {
        await deleteAccount(id);
        refreshActiveData(); 
      } catch (error) { alert(error.response?.data?.message || "Cannot delete account."); }
    }
  };

  // 4. Custom handler for Dashboard Cards
  const handleViewChange = (e, viewId) => {
    e.preventDefault();
    setActiveView(viewId);
    // Push state so URL bar reflects exactly where the user is
    window.history.pushState(null, '', `?menu=financials&view=${viewId}`);
  };

  const renderDashboard = () => (
    <div className="max-w-7xl mx-auto space-y-12 animate-[fadeInUp_0.8s_ease-out]">
      <div className="text-center md:text-left animate-[fadeIn_1s_ease-out]">
        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight drop-shadow-sm mb-4">
            Financial <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-violet-600 animate-pulse">Command Center</span>
        </h1>
        <p className="text-slate-600 text-base sm:text-lg font-medium max-w-2xl">Manage accounts, track debits/credits, and view instant financial reports with vibrant clarity.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 lg:gap-8">
        {/* 5. Pass down the exact 'id' and 'handleViewChange' to components */}
        <DashboardCard title="Chart of Accounts" desc="Manage nominal codes and ledgers." icon={<ListTree size={32} />} color="blue" id="coa" onClick={handleViewChange} />
        <DashboardCard title="Trial Balance" desc="Check Debit and Credit equality." icon={<Scale size={32} />} color="indigo" id="tb" onClick={handleViewChange} />
        <DashboardCard title="Profit & Loss" desc="Analyze income and expenses." icon={<TrendingUp size={32} />} color="rose" id="pnl" onClick={handleViewChange} />
        <DashboardCard title="Balance Sheet" desc="Assets, Liabilities, and Equity." icon={<Building size={32} />} color="emerald" id="bs" onClick={handleViewChange} />
        <DashboardCard title="Cashflow" desc="Monitor bank and cash movement." icon={<ArrowRightLeft size={32} />} color="cyan" id="cashflow" onClick={handleViewChange} />
        <DashboardCard title="Journal Manual" desc="Post double-entry journals." icon={<Edit3 size={32} />} color="amber" id="journal" onClick={handleViewChange} />
        
        {/* NEW DASHBOARD CARD FOR BANK RECONCILIATION */}
        <DashboardCard title="Bank Accounts" desc="Match statements with system data." icon={<FileSpreadsheet size={32} />} color="purple" id="bankrecon" onClick={handleViewChange} />
      </div>
    </div>
  );

  const codeRulesInfo = formData.code ? getAccountRules(parseInt(formData.code)) : null;
  const currentThemeObj = THEMES[activeView] || THEMES.dashboard;

  // The rest of your return block stays exactly the same...
  return (
<div className={`h-full min-h-screen relative overflow-auto font-['Inter',sans-serif] ${activeView === 'dashboard' ? 'p-4 sm:p-6 lg:p-10' : 'p-0'} z-0 transition-colors duration-1000`}>

      <div className={`fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] ${currentThemeObj.bg} -z-10 transition-colors duration-1000 opacity-80`}></div>
      
      {activeView === 'dashboard' && renderDashboard()}
      
      {activeView === 'coa' && <ChartOfAccounts accounts={accounts} journalsList={journalsList} isLoading={isLoading} currentTime={currentTime} setActiveView={setActiveView} refreshActiveData={refreshActiveData} handleOpenModal={handleOpenModal} handleDeleteAccount={handleDeleteAccount} />}
      
      {activeView === 'journal' && <JournalManual journalsList={journalsList} accounts={accounts} isLoading={isLoading} setIsLoading={setIsLoading} currentTime={currentTime} setActiveView={setActiveView} refreshActiveData={refreshActiveData} />}
      
      {activeView === 'tb' && <TrialBalance journalsList={journalsList} trialBalance={trialBalance} accounts={accounts} isLoading={isLoading} currentTime={currentTime} setActiveView={setActiveView} refreshActiveData={refreshActiveData} />}
      
      {activeView === 'pnl' && <ProfitLoss pnlData={pnlData} accounts={accounts} journalsList={journalsList} isLoading={isLoading} currentTime={currentTime} setActiveView={setActiveView} refreshActiveData={refreshActiveData} handleOpenModal={handleOpenModal} handleDeleteAccount={handleDeleteAccount} />}
      
{activeView === 'bs' && <BalanceSheet bsData={bsData} pnlData={pnlData} accounts={accounts} journalsList={journalsList} isLoading={isLoading} currentTime={currentTime} setActiveView={setActiveView} refreshActiveData={refreshActiveData} handleOpenModal={handleOpenModal} handleDeleteAccount={handleDeleteAccount} />}


      {activeView === 'cashflow' && <Cashflow accounts={accounts} journalsList={journalsList} setActiveView={setActiveView} />}

      {/* NEW BANK RECONCILIATION ROUTE */}
      {activeView === 'bankrecon' && <BankReconciliation setActiveView={setActiveView} />}

      {/* Global Account Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 animate-[fadeIn_0.3s_ease-out]">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-[scaleIn_0.3s_ease-out]">
                <div className="bg-slate-50 p-6 border-b border-slate-100 flex justify-between items-center">
                    <h2 className="text-2xl font-black text-slate-800 tracking-tight">{editingAccount ? 'Edit Account' : 'Add Account'}</h2>
                    <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-rose-500 transition-colors bg-white hover:bg-rose-50 p-2 rounded-full"><X size={24}/></button>
                </div>
                <form onSubmit={handleSaveAccount} className="p-6 space-y-5">
                    <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl flex gap-3 items-start shadow-sm">
                        <AlertCircle className="text-blue-500 shrink-0 mt-0.5" size={20}/>
                        <div className="text-xs font-medium text-blue-800 leading-relaxed">
                            <strong className="block mb-1 text-sm">Priority Rules:</strong>
                            <ul className="ml-4 list-disc space-y-0.5 opacity-90">
                                <li><strong>0-1999:</strong> Assets (1st DR, 2nd CR)</li>
                                <li><strong>2000-3999:</strong> Liab/Equity (1st CR, 2nd DR)</li>
                                <li><strong>4000-4999:</strong> Income (1st CR, 2nd DR)</li>
                                <li><strong>5000-9999:</strong> Expenses (1st DR, 2nd CR)</li>
                            </ul>
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Account Code</label>
                        <input type="number" required value={formData.code} onChange={handleCodeChange} className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3.5 font-mono font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all shadow-sm" />
                        {codeRulesInfo && formData.code !== '' && (
                            <p className="text-xs font-bold mt-2 flex items-center gap-1 text-emerald-600 bg-emerald-50 py-1.5 px-3 rounded-lg border border-emerald-100">
                               <CheckCircle size={14}/> {codeRulesInfo.label} → {codeRulesInfo.statement}
                            </p>
                        )}
                    </div>
                    <div>
                        <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Account Name</label>
                        <input type="text" required value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3.5 font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all shadow-sm" />
                    </div>
                    <div>
                        <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Category Group</label>
                        <input type="text" required value={formData.category} onChange={(e) => setFormData({...formData, category: e.target.value})} className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3.5 font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all shadow-sm" />
                    </div>
                    <div>
                        <label className="block text-xs font-black text-slate-500 uppercase tracking-widest mb-2 flex justify-between items-center">
                            Priority Selection
                            {codeRulesInfo && formData.code && <span className="text-blue-500 bg-blue-50 px-2 py-0.5 rounded text-[10px]">Auto: {codeRulesInfo.primary}</span>}
                        </label>
                        <select value={formData.dr_cr} onChange={(e) => setFormData({...formData, dr_cr: e.target.value})} className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3.5 font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all shadow-sm">
                            <option value="DR">1st Priority: Debit (DR)</option>
                            <option value="CR">1st Priority: Credit (CR)</option>
                        </select>
                    </div>
                    <div className="pt-4">
                        <button type="submit" disabled={isLoading} className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-black text-lg tracking-wide py-4 rounded-xl transition-all duration-300 shadow-xl hover:-translate-y-1 hover:shadow-2xl disabled:opacity-50">
                            {isLoading ? 'Processing...' : (editingAccount ? 'Update Account' : 'Save Account')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
      )}

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes scaleIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
      `}} />

    </div>
  );
}

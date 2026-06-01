import React from 'react';
import { ArrowLeft, Clock, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';

export const getAccountRules = (codeNum) => {
    if (isNaN(codeNum) || codeNum < 0) return { statement: 'Unknown', primary: 'DR', secondary: 'CR', label: 'Invalid' };
    if (codeNum >= 0 && codeNum <= 1999) return { statement: 'Balance Sheet', primary: 'DR', secondary: 'CR', label: 'Assets (1st: DR, 2nd: CR)' };
    if (codeNum >= 2000 && codeNum <= 3999) return { statement: 'Balance Sheet', primary: 'CR', secondary: 'DR', label: 'Liabilities/Equity (1st: CR, 2nd: DR)' };
    if (codeNum >= 4000 && codeNum <= 4999) return { statement: 'Profit & Loss', primary: 'CR', secondary: 'DR', label: 'Income/Revenue (1st: CR, 2nd: DR)' };
    if (codeNum >= 5000 && codeNum <= 9999) return { statement: 'Profit & Loss', primary: 'DR', secondary: 'CR', label: 'Expenses (1st: DR, 2nd: CR)' };
    return { statement: 'Unknown', primary: 'DR', secondary: 'CR', label: 'Out of Range' };
};

export const THEMES = {
  dashboard: { bg: 'from-slate-50 via-slate-100 to-slate-200', text: 'text-slate-800' },
  coa: { name: 'Ocean', primary: 'blue', bg: 'from-blue-50 via-cyan-50 to-blue-100', btn: 'bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 shadow-blue-500/30 text-white', tableHeader: 'bg-gradient-to-r from-blue-900 to-cyan-900 text-white', ring: 'focus:ring-blue-500', text: 'text-blue-600', border: 'border-blue-200', highlight: 'bg-blue-50' },
  journal: { name: 'Sunset', primary: 'amber', bg: 'from-amber-50 via-orange-50 to-amber-100', btn: 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 shadow-orange-500/30 text-white', tableHeader: 'bg-gradient-to-r from-amber-900 to-orange-900 text-white', ring: 'focus:ring-orange-500', text: 'text-orange-600', border: 'border-orange-200', highlight: 'bg-orange-50' },
  tb: { name: 'Twilight', primary: 'indigo', bg: 'from-indigo-50 via-purple-50 to-indigo-100', btn: 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 shadow-indigo-500/30 text-white', tableHeader: 'bg-gradient-to-r from-indigo-900 to-purple-900 text-white', ring: 'focus:ring-indigo-500', text: 'text-indigo-600', border: 'border-indigo-200', highlight: 'bg-indigo-50' },
  pnl: { name: 'Berry', primary: 'rose', bg: 'from-rose-50 via-pink-50 to-rose-100', btn: 'bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 shadow-rose-500/30 text-white', tableHeader: 'bg-gradient-to-r from-rose-900 to-pink-900 text-white', ring: 'focus:ring-rose-500', text: 'text-rose-600', border: 'border-rose-200', highlight: 'bg-rose-50' },
  bs: { name: 'Forest', primary: 'emerald', bg: 'from-emerald-50 via-teal-50 to-emerald-100', btn: 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-500/30 text-white', tableHeader: 'bg-gradient-to-r from-emerald-900 to-teal-900 text-white', ring: 'focus:ring-emerald-500', text: 'text-emerald-600', border: 'border-emerald-200', highlight: 'bg-emerald-50' }
};

export const Header = ({ title, icon, onBack, onRefresh, isLoading, time, theme }) => (
  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6 border-b border-slate-200/50 pb-6">
    <div className="w-full sm:w-auto">
      <button onClick={onBack} className={`flex items-center gap-2 text-slate-500 hover:${theme.text} font-bold mb-4 transition-colors p-2 -ml-2 rounded-lg hover:bg-white`}>
          <ArrowLeft size={18} /> Dashboard
      </button>
      <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight flex items-center gap-3">
          {icon} {title}
      </h1>
      </div>
    <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-4 w-full sm:w-auto">
      <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-center mr-0 sm:mr-2 bg-white/70 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white shadow-sm flex-1 sm:flex-none">
        <span className="text-sm font-black text-slate-700 flex items-center gap-2"><Clock size={16} className={theme.text}/> {time.toLocaleTimeString()}</span>
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{time.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' })}</span>
      </div>
      <button onClick={onRefresh} className={`flex items-center justify-center gap-2 bg-white/90 backdrop-blur-md border border-white ${theme.text} hover:${theme.highlight} px-6 py-3.5 rounded-xl font-bold transition-all duration-300 shadow-md hover:shadow-lg hover:-translate-y-0.5`}>
        <RefreshCw size={20} className={isLoading ? 'animate-spin' : ''} /> <span className="sm:hidden lg:inline">Refresh</span>
      </button>
    </div>
  </div>
);

export const Pagination = ({ totalLength, itemsPerPage, currentPage, setCurrentPage }) => {
    const totalPages = Math.ceil(totalLength / itemsPerPage);
    if (totalPages <= 1) return null;
    return (
      <div className="bg-white/80 backdrop-blur-md border-t border-slate-200 p-4 flex flex-col sm:flex-row justify-between items-center text-sm font-bold text-slate-600 gap-4 transition-all">
          <span>Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, totalLength)} of {totalLength}</span>
          <div className="flex gap-2">
              <button onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} disabled={currentPage === 1} className="p-2 bg-white rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-50 transition-colors"><ChevronLeft size={18}/></button>
              <span className="py-2 px-4 bg-slate-100 text-slate-700 rounded-lg">Page {currentPage} of {totalPages}</span>
              <button onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages} className="p-2 bg-white rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-50 transition-colors"><ChevronRight size={18}/></button>
          </div>
      </div>
    );
};
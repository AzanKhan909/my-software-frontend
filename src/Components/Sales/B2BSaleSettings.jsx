// src/Components/B2BSaleInvoice/B2BSaleSettings.jsx
import React, { useState, useEffect, useRef } from 'react';
import { X, Save, Settings, CreditCard, ChevronDown } from 'lucide-react';
import { getAccounts } from '../../services/FinancialService';
import { getB2BSaleSettings, updateB2BSaleSettings } from '../../services/B2BSaleInvoiceService';

const B2BSaleSettings = ({ onClose }) => {
    const [accounts, setAccounts] = useState([]);
    const [settings, setSettings] = useState({
        defaultAccountsReceivableId: 1100
    });
    const [displayName, setDisplayName] = useState('1100');
    const [isSaving, setIsSaving] = useState(false);
    const [openDropdown, setOpenDropdown] = useState(false);
    const [filteredAccounts, setFilteredAccounts] = useState([]);
    const dropdownRef = useRef(null);

    useEffect(() => {
        fetchAccounts();
        fetchSettings();
        
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setOpenDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // 🔥 FIX: Auto-Sync Display Names (Race Condition solved)
    useEffect(() => {
        if (accounts.length > 0) {
            updateDisplayNameWithName(settings.defaultAccountsReceivableId, accounts);
        } else {
            setDisplayName(`${settings.defaultAccountsReceivableId}`);
        }
    }, [settings, accounts]);

    const fetchAccounts = async () => {
        try {
            const res = await getAccounts();
            if (res.data?.success || res.data) {
                const accs = res.data.data || res.data || [];
                setAccounts(accs);
            }
        } catch (e) { console.error(e); }
    };

    const fetchSettings = async () => {
        try {
            const res = await getB2BSaleSettings();
            if (res.data) {
                setSettings({
                    defaultAccountsReceivableId: res.data.defaultAccountsReceivableId || res.data.DefaultAccountsReceivableId || 1100
                });
            }
        } catch (e) { 
            console.error('Error fetching B2B settings:', e); 
        }
    };

    const updateDisplayNameWithName = (code, accountsList) => {
        const ar = accountsList.find(a => (a.Code || a.code) == code);
        if (ar) {
            setDisplayName(`${ar.Code || ar.code} - ${ar.Name || ar.name}`);
        } else {
            setDisplayName(`${code}`);
        }
    };

    const handleInputChange = (value) => {
        setDisplayName(value);
        
        if (value.trim()) {
            const searchTerm = value.toLowerCase();
            const filtered = accounts.filter(acc => {
                const code = (acc.Code || acc.code)?.toString() || '';
                const name = (acc.Name || acc.name)?.toLowerCase() || '';
                const category = (acc.Category || acc.category)?.toLowerCase() || '';
                return code.includes(searchTerm) || 
                       name.includes(searchTerm) || 
                       category.includes(searchTerm);
            });
            setFilteredAccounts(filtered);
        } else {
            setFilteredAccounts(accounts);
        }
        
        setOpenDropdown(true);
        
        const match = value.toString().match(/^(\d+)/);
        if (match && value.length >= 3 && !value.includes('-')) {
            const code = parseInt(match[1]);
            setSettings({ defaultAccountsReceivableId: code });
        }
    };

    const handleAccountSelect = (account) => {
        const code = account.Code || account.code;
        setSettings({ defaultAccountsReceivableId: code });
        setOpenDropdown(false);
    };

    const handleFocus = () => {
        const currentValue = displayName;
        if (currentValue && currentValue.trim()) {
            const searchTerm = currentValue.toLowerCase();
            const filtered = accounts.filter(acc => {
                const code = (acc.Code || acc.code)?.toString() || '';
                const name = (acc.Name || acc.name)?.toLowerCase() || '';
                return code.includes(searchTerm) || name.includes(searchTerm);
            });
            setFilteredAccounts(filtered.length > 0 ? filtered : accounts);
        } else {
            setFilteredAccounts(accounts);
        }
        
        setOpenDropdown(true);
    };

    const handleSave = async () => {
        if (!settings.defaultAccountsReceivableId || settings.defaultAccountsReceivableId === 0) {
            alert('Please set a valid Accounts Receivable Code');
            return;
        }
        
        setIsSaving(true);
        try {
            await updateB2BSaleSettings(settings);
            alert('B2B Sale Settings saved successfully!\n\nAccounts Receivable code will be used for all B2B transactions.');
            onClose();
        } catch (e) {
            console.error('Error saving B2B settings:', e);
            alert('Error saving settings. Please try again.');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
                {/* Header */}
                <div className="bg-gradient-to-r from-lime-700 to-lime-800 px-6 py-5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="bg-white/10 p-2 rounded-lg">
                            <Settings size={20} className="text-white" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold text-white">B2B Sale Settings</h2>
                            <p className="text-xs text-lime-200 mt-0.5">Configure default Accounts Receivable code</p>
                        </div>
                    </div>
                    <button 
                        onClick={onClose} 
                        className="p-2 hover:bg-white/10 rounded-lg transition-colors text-lime-200 hover:text-white"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Info Banner */}
                <div className="bg-lime-50 border-b border-lime-100 px-6 py-3">
                    <p className="text-sm text-lime-800 font-medium">
                        This code will be used as the default Accounts Receivable account for all B2B transactions and payments.
                    </p>
                </div>

                {/* Content */}
                <div className="p-6">
                    <div ref={dropdownRef}>
                        {/* Accounts Receivable Account */}
                        <div className="bg-slate-50 rounded-xl p-5 border border-slate-200 hover:border-lime-300 transition-colors">
                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-3">
                                <div className="bg-lime-100 p-1.5 rounded-lg">
                                    <CreditCard size={16} className="text-lime-600" />
                                </div>
                                Accounts Receivable (Default)
                            </label>
                            <div className="relative">
                                <input 
                                    type="text"
                                    value={displayName}
                                    onChange={(e) => handleInputChange(e.target.value)}
                                    onFocus={handleFocus}
                                    placeholder="Type code or name to search..."
                                    className="w-full px-4 py-2.5 pr-10 bg-white border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-lime-500 focus:border-lime-500 font-mono text-sm transition-all" 
                                    autoComplete="off"
                                />
                                <button
                                    type="button"
                                    onClick={() => openDropdown ? setOpenDropdown(false) : handleFocus()}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-100 rounded-md transition-colors"
                                >
                                    <ChevronDown size={16} className={`text-slate-400 transition-transform ${openDropdown ? 'rotate-180' : ''}`} />
                                </button>
                                
                                {/* Dropdown */}
                                {openDropdown && (
                                    <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                        {filteredAccounts.length > 0 ? (
                                            filteredAccounts.map((acc, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => handleAccountSelect(acc)}
                                                    className="w-full px-4 py-2.5 text-left hover:bg-lime-50 transition-colors flex items-center justify-between border-b border-slate-100 last:border-b-0"
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <span className="font-mono text-sm font-semibold text-slate-700 min-w-[60px]">
                                                            {acc.Code || acc.code}
                                                        </span>
                                                        <span className="text-sm text-slate-600">
                                                            {acc.Name || acc.name}
                                                        </span>
                                                    </div>
                                                    <span className="text-xs text-slate-400">
                                                        {acc.Category || acc.category || ''}
                                                    </span>
                                                </button>
                                            ))
                                        ) : (
                                            <div className="px-4 py-3 text-sm text-slate-500 text-center">
                                                No matching accounts
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <p className="text-[11px] text-slate-500 mt-3 flex items-center gap-1">
                                <span className="inline-block w-1 h-1 bg-lime-400 rounded-full"></span>
                                Invoices debit this account. Payments credit this account.
                            </p>
                        </div>
                    </div>

                    {/* Current Account Info */}
                    <div className="mt-5 bg-lime-50/50 rounded-xl p-4 border border-lime-100">
                        <div className="flex items-center gap-2 mb-2">
                            <CreditCard size={14} className="text-lime-600" />
                            <span className="text-xs font-bold text-lime-700 uppercase tracking-wider">How It Works</span>
                        </div>
                        <div className="space-y-1.5 text-xs text-slate-600">
                            <p className="flex items-center gap-1">
                                <span className="w-1.5 h-1.5 bg-lime-400 rounded-full"></span>
                                When a B2B invoice is created, this account is <strong className="text-slate-800">debited</strong>
                            </p>
                            <p className="flex items-center gap-1">
                                <span className="w-1.5 h-1.5 bg-lime-400 rounded-full"></span>
                                When a payment is received, this account is <strong className="text-slate-800">credited</strong>
                            </p>
                            <p className="flex items-center gap-1">
                                <span className="w-1.5 h-1.5 bg-lime-400 rounded-full"></span>
                                Default code: <strong className="text-lime-700 font-mono">1100</strong> (Cash/Debtors)
                            </p>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="border-t border-slate-200 px-6 py-4 bg-slate-50/50 flex items-center justify-between">
                    <p className="text-xs text-slate-500">
                        Chart of Accounts codes can be managed in Finance module
                    </p>
                    <div className="flex gap-3">
                        <button 
                            onClick={onClose} 
                            className="px-6 py-2.5 text-sm font-medium text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-all"
                        >
                            Cancel
                        </button>
                        <button 
                            onClick={handleSave} 
                            disabled={isSaving}
                            className="px-6 py-2.5 text-sm font-semibold text-white bg-lime-700 rounded-lg hover:bg-lime-800 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                        >
                            <Save size={16} /> {isSaving ? 'Saving...' : 'Save Settings'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default B2BSaleSettings;
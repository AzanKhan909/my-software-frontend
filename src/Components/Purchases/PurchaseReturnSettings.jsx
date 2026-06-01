// src/Components/Purchases/PurchaseReturnSettings.jsx
import React, { useState, useEffect, useRef } from 'react';
import { X, Save, Settings, Landmark, ChevronDown } from 'lucide-react';
import { getAccounts } from '../../services/FinancialService';
// ✅ Import correct service methods (Axios removed)
import { getPurchaseReturnSettings, updatePurchaseReturnSettings } from '../../services/PurchaseService'; 

const PurchaseReturnSettings = ({ onClose }) => {
    const [accounts, setAccounts] = useState([]);
    const [settings, setSettings] = useState({ defaultAccountsPayableId: 2100 });
    const [displayName, setDisplayName] = useState('2100');
    const [isSaving, setIsSaving] = useState(false);
    const [openDropdown, setOpenDropdown] = useState(false);
    const [filteredAccounts, setFilteredAccounts] = useState([]);
    const dropdownRef = useRef(null);

    // 1. Initial Load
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

    // 🔥 FIX: Auto-Sync Display Name (Race Condition Solved)
    useEffect(() => {
        if (settings.defaultAccountsPayableId) {
            const code = settings.defaultAccountsPayableId;
            const ap = accounts.find(a => (a.Code || a.code) == code);
            
            if (ap) {
                setDisplayName(`${ap.Code || ap.code} - ${ap.Name || ap.name}`);
            } else {
                setDisplayName(`${code}`);
            }
        }
    }, [settings.defaultAccountsPayableId, accounts]);

    const fetchAccounts = async () => {
        try {
            const res = await getAccounts();
            if (res.data?.success) {
                const accs = res.data.data || [];
                setAccounts(accs);
                setFilteredAccounts(accs);
            }
        } catch (e) { console.error(e); }
    };

    const fetchSettings = async () => {
        try {
            // ✅ Use service with Auth/Tenant Headers
            const res = await getPurchaseReturnSettings(); 
            if (res.data) {
                // Safely handle casing
                const currentCode = res.data.defaultAccountsPayableId || res.data.DefaultAccountsPayableId || 2100;
                setSettings({ defaultAccountsPayableId: currentCode });
            }
        } catch (e) { 
            console.error('Error fetching purchase return settings:', e); 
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
            setSettings({ defaultAccountsPayableId: code });
        }
    };

    const handleAccountSelect = (account) => {
        const code = account.Code || account.code;
        setSettings({ defaultAccountsPayableId: code });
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
        if (!settings.defaultAccountsPayableId || settings.defaultAccountsPayableId === 0) {
            alert('Please set a valid Accounts Payable Code');
            return;
        }
        
        setIsSaving(true);
        try {
            // ✅ Ab data right Tenant ke sath DB mein jayega
            await updatePurchaseReturnSettings(settings);
            alert('Purchase Return Settings saved successfully!\n\nAccounts Payable code will be used for all purchase return transactions.');
            onClose();
        } catch (e) {
            console.error('Error saving purchase return settings:', e);
            alert('Error saving settings. Please try again.');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
                {/* Header */}
                <div className="bg-gradient-to-r from-rose-700 to-red-700 px-6 py-5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="bg-white/10 p-2 rounded-lg">
                            <Settings size={20} className="text-white" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold text-white">Purchase Return Settings</h2>
                            <p className="text-xs text-rose-200 mt-0.5">Configure default Accounts Payable code for returns</p>
                        </div>
                    </div>
                    <button 
                        onClick={onClose} 
                        className="p-2 hover:bg-white/10 rounded-lg transition-colors text-rose-200 hover:text-white"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Info Banner */}
                <div className="bg-rose-50 border-b border-rose-100 px-6 py-3">
                    <p className="text-sm text-rose-800 font-medium">
                        This code will be used as the default Accounts Payable account for all purchase return transactions.
                    </p>
                </div>

                {/* Content */}
                <div className="p-6">
                    <div ref={dropdownRef}>
                        <div className="bg-slate-50 rounded-xl p-5 border border-slate-200 hover:border-rose-300 transition-colors">
                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-3">
                                <div className="bg-rose-100 p-1.5 rounded-lg">
                                    <Landmark size={16} className="text-rose-600" />
                                </div>
                                Accounts Payable (Default)
                            </label>
                            <div className="relative">
                                <input 
                                    type="text"
                                    value={displayName}
                                    onChange={(e) => handleInputChange(e.target.value)}
                                    onFocus={handleFocus}
                                    placeholder="Type code or name to search..."
                                    className="w-full px-4 py-2.5 pr-10 bg-white border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 font-mono text-sm transition-all" 
                                    autoComplete="off"
                                />
                                <button
                                    type="button"
                                    onClick={() => openDropdown ? setOpenDropdown(false) : handleFocus()}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-100 rounded-md transition-colors"
                                >
                                    <ChevronDown size={16} className={`text-slate-400 transition-transform ${openDropdown ? 'rotate-180' : ''}`} />
                                </button>
                                
                                {openDropdown && (
                                    <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                        {filteredAccounts.length > 0 ? (
                                            filteredAccounts.map((acc, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => handleAccountSelect(acc)}
                                                    className="w-full px-4 py-2.5 text-left hover:bg-rose-50 transition-colors flex items-center justify-between border-b border-slate-100 last:border-b-0"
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
                                <span className="inline-block w-1 h-1 bg-rose-400 rounded-full"></span>
                                Returns debit this account (reducing what we owe the supplier).
                            </p>
                        </div>
                    </div>

                    <div className="mt-5 bg-rose-50/50 rounded-xl p-4 border border-rose-100">
                        <div className="flex items-center gap-2 mb-2">
                            <Landmark size={14} className="text-rose-600" />
                            <span className="text-xs font-bold text-rose-700 uppercase tracking-wider">How It Works</span>
                        </div>
                        <div className="space-y-1.5 text-xs text-slate-600">
                            <p className="flex items-center gap-1">
                                <span className="w-1.5 h-1.5 bg-rose-400 rounded-full"></span>
                                When a purchase return is created, this account is <strong className="text-slate-800">debited</strong>
                            </p>
                            <p className="flex items-center gap-1">
                                <span className="w-1.5 h-1.5 bg-rose-400 rounded-full"></span>
                                This reduces the amount we owe to the supplier
                            </p>
                            <p className="flex items-center gap-1">
                                <span className="w-1.5 h-1.5 bg-rose-400 rounded-full"></span>
                                Default code: <strong className="text-rose-700 font-mono">2100</strong> (Trade Creditors)
                            </p>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="border-t border-slate-200 px-6 py-4 bg-slate-50/50 flex items-center justify-between">
                    <p className="text-xs text-slate-500">
                        Separate from Purchase Settings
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
                            className="px-6 py-2.5 text-sm font-semibold text-white bg-rose-700 rounded-lg hover:bg-rose-800 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                        >
                            <Save size={16} /> {isSaving ? 'Saving...' : 'Save Settings'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PurchaseReturnSettings;
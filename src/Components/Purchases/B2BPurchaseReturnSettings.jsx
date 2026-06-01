// src/Components/Purchases/B2BPurchaseReturnSettings.jsx
import React, { useState, useEffect, useRef } from 'react';
import { X, Save, Settings, Landmark, ChevronDown } from 'lucide-react';
import { getAccounts } from '../../services/FinancialService';
// ✅ Direct axios bypass khatam, clean multi-tenant service methods import kiye hain
import { getB2BPurchaseReturnSettings, updateB2BPurchaseReturnSettings } from '../../services/B2BPurchaseReturnService';

const B2BPurchaseReturnSettings = ({ onClose }) => {
    const [accounts, setAccounts] = useState([]);
    const [settings, setSettings] = useState({ defaultAccountsPayableId: 2100 });
    const [displayName, setDisplayName] = useState('2100');
    const [isSaving, setIsSaving] = useState(false);
    const [openDropdown, setOpenDropdown] = useState(false);
    const [filteredAccounts, setFilteredAccounts] = useState([]);
    const dropdownRef = useRef(null);

    // 1. Initial Load & Click Outside Listener
    useEffect(() => {
        fetchAccounts();
        fetchSettings();
        
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setOpenDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // 🔥 FIX: Dynamic Auto-Sync Hook (Prevents race conditions on mount & selection)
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
            // ✅ Secure Multi-tenant interceptor request passed
            const res = await getB2BPurchaseReturnSettings();
            if (res.data) {
                const currentCode = res.data.defaultAccountsPayableId || res.data.DefaultAccountsPayableId || 2100;
                setSettings({ defaultAccountsPayableId: currentCode });
            }
        } catch (e) { console.error('Error fetching settings:', e); }
    };

    const handleInputChange = (value) => {
        setDisplayName(value);
        
        if (value.trim()) {
            const s = value.toLowerCase();
            const filtered = accounts.filter(a => 
                ((a.Code || a.code)?.toString() || '').includes(s) || 
                (a.Name || a.name || '').toLowerCase().includes(s)
            );
            setFilteredAccounts(filtered);
        } else {
            setFilteredAccounts(accounts);
        }
        
        setOpenDropdown(true);

        const m = value.match(/^(\d+)/);
        if (m && value.length >= 3 && !value.includes('-')) {
            setSettings({ defaultAccountsPayableId: parseInt(m[1]) });
        }
    };

    const handleSelect = (acc) => {
        const code = acc.Code || acc.code;
        setSettings({ defaultAccountsPayableId: code });
        setOpenDropdown(false);
    };

    const handleFocus = () => {
        const v = displayName.toLowerCase();
        const f = accounts.filter(a => 
            ((a.Code || a.code)?.toString() || '').includes(v) || 
            (a.Name || a.name || '').toLowerCase().includes(v)
        );
        setFilteredAccounts(f.length > 0 ? f : accounts);
        setOpenDropdown(true);
    };

    const handleSave = async () => {
        if (!settings.defaultAccountsPayableId || settings.defaultAccountsPayableId === 0) {
            return alert('Please set a valid Accounts Payable code');
        }
        
        setIsSaving(true);
        try {
            // ✅ Tenant header properly synchronized via centralized PUT call
            await updateB2BPurchaseReturnSettings(settings);
            alert('B2B Purchase Return Settings saved successfully!');
            onClose();
        } catch (e) { 
            console.error(e);
            alert('Error saving return settings. Please try again.'); 
        } finally { 
            setIsSaving(false); 
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
                {/* Header */}
                <div className="bg-gradient-to-r from-sky-700 to-cyan-700 px-6 py-5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="bg-white/10 p-2 rounded-lg">
                            <Settings size={20} className="text-white" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold text-white">B2B Purchase Return Settings</h2>
                            <p className="text-xs text-sky-200 mt-0.5">Configure Accounts Payable code for returns</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-lg text-sky-200 hover:text-white">
                        <X size={18} />
                    </button>
                </div>

                {/* Info Bar */}
                <div className="bg-sky-50 border-b border-sky-100 px-6 py-3">
                    <p className="text-sm text-sky-800 font-medium">
                        This code will be used for all B2B purchase return transactions.
                    </p>
                </div>

                {/* Content */}
                <div className="p-6">
                    <div ref={dropdownRef}>
                        <div className="bg-slate-50 rounded-xl p-5 border border-slate-200 hover:border-sky-300 transition-colors">
                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-3">
                                <div className="bg-sky-100 p-1.5 rounded-lg">
                                    <Landmark size={16} className="text-sky-600" />
                                </div>
                                Accounts Payable (Default)
                            </label>
                            <div className="relative">
                                <input 
                                    type="text" 
                                    value={displayName} 
                                    onChange={e => handleInputChange(e.target.value)} 
                                    onFocus={handleFocus}
                                    placeholder="Type code or name..." 
                                    autoComplete="off"
                                    className="w-full px-4 py-2.5 pr-10 bg-white border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-sky-500 font-mono text-sm transition-all" 
                                />
                                <button 
                                    type="button"
                                    onClick={() => openDropdown ? setOpenDropdown(false) : handleFocus()}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-100 rounded-md"
                                >
                                    <ChevronDown size={16} className={`text-slate-400 transition-transform ${openDropdown ? 'rotate-180' : ''}`} />
                                </button>
                                
                                {openDropdown && (
                                    <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                        {filteredAccounts.length > 0 ? filteredAccounts.map((a, i) => (
                                            <button 
                                                key={i} 
                                                type="button"
                                                onClick={() => handleSelect(a)}
                                                className="w-full px-4 py-2.5 text-left hover:bg-sky-50 flex items-center justify-between border-b border-slate-100 last:border-b-0"
                                            >
                                                <div className="flex items-center gap-3">
                                                    <span className="font-mono text-sm font-semibold text-slate-700 min-w-[60px]">
                                                        {a.Code || a.code}
                                                    </span>
                                                    <span className="text-sm text-slate-600">
                                                        {a.Name || a.name}
                                                    </span>
                                                </div>
                                                <span className="text-xs text-slate-400">
                                                    {a.Category || a.category || ''}
                                                </span>
                                            </button>
                                        )) : (
                                            <div className="px-4 py-3 text-sm text-slate-500 text-center">
                                                No matching accounts
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <p className="text-[11px] text-slate-500 mt-3">
                                <span className="inline-block w-1 h-1 bg-sky-400 rounded-full mr-1"></span>
                                Returns debit this account (reducing liability).
                            </p>
                        </div>
                    </div>

                    {/* Meta Section */}
                    <div className="mt-5 bg-sky-50/50 rounded-xl p-4 border border-sky-100">
                        <div className="flex items-center gap-2 mb-2">
                            <Landmark size={14} className="text-sky-600" />
                            <span className="text-xs font-bold text-sky-700 uppercase">How It Works</span>
                        </div>
                        <div className="space-y-1.5 text-xs text-slate-600">
                            <p><span className="w-1.5 h-1.5 bg-sky-400 rounded-full inline-block mr-1"></span>Returns <strong>debit</strong> this account (reducing what we owe)</p>
                            <p><span className="w-1.5 h-1.5 bg-sky-400 rounded-full inline-block mr-1"></span>Default code: <strong className="text-sky-700 font-mono">2100</strong> (Trade Creditors)</p>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="border-t border-slate-200 px-6 py-4 bg-slate-50/50 flex items-center justify-between">
                    <p className="text-xs text-slate-500">Separate from B2B Purchase Settings</p>
                    <div className="flex gap-3">
                        <button onClick={onClose} className="px-6 py-2.5 text-sm font-medium text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50">
                            Cancel
                        </button>
                        <button 
                            onClick={handleSave} 
                            disabled={isSaving} 
                            className="px-6 py-2.5 text-sm font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 flex items-center gap-2 disabled:opacity-50 shadow-sm"
                        >
                            <Save size={16} /> {isSaving ? 'Saving...' : 'Save Settings'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default B2BPurchaseReturnSettings;
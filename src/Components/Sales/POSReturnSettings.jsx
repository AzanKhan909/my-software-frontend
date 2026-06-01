// src/Components/Sales/POSReturnSettings.jsx
import React, { useState, useEffect, useRef } from 'react';
import { X, Save, Settings, Receipt, Landmark, Percent, CreditCard, ChevronDown } from 'lucide-react';
import { getAccounts } from '../../services/FinancialService';
// ✅ Import the multi-tenant authenticated service calls
import { getPOSReturnSettings, updatePOSReturnSettings } from '../../services/SalesReturnService';

const POSReturnSettings = ({ onClose }) => {
    const [accounts, setAccounts] = useState([]);
    const [settings, setSettings] = useState({
        defaultRevenueAccountId: 4000,
        defaultTaxAccountId: 2201,
        defaultDiscountAccountId: 4500,
        defaultAccountsReceivableId: 1100
    });
    const [displayNames, setDisplayNames] = useState({ 
        revenue: '4000',
        tax: '2201',
        discount: '4500',
        accountsReceivable: '1100'
    });
    const [isSaving, setIsSaving] = useState(false);
    const [openDropdown, setOpenDropdown] = useState(null);
    const [filteredAccounts, setFilteredAccounts] = useState([]);
    const dropdownRef = useRef(null);

    // 1. Initial Load
    useEffect(() => {
        fetchAccounts();
        fetchSettings();
        
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setOpenDropdown(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // 🔥 FIX: Auto-Sync Display Names (Race Condition solved)
    useEffect(() => {
        if (accounts.length > 0) {
            const rev = accounts.find(a => (a.Code || a.code) == settings.defaultRevenueAccountId);
            const tax = accounts.find(a => (a.Code || a.code) == settings.defaultTaxAccountId);
            const disc = accounts.find(a => (a.Code || a.code) == settings.defaultDiscountAccountId);
            const ar = accounts.find(a => (a.Code || a.code) == settings.defaultAccountsReceivableId);
            
            setDisplayNames({
                revenue: rev ? `${rev.Code || rev.code} - ${rev.Name || rev.name}` : `${settings.defaultRevenueAccountId}`,
                tax: tax ? `${tax.Code || tax.code} - ${tax.Name || tax.name}` : `${settings.defaultTaxAccountId}`,
                discount: disc ? `${disc.Code || disc.code} - ${disc.Name || disc.name}` : `${settings.defaultDiscountAccountId}`,
                accountsReceivable: ar ? `${ar.Code || ar.code} - ${ar.Name || ar.name}` : `${settings.defaultAccountsReceivableId}`
            });
        } else {
            // Agar accounts abhi load nahi hue tab bhi code show kar do
            setDisplayNames({
                revenue: `${settings.defaultRevenueAccountId}`,
                tax: `${settings.defaultTaxAccountId}`,
                discount: `${settings.defaultDiscountAccountId}`,
                accountsReceivable: `${settings.defaultAccountsReceivableId}`
            });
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
            const res = await getPOSReturnSettings();
            if (res.data) {
                setSettings({
                    defaultRevenueAccountId: res.data.defaultRevenueAccountId || res.data.DefaultRevenueAccountId || 4000,
                    defaultTaxAccountId: res.data.defaultTaxAccountId || res.data.DefaultTaxAccountId || 2201,
                    defaultDiscountAccountId: res.data.defaultDiscountAccountId || res.data.DefaultDiscountAccountId || 4500,
                    defaultAccountsReceivableId: res.data.defaultAccountsReceivableId || res.data.DefaultAccountsReceivableId || 1100
                });
            }
        } catch (e) { 
            console.error('Error fetching return settings:', e); 
        }
    };

    const handleInputChange = (field, value) => {
        const displayKey = field === 'defaultRevenueAccountId' ? 'revenue' : 
                          field === 'defaultTaxAccountId' ? 'tax' : 
                          field === 'defaultDiscountAccountId' ? 'discount' :
                          'accountsReceivable';
        
        setDisplayNames(prev => ({ ...prev, [displayKey]: value }));
        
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
        
        setOpenDropdown(displayKey);
        
        const match = value.toString().match(/^(\d+)/);
        if (match && value.length >= 3 && !value.includes('-')) {
            const code = parseInt(match[1]);
            setSettings(prev => ({ ...prev, [field]: code }));
        }
    };

    const handleAccountSelect = (field, account) => {
        const code = account.Code || account.code;
        setSettings(prev => ({ ...prev, [field]: code }));
        setOpenDropdown(null);
    };

    const handleFocus = (field) => {
        const displayKey = field === 'defaultRevenueAccountId' ? 'revenue' : 
                          field === 'defaultTaxAccountId' ? 'tax' : 
                          field === 'defaultDiscountAccountId' ? 'discount' :
                          'accountsReceivable';
        
        const currentValue = displayNames[displayKey];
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
        
        setOpenDropdown(displayKey);
    };

    const handleSave = async () => {
        if (!settings.defaultRevenueAccountId || settings.defaultRevenueAccountId === 0) {
            alert('Please set a valid Revenue Account Code');
            return;
        }
        
        setIsSaving(true);
        try {
            await updatePOSReturnSettings(settings);
            alert('POS Return Settings saved successfully!\n\nAll future returns/exchanges will use these account codes.');
            onClose();
        } catch (e) {
            console.error('Error saving return settings:', e);
            alert('Error saving settings. Please try again.');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden">
                {/* Header */}
                <div className="bg-gradient-to-r from-orange-800 to-orange-900 px-6 py-5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="bg-white/10 p-2 rounded-lg">
                            <Settings size={20} className="text-white" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold text-white">POS Return/Exchange Configuration</h2>
                            <p className="text-xs text-orange-200 mt-0.5">Configure default chart of accounts for return & exchange transactions</p>
                        </div>
                    </div>
                    <button 
                        onClick={onClose} 
                        className="p-2 hover:bg-white/10 rounded-lg transition-colors text-orange-200 hover:text-white"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Info Banner */}
                <div className="bg-orange-50 border-b border-orange-100 px-6 py-3">
                    <p className="text-sm text-orange-800 font-medium">
                        Type to search accounts or select from dropdown. Returns reverse the sale journal. Exchanges create new entries.
                    </p>
                </div>

                {/* Content */}
                <div className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5" ref={dropdownRef}>
                        {/* Revenue Account */}
                        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 hover:border-orange-300 transition-colors">
                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-3">
                                <div className="bg-orange-100 p-1.5 rounded-lg">
                                    <Receipt size={16} className="text-orange-600" />
                                </div>
                                Revenue Account
                            </label>
                            <div className="relative">
                                <input 
                                    type="text"
                                    value={displayNames.revenue}
                                    onChange={(e) => handleInputChange('defaultRevenueAccountId', e.target.value)}
                                    onFocus={() => handleFocus('defaultRevenueAccountId')}
                                    placeholder="Type code or name to search..."
                                    className="w-full px-4 py-2.5 pr-10 bg-white border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 font-mono text-sm transition-all" 
                                    autoComplete="off"
                                />
                                <button
                                    type="button"
                                    onClick={() => openDropdown === 'revenue' ? setOpenDropdown(null) : handleFocus('defaultRevenueAccountId')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-100 rounded-md transition-colors"
                                >
                                    <ChevronDown size={16} className={`text-slate-400 transition-transform ${openDropdown === 'revenue' ? 'rotate-180' : ''}`} />
                                </button>
                                
                                {openDropdown === 'revenue' && (
                                    <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                        {filteredAccounts.length > 0 ? (
                                            filteredAccounts.map((acc, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => handleAccountSelect('defaultRevenueAccountId', acc)}
                                                    className="w-full px-4 py-2.5 text-left hover:bg-orange-50 transition-colors flex items-center justify-between border-b border-slate-100 last:border-b-0"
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
                            <p className="text-[11px] text-slate-500 mt-2 flex items-center gap-1">
                                <span className="inline-block w-1 h-1 bg-orange-400 rounded-full"></span>
                                Returned items DEBIT revenue. Exchange items CREDIT revenue.
                            </p>
                        </div>

                        {/* Accounts Receivable */}
                        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 hover:border-amber-300 transition-colors">
                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-3">
                                <div className="bg-amber-100 p-1.5 rounded-lg">
                                    <CreditCard size={16} className="text-amber-600" />
                                </div>
                                Accounts Receivable
                            </label>
                            <div className="relative">
                                <input 
                                    type="text"
                                    value={displayNames.accountsReceivable}
                                    onChange={(e) => handleInputChange('defaultAccountsReceivableId', e.target.value)}
                                    onFocus={() => handleFocus('defaultAccountsReceivableId')}
                                    placeholder="Type code or name to search..."
                                    className="w-full px-4 py-2.5 pr-10 bg-white border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 font-mono text-sm transition-all" 
                                    autoComplete="off"
                                />
                                <button
                                    type="button"
                                    onClick={() => openDropdown === 'accountsReceivable' ? setOpenDropdown(null) : handleFocus('defaultAccountsReceivableId')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-100 rounded-md transition-colors"
                                >
                                    <ChevronDown size={16} className={`text-slate-400 transition-transform ${openDropdown === 'accountsReceivable' ? 'rotate-180' : ''}`} />
                                </button>
                                
                                {openDropdown === 'accountsReceivable' && (
                                    <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                        {filteredAccounts.length > 0 ? (
                                            filteredAccounts.map((acc, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => handleAccountSelect('defaultAccountsReceivableId', acc)}
                                                    className="w-full px-4 py-2.5 text-left hover:bg-amber-50 transition-colors flex items-center justify-between border-b border-slate-100 last:border-b-0"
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
                            <p className="text-[11px] text-slate-500 mt-2 flex items-center gap-1">
                                <span className="inline-block w-1 h-1 bg-amber-400 rounded-full"></span>
                                Refunds CREDIT this account. Customer payments DEBIT this account.
                            </p>
                        </div>

                        {/* Tax Account */}
                        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 hover:border-red-300 transition-colors">
                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-3">
                                <div className="bg-red-100 p-1.5 rounded-lg">
                                    <Landmark size={16} className="text-red-600" />
                                </div>
                                Tax Account
                            </label>
                            <div className="relative">
                                <input 
                                    type="text"
                                    value={displayNames.tax}
                                    onChange={(e) => handleInputChange('defaultTaxAccountId', e.target.value)}
                                    onFocus={() => handleFocus('defaultTaxAccountId')}
                                    placeholder="Type code or name to search..."
                                    className="w-full px-4 py-2.5 pr-10 bg-white border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 font-mono text-sm transition-all" 
                                    autoComplete="off"
                                />
                                <button
                                    type="button"
                                    onClick={() => openDropdown === 'tax' ? setOpenDropdown(null) : handleFocus('defaultTaxAccountId')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-100 rounded-md transition-colors"
                                >
                                    <ChevronDown size={16} className={`text-slate-400 transition-transform ${openDropdown === 'tax' ? 'rotate-180' : ''}`} />
                                </button>
                                
                                {openDropdown === 'tax' && (
                                    <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                        {filteredAccounts.length > 0 ? (
                                            filteredAccounts.map((acc, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => handleAccountSelect('defaultTaxAccountId', acc)}
                                                    className="w-full px-4 py-2.5 text-left hover:bg-red-50 transition-colors flex items-center justify-between border-b border-slate-100 last:border-b-0"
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
                            <p className="text-[11px] text-slate-500 mt-2 flex items-center gap-1">
                                <span className="inline-block w-1 h-1 bg-red-400 rounded-full"></span>
                                Returns DEBIT tax (reverse). Exchange CREDIT tax.
                            </p>
                        </div>

                        {/* Discount Account */}
                        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 hover:border-green-300 transition-colors">
                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-3">
                                <div className="bg-green-100 p-1.5 rounded-lg">
                                    <Percent size={16} className="text-green-600" />
                                </div>
                                Discount Account
                            </label>
                            <div className="relative">
                                <input 
                                    type="text"
                                    value={displayNames.discount}
                                    onChange={(e) => handleInputChange('defaultDiscountAccountId', e.target.value)}
                                    onFocus={() => handleFocus('defaultDiscountAccountId')}
                                    placeholder="Type code or name to search..."
                                    className="w-full px-4 py-2.5 pr-10 bg-white border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 font-mono text-sm transition-all" 
                                    autoComplete="off"
                                />
                                <button
                                    type="button"
                                    onClick={() => openDropdown === 'discount' ? setOpenDropdown(null) : handleFocus('defaultDiscountAccountId')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-100 rounded-md transition-colors"
                                >
                                    <ChevronDown size={16} className={`text-slate-400 transition-transform ${openDropdown === 'discount' ? 'rotate-180' : ''}`} />
                                </button>
                                
                                {openDropdown === 'discount' && (
                                    <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                        {filteredAccounts.length > 0 ? (
                                            filteredAccounts.map((acc, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => handleAccountSelect('defaultDiscountAccountId', acc)}
                                                    className="w-full px-4 py-2.5 text-left hover:bg-green-50 transition-colors flex items-center justify-between border-b border-slate-100 last:border-b-0"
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
                            <p className="text-[11px] text-slate-500 mt-2 flex items-center gap-1">
                                <span className="inline-block w-1 h-1 bg-green-400 rounded-full"></span>
                                Returns CREDIT discount (reverse). Exchange DEBIT discount.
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
                            className="px-6 py-2.5 text-sm font-semibold text-white bg-orange-700 rounded-lg hover:bg-orange-800 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                        >
                            <Save size={16} /> {isSaving ? 'Saving...' : 'Save Configuration'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default POSReturnSettings;
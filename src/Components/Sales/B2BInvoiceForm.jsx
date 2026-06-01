// src/components/B2BSaleInvoice/B2BInvoiceForm.jsx
import React, { useState, useEffect, useRef } from 'react';
import { 
    X, Calendar, User, Phone, FileDigit, Receipt,
    Plus, Trash2, Save, Calculator, DollarSign, Building, Info, ArrowLeft
} from 'lucide-react';
import { getNextInvoiceNumber } from '../../services/B2BSaleInvoiceService';
import { getAllClients } from '../../services/B2BClientService';
import { getAccounts, getBankAccounts } from '../../services/FinancialService';

const B2BInvoiceForm = ({ invoice, onSave, onClose }) => {
    const isEditing = !!invoice;
    
    // Initialize form data - IMMEDIATELY populate with invoice data if editing
    const getInitialFormData = () => {
        if (invoice) {
            // IMMEDIATELY populate data from invoice without waiting for accounts
            const mappedItems = (invoice.items || invoice.Items || []).map(item => ({
                description: item.description || item.Description || '',
                quantity: item.quantity || item.Quantity || 1,
                unitPrice: item.unitPrice || item.UnitPrice || 0,
                discountAmount: item.discountAmount || item.DiscountAmount || 0,
                discountAccountId: item.discountAccountId || item.DiscountAccountId || '',
                discountAccountDisplay: item.discountAccountId || item.DiscountAccountId || '',
                taxPercent: item.taxPercent || item.TaxPercent || 0,
                accountId: item.accountId || item.AccountId || '',
                accountDisplay: item.accountId || item.AccountId || '',
                taxAccountId: item.taxAccountId || item.TaxAccountId || '',
                taxAccountDisplay: item.taxAccountId || item.TaxAccountId || ''
            }));

            return {
                invoiceNumber: invoice.invoiceNumber || invoice.InvoiceNumber || '',
                invoiceDate: (invoice.invoiceDate || invoice.InvoiceDate || new Date()).toString().split('T')[0],
                dueDate: (invoice.dueDate || invoice.DueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)).toString().split('T')[0],
                customerName: invoice.customerName || invoice.CustomerName || '',
                phoneNumber: invoice.phoneNumber || invoice.PhoneNumber || '',
                reference: invoice.reference || invoice.Reference || '',
                advancePayment: invoice.advancePayment || invoice.AdvancePayment || 0,
                paymentAccountId: invoice.paymentAccountId || invoice.PaymentAccountId || '',
                paymentAccountDisplay: invoice.paymentAccountId || invoice.PaymentAccountId || '',
                items: mappedItems
            };
        }

        return {
            invoiceNumber: '',
            invoiceDate: new Date().toISOString().split('T')[0],
            dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            customerName: '',
            phoneNumber: '',
            reference: '',
            advancePayment: 0,
            paymentAccountId: '',
            paymentAccountDisplay: '',
            items: []
        };
    };

    const [formData, setFormData] = useState(getInitialFormData());

    const [calculations, setCalculations] = useState({
        netAmount: 0,
        totalDiscount: 0,
        totalTax: 0,
        grossAmount: 0,
        remainingBalance: 0
    });

    // Only show loading for invoice number in create mode
    const [loadingInvoiceNumber, setLoadingInvoiceNumber] = useState(!invoice);
    const [clients, setClients] = useState([]);
    const [accounts, setAccounts] = useState([]);
    const [bankAccounts, setBankAccounts] = useState([]);
    const [accountsLoaded, setAccountsLoaded] = useState(false);
    const [showClientDropdown, setShowClientDropdown] = useState(false);
    const [clientSearchQuery, setClientSearchQuery] = useState('');
    const [selectedClient, setSelectedClient] = useState(null);
    const dropdownRef = useRef(null);
    const inputRef = useRef(null);

    // Fetch clients and accounts on mount
    useEffect(() => {
        fetchClients();
        fetchAccounts();
    }, []);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target) &&
                inputRef.current && !inputRef.current.contains(event.target)) {
                setShowClientDropdown(false);
                setClientSearchQuery('');
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchClients = async () => {
        try {
            const clientsData = await getAllClients();
            setClients(Array.isArray(clientsData) ? clientsData : []);
        } catch (error) {
            console.error('Error fetching clients:', error);
            setClients([]);
        }
    };

    const fetchAccounts = async () => {
        try {
            const [accRes, bankRes] = await Promise.all([
                getAccounts().catch(() => ({ data: { success: false, data: [] } })),
                getBankAccounts().catch(() => ({ data: { success: false, data: [] } }))
            ]);
            if (accRes?.data?.success) setAccounts(accRes.data.data || []);
            if (bankRes?.data?.success) setBankAccounts(bankRes.data.data || []);
            setAccountsLoaded(true);
        } catch (error) {
            console.error('Error fetching accounts:', error);
            setAccountsLoaded(true);
        }
    };

    // Format account display string
    const formatAccountDisplay = (acc) => {
        if (!acc) return '';
        return `${acc.Code || acc.code} - ${acc.Name || acc.name}`;
    };

    // Filter available payment accounts
    const availablePaymentAccounts = React.useMemo(() => {
        const usedBankCodes = bankAccounts.map(b => (b.NominalCode || b.nominalCode)?.toString());
        return accounts.filter(acc => !usedBankCodes.includes((acc.Code || acc.code)?.toString()));
    }, [accounts, bankAccounts]);

    // Update account display names when accounts load - SMOOTH UPDATE
    useEffect(() => {
        if (invoice && accountsLoaded && accounts.length > 0) {
            setFormData(prevFormData => {
                // Find payment account
                const paymentAcc = accounts.find(a => (a.Code || a.code) == prevFormData.paymentAccountId);

                // Update items with proper account display names
                const updatedItems = prevFormData.items.map(item => {
                    const revenueAcc = accounts.find(a => (a.Code || a.code) == item.accountId);
                    const taxAcc = accounts.find(a => (a.Code || a.code) == item.taxAccountId);
                    const discAcc = accounts.find(a => (a.Code || a.code) == item.discountAccountId);

                    return {
                        ...item,
                        discountAccountDisplay: formatAccountDisplay(discAcc) || item.discountAccountDisplay,
                        accountDisplay: formatAccountDisplay(revenueAcc) || item.accountDisplay,
                        taxAccountDisplay: formatAccountDisplay(taxAcc) || item.taxAccountDisplay
                    };
                });

                return {
                    ...prevFormData,
                    paymentAccountDisplay: formatAccountDisplay(paymentAcc) || prevFormData.paymentAccountDisplay,
                    items: updatedItems
                };
            });
        }
    }, [invoice, accountsLoaded, accounts]);

    // Fetch next invoice number for new invoice
    useEffect(() => {
        const fetchInvoiceNumber = async () => {
            if (!invoice) {
                try {
                    const response = await getNextInvoiceNumber();
                    setFormData(prev => ({ ...prev, invoiceNumber: response.invoiceNumber }));
                } catch (error) {
                    console.error('Error fetching invoice number:', error);
                } finally {
                    setLoadingInvoiceNumber(false);
                }
            }
        };
        fetchInvoiceNumber();
    }, [invoice]);

    // Calculate totals
    useEffect(() => {
        let net = 0;
        let tax = 0;
        let totalDiscount = 0;

        formData.items.forEach(item => {
            const subtotal = (item.quantity || 0) * (item.unitPrice || 0);
            const discountAmount = item.discountAmount || 0;
            const afterDiscount = subtotal - discountAmount;
            const taxAmount = afterDiscount * ((item.taxPercent || 0) / 100);
            
            totalDiscount += discountAmount;
            net += afterDiscount;
            tax += taxAmount;
        });

        const gross = net + tax;
        const remaining = gross - (formData.advancePayment || 0);

        setCalculations({ netAmount: net, totalDiscount, totalTax: tax, grossAmount: gross, remainingBalance: remaining });
    }, [formData.items, formData.advancePayment]);

    const addLineItem = () => {
        setFormData({
            ...formData,
            items: [...formData.items, {
                description: '',
                quantity: 1,
                unitPrice: 0,
                discountAmount: 0,
                discountAccountId: '',
                discountAccountDisplay: '',
                taxPercent: 0,
                accountId: '',
                accountDisplay: '',
                taxAccountId: '',
                taxAccountDisplay: ''
            }]
        });
    };

    const removeLineItem = (index) => {
        setFormData({ ...formData, items: formData.items.filter((_, i) => i !== index) });
    };

    const updateLineItem = (index, field, value) => {
        const newItems = [...formData.items];
        if (['quantity', 'unitPrice', 'discountAmount', 'taxPercent'].includes(field)) {
            newItems[index][field] = value === '' ? '' : parseFloat(value) || 0;
        } else if (field === 'discountAccountId' || field === 'accountId' || field === 'taxAccountId') {
            const match = value.toString().match(/(\d+)/);
            const extractedCode = match ? match[1] : '';
            newItems[index][field] = extractedCode;
            newItems[index][field.replace('Id', 'Display')] = value;
        } else {
            newItems[index][field] = value;
        }
        setFormData({ ...formData, items: newItems });
    };

    // Filter clients
    const filteredClients = clients.filter(client => 
        (client.Name || '').toLowerCase().includes((clientSearchQuery || formData.customerName).toLowerCase()) ||
        (client.Phone || '').includes(formData.customerName)
    ).slice(0, 8);

    const handleClientSelect = (client) => {
        setSelectedClient(client);
        setFormData({ ...formData, customerName: client.Name, phoneNumber: client.Phone });
        setClientSearchQuery('');
        setShowClientDropdown(false);
    };

    const handleCustomerNameChange = (e) => {
        const value = e.target.value;
        setFormData({ ...formData, customerName: value });
        setClientSearchQuery(value);
        setShowClientDropdown(true);
        setSelectedClient(null);
        if (!value && selectedClient) {
            setFormData(prev => ({ ...prev, phoneNumber: '' }));
            setSelectedClient(null);
        }
    };

    const handlePhoneChange = (e) => {
        const val = e.target.value.replace(/\D/g, '').slice(0, 11);
        setFormData({ ...formData, phoneNumber: val });
        const matchingClient = clients.find(c => c.Phone === val);
        if (matchingClient && matchingClient.Name !== formData.customerName) {
            setFormData(prev => ({ ...prev, customerName: matchingClient.Name }));
            setSelectedClient(matchingClient);
        }
    };

    const handleCustomerNameBlur = () => {
        setTimeout(() => { setShowClientDropdown(false); setClientSearchQuery(''); }, 200);
    };

    const handleClose = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (onClose) onClose();
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        
        if (!formData.customerName || !formData.phoneNumber) {
            alert('Customer Name and Phone Number are required!');
            return;
        }
        if (formData.phoneNumber.length !== 11) {
            alert('Phone number must be exactly 11 digits!');
            return;
        }
        if (formData.items.length === 0) {
            alert('Please add at least one line item!');
            return;
        }

        // Validate account codes
        const hasMissingAccount = formData.items.some(item => !item.accountId);
        if (hasMissingAccount) {
            alert('All line items must have a Revenue Account Code!');
            return;
        }
        const hasDiscountWithoutAccount = formData.items.some(
            item => parseFloat(item.discountAmount) > 0 && !item.discountAccountId
        );
        if (hasDiscountWithoutAccount) {
            alert('Discount Account Code is required when discount amount is greater than 0!');
            return;
        }
        const hasTaxWithoutAccount = formData.items.some(
            item => parseFloat(item.taxPercent) > 0 && !item.taxAccountId
        );
        if (hasTaxWithoutAccount) {
            alert('Tax Account Code is required when tax percent is greater than 0!');
            return;
        }
        const advPayment = parseFloat(formData.advancePayment) || 0;
        if (advPayment > 0 && !formData.paymentAccountId) {
            alert('Payment Account is required when Advance Payment is greater than 0!');
            return;
        }

        const submitData = {
            invoiceDate: formData.invoiceDate,
            dueDate: formData.dueDate,
            customerName: formData.customerName,
            phoneNumber: formData.phoneNumber,
            reference: formData.reference || null,
            advancePayment: advPayment,
            paymentAccountId: parseInt(formData.paymentAccountId) || 0,
            items: formData.items.map(item => ({
                description: item.description?.trim() || '',
                quantity: parseFloat(item.quantity) || 0,
                unitPrice: parseFloat(item.unitPrice) || 0,
                discountAmount: parseFloat(item.discountAmount) || 0,
                discountAccountId: parseInt(item.discountAccountId) || 0,
                taxPercent: parseFloat(item.taxPercent) || 0,
                accountId: parseInt(item.accountId) || 4000,
                taxAccountId: parseInt(item.taxAccountId) || 0
            }))
        };

        onSave(submitData);
    };

    const inputClasses = "w-full px-4 py-3 bg-white/50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-500 focus:bg-white transition-all duration-300 hover:shadow-sm";
    const labelClasses = "block text-sm font-bold text-gray-700 ml-1";
    const sectionTitleClasses = "text-xl font-extrabold text-gray-900 flex items-center mb-6 border-b border-gray-200 pb-3";
    const shouldShowNoResultsMessage = showClientDropdown && clientSearchQuery && filteredClients.length === 0;
    const isCreateMode = !isEditing && loadingInvoiceNumber;

    return (
        <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 flex flex-col items-center bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-lime-100 via-gray-50 to-green-200 relative overflow-hidden font-['Inter',sans-serif]">
            
            {/* Decorative Background Elements */}
            <div className="absolute top-0 left-0 w-96 h-96 bg-lime-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none"></div>
            <div className="absolute top-0 right-0 w-96 h-96 bg-green-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none"></div>

            {/* Accounts Datalist */}
            <datalist id="b2bSalesAccountsList">
                {accounts.map(acc => (
                    <option key={acc.Code || acc.code} value={`${acc.Code || acc.code} - ${acc.Name || acc.name} (${acc.Category || acc.category})`} />
                ))}
            </datalist>
            <datalist id="b2bSalesPaymentAccountsList">
                {availablePaymentAccounts.map(acc => (
                    <option key={acc.Code || acc.code} value={`${acc.Code || acc.code} - ${acc.Name || acc.name}`} />
                ))}
            </datalist>

            <div className="w-full max-w-7xl relative z-10">
                {/* Back Button */}
                <button onClick={handleClose} className="group mb-6 flex items-center gap-2 text-black hover:text-lime-700 font-semibold transition-colors duration-300">
                    <div className="bg-white/60 p-2 rounded-lg group-hover:bg-lime-100 transition-colors shadow-sm">
                        <ArrowLeft size={20} className="transform group-hover:-translate-x-1 transition-transform" />
                    </div>
                    Back to Invoices
                </button>

                {/* Main Form Container */}
                <form onSubmit={handleSubmit} className="w-full bg-white/80 backdrop-blur-xl p-8 sm:p-10 rounded-[2.5rem] shadow-2xl border border-white">
                    
                    {/* Header Badge */}
                    <div className="mb-10 text-center">
                        <span className="inline-block py-1 px-3 rounded-full bg-lime-100 text-lime-800 text-sm font-bold tracking-wider mb-3">
                            {isEditing ? 'UPDATE RECORD' : 'NEW INVOICE'}
                        </span>
                        <h3 className="text-4xl font-extrabold text-gray-900 tracking-tight">
                            {isEditing ? 'Edit Sales Invoice' : 'Create New Sales Invoice'}
                        </h3>
                        <p className="text-gray-500 text-sm mt-2">
                            {isEditing ? 'Update invoice details and line items' : 'Fill in the details to create a new B2B invoice'}
                        </p>
                    </div>

                    {/* Invoice Header Fields */}
                    <div className="bg-white/60 p-6 md:p-8 rounded-[2rem] border border-lime-100 shadow-sm mb-8">
                        <h5 className={sectionTitleClasses}>
                            <Receipt size={24} className="mr-2 text-lime-600" />
                            Invoice Information
                        </h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            <div>
                                <label className={labelClasses}>Invoice #</label>
                                <input 
                                    type="text" 
                                    value={isCreateMode ? 'Generating...' : formData.invoiceNumber} 
                                    disabled 
                                    className={`${inputClasses} bg-gray-100 text-gray-500 cursor-not-allowed font-mono`} 
                                />
                            </div>
                            <div>
                                <label className={labelClasses}>Invoice Date <span className="text-rose-500">*</span></label>
                                <div className="relative mt-1">
                                    <Calendar size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-lime-500" />
                                    <input type="date" value={formData.invoiceDate} onChange={(e) => setFormData({...formData, invoiceDate: e.target.value})} required className={`${inputClasses} pl-12`} />
                                </div>
                            </div>
                            <div>
                                <label className={labelClasses}>Due Date <span className="text-rose-500">*</span></label>
                                <div className="relative mt-1">
                                    <Calendar size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-lime-500" />
                                    <input type="date" value={formData.dueDate} onChange={(e) => setFormData({...formData, dueDate: e.target.value})} required className={`${inputClasses} pl-12`} />
                                </div>
                            </div>
                            
                            {/* Customer Name */}
                            <div className="relative">
                                <label className={labelClasses}>Customer Name <span className="text-rose-500">*</span></label>
                                <div className="relative mt-1">
                                    <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-lime-500 z-10" />
                                    <input ref={inputRef} type="text" value={formData.customerName} onChange={handleCustomerNameChange}
                                        onFocus={() => { setClientSearchQuery(formData.customerName); setShowClientDropdown(true); }}
                                        onBlur={handleCustomerNameBlur} placeholder="Type to search existing clients..." required
                                        className={`${inputClasses} pl-12`} autoComplete="off" />
                                    
                                    {showClientDropdown && filteredClients.length > 0 && (
                                        <div ref={dropdownRef} className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-50 max-h-60 overflow-y-auto"
                                            onMouseDown={(e) => e.preventDefault()}>
                                            {filteredClients.map((client) => (
                                                <div key={client.Id} onClick={() => handleClientSelect(client)}
                                                    className="px-4 py-3 hover:bg-lime-50 cursor-pointer border-b border-gray-100 last:border-0 transition-colors">
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex-1">
                                                            <p className="font-bold text-gray-800">{client.Name}</p>
                                                            <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5"><Phone size={12} /> {client.Phone}</p>
                                                        </div>
                                                        {client.InvoiceCount > 0 && (
                                                            <span className="text-[10px] bg-lime-100 text-lime-700 px-2 py-1 rounded-full font-bold">{client.InvoiceCount} invoice{client.InvoiceCount !== 1 ? 's' : ''}</span>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                    {shouldShowNoResultsMessage && (
                                        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-50 p-4 text-center" onMouseDown={(e) => e.preventDefault()}>
                                            <p className="text-gray-500 text-sm">No existing clients found</p>
                                            <p className="text-xs text-gray-400 mt-1">New client will be created</p>
                                        </div>
                                    )}
                                </div>
                                {selectedClient && <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1"><User size={12} /> Existing client selected</p>}
                            </div>
                            
                            <div>
                                <label className={labelClasses}>Phone Number <span className="text-rose-500">*</span> (11 digits)</label>
                                <div className="relative mt-1">
                                    <Phone size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-lime-500" />
                                    <input type="tel" value={formData.phoneNumber} onChange={handlePhoneChange} placeholder="03XXXXXXXXX" required maxLength={11}
                                        className={`${inputClasses} pl-12 ${selectedClient ? 'bg-lime-50/50' : ''}`} />
                                </div>
                            </div>
                            
                            <div>
                                <label className={labelClasses}>Reference (Optional)</label>
                                <div className="relative mt-1">
                                    <FileDigit size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-lime-500" />
                                    <input type="text" value={formData.reference || ''} onChange={(e) => setFormData({...formData, reference: e.target.value})}
                                        placeholder="PO / Reference #" className={`${inputClasses} pl-12`} />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Account Info Banner */}
                    <div className="flex items-start gap-3 bg-lime-50 text-lime-800 p-4 rounded-xl border border-lime-100 mb-8">
                        <Info size={20} className="shrink-0 text-lime-500 mt-0.5" />
                        <p className="text-sm font-bold">
                            <span className="text-rose-500">*</span> Revenue Account (e.g. 4000), Tax Account (e.g. 2257), and Discount Account (e.g. 5100) are mandatory when applicable.
                        </p>
                    </div>

                    {/* Line Items Table */}
                    <div className="bg-white/60 p-6 md:p-8 rounded-[2rem] border border-lime-100 shadow-sm mb-8">
                        <div className="flex justify-between items-center mb-6">
                            <h5 className="text-xl font-extrabold text-gray-900 flex items-center">
                                <Calculator size={24} className="mr-2 text-lime-600" />
                                Line Items
                            </h5>
                            <button type="button" onClick={addLineItem}
                                className="px-6 py-3 bg-gradient-to-r from-lime-500 to-green-500 text-white rounded-xl text-sm font-bold hover:from-lime-600 hover:to-green-600 transition-all flex items-center gap-2 shadow-md hover:shadow-lg">
                                <Plus size={20} /> Add Item
                            </button>
                        </div>

                        <div className="overflow-x-auto rounded-xl border border-gray-200">
                            <table className="w-full min-w-[1800px]">
                                <thead className="bg-lime-50">
                                    <tr>
                                        <th className="px-4 py-4 text-left text-xs font-black text-lime-700 uppercase tracking-wider w-[20%]">Description <span className="text-rose-500">*</span></th>
                                        <th className="px-4 py-4 text-center text-xs font-black text-lime-700 uppercase tracking-wider w-[7%]">Qty <span className="text-rose-500">*</span></th>
                                        <th className="px-4 py-4 text-right text-xs font-black text-lime-700 uppercase tracking-wider w-[10%]">Price (Rs.) <span className="text-rose-500">*</span></th>
                                        <th className="px-4 py-4 text-right text-xs font-black text-lime-700 uppercase tracking-wider w-[10%]">Discount</th>
                                        <th className="px-4 py-4 text-left text-xs font-black text-lime-700 uppercase tracking-wider w-[14%]">Disc Account</th>
                                        <th className="px-4 py-4 text-right text-xs font-black text-lime-700 uppercase tracking-wider w-[8%]">Tax %</th>
                                        <th className="px-4 py-4 text-left text-xs font-black text-lime-700 uppercase tracking-wider w-[14%]">Revenue Acc <span className="text-rose-500">*</span></th>
                                        <th className="px-4 py-4 text-left text-xs font-black text-lime-700 uppercase tracking-wider w-[14%]">Tax Account</th>
                                        <th className="px-4 py-4 text-right text-xs font-black text-lime-700 uppercase tracking-wider w-[8%]">Total</th>
                                        <th className="px-4 py-4 text-center text-xs font-black text-lime-700 uppercase tracking-wider w-[3%]"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {formData.items.length === 0 ? (
                                        <tr><td colSpan="10" className="px-4 py-16 text-center text-gray-400">
                                            <Receipt size={48} className="mx-auto mb-4 opacity-30" />
                                            <p className="text-lg">No items added yet</p>
                                            <p className="text-sm">Click "Add Item" to start adding line items</p>
                                        </td></tr>
                                    ) : (
                                        formData.items.map((item, index) => {
                                            const subtotal = (item.quantity || 0) * (item.unitPrice || 0);
                                            const afterDiscount = subtotal - (item.discountAmount || 0);
                                            const taxAmount = afterDiscount * ((item.taxPercent || 0) / 100);
                                            const total = afterDiscount + taxAmount;
                                            
                                            return (
                                                <tr key={`form-item-${index}`} className="hover:bg-lime-50/30 transition-colors">
                                                    <td className="px-3 py-2">
                                                        <input type="text" value={item.description || ''} onChange={(e) => updateLineItem(index, 'description', e.target.value)}
                                                            placeholder="Item description" required 
                                                            className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-lime-400 text-sm font-medium transition-all" />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <input type="number" value={item.quantity || ''} onChange={(e) => updateLineItem(index, 'quantity', e.target.value)}
                                                            min="0.01" step="0.01" required 
                                                            className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-lime-400 text-sm font-medium text-center transition-all" />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <input type="number" value={item.unitPrice || ''} onChange={(e) => updateLineItem(index, 'unitPrice', e.target.value)}
                                                            min="0" step="0.01" required 
                                                            className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-lime-400 text-sm font-medium text-right transition-all" />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <input type="number" value={item.discountAmount || ''} onChange={(e) => updateLineItem(index, 'discountAmount', e.target.value)}
                                                            min="0" step="0.01" 
                                                            className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-lime-400 text-sm font-medium text-right transition-all" />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <input type="text" list="b2bSalesAccountsList" value={item.discountAccountDisplay || ''} 
                                                            onChange={(e) => updateLineItem(index, 'discountAccountId', e.target.value)}
                                                            placeholder="e.g. 5100" required={parseFloat(item.discountAmount) > 0}
                                                            className={`w-full px-4 py-3 bg-white border rounded-lg outline-none focus:ring-1 focus:ring-lime-400 text-sm font-medium transition-all ${parseFloat(item.discountAmount) > 0 && !item.discountAccountId ? 'border-rose-300 bg-rose-50' : 'border-gray-200'}`} />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <input type="number" value={item.taxPercent || ''} onChange={(e) => updateLineItem(index, 'taxPercent', e.target.value)}
                                                            min="0" max="100" step="0.01" 
                                                            className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-lime-400 text-sm font-medium text-right transition-all" />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <input type="text" list="b2bSalesAccountsList" value={item.accountDisplay || ''} 
                                                            onChange={(e) => updateLineItem(index, 'accountId', e.target.value)}
                                                            placeholder="e.g. 4000" required
                                                            className={`w-full px-4 py-3 bg-white border rounded-lg outline-none focus:ring-1 focus:ring-lime-400 text-sm font-medium transition-all ${!item.accountId ? 'border-rose-300 bg-rose-50' : 'border-gray-200'}`} />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <input type="text" list="b2bSalesAccountsList" value={item.taxAccountDisplay || ''} 
                                                            onChange={(e) => updateLineItem(index, 'taxAccountId', e.target.value)}
                                                            placeholder="e.g. 2257" required={parseFloat(item.taxPercent) > 0}
                                                            className={`w-full px-4 py-3 bg-white border rounded-lg outline-none focus:ring-1 focus:ring-lime-400 text-sm font-medium transition-all ${parseFloat(item.taxPercent) > 0 && !item.taxAccountId ? 'border-rose-300 bg-rose-50' : 'border-gray-200'}`} />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <div className="px-4 py-3 text-right text-sm font-bold text-lime-700 whitespace-nowrap bg-lime-50/50 rounded-lg">
                                                            Rs. {total.toFixed(2)}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-2 text-center">
                                                        <button type="button" onClick={() => removeLineItem(index)} className="p-2 hover:bg-rose-50 rounded-lg transition-colors">
                                                            <Trash2 size={18} className="text-rose-500" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Summary Section */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                        <div className="bg-white/60 p-6 md:p-8 rounded-[2rem] border border-lime-100 shadow-sm">
                            <h5 className={sectionTitleClasses}>
                                <DollarSign size={24} className="mr-2 text-lime-600" />
                                Payment
                            </h5>
                            <div className="mb-5">
                                <label className={labelClasses}>
                                    Payment Account {parseFloat(formData.advancePayment) > 0 ? <span className="text-rose-500">*</span> : <span className="text-gray-400">(Optional)</span>}
                                </label>
                                <input 
                                    type="text" 
                                    list="b2bSalesPaymentAccountsList" 
                                    placeholder="Bank/Cash Account..."
                                    required={parseFloat(formData.advancePayment) > 0}
                                    value={formData.paymentAccountDisplay || ''}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        const match = val.match(/(\d+)/);
                                        const code = match ? match[1] : '';
                                        setFormData({...formData, paymentAccountDisplay: val, paymentAccountId: code});
                                    }} 
                                    className={`${inputClasses} mt-1`} 
                                />
                            </div>
                            <div>
                                <label className={labelClasses}>Advance Payment (Rs.)</label>
                                <input 
                                    type="number" 
                                    value={formData.advancePayment} 
                                    onChange={(e) => setFormData({...formData, advancePayment: parseFloat(e.target.value) || 0})}
                                    min="0" step="0.01" 
                                    className={`${inputClasses} mt-1`} 
                                />
                            </div>
                        </div>

                        {/* Bill Summary */}
                        <div className="bg-gradient-to-br from-lime-50 to-green-50 p-6 md:p-8 rounded-[2rem] border border-lime-200 shadow-sm">
                            <h5 className={sectionTitleClasses}>
                                <Calculator size={24} className="mr-2 text-lime-600" />
                                Bill Summary
                            </h5>
                            <div className="space-y-4">
                                <div className="flex justify-between text-base">
                                    <span className="text-gray-600 font-medium">Net Amount:</span>
                                    <span className="text-gray-800 font-bold">Rs. {calculations.netAmount.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-base">
                                    <span className="text-gray-600 font-medium">Total Discount:</span>
                                    <span className="text-rose-500 font-bold">- Rs. {calculations.totalDiscount.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-base">
                                    <span className="text-gray-600 font-medium">Total Tax:</span>
                                    <span className="text-gray-800 font-bold">Rs. {calculations.totalTax.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-lg font-black pt-4 border-t-2 border-lime-200">
                                    <span className="text-lime-700">Gross Amount:</span>
                                    <span className="text-lime-700">Rs. {calculations.grossAmount.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-base">
                                    <span className="text-gray-600 font-medium">Advance Payment:</span>
                                    <span className="text-emerald-600 font-bold">Rs. {(formData.advancePayment || 0).toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-lg font-black pt-4 border-t-2 border-lime-200">
                                    <span className={calculations.remainingBalance > 0 ? 'text-amber-600' : 'text-emerald-600'}>Remaining Balance:</span>
                                    <span className={calculations.remainingBalance > 0 ? 'text-amber-600' : 'text-emerald-600'}>Rs. {calculations.remainingBalance.toFixed(2)}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-10 pt-8 flex flex-col sm:flex-row justify-end gap-4 border-t-2 border-gray-100">
                        <button type="button" onClick={handleClose} className="px-8 py-3.5 bg-white border-2 border-gray-200 text-gray-700 font-bold rounded-xl hover:bg-gray-50 focus:outline-none focus:ring-4 focus:ring-gray-100 transition-all shadow-sm">
                            Cancel
                        </button>
                        <button type="submit" disabled={isCreateMode} className="px-10 py-3.5 bg-gradient-to-r from-lime-500 to-green-500 text-white font-bold rounded-xl shadow-[0_8px_30px_rgb(132,204,22,0.3)] hover:from-lime-600 hover:to-green-600 transform hover:-translate-y-1 transition-all flex items-center gap-3 disabled:opacity-50">
                            <Save size={20} /> {isEditing ? 'Update Invoice' : 'Save Invoice'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default B2BInvoiceForm;